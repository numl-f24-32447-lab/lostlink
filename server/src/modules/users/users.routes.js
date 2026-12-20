const router = require('express').Router();
const controller = require('./users.controller');
const validate = require('../../middleware/validate');
const { authenticate, authorize } = require('../../middleware/auth');
const { decisionSchema } = require('./users.validation');

router.use(authenticate, authorize('admin'));

router.get('/pending', controller.pending);
router.patch('/:id/verification', validate(decisionSchema), controller.decide);

module.exports = router;