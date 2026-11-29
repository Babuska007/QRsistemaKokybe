/**
 * Charakterizaciniai (elgsenos fiksavimo) testai routes/qrcodes.js.
 * Parašyti PRIEŠ refaktoringą. Po refaktoringo šis failas nekeičiamas.
 * Duomenų bazė imituojama (mock), todėl MySQL nereikia.
 */
jest.mock('../../config/database', () => ({ execute: jest.fn() }));

const express = require('express');
const request = require('supertest');
const pool = require('../../config/database');
const qrcodesRouter = require('../../routes/qrcodes');

function buildApp(sessionUser) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = sessionUser ? { user: sessionUser } : {};
    next();
  });
  app.use('/qrcodes', qrcodesRouter);
  return app;
}

const dbError = new Error('DB down');

beforeEach(() => {
  pool.execute.mockReset();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('POST /qrcodes/bulk', () => {
  test('400, kai count nenurodytas', async () => {
    const res = await request(buildApp()).post('/qrcodes/bulk').send({});
    expect(res.status).toBe(400);
    expect(res.text).toBe('Invalid count');
    expect(pool.execute).not.toHaveBeenCalled();
  });

  test('400, kai count <= 0', async () => {
    const res = await request(buildApp()).post('/qrcodes/bulk').send({ count: -2 });
    expect(res.status).toBe(400);
    expect(res.text).toBe('Invalid count');
  });

  test('201: sukuria count QR kodų ir grąžina jų sąrašą', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1700000000000);
    pool.execute.mockResolvedValue([{}]);

    const res = await request(buildApp()).post('/qrcodes/bulk').send({ count: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      message: '3 QR codes created',
      created: [
        { qr_code: 'QR_1700000000000_0' },
        { qr_code: 'QR_1700000000000_1' },
        { qr_code: 'QR_1700000000000_2' },
      ],
    });
    expect(pool.execute).toHaveBeenCalledTimes(3);
    expect(pool.execute).toHaveBeenNthCalledWith(
      2, 'INSERT INTO qrcodes (qr_code) VALUES (?)', ['QR_1700000000000_1']
    );
  });

  test('500, kai DB klaida', async () => {
    pool.execute.mockRejectedValue(dbError);
    const res = await request(buildApp()).post('/qrcodes/bulk').send({ count: 1 });
    expect(res.status).toBe(500);
    expect(res.text).toBe('Error creating QR codes');
  });
});

describe('GET /qrcodes', () => {
  test('grąžina visus QR kodus su miestu, grupe ir įrenginiu', async () => {
    const rows = [{ qr_id: 1, qr_code: 'QR_1', device_name: 'Gesintuvas' }];
    pool.execute.mockResolvedValue([rows]);

    const res = await request(buildApp()).get('/qrcodes');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
    const sql = pool.execute.mock.calls[0][0];
    expect(sql).toContain('FROM qrcodes q');
    expect(sql).toContain('LEFT JOIN devices d ON d.qr_id = q.qr_id');
    expect(sql).toContain('LEFT JOIN cities c ON q.city_id = c.id');
    expect(sql).toContain('LEFT JOIN system_groups sg ON q.system_group_id = sg.id');
    expect(sql).toContain('ORDER BY q.qr_id ASC');
  });

  test('500, kai DB klaida', async () => {
    pool.execute.mockRejectedValue(dbError);
    const res = await request(buildApp()).get('/qrcodes');
    expect(res.status).toBe(500);
    expect(res.text).toBe('Error fetching QR codes');
  });
});

describe('POST /qrcodes/:qrId/assign_device', () => {
  test('400, kai trūksta device_name', async () => {
    const res = await request(buildApp()).post('/qrcodes/7/assign_device').send({ city_id: 2 });
    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing device_name');
    expect(pool.execute).not.toHaveBeenCalled();
  });

  test('400, kai trūksta city_id', async () => {
    const res = await request(buildApp()).post('/qrcodes/7/assign_device').send({ device_name: 'A' });
    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing city_id');
  });

  test('priskiria įrenginį: atnaujina QR miestą ir įterpia įrenginį (tuščias aprašymas -> null)', async () => {
    pool.execute.mockResolvedValue([{}]);
    const res = await request(buildApp())
      .post('/qrcodes/7/assign_device')
      .send({ device_name: 'Gesintuvas', city_id: 2 });

    expect(res.status).toBe(200);
    expect(res.text).toBe('Device "Gesintuvas" mapped to QR code successfully');
    expect(pool.execute).toHaveBeenNthCalledWith(
      1, 'UPDATE qrcodes SET city_id = ? WHERE qr_id = ?', [2, '7']
    );
    expect(pool.execute).toHaveBeenNthCalledWith(
      2,
      'INSERT INTO devices (device_name, description, qr_id, city_id) VALUES (?, ?, ?, ?)',
      ['Gesintuvas', null, '7', 2]
    );
  });

  test('perduoda aprašymą, kai jis nurodytas', async () => {
    pool.execute.mockResolvedValue([{}]);
    await request(buildApp())
      .post('/qrcodes/7/assign_device')
      .send({ device_name: 'A', description: 'Koridorius', city_id: 2 });
    expect(pool.execute.mock.calls[1][1]).toEqual(['A', 'Koridorius', '7', 2]);
  });

  test('500, kai DB klaida', async () => {
    pool.execute.mockRejectedValue(dbError);
    const res = await request(buildApp())
      .post('/qrcodes/7/assign_device')
      .send({ device_name: 'A', city_id: 2 });
    expect(res.status).toBe(500);
    expect(res.text).toBe('Error mapping device to QR code');
  });
});

describe('POST /qrcodes/:qrId/change_city', () => {
  test('400, kai trūksta city_id', async () => {
    const res = await request(buildApp()).post('/qrcodes/7/change_city').send({});
    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing city_id');
  });

  test('atnaujina miestą ir QR kodui, ir įrenginiui', async () => {
    pool.execute.mockResolvedValue([{}]);
    const res = await request(buildApp()).post('/qrcodes/7/change_city').send({ city_id: 3 });
    expect(res.status).toBe(200);
    expect(res.text).toBe('City updated successfully');
    expect(pool.execute.mock.calls).toEqual([
      ['UPDATE qrcodes SET city_id = ? WHERE qr_id = ?', [3, '7']],
      ['UPDATE devices SET city_id = ? WHERE qr_id = ?', [3, '7']],
    ]);
  });

  test('500, kai DB klaida', async () => {
    pool.execute.mockRejectedValue(dbError);
    const res = await request(buildApp()).post('/qrcodes/7/change_city').send({ city_id: 3 });
    expect(res.status).toBe(500);
    expect(res.text).toBe('Error updating city');
  });
});

describe('POST /qrcodes/:qrId/edit_device', () => {
  test('400, kai trūksta device_name', async () => {
    const res = await request(buildApp()).post('/qrcodes/7/edit_device').send({ city_id: 2 });
    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing device_name');
  });

  test('400, kai trūksta city_id', async () => {
    const res = await request(buildApp()).post('/qrcodes/7/edit_device').send({ device_name: 'A' });
    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing city_id');
  });

  test('atnaujina QR miestą ir įrenginio duomenis', async () => {
    pool.execute.mockResolvedValue([{}]);
    const res = await request(buildApp())
      .post('/qrcodes/7/edit_device')
      .send({ device_name: 'Naujas', description: '', city_id: 4 });
    expect(res.status).toBe(200);
    expect(res.text).toBe('Device updated successfully');
    expect(pool.execute.mock.calls).toEqual([
      ['UPDATE qrcodes SET city_id = ? WHERE qr_id = ?', [4, '7']],
      [
        'UPDATE devices SET device_name = ?, description = ?, city_id = ? WHERE qr_id = ?',
        ['Naujas', null, 4, '7'],
      ],
    ]);
  });

  test('500, kai DB klaida', async () => {
    pool.execute.mockRejectedValue(dbError);
    const res = await request(buildApp())
      .post('/qrcodes/7/edit_device')
      .send({ device_name: 'A', city_id: 2 });
    expect(res.status).toBe(500);
    expect(res.text).toBe('Error updating device');
  });
});

describe('DELETE /qrcodes/:qrId', () => {
  test('403, kai vartotojas neprisijungęs', async () => {
    const res = await request(buildApp()).delete('/qrcodes/7');
    expect(res.status).toBe(403);
    expect(res.text).toBe('Tik superadmin gali trinti QR kodus');
    expect(pool.execute).not.toHaveBeenCalled();
  });

  test('403, kai vartotojo rolė ne superadmin', async () => {
    const res = await request(buildApp({ id: 1, role: 'admin' })).delete('/qrcodes/7');
    expect(res.status).toBe(403);
    expect(res.text).toBe('Tik superadmin gali trinti QR kodus');
  });

  test('superadmin: atsieja įrenginį ir ištrina QR kodą (būtent tokia tvarka)', async () => {
    pool.execute.mockResolvedValue([{}]);
    const res = await request(buildApp({ id: 1, role: 'superadmin' })).delete('/qrcodes/7');
    expect(res.status).toBe(200);
    expect(res.text).toBe('QR kodas ištrintas');
    expect(pool.execute.mock.calls).toEqual([
      ['UPDATE devices SET qr_id = NULL WHERE qr_id = ?', ['7']],
      ['DELETE FROM qrcodes WHERE qr_id = ?', ['7']],
    ]);
  });

  test('500, kai DB klaida', async () => {
    pool.execute.mockRejectedValue(dbError);
    const res = await request(buildApp({ id: 1, role: 'superadmin' })).delete('/qrcodes/7');
    expect(res.status).toBe(500);
    expect(res.text).toBe('Klaida trinant QR kodą');
  });
});
