const { renderNoDevicePage, renderPinPage } = require('../../views/scanPage');

test('renderNoDevicePage įterpia QR kodą', () => {
  expect(renderNoDevicePage('QR_9')).toContain('<strong>QR_9</strong>');
});

test('renderPinPage įterpia įrenginio pavadinimą ir ID', () => {
  const html = renderPinPage({ id: 12, device_name: 'Siurblys' });
  expect(html).toContain('<h2>Įrenginys: Siurblys</h2>');
  expect(html).toContain('const deviceId = 12;');
  expect(html).toContain("fetch('/scan/confirm'");
});
