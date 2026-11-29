const express = require('express');
const router = express.Router();
const scans = require('../repositories/scansRepository');
const { runOrRespond, textError, jsonError } = require('../utils/routeHandler');
const { normalizePin, isValidPin } = require('../utils/pin');
const { renderNoDevicePage, renderPinPage } = require('../views/scanPage');

const MESSAGES = {
  missingQrId: 'Klaida: trūksta qrId parametro',
  qrNotFound: 'QR kodas nerastas arba negaliojantis.',
  notScheduledToday: 'Šiandien šiam įrenginiui skenavimas nesuplanuotas.',
  qrProcessingError: 'Klaida apdorojant QR',
  missingData: 'Trūksta duomenų',
  invalidPin: 'Kodas turi būti 4 skaitmenys',
  unknownPin: 'Toks kodas neegzistuoja',
  confirmError: 'Klaida tvirtinant skenavimą',
};

const fullName = (user) => `${user.first_name} ${user.last_name}`;

const sendFailure = (res, message) => res.status(400).json({ success: false, message });

const sendSuccess = (res, message) => res.json({ success: true, message });

// QR scan endpoint - shows PIN entry page
router.get('/', async (req, res) => {
  const qrCode = req.query.qrId;
  if (!qrCode) return res.status(400).send(MESSAGES.missingQrId);

  await runOrRespond(res, textError(MESSAGES.qrProcessingError), async () => {
    const qr = await scans.findQrByCode(qrCode);
    if (!qr) return res.status(404).send(MESSAGES.qrNotFound);

    const device = await scans.findDeviceByQrId(qr.qr_id);
    if (!device) return res.status(404).send(renderNoDevicePage(qr.qr_code));

    const todayScan = await scans.findTodayScan(device.id);
    if (!todayScan) return res.status(403).send(MESSAGES.notScheduledToday);

    res.send(renderPinPage(device));
  });
});

// Confirm scan with PIN
router.post('/confirm', async (req, res) => {
  const { device_id, pin_code } = req.body;
  if (!device_id || !pin_code) return sendFailure(res, MESSAGES.missingData);

  const pin = normalizePin(pin_code);
  if (!isValidPin(pin)) return sendFailure(res, MESSAGES.invalidPin);

  await runOrRespond(res, jsonError(MESSAGES.confirmError), async () => {
    const user = await scans.findActiveUserByPin(pin);
    if (!user) return sendFailure(res, MESSAGES.unknownPin);

    const scan = await scans.findTodayScan(device_id);
    if (!scan) return sendFailure(res, MESSAGES.notScheduledToday);

    if (scan.is_scanned) {
      return sendSuccess(res, `Šis įrenginys jau nuskenuotas šiandien. Ačiū, ${fullName(user)}!`);
    }

    await scans.markScanned(scan.scan_id, user.id);
    sendSuccess(res, `Patvirtinta. Ačiū, ${fullName(user)}!`);
  });
});

module.exports = router;
