'use strict';

const { normalizeRuleInput } = require('../../utils/ruleInput');

describe('normalizeRuleInput', () => {
  it('maps request fields to the names used by the repository', () => {
    const rule = normalizeRuleInput({
      recurrence_type: 'weekly',
      daily_interval: 2,
      weekly_days: 'Monday',
      monthly_day: 15,
      yearly_date: '03-08',
      start_date: '2026-01-01',
      end_date: '2030-01-01',
    });

    expect(rule).toEqual({
      recurrenceType: 'weekly',
      dailyInterval: 2,
      weeklyDays: 'Monday',
      monthlyDay: 15,
      yearlyDate: '03-08',
      startDate: '2026-01-01',
      endDate: '2030-01-01',
    });
  });

  it.each([[undefined], [''], [0], [null]])('stores the empty optional value %p as null', (empty) => {
    const rule = normalizeRuleInput({
      recurrence_type: 'daily',
      daily_interval: empty,
      weekly_days: empty,
      monthly_day: empty,
      yearly_date: empty,
      start_date: '2026-01-01',
      end_date: empty,
    });

    expect(rule.dailyInterval).toBeNull();
    expect(rule.weeklyDays).toBeNull();
    expect(rule.monthlyDay).toBeNull();
    expect(rule.yearlyDate).toBeNull();
    expect(rule.endDate).toBeNull();
  });

  it('passes recurrence_type and start_date through unchanged', () => {
    const rule = normalizeRuleInput({ recurrence_type: 'daily', start_date: '2026-01-01' });

    expect(rule.recurrenceType).toBe('daily');
    expect(rule.startDate).toBe('2026-01-01');
  });
});
