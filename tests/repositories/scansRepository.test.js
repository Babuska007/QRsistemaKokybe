/** Nauji vienetų testai repositories/scansRepository.js (parašyti po refaktoringo). */
jest.mock('../../config/database', () => ({ execute: jest.fn() }));

const pool = require('../../config/database');
const repo = require('../../repositories/scansRepository');

beforeEach(() => pool.execute.mockReset());

test('findQrByCode grąžina pirmą eilutę', async () => {
  pool.execute.mockResolvedValue([[{ qr_id: 1 }, { qr_id: 2 }]]);
  expect(await repo.findQrByCode('QR_1')).toEqual({ qr_id: 1 });
  expect(pool.execute).toHaveBeenCalledWith('SELECT * FROM qrcodes WHERE qr_code = ?', ['QR_1']);
});

test('findDeviceByQrId grąžina undefined, kai įrašo nėra', async () => {
  pool.execute.mockResolvedValue([[]]);
  expect(await repo.findDeviceByQrId(5)).toBeUndefined();
});

test('findTodayScan naudoja vieną bendrą šiandienos skenavimo užklausą', async () => {
  pool.execute.mockResolvedValue([[{ scan_id: 3, is_scanned: 0 }]]);
  expect(await repo.findTodayScan(5)).toEqual({ scan_id: 3, is_scanned: 0 });
  expect(pool.execute.mock.calls[0][0]).toContain('DATE(scan_timestamp) = CURDATE()');
});

test('findActiveUserByPin ieško tik aktyvių vartotojų', async () => {
  pool.execute.mockResolvedValue([[{ id: 9 }]]);
  await repo.findActiveUserByPin('1234');
  expect(pool.execute.mock.calls[0]).toEqual([
    'SELECT id, first_name, last_name FROM users WHERE pin_code = ? AND is_active = 1',
    ['1234'],
  ]);
});

test('markScanned perduoda vartotoją ir skenavimo ID teisinga tvarka', async () => {
  pool.execute.mockResolvedValue([{}]);
  await repo.markScanned(3, 9);
  expect(pool.execute.mock.calls[0][1]).toEqual([9, 3]);
});
