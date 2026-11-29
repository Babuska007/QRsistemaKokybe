const { runOrRespond, textError, jsonError } = require('../../utils/routeHandler');

function fakeRes() {
  const res = {};
  res.status = jest.fn(() => res);
  res.send = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}

afterEach(() => jest.restoreAllMocks());

test('sėkmės atveju klaidos atsakiklis nekviečiamas', async () => {
  const respond = jest.fn();
  await runOrRespond(fakeRes(), respond, async () => {});
  expect(respond).not.toHaveBeenCalled();
});

test('klaidos atveju ją užregistruoja ir kviečia atsakiklį', async () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  const res = fakeRes();
  const respond = jest.fn();
  await runOrRespond(res, respond, async () => { throw new Error('x'); });
  expect(spy).toHaveBeenCalled();
  expect(respond).toHaveBeenCalledWith(res);
});

test('textError grąžina 500 su tekstu', () => {
  const res = fakeRes();
  textError('Klaida')(res);
  expect(res.status).toHaveBeenCalledWith(500);
  expect(res.send).toHaveBeenCalledWith('Klaida');
});

test('jsonError grąžina 500 su JSON', () => {
  const res = fakeRes();
  jsonError('Klaida')(res);
  expect(res.status).toHaveBeenCalledWith(500);
  expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Klaida' });
});
