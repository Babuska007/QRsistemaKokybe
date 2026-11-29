'use strict';

jest.mock('../../config/database', () => ({ execute: jest.fn() }));

const pool = require('../../config/database');
const repository = require('../../repositories/groupsRepository');

beforeEach(() => {
  pool.execute.mockReset();
  pool.execute.mockResolvedValue([[]]);
});

describe('groupsRepository.findAll', () => {
  it('returns all groups without a city filter', async () => {
    const rows = [{ id: 1 }];
    pool.execute.mockResolvedValueOnce([rows]);

    await expect(repository.findAll(undefined)).resolves.toEqual(rows);

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).not.toContain('WHERE sg.city_id = ?');
    expect(params).toEqual([]);
  });

  it('filters by city when cityId is given', async () => {
    await repository.findAll('3');

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('WHERE sg.city_id = ?');
    expect(params).toEqual(['3']);
  });
});

describe('groupsRepository.create', () => {
  it('inserts the group and returns its id', async () => {
    pool.execute.mockResolvedValueOnce([{ insertId: 9 }]);

    await expect(repository.create(2, 'North', undefined)).resolves.toBe(9);

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('INSERT INTO system_groups');
    expect(params).toEqual([2, 'North', null]);
  });
});

describe('groupsRepository.update', () => {
  it('stores an empty description as NULL', async () => {
    await repository.update('5', 'South', '');

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('UPDATE system_groups SET group_name = ?, description = ?');
    expect(params).toEqual(['South', null, '5']);
  });
});

describe('groupsRepository.remove', () => {
  it('detaches QR codes and devices first, then deletes the group', async () => {
    await repository.remove('5');

    expect(pool.execute.mock.calls).toEqual([
      ['UPDATE qrcodes SET system_group_id = NULL WHERE system_group_id = ?', ['5']],
      ['UPDATE devices SET system_group_id = NULL WHERE system_group_id = ?', ['5']],
      ['DELETE FROM system_groups WHERE id = ?', ['5']],
    ]);
  });
});

describe('groupsRepository.assignQrCodes', () => {
  it('updates the qrcodes and devices tables with the same group', async () => {
    await repository.assignQrCodes('4', [10, 11]);

    expect(pool.execute.mock.calls).toEqual([
      ['UPDATE qrcodes SET system_group_id = ? WHERE qr_id IN (?,?)', ['4', 10, 11]],
      ['UPDATE devices SET system_group_id = ? WHERE qr_id IN (?,?)', ['4', 10, 11]],
    ]);
  });
});

describe('groupsRepository.unassignQrCodes', () => {
  it('clears the group only for QR codes that belong to it, in both tables', async () => {
    await repository.unassignQrCodes('4', [10]);

    expect(pool.execute.mock.calls).toEqual([
      ['UPDATE qrcodes SET system_group_id = NULL WHERE qr_id IN (?) AND system_group_id = ?', [10, '4']],
      ['UPDATE devices SET system_group_id = NULL WHERE qr_id IN (?) AND system_group_id = ?', [10, '4']],
    ]);
  });
});

describe('groupsRepository.findQrCodes', () => {
  it('returns the QR codes of the group', async () => {
    const rows = [{ qr_id: 1 }];
    pool.execute.mockResolvedValueOnce([rows]);

    await expect(repository.findQrCodes('5')).resolves.toEqual(rows);

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('WHERE q.system_group_id = ?');
    expect(params).toEqual(['5']);
  });
});
