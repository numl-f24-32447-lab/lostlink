const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const controller = require('./sightings.controller');
const validate = require('../../middleware/validate');
const { authenticate, authorize, optionalAuth } = require('../../middleware/auth');
const {
  createSightingSchema, sightingStatusSchema, infoRequestSchema, respondSchema,
} = require('./sightings.validation');

const submitLimiter = rateLimit({ windowMs: 60 * 1000, limit: 10 });
const STAFF = ['case_officer', 'admin'];

router.post('/case/:ref', submitLimiter, optionalAuth, validate(createSightingSchema), controller.create);
router.get('/', authenticate, authorize('case_officer', 'admin', 'volunteer'), controller.list);
router.get('/:id', authenticate, controller.getOne);
router.patch('/:id/status', authenticate, authorize(...STAFF), validate(sightingStatusSchema), controller.changeStatus);
router.post('/:id/info-request', authenticate, authorize(...STAFF), validate(infoRequestSchema), controller.requestInfo);
router.post('/info-requests/:id/respond', authenticate, validate(respondSchema), controller.respond);

module.exports = router;