const { validateDeviceInput, toDeviceData } = require('../../utils/deviceInput');

describe('validateDeviceInput', () => {
  test('pirmiausia tikrina device_name', () => {
    expect(validateDeviceInput({})).toBe('Missing device_name');
  });
  test('tada tikrina city_id', () => {
    expect(validateDeviceInput({ device_name: 'A' })).toBe('Missing city_id');
  });
  test('teisinga įvestis -> null', () => {
    expect(validateDeviceInput({ device_name: 'A', city_id: 1 })).toBeNull();
  });
});

describe('toDeviceData', () => {
  test('tuščią aprašymą paverčia null', () => {
    expect(toDeviceData({ device_name: 'A', description: '', city_id: 1 })).toEqual({
      deviceName: 'A', description: null, cityId: 1,
    });
  });
  test('netuščią aprašymą palieka', () => {
    expect(toDeviceData({ device_name: 'A', description: 'x', city_id: 1 }).description).toBe('x');
  });
});
