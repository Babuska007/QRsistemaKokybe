const pool = require('../config/database');

// Tables whose rows carry a system_group_id and must always be updated together.
const GROUPED_TABLES = ['qrcodes', 'devices'];

const GROUPS_SELECT = `
      SELECT 
        sg.id,
        sg.city_id,
        sg.group_name,
        sg.description,
        sg.created_at,
        c.name AS city_name,
        c.code AS city_code,
        COUNT(DISTINCT q.qr_id) AS qr_count,
        COUNT(DISTINCT d.id) AS device_count
      FROM system_groups sg
      LEFT JOIN cities c ON sg.city_id = c.id
      LEFT JOIN qrcodes q ON q.system_group_id = sg.id
      LEFT JOIN devices d ON d.system_group_id = sg.id
    `;

const placeholdersFor = (values) => values.map(() => '?').join(',');

// Runs one query per grouped table, one after another.
async function forEachGroupedTable(buildQuery) {
  for (const table of GROUPED_TABLES) {
    const { sql, params } = buildQuery(table);
    await pool.execute(sql, params);
  }
}

async function findAll(cityId) {
  let sql = GROUPS_SELECT;
  const params = [];
  if (cityId) {
    sql += ' WHERE sg.city_id = ?';
    params.push(cityId);
  }
  sql += ' GROUP BY sg.id ORDER BY c.name, sg.group_name';

  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function create(cityId, groupName, description) {
  const [result] = await pool.execute(
    'INSERT INTO system_groups (city_id, group_name, description) VALUES (?, ?, ?)',
    [cityId, groupName, description || null]
  );
  return result.insertId;
}

async function update(id, groupName, description) {
  await pool.execute(
    'UPDATE system_groups SET group_name = ?, description = ? WHERE id = ?',
    [groupName, description || null, id]
  );
}

async function remove(id) {
  await forEachGroupedTable((table) => ({
    sql: `UPDATE ${table} SET system_group_id = NULL WHERE system_group_id = ?`,
    params: [id],
  }));
  await pool.execute('DELETE FROM system_groups WHERE id = ?', [id]);
}

async function assignQrCodes(groupId, qrIds) {
  const placeholders = placeholdersFor(qrIds);
  await forEachGroupedTable((table) => ({
    sql: `UPDATE ${table} SET system_group_id = ? WHERE qr_id IN (${placeholders})`,
    params: [groupId, ...qrIds],
  }));
}

async function unassignQrCodes(groupId, qrIds) {
  const placeholders = placeholdersFor(qrIds);
  await forEachGroupedTable((table) => ({
    sql: `UPDATE ${table} SET system_group_id = NULL WHERE qr_id IN (${placeholders}) AND system_group_id = ?`,
    params: [...qrIds, groupId],
  }));
}

async function findQrCodes(groupId) {
  const [rows] = await pool.execute(`
      SELECT 
        q.qr_id,
        q.qr_code,
        q.qr_image,
        q.city_id,
        q.system_group_id,
        d.id AS device_id,
        d.device_name
      FROM qrcodes q
      LEFT JOIN devices d ON d.qr_id = q.qr_id
      WHERE q.system_group_id = ?
      ORDER BY q.qr_id ASC
    `, [groupId]);
  return rows;
}

module.exports = { findAll, create, update, remove, assignQrCodes, unassignQrCodes, findQrCodes };
