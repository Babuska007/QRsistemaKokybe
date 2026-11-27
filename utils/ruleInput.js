/**
 * Converts the request body of a device rule into the shape used by the repository.
 * Optional fields that are empty (undefined, '', 0) are stored as NULL.
 */
function normalizeRuleInput(body) {
  return {
    recurrenceType: body.recurrence_type,
    dailyInterval: body.daily_interval || null,
    weeklyDays: body.weekly_days || null,
    monthlyDay: body.monthly_day || null,
    yearlyDate: body.yearly_date || null,
    startDate: body.start_date,
    endDate: body.end_date || null
  };
}

module.exports = { normalizeRuleInput };
