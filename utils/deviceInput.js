/**
 * Įrenginio priskyrimo / redagavimo įvesties tikrinimas ir normalizavimas.
 * Anksčiau tas pats tikrinimas ir `description || null` kartojosi
 * assign_device ir edit_device maršrutuose (DRY).
 */
const MISSING_DEVICE_NAME = 'Missing device_name';
const MISSING_CITY_ID = 'Missing city_id';

/** Grąžina klaidos tekstą arba null, jei įvestis teisinga. */
function validateDeviceInput({ device_name, city_id }) {
  if (!device_name) return MISSING_DEVICE_NAME;
  if (!city_id) return MISSING_CITY_ID;
  return null;
}

/** HTTP užklausos laukus paverčia repozitorijai skirtu objektu. */
function toDeviceData({ device_name, description, city_id }) {
  return { deviceName: device_name, description: description || null, cityId: city_id };
}

module.exports = { validateDeviceInput, toDeviceData, MISSING_DEVICE_NAME, MISSING_CITY_ID };
