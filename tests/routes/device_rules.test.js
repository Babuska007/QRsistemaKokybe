'use strict';

/**
 * Characterization tests for routes/device_rules.js.
 * The database pool is mocked, so only the HTTP behaviour and the SQL parameters are checked.
 * They must pass both before and after the refactoring.
 */

jest.mock('../../config/database', () => ({ execute: jest.fn() }));

const express = require('express');
const request = require('supertest');
const pool = require('../../config/database');
const deviceRulesRouter = require('../../routes/device_rules');

const app = express();
app.use(express.json());
app.use('/device_rules', deviceRulesRouter);

let errorSpy;

beforeEach(() => {
  pool.execute.mockReset();
  errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
});

describe('GET /device_rules/:deviceId', () => {
  it('returns the rules of the device', async () => {
    const rows = [{ rule_id: 2, device_id: 5, recurrence_type: 'daily' }];
    pool.execute.mockResolvedValueOnce([rows]);

    const res = await request(app).get('/device_rules/5');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('FROM device_rules');
    expect(sql).toContain('ORDER BY rule_id DESC');
    expect(params).toEqual(['5']);
  });

  it('responds with 500 when the query fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).get('/device_rules/5');

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error fetching device rules');
  });
});

describe('POST /device_rules/:deviceId (update existing rule)', () => {
  const body = {
    rule_id: 3,
    recurrence_type: 'weekly',
    daily_interval: '',
    weekly_days: 'Monday',
    monthly_day: 0,
    yearly_date: '',
    start_date: '2026-01-01',
    end_date: '',
  };

  it('updates the rule and turns empty values into NULL', async () => {
    pool.execute.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const res = await request(app).post('/device_rules/5').send(body);

    expect(res.status).toBe(200);
    expect(res.text).toBe('Rules updated successfully');
    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('UPDATE device_rules');
    expect(sql).toContain('WHERE rule_id = ? AND device_id = ?');
    expect(params).toEqual(['weekly', null, 'Monday', null, null, '2026-01-01', null, 3, '5']);
  });

  it('responds with 404 when the rule does not belong to the device', async () => {
    pool.execute.mockResolvedValueOnce([{ affectedRows: 0 }]);

    const res = await request(app).post('/device_rules/5').send(body);

    expect(res.status).toBe(404);
    expect(res.text).toBe('Rule not found for this device');
  });

  it('responds with 500 when the update fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).post('/device_rules/5').send(body);

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error saving device rules');
  });
});

describe('POST /device_rules/:deviceId (create new rule)', () => {
  const body = {
    recurrence_type: 'daily',
    daily_interval: 2,
    start_date: '2026-01-01',
  };

  it('inserts the rule and returns its id', async () => {
    pool.execute.mockResolvedValueOnce([{ insertId: 42 }]);

    const res = await request(app).post('/device_rules/5').send(body);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Rules saved successfully', rule_id: 42 });
    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('INSERT INTO device_rules');
    expect(params).toEqual(['5', 'daily', 2, null, null, null, '2026-01-01', null]);
  });

  it('keeps provided optional values', async () => {
    pool.execute.mockResolvedValueOnce([{ insertId: 43 }]);

    await request(app)
      .post('/device_rules/5')
      .send({
        recurrence_type: 'yearly',
        yearly_date: '03-08',
        start_date: '2026-01-01',
        end_date: '2030-01-01',
      });

    expect(pool.execute.mock.calls[0][1]).toEqual(['5', 'yearly', null, null, null, '03-08', '2026-01-01', '2030-01-01']);
  });

  it('responds with 500 when the insert fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).post('/device_rules/5').send(body);

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error saving device rules');
  });
});

describe('DELETE /device_rules/rule/:ruleId', () => {
  it('deletes the rule', async () => {
    pool.execute.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const res = await request(app).delete('/device_rules/rule/9');

    expect(res.status).toBe(200);
    expect(res.text).toBe('Rule deleted');
    expect(pool.execute).toHaveBeenCalledWith('DELETE FROM device_rules WHERE rule_id = ?', ['9']);
  });

  it('responds with 404 when the rule does not exist', async () => {
    pool.execute.mockResolvedValueOnce([{ affectedRows: 0 }]);

    const res = await request(app).delete('/device_rules/rule/9');

    expect(res.status).toBe(404);
    expect(res.text).toBe('Rule not found');
  });

  it('responds with 500 when the delete fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).delete('/device_rules/rule/9');

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error deleting rule');
  });
});
