/** Nauji vienetų testai repositories/qrcodesRepository.js (parašyti po refaktoringo). */
jest.mock('../../config/database', () => ({ execute: jest.fn() }));

const pool = require('../../config/database');
const repo = require('../../repositories/qrcodesRepository');

beforeEach(() => {
  pool.execute.mockReset();
  pool.execute.mockResolvedValue([[]]);
});

afterEach(() => jest.restoreAllMocks());

test('buildQrCode sudaro kodą iš laiko žymos ir indekso', () => {
  jest.spyOn(Date, 'now').mockReturnValue(42);
  expect(repo.buildQrCode(3)).toBe('QR_42_3');
});

test('createMany įterpia tiek kodų, kiek prašoma, ir juos grąžina', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(1);
  const created = await repo.createMany(2);
  expect(created).toEqual([{ qr_code: 'QR_1_0' }, { qr_code: 'QR_1_1' }]);
  expect(pool.execute).toHaveBeenCalledTimes(2);
});

test('createMany su count 0 nieko neįterpia', async () => {
  expect(await repo.createMany(0)).toEqual([]);
  expect(pool.execute).not.toHaveBeenCalled();
});

test('findAllWithDetails grąžina tik eilutes', async () => {
  pool.execute.mockResolvedValue([[{ qr_id: 1 }], ['fields']]);
  expect(await repo.findAllWithDetails()).toEqual([{ qr_id: 1 }]);
});

test('setCity vykdo vieną bendrą miesto atnaujinimo užklausą', async () => {
  await repo.setCity('7', 2);
  expect(pool.execute).toHaveBeenCalledWith('UPDATE qrcodes SET city_id = ? WHERE qr_id = ?', [2, '7']);
});

test('assignDevice: pirma miestas, tada įrenginio įterpimas', async () => {
  await repo.assignDevice('7', { deviceName: 'A', description: null, cityId: 2 });
  expect(pool.execute.mock.calls.map((c) => c[0])).toEqual([
    'UPDATE qrcodes SET city_id = ? WHERE qr_id = ?',
    'INSERT INTO devices (device_name, description, qr_id, city_id) VALUES (?, ?, ?, ?)',
  ]);
});

test('updateDevice: pirma miestas, tada įrenginio atnaujinimas', async () => {
  await repo.updateDevice('7', { deviceName: 'B', description: 'x', cityId: 3 });
  expect(pool.execute.mock.calls[1]).toEqual([
    'UPDATE devices SET device_name = ?, description = ?, city_id = ? WHERE qr_id = ?',
    ['B', 'x', 3, '7'],
  ]);
});

test('changeCity atnaujina abi lenteles', async () => {
  await repo.changeCity('7', 5);
  expect(pool.execute).toHaveBeenCalledTimes(2);
  expect(pool.execute.mock.calls[1]).toEqual(['UPDATE devices SET city_id = ? WHERE qr_id = ?', [5, '7']]);
});

test('remove pirma atsieja įrenginį, tada trina QR kodą', async () => {
  await repo.remove('7');
  expect(pool.execute.mock.calls.map((c) => c[0])).toEqual([
    'UPDATE devices SET qr_id = NULL WHERE qr_id = ?',
    'DELETE FROM qrcodes WHERE qr_id = ?',
  ]);
});
