const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const controller = require('./sightings.controller');
const validate = require('../../middleware/validate');
const { authenticate, authorize, optionalAuth, requireVerified } = require('../../middleware/auth');
const {
  createSightingSchema, sightingStatusSchema, infoRequestSchema, respondSchema,
} = require('./sightings.validation');

const submitLimiter = rateLimit({ windowMs: 60 * 1000, limit: 10 });
const STAFF = ['case_officer', 'admin'];

router.post('/case/:ref', submitLimiter, optionalAuth, validate(createSightingSchema), controller.create);
router.get('/', authenticate, requireVerified, authorize('case_officer', 'admin', 'volunteer'), controller.list);
router.get('/:id', authenticate, requireVerified, controller.getOne);
router.patch('/:id/status', authenticate, requireVerified, authorize(...STAFF), validate(sightingStatusSchema), controller.changeStatus);
router.post('/:id/info-request', authenticate, requireVerified, authorize(...STAFF), validate(infoRequestSchema), controller.requestInfo);
router.post('/info-requests/:id/respond', authenticate, requireVerified, validate(respondSchema), controller.respond);
router.delete('/:id', authenticate, requireVerified, authorize(...STAFF), controller.remove);

module.exports = router;