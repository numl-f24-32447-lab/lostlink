const router = require('express').Router();
const service = require('./organizations.service');
const validate = require('../../middleware/validate');
const { authenticate, authorize } = require('../../middleware/auth');
const { sendSuccess } = require('../../utils/apiResponse');
const { createOrgSchema, orgDecisionSchema } = require('./organizations.validation');

const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

router.use(authenticate);

router.get('/', wrap(async (req, res) => {
  const { rows, meta } = await service.listOrgs(req.user, req.query);
  sendSuccess(res, rows, 'OK', 200, meta);
}));

router.get('/mine', wrap(async (req, res) => sendSuccess(res, await service.myOrg(req.user))));

router.post('/', authorize('org_partner'), validate(createOrgSchema), wrap(async (req, res) =>
  sendSuccess(res, await service.createOrg(req.user, req.body, req.ip), 'Organization submitted for verification', 201)));

router.patch('/:id/verification', authorize('admin'), validate(orgDecisionSchema), wrap(async (req, res) =>
  sendSuccess(res, await service.decideOrg(req.user.id, parseInt(req.params.id), req.body.decision, req.body.remarks, req.ip),
    'Organization ' + req.body.decision)));

module.exports = router;