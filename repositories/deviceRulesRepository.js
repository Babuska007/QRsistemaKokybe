const pool = require('../config/database');

// Column values in the order used by both UPDATE and INSERT statements.
function ruleValues(rule) {
  return [
    rule.recurrenceType,
    rule.dailyInterval,
    rule.weeklyDays,
    rule.monthlyDay,
    rule.yearlyDate,
    rule.startDate,
    rule.endDate
  ];
}

async function findByDevice(deviceId) {
  const [rows] = await pool.execute(
    `SELECT 
         rule_id,
         device_id,
         recurrence_type,
         daily_interval,
         weekly_days,
         monthly_day,
         yearly_date,
         DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
         DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
         created_at
       FROM device_rules
       WHERE device_id = ?
       ORDER BY rule_id DESC`,
    [deviceId]
  );
  return rows;
}

// Returns the number of updated rows (0 when the rule does not belong to the device).
async function update(deviceId, ruleId, rule) {
  const [result] = await pool.execute(
    `UPDATE device_rules
         SET recurrence_type = ?,
             daily_interval = ?,
             weekly_days = ?,
             monthly_day = ?,
             yearly_date = ?,
             start_date = ?,
             end_date = ?
         WHERE rule_id = ? AND device_id = ?`,
    [...ruleValues(rule), ruleId, deviceId]
  );
  return result.affectedRows;
}

// Returns the id of the created rule.
async function insert(deviceId, rule) {
  const [result] = await pool.execute(
    `INSERT INTO device_rules
       (device_id, recurrence_type, daily_interval, weekly_days, monthly_day, yearly_date, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [deviceId, ...ruleValues(rule)]
  );
  return result.insertId;
}

// Returns the number of deleted rows.
async function remove(ruleId) {
  const [result] = await pool.execute(
    "DELETE FROM device_rules WHERE rule_id = ?",
    [ruleId]
  );
  return result.affectedRows;
}

module.exports = { findByDevice, update, insert, remove };
