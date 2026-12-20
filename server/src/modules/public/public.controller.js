const service = require('./public.service');
const { sendSuccess } = require('../../utils/apiResponse');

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

module.exports = { search, getOne };