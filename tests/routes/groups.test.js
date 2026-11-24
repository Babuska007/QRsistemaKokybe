'use strict';

/**
 * Characterization tests for routes/groups.js.
 * The database pool is mocked, so only the HTTP behaviour and the SQL parameters are checked.
 * They must pass both before and after the refactoring.
 */

jest.mock('../../config/database', () => ({ execute: jest.fn() }));

const express = require('express');
const request = require('supertest');
const pool = require('../../config/database');
const groupsRouter = require('../../routes/groups');

const app = express();
app.use(express.json());
app.use('/groups', groupsRouter);

const duplicateError = () => Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' });

let errorSpy;

beforeEach(() => {
  pool.execute.mockReset();
  pool.execute.mockResolvedValue([[]]);
  errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
});

describe('POST /groups/:id/assign_qrcodes', () => {
  it('assigns the QR codes to the group in both tables', async () => {
    const res = await request(app).post('/groups/4/assign_qrcodes').send({ qr_ids: [10, 11, 12] });

    expect(res.status).toBe(200);
    expect(res.text).toBe('3 QR codes assigned to group');
    expect(pool.execute).toHaveBeenCalledTimes(2);

    const [qrSql, qrParams] = pool.execute.mock.calls[0];
    expect(qrSql).toContain('UPDATE qrcodes SET system_group_id = ?');
    expect(qrSql).toContain('WHERE qr_id IN (?,?,?)');
    expect(qrParams).toEqual(['4', 10, 11, 12]);

    const [deviceSql, deviceParams] = pool.execute.mock.calls[1];
    expect(deviceSql).toContain('UPDATE devices SET system_group_id = ?');
    expect(deviceSql).toContain('WHERE qr_id IN (?,?,?)');
    expect(deviceParams).toEqual(['4', 10, 11, 12]);
  });

  it.each([
    ['qr_ids is missing', {}],
    ['qr_ids is not an array', { qr_ids: '10' }],
    ['qr_ids is empty', { qr_ids: [] }],
  ])('responds with 400 when %s', async (_name, body) => {
    const res = await request(app).post('/groups/4/assign_qrcodes').send(body);

    expect(res.status).toBe(400);
    expect(res.text).toBe('Invalid qr_ids array');
    expect(pool.execute).not.toHaveBeenCalled();
  });

  it('responds with 500 when the update fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).post('/groups/4/assign_qrcodes').send({ qr_ids: [10] });

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error assigning QR codes to group');
  });
});

describe('POST /groups/:id/unassign_qrcodes', () => {
  it('unassigns only the QR codes that belong to the group, in both tables', async () => {
    const res = await request(app).post('/groups/4/unassign_qrcodes').send({ qr_ids: [10, 11] });

    expect(res.status).toBe(200);
    expect(res.text).toBe('2 QR codes unassigned from group');
    expect(pool.execute).toHaveBeenCalledTimes(2);

    const [qrSql, qrParams] = pool.execute.mock.calls[0];
    expect(qrSql).toContain('UPDATE qrcodes SET system_group_id = NULL');
    expect(qrSql).toContain('WHERE qr_id IN (?,?) AND system_group_id = ?');
    expect(qrParams).toEqual([10, 11, '4']);

    const [deviceSql, deviceParams] = pool.execute.mock.calls[1];
    expect(deviceSql).toContain('UPDATE devices SET system_group_id = NULL');
    expect(deviceSql).toContain('WHERE qr_id IN (?,?) AND system_group_id = ?');
    expect(deviceParams).toEqual([10, 11, '4']);
  });

  it.each([
    ['qr_ids is missing', {}],
    ['qr_ids is not an array', { qr_ids: 'abc' }],
    ['qr_ids is empty', { qr_ids: [] }],
  ])('responds with 400 when %s', async (_name, body) => {
    const res = await request(app).post('/groups/4/unassign_qrcodes').send(body);

    expect(res.status).toBe(400);
    expect(res.text).toBe('Invalid qr_ids array');
    expect(pool.execute).not.toHaveBeenCalled();
  });

  it('responds with 500 when the update fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).post('/groups/4/unassign_qrcodes').send({ qr_ids: [10] });

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error unassigning QR codes from group');
  });
});

describe('GET /groups', () => {
  it('returns all groups', async () => {
    const rows = [{ id: 1, group_name: 'A' }];
    pool.execute.mockResolvedValueOnce([rows]);

    const res = await request(app).get('/groups');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).not.toContain('WHERE sg.city_id = ?');
    expect(sql).toContain('GROUP BY sg.id ORDER BY c.name, sg.group_name');
    expect(params).toEqual([]);
  });

  it('filters by city when cityId is given', async () => {
    await request(app).get('/groups?cityId=3');

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('WHERE sg.city_id = ?');
    expect(params).toEqual(['3']);
  });

  it('responds with 500 when the query fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).get('/groups');

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error fetching system groups');
  });
});

describe('POST /groups', () => {
  it('creates a group and returns its id', async () => {
    pool.execute.mockResolvedValueOnce([{ insertId: 9 }]);

    const res = await request(app).post('/groups').send({ city_id: 2, group_name: 'North' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 9, message: 'System group created successfully' });
    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('INSERT INTO system_groups');
    expect(params).toEqual([2, 'North', null]);
  });

  it.each([
    ['city_id is missing', { group_name: 'North' }],
    ['group_name is missing', { city_id: 2 }],
  ])('responds with 400 when %s', async (_name, body) => {
    const res = await request(app).post('/groups').send(body);

    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing city_id or group_name');
    expect(pool.execute).not.toHaveBeenCalled();
  });

  it('responds with 400 when the group name already exists in the city', async () => {
    pool.execute.mockRejectedValueOnce(duplicateError());

    const res = await request(app).post('/groups').send({ city_id: 2, group_name: 'North' });

    expect(res.status).toBe(400);
    expect(res.text).toBe('Group with this name already exists in this city');
  });

  it('responds with 500 on other database errors', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).post('/groups').send({ city_id: 2, group_name: 'North' });

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error creating system group');
  });
});

describe('PUT /groups/:id', () => {
  it('updates the group', async () => {
    const res = await request(app).put('/groups/5').send({ group_name: 'South', description: 'Old town' });

    expect(res.status).toBe(200);
    expect(res.text).toBe('System group updated successfully');
    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('UPDATE system_groups SET group_name = ?, description = ?');
    expect(params).toEqual(['South', 'Old town', '5']);
  });

  it('stores a missing description as NULL', async () => {
    await request(app).put('/groups/5').send({ group_name: 'South' });

    expect(pool.execute.mock.calls[0][1]).toEqual(['South', null, '5']);
  });

  it('responds with 400 when group_name is missing', async () => {
    const res = await request(app).put('/groups/5').send({});

    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing group_name');
  });

  it('responds with 400 when the group name already exists in the city', async () => {
    pool.execute.mockRejectedValueOnce(duplicateError());

    const res = await request(app).put('/groups/5').send({ group_name: 'South' });

    expect(res.status).toBe(400);
    expect(res.text).toBe('Group with this name already exists in this city');
  });

  it('responds with 500 on other database errors', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).put('/groups/5').send({ group_name: 'South' });

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error updating system group');
  });
});

describe('DELETE /groups/:id', () => {
  it('detaches QR codes and devices, then deletes the group', async () => {
    const res = await request(app).delete('/groups/5');

    expect(res.status).toBe(200);
    expect(res.text).toBe('System group deleted successfully');
    expect(pool.execute.mock.calls).toEqual([
      ['UPDATE qrcodes SET system_group_id = NULL WHERE system_group_id = ?', ['5']],
      ['UPDATE devices SET system_group_id = NULL WHERE system_group_id = ?', ['5']],
      ['DELETE FROM system_groups WHERE id = ?', ['5']],
    ]);
  });

  it('responds with 500 when a query fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).delete('/groups/5');

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error deleting system group');
  });
});

describe('GET /groups/:id/qrcodes', () => {
  it('returns the QR codes of the group', async () => {
    const rows = [{ qr_id: 1, device_name: 'Fire extinguisher' }];
    pool.execute.mockResolvedValueOnce([rows]);

    const res = await request(app).get('/groups/5/qrcodes');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('WHERE q.system_group_id = ?');
    expect(params).toEqual(['5']);
  });

  it('responds with 500 when the query fails', async () => {
    pool.execute.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).get('/groups/5/qrcodes');

    expect(res.status).toBe(500);
    expect(res.text).toBe('Error fetching QR codes for group');
  });
});
