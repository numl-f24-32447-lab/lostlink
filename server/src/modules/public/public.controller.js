const service = require('./public.service');
const { sendSuccess } = require('../../utils/apiResponse');
const QRCode = require('qrcode');
const { input } = require('../../config/runtime');

async function search(req, res, next) {
  try {
    const { rows, meta } = await service.searchPublic(req.query);
    sendSuccess(res, rows, 'OK', 200, meta);
  } catch (err) { next(err); }
}

async function getOne(req, res, next) {
  try {
    sendSuccess(res, await service.getPublicCase(req.params.ref));
  } catch (err) { next(err); }
}

// Returns a PNG QR code that opens the public case page
async function qr(req, res, next) {
  try {
    const c = await service.getPublicCase(req.params.ref); // 404 if the case is not public
    const url = `${input.clientUrl}/case/${c.reference_no}`;
    const png = await QRCode.toBuffer(url, { width: 300, margin: 2 });
    res.type('png').send(png);
  } catch (err) { next(err); }
}

module.exports = { search, getOne, qr };