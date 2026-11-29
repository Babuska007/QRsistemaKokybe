/**
 * Skenavimų duomenų prieiga (Repository / Pure Fabrication).
 * Kiekviena funkcija grąžina vieną įrašą arba undefined, todėl maršrute
 * nebereikia tikrinti `rows.length === 0` ir imti `rows[0]`.
 */
const pool = require('../config/database');

const TODAY_SCAN_SQL =
  'SELECT scan_id, is_scanned FROM scans WHERE device_id = ? AND DATE(scan_timestamp) = CURDATE() LIMIT 1';

async function findOne(sql, params) {
  const [rows] = await pool.execute(sql, params);
  return rows[0];
}

const findQrByCode = (qrCode) => findOne('SELECT * FROM qrcodes WHERE qr_code = ?', [qrCode]);

const findDeviceByQrId = (qrId) => findOne('SELECT * FROM devices WHERE qr_id = ?', [qrId]);

/** Šiandienos skenavimo užduotis (anksčiau ta pati užklausa buvo dviejuose maršrutuose). */
const findTodayScan = (deviceId) => findOne(TODAY_SCAN_SQL, [deviceId]);

const findActiveUserByPin = (pin) =>
  findOne('SELECT id, first_name, last_name FROM users WHERE pin_code = ? AND is_active = 1', [pin]);

function markScanned(scanId, userId) {
  return pool.execute(
    'UPDATE scans SET is_scanned = 1, scan_timestamp = NOW(), user_id = ? WHERE scan_id = ?',
    [userId, scanId]
  );
}

module.exports = {
  findQrByCode,
  findDeviceByQrId,
  findTodayScan,
  findActiveUserByPin,
  markScanned,
};
