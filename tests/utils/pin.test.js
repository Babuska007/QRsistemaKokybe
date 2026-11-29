const { normalizePin, isValidPin } = require('../../utils/pin');

test('normalizePin skaičių ir tarpus paverčia švaria eilute', () => {
  expect(normalizePin(1234)).toBe('1234');
  expect(normalizePin(' 0007 ')).toBe('0007');
});

test.each([
  ['1234', true],
  ['0000', true],
  ['123', false],
  ['12345', false],
  ['12a4', false],
  ['', false],
])('isValidPin(%p) -> %p', (pin, expected) => {
  expect(isValidPin(pin)).toBe(expected);
});
