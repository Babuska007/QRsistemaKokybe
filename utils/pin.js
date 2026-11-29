/**
 * PIN kodo normalizavimas ir tikrinimas (viena vieta PIN taisyklei).
 */
const PIN_PATTERN = /^\d{4}$/;

/** PIN gali ateiti kaip skaičius arba su tarpais, paverčiama į švarią eilutę. */
const normalizePin = (pinCode) => String(pinCode).trim();

/** PIN turi būti lygiai 4 skaitmenys. */
const isValidPin = (pin) => PIN_PATTERN.test(pin);

module.exports = { normalizePin, isValidPin };
