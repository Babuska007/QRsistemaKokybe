/**
 * Charakterizaciniai (elgsenos fiksavimo) testai routes/scans.js.
 * Parašyti PRIEŠ refaktoringą. Po refaktoringo šis failas nekeičiamas.
 * PIN įvedimo HTML puslapis fiksuojamas snapshot'u (tests/routes/__snapshots__),
 * todėl po refaktoringo jis turi būti identiškas iki simbolio.
 */
jest.mock('../../config/database', () => ({ execute: jest.fn() }));

const express = require('express');
const request = require('supertest');
const pool = require('../../config/database');
const scansRouter = require('../../routes/scans');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/scan', scansRouter);
  return app;
}

const TODAY_SCAN_SQL =
  'SELECT scan_id, is_scanned FROM scans WHERE device_id = ? AND DATE(scan_timestamp) = CURDATE() LIMIT 1';

const qr = { qr_id: 11, qr_code: 'QR_1700000000000_0' };
const device = { id: 5, device_name: 'Gesintuvas K-12', qr_id: 11 };
const user = { id: 9, first_name: 'Jonas', last_name: 'Jonaitis' };

beforeEach(() => {
  pool.execute.mockReset();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('GET /scan (QR nuskaitymas)', () => {
  test('400, kai nėra qrId parametro', async () => {
    const res = await request(buildApp()).get('/scan');
    expect(res.status).toBe(400);
    expect(res.text).toBe('Klaida: trūksta qrId parametro');
    expect(pool.execute).not.toHaveBeenCalled();
  });

  test('404, kai QR kodas nerastas', async () => {
    pool.execute.mockResolvedValueOnce([[]]);
    const res = await request(buildApp()).get('/scan?qrId=NERA');
    expect(res.status).toBe(404);
    expect(res.text).toBe('QR kodas nerastas arba negaliojantis.');
    expect(pool.execute).toHaveBeenCalledWith('SELECT * FROM qrcodes WHERE qr_code = ?', ['NERA']);
  });

  test('404, kai QR kodui nepriskirtas įrenginys', async () => {
    pool.execute.mockResolvedValueOnce([[qr]]).mockResolvedValueOnce([[]]);
    const res = await request(buildApp()).get(`/scan?qrId=${qr.qr_code}`);
    expect(res.status).toBe(404);
    expect(res.text).toContain('Šiam QR kodui nepriskirtas joks įrenginys.<br>');
    expect(res.text).toContain(`<strong>${qr.qr_code}</strong>`);
    expect(pool.execute).toHaveBeenNthCalledWith(2, 'SELECT * FROM devices WHERE qr_id = ?', [11]);
  });

  test('403, kai šiandien skenavimas nesuplanuotas', async () => {
    pool.execute
      .mockResolvedValueOnce([[qr]])
      .mockResolvedValueOnce([[device]])
      .mockResolvedValueOnce([[]]);
    const res = await request(buildApp()).get(`/scan?qrId=${qr.qr_code}`);
    expect(res.status).toBe(403);
    expect(res.text).toBe('Šiandien šiam įrenginiui skenavimas nesuplanuotas.');
    expect(pool.execute).toHaveBeenNthCalledWith(3, TODAY_SCAN_SQL, [5]);
  });

  test('200: grąžina PIN įvedimo puslapį (identiškas snapshot)', async () => {
    pool.execute
      .mockResolvedValueOnce([[qr]])
      .mockResolvedValueOnce([[device]])
      .mockResolvedValueOnce([[{ scan_id: 1, is_scanned: 0 }]]);
    const res = await request(buildApp()).get(`/scan?qrId=${qr.qr_code}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('<h2>Įrenginys: Gesintuvas K-12</h2>');
    expect(res.text).toContain('const deviceId = 5;');
    expect(res.text).toMatchSnapshot();
  });

  test('500, kai DB klaida', async () => {
    pool.execute.mockRejectedValue(new Error('DB down'));
    const res = await request(buildApp()).get(`/scan?qrId=${qr.qr_code}`);
    expect(res.status).toBe(500);
    expect(res.text).toBe('Klaida apdorojant QR');
  });
});

describe('POST /scan/confirm (PIN patvirtinimas)', () => {
  const confirm = (body) => request(buildApp()).post('/scan/confirm').send(body);

  test('400, kai trūksta device_id', async () => {
    const res = await confirm({ pin_code: '1234' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Trūksta duomenų' });
  });

  test('400, kai trūksta pin_code', async () => {
    const res = await confirm({ device_id: 5 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Trūksta duomenų' });
  });

  test('400, kai PIN ne iš skaitmenų', async () => {
    const res = await confirm({ device_id: 5, pin_code: '12a4' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Kodas turi būti 4 skaitmenys' });
    expect(pool.execute).not.toHaveBeenCalled();
  });

  test('400, kai PIN per ilgas', async () => {
    const res = await confirm({ device_id: 5, pin_code: '12345' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Kodas turi būti 4 skaitmenys');
  });

  test('PIN kaip skaičius ir su tarpais yra normalizuojamas', async () => {
    pool.execute.mockResolvedValue([[]]);
    await confirm({ device_id: 5, pin_code: 1234 });
    await confirm({ device_id: 5, pin_code: ' 4321 ' });
    const userSql = 'SELECT id, first_name, last_name FROM users WHERE pin_code = ? AND is_active = 1';
    expect(pool.execute).toHaveBeenNthCalledWith(1, userSql, ['1234']);
    expect(pool.execute).toHaveBeenNthCalledWith(2, userSql, ['4321']);
  });

  test('400, kai vartotojas su tokiu PIN neegzistuoja', async () => {
    pool.execute.mockResolvedValueOnce([[]]);
    const res = await confirm({ device_id: 5, pin_code: '1234' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Toks kodas neegzistuoja' });
  });

  test('400, kai šiandien skenavimas nesuplanuotas', async () => {
    pool.execute.mockResolvedValueOnce([[user]]).mockResolvedValueOnce([[]]);
    const res = await confirm({ device_id: 5, pin_code: '1234' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      message: 'Šiandien šiam įrenginiui skenavimas nesuplanuotas.',
    });
    expect(pool.execute).toHaveBeenNthCalledWith(2, TODAY_SCAN_SQL, [5]);
  });

  test('jau nuskenuota: sėkmė be DB atnaujinimo', async () => {
    pool.execute
      .mockResolvedValueOnce([[user]])
      .mockResolvedValueOnce([[{ scan_id: 3, is_scanned: 1 }]]);
    const res = await confirm({ device_id: 5, pin_code: '1234' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: 'Šis įrenginys jau nuskenuotas šiandien. Ačiū, Jonas Jonaitis!',
    });
    expect(pool.execute).toHaveBeenCalledTimes(2);
  });

  test('pažymi skenavimą atliktu ir padėkoja vartotojui', async () => {
    pool.execute
      .mockResolvedValueOnce([[user]])
      .mockResolvedValueOnce([[{ scan_id: 3, is_scanned: 0 }]])
      .mockResolvedValueOnce([{}]);
    const res = await confirm({ device_id: 5, pin_code: '1234' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, message: 'Patvirtinta. Ačiū, Jonas Jonaitis!' });
    expect(pool.execute).toHaveBeenNthCalledWith(
      3,
      'UPDATE scans SET is_scanned = 1, scan_timestamp = NOW(), user_id = ? WHERE scan_id = ?',
      [9, 3]
    );
  });

  test('500, kai DB klaida', async () => {
    pool.execute.mockRejectedValue(new Error('DB down'));
    const res = await confirm({ device_id: 5, pin_code: '1234' });
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: 'Klaida tvirtinant skenavimą' });
  });
});
