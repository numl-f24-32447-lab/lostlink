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

module.exports = { pending, decide };