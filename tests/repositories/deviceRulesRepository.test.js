'use strict';

jest.mock('../../config/database', () => ({ execute: jest.fn() }));

const pool = require('../../config/database');
const repository = require('../../repositories/deviceRulesRepository');

const rule = {
  recurrenceType: 'weekly',
  dailyInterval: null,
  weeklyDays: 'Monday',
  monthlyDay: null,
  yearlyDate: null,
  startDate: '2026-01-01',
  endDate: null,
};
const ruleColumnValues = ['weekly', null, 'Monday', null, null, '2026-01-01', null];

beforeEach(() => {
  pool.execute.mockReset();
});

describe('deviceRulesRepository.findByDevice', () => {
  it('returns the rules of the device, newest first', async () => {
    const rows = [{ rule_id: 2 }, { rule_id: 1 }];
    pool.execute.mockResolvedValueOnce([rows]);

    await expect(repository.findByDevice('5')).resolves.toEqual(rows);

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('FROM device_rules');
    expect(sql).toContain('ORDER BY rule_id DESC');
    expect(params).toEqual(['5']);
  });
});

describe('deviceRulesRepository.update', () => {
  it('updates the rule of the device and returns the number of updated rows', async () => {
    pool.execute.mockResolvedValueOnce([{ affectedRows: 1 }]);

    await expect(repository.update('5', 3, rule)).resolves.toBe(1);

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('UPDATE device_rules');
    expect(sql).toContain('WHERE rule_id = ? AND device_id = ?');
    expect(params).toEqual([...ruleColumnValues, 3, '5']);
  });

  it('returns 0 when the rule does not belong to the device', async () => {
    pool.execute.mockResolvedValueOnce([{ affectedRows: 0 }]);

    await expect(repository.update('5', 3, rule)).resolves.toBe(0);
  });
});

describe('deviceRulesRepository.insert', () => {
  it('inserts the rule and returns its id', async () => {
    pool.execute.mockResolvedValueOnce([{ insertId: 42 }]);

    await expect(repository.insert('5', rule)).resolves.toBe(42);

    const [sql, params] = pool.execute.mock.calls[0];
    expect(sql).toContain('INSERT INTO device_rules');
    expect(params).toEqual(['5', ...ruleColumnValues]);
  });
});

describe('deviceRulesRepository.remove', () => {
  it('deletes the rule and returns the number of deleted rows', async () => {
    pool.execute.mockResolvedValueOnce([{ affectedRows: 1 }]);

    await expect(repository.remove('9')).resolves.toBe(1);

    expect(pool.execute).toHaveBeenCalledWith('DELETE FROM device_rules WHERE rule_id = ?', ['9']);
  });
});

describe('deviceRulesRepository error handling', () => {
  it('lets database errors reach the caller', async () => {
    pool.execute.mockRejectedValue(new Error('db down'));

    await expect(repository.findByDevice('5')).rejects.toThrow('db down');
    await expect(repository.update('5', 3, rule)).rejects.toThrow('db down');
    await expect(repository.insert('5', rule)).rejects.toThrow('db down');
    await expect(repository.remove('9')).rejects.toThrow('db down');
  });
});
