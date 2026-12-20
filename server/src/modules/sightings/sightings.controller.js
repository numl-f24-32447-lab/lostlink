const service = require('./sightings.service');
const { sendSuccess } = require('../../utils/apiResponse');

async function create(req, res, next) {
  try {
    const data = await service.createSighting(req.params.ref, req.user || null, req.body, req.ip);
    sendSuccess(res, data, 'Sighting submitted. Thank you.', 201);
  } catch (err) { next(err); }
}

async function list(req, res, next) {
  try {
    const { rows, meta } = await service.listSightings(req.user, req.query);
    sendSuccess(res, rows, 'OK', 200, meta);
  } catch (err) { next(err); }
}

async function getOne(req, res, next) {
  try { sendSuccess(res, await service.getSighting(req.user, parseInt(req.params.id))); }
  catch (err) { next(err); }
}

async function changeStatus(req, res, next) {
  try {
    const data = await service.changeStatus(
      req.user, parseInt(req.params.id), req.body.status, req.body.remarks, req.ip);
    sendSuccess(res, data, 'Sighting status updated');
  } catch (err) { next(err); }
}

async function requestInfo(req, res, next) {
  try {
    const data = await service.requestInfo(req.user, parseInt(req.params.id), req.body.message, req.ip);
    sendSuccess(res, data, 'Information requested', 201);
  } catch (err) { next(err); }
}

async function respond(req, res, next) {
  try {
    const data = await service.respondToInfoRequest(
      req.user, parseInt(req.params.id), req.body.response, req.ip);
    sendSuccess(res, data, 'Response sent');
  } catch (err) { next(err); }
}

async function remove(req, res, next) {
  try { sendSuccess(res, await service.removeSighting(req.user, parseInt(req.params.id), req.ip), 'Sighting archived'); }
  catch (err) { next(err); }
}


module.exports = { create, list, getOne, changeStatus, requestInfo, respond, remove };