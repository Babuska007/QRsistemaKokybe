const express = require('express');
const router = express.Router();
const qrcodes = require('../repositories/qrcodesRepository');
const { runOrRespond, textError } = require('../utils/routeHandler');
const { validateDeviceInput, toDeviceData, MISSING_CITY_ID } = require('../utils/deviceInput');

const SUPERADMIN_ONLY_MESSAGE = 'Tik superadmin gali trinti QR kodus';

const isInvalidCount = (count) => !count || count <= 0;

const isSuperadmin = (session) =>
  Boolean(session && session.user) && session.user.role === 'superadmin';

// Bulk create QR codes
router.post('/bulk', async (req, res) => {
  const { count } = req.body;
  if (isInvalidCount(count)) return res.status(400).send('Invalid count');

  await runOrRespond(res, textError('Error creating QR codes'), async () => {
    const created = await qrcodes.createMany(count);
    res.status(201).json({ message: `${count} QR codes created`, created });
  });
});

// Get all QR codes
router.get('/', async (req, res) => {
  await runOrRespond(res, textError('Error fetching QR codes'), async () => {
    res.json(await qrcodes.findAllWithDetails());
  });
});

// Assign device to QR code
router.post('/:qrId/assign_device', async (req, res) => {
  const error = validateDeviceInput(req.body);
  if (error) return res.status(400).send(error);

  await runOrRespond(res, textError('Error mapping device to QR code'), async () => {
    await qrcodes.assignDevice(req.params.qrId, toDeviceData(req.body));
    res.send(`Device "${req.body.device_name}" mapped to QR code successfully`);
  });
});

// Change city for a QR code
router.post('/:qrId/change_city', async (req, res) => {
  const { city_id } = req.body;
  if (!city_id) return res.status(400).send(MISSING_CITY_ID);

  await runOrRespond(res, textError('Error updating city'), async () => {
    await qrcodes.changeCity(req.params.qrId, city_id);
    res.send('City updated successfully');
  });
});

// Edit assigned device
router.post('/:qrId/edit_device', async (req, res) => {
  const error = validateDeviceInput(req.body);
  if (error) return res.status(400).send(error);

  await runOrRespond(res, textError('Error updating device'), async () => {
    await qrcodes.updateDevice(req.params.qrId, toDeviceData(req.body));
    res.send('Device updated successfully');
  });
});

// DELETE QR code — superadmin only
router.delete('/:qrId', async (req, res) => {
  if (!isSuperadmin(req.session)) return res.status(403).send(SUPERADMIN_ONLY_MESSAGE);

  await runOrRespond(res, textError('Klaida trinant QR kodą'), async () => {
    await qrcodes.remove(req.params.qrId);
    res.send('QR kodas ištrintas');
  });
});

module.exports = router;
