/**
 * QR kodų duomenų prieiga (Repository / Pure Fabrication).
 * Visos routes/qrcodes.js SQL užklausos perkeltos čia, todėl maršrutas
 * nebepriklauso nuo config/database.js (žemesnė sąsaja).
 */
const pool = require('../config/database');

const SELECT_ALL_WITH_DETAILS = `
      SELECT 
        q.qr_id,
        q.qr_code,
        q.city_id,
        q.system_group_id,
        c.name AS city_name,
        c.code AS city_code,
        sg.group_name AS system_group_name,
        d.id AS device_id,
        d.device_name,
        d.description
      FROM qrcodes q
      LEFT JOIN devices d ON d.qr_id = q.qr_id
      LEFT JOIN cities c ON q.city_id = c.id
      LEFT JOIN system_groups sg ON q.system_group_id = sg.id
      ORDER BY q.qr_id ASC
    `;

/** Sugeneruoja unikalų QR kodo tekstą (laiko žyma + eilės numeris). */
function buildQrCode(index) {
  return `QR_${Date.now()}_${index}`;
}

async function createMany(count) {
  const created = [];
  for (let i = 0; i < count; i++) {
    const qr_code = buildQrCode(i);
    await pool.execute('INSERT INTO qrcodes (qr_code) VALUES (?)', [qr_code]);
    created.push({ qr_code });
  }
  return created;
}

async function findAllWithDetails() {
  const [rows] = await pool.execute(SELECT_ALL_WITH_DETAILS);
  return rows;
}

/** Bendra QR kodo miesto atnaujinimo užklausa (anksčiau kartojosi 3 kartus). */
function setCity(qrId, cityId) {
  return pool.execute('UPDATE qrcodes SET city_id = ? WHERE qr_id = ?', [cityId, qrId]);
}

async function assignDevice(qrId, { deviceName, description, cityId }) {
  await setCity(qrId, cityId);
  await pool.execute(
    'INSERT INTO devices (device_name, description, qr_id, city_id) VALUES (?, ?, ?, ?)',
    [deviceName, description, qrId, cityId]
  );
}

async function updateDevice(qrId, { deviceName, description, cityId }) {
  await setCity(qrId, cityId);
  await pool.execute(
    'UPDATE devices SET device_name = ?, description = ?, city_id = ? WHERE qr_id = ?',
    [deviceName, description, cityId, qrId]
  );
}

async function changeCity(qrId, cityId) {
  await setCity(qrId, cityId);
  await pool.execute('UPDATE devices SET city_id = ? WHERE qr_id = ?', [cityId, qrId]);
}

/** Pirmiausia atsiejamas įrenginys (FK apribojimas), tada trinamas QR kodas. */
async function remove(qrId) {
  await pool.execute('UPDATE devices SET qr_id = NULL WHERE qr_id = ?', [qrId]);
  await pool.execute('DELETE FROM qrcodes WHERE qr_id = ?', [qrId]);
}

module.exports = {
  buildQrCode,
  createMany,
  findAllWithDetails,
  setCity,
  assignDevice,
  updateDevice,
  changeCity,
  remove,
};
