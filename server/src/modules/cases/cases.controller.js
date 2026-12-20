const service = require('./cases.service');
const { sendSuccess } = require('../../utils/apiResponse');

async function create(req, res, next) {
  try {
    sendSuccess(res, await service.createCase(req.user, req.body, req.ip), 'Case created as draft', 201);
  } catch (err) { next(err); }
}

async function getOne(req, res, next) {
  try {
    sendSuccess(res, await service.getCase(req.user, parseInt(req.params.id)));
  } catch (err) { next(err); }
}

async function list(req, res, next) {
  try {
    const { rows, meta } = await service.listCases(req.user, req.query);
    sendSuccess(res, rows, 'OK', 200, meta);
  } catch (err) { next(err); }
}

async function changeStatus(req, res, next) {
  try {
    const data = await service.changeStatus(
      req.user, parseInt(req.params.id), req.body.status, req.body.remarks, req.ip);
    sendSuccess(res, data, 'Status updated');
  } catch (err) { next(err); }
}

async function timeline(req, res, next) {
  try {
    sendSuccess(res, await service.getTimeline(req.user, parseInt(req.params.id)));
  } catch (err) { next(err); }
}

async function duplicates(req, res, next) {
  try {
    sendSuccess(res, await service.findDuplicates(req.user, parseInt(req.params.id)));
  } catch (err) { next(err); }
}

async function watch(req, res, next) {
  try { sendSuccess(res, await service.watchCase(req.user, parseInt(req.params.id))); }
  catch (err) { next(err); }
}

async function unwatch(req, res, next) {
  try { sendSuccess(res, await service.unwatchCase(req.user, parseInt(req.params.id))); }
  catch (err) { next(err); }
}

module.exports = { create, getOne, list, changeStatus, timeline, duplicates, watch, unwatch };