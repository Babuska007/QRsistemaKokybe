/**
 * Skenavimo (QR) puslapių HTML šablonai.
 * Perkelta iš routes/scans.js nekeičiant turinio: maršrutas atsako tik už HTTP,
 * o šis modulis tik už HTML generavimą (Separation of Concerns).
 */

/** 404 atsakymas, kai QR kodui nepriskirtas joks įrenginys. */
function renderNoDevicePage(qrCode) {
  return `
        Šiam QR kodui nepriskirtas joks įrenginys.<br>
        <strong>${qrCode}</strong>
      `;
}

/** PIN kodo įvedimo puslapis konkrečiam įrenginiui. */
function renderPinPage(device) {
  return `
<!DOCTYPE html>
<html lang="lt">
<head>
  <meta charset="UTF-8" />
  <title>QR patvirtinimas</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body { font-family: Arial; text-align: center; padding: 20px; }
    input {
      font-size: 24px; padding: 10px; width: 140px;
      text-align: center; letter-spacing: 6px;
    }
    button {
      margin-top: 12px; padding: 10px 20px; font-size: 16px;
    }
    #message { margin-top: 15px; font-weight: bold; min-height: 20px; }
    .success { color: #155724; }
    .error { color: #721c24; }
  </style>
</head>
<body>
  <h2>Įrenginys: ${device.device_name}</h2>
  <p>Įveskite savo 4 skaitmenų kodą:</p>

  <input id="pinInput" type="tel" inputmode="numeric" maxlength="4" />

  <br />
  <button onclick="submitCode()">Patvirtinti</button>

  <div id="message"></div>

  <script>
    const deviceId = ${device.id};

    async function submitCode() {
      const pin = document.getElementById('pinInput').value.trim();
      if (!/^\\d{4}$/.test(pin)) {
        showMessage("Kodas turi būti tik 4 skaitmenys", "error");
        return;
      }

      const res = await fetch('/scan/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: deviceId, pin_code: pin })
      });

      const data = await res.json();
      if (!data.success) {
        showMessage(data.message, "error");
      } else {
        showMessage(data.message, "success");
      }
    }

    function showMessage(text, type) {
      const el = document.getElementById('message');
      el.textContent = text;
      el.className = type;
    }

    document.getElementById('pinInput').focus();
  </script>
</body>
</html>
    `;
}

module.exports = { renderNoDevicePage, renderPinPage };
