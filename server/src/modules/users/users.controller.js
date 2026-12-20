const service = require('./users.service');
const { sendSuccess } = require('../../utils/apiResponse');

async function pending(req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const { rows, meta } = await service.listPending(page, limit);
    sendSuccess(res, rows, 'OK', 200, meta);
  } catch (err) { next(err); }
}

async function decide(req, res, next) {
  try {
    const data = await service.decide(
      req.user.id, parseInt(req.params.id), req.body.decision, req.body.remarks, req.ip
    );
    sendSuccess(res, data, 'Verification ' + req.body.decision);
  } catch (err) { next(err); }
}


const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };
const idOf = (req) => parseInt(req.params.id);

const list = wrap(async (req, res) => {
  const { rows, meta } = await service.listUsers(req.query);
  sendSuccess(res, rows, 'OK', 200, meta);
});
const setActive = wrap(async (req, res) =>
  sendSuccess(res, await service.setActive(req.user.id, idOf(req), req.body.is_active, req.ip), 'User updated'));
const remove = wrap(async (req, res) =>
  sendSuccess(res, await service.softDeleteUser(req.user.id, idOf(req), req.ip), 'User archived'));
const assignOrg = wrap(async (req, res) =>
  sendSuccess(res, await service.assignOrg(req.user.id, idOf(req), req.body.org_id, req.ip), 'Organization assigned'));


module.exports = { pending, decide, list, setActive, remove, assignOrg };