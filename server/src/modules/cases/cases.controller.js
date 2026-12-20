const service = require('./cases.service');
const { sendSuccess } = require('../../utils/apiResponse');

async function create(req, res, next) {
  try {
    const data = await service.createCase(req.user, req.body, req.ip);
    sendSuccess(res, data, 'Case created as draft', 201);
  } catch (err) { next(err); }
}

async function getOne(req, res, next) {
  try {
    const data = await service.getCase(req.user, parseInt(req.params.id));
    sendSuccess(res, data);
  } catch (err) { next(err); }
}

module.exports = { create, getOne };