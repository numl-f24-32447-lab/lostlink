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

async function watchByRef(req, res, next) {
  try { sendSuccess(res, await service.watchByRef(req.user, req.params.ref)); }
  catch (err) { next(err); }
}

async function unwatch(req, res, next) {
  try { sendSuccess(res, await service.unwatchCase(req.user, parseInt(req.params.id))); }
  catch (err) { next(err); }
}

const wrap = (fn) => async (req, res, next) => {
  try { await fn(req, res); } catch (err) { next(err); }
};
const idOf = (req) => parseInt(req.params.id);

const addPhoto = wrap(async (req, res) => sendSuccess(res, await service.addPhoto(req.user, idOf(req), req.file), 'Photo uploaded', 201));
const listPhotos = wrap(async (req, res) => sendSuccess(res, await service.listPhotos(req.user, idOf(req))));
const addNote = wrap(async (req, res) => sendSuccess(res, await service.addNote(req.user, idOf(req), req.body.note, req.ip), 'Note added', 201));
const listNotes = wrap(async (req, res) => sendSuccess(res, await service.listNotes(req.user, idOf(req))));
const addUpdate = wrap(async (req, res) => sendSuccess(res, await service.addUpdate(req.user, idOf(req), req.body.message, req.ip), 'Update posted', 201));
const listUpdates = wrap(async (req, res) => sendSuccess(res, await service.listUpdates(req.user, idOf(req))));

const update = wrap(async (req, res) => sendSuccess(res, await service.updateCase(req.user, idOf(req), req.body, req.ip), 'Case updated'));
const remove = wrap(async (req, res) => sendSuccess(res, await service.archiveCase(req.user, idOf(req), req.ip), 'Case archived'));

module.exports = { create, getOne, list, changeStatus, timeline, duplicates, watch, watchByRef, unwatch, addPhoto, listPhotos, addNote, listNotes, addUpdate, listUpdates, update, remove };