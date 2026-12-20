const router = require('express').Router();
const controller = require('./users.controller');
const validate = require('../../middleware/validate');
const { authenticate, authorize } = require('../../middleware/auth');
const { decisionSchema, activeSchema, assignOrgSchema } = require('./users.validation');

router.use(authenticate, authorize('admin'));

router.get('/', controller.list);
router.get('/pending', controller.pending);
router.patch('/:id/verification', validate(decisionSchema), controller.decide);
router.patch('/:id/active', validate(activeSchema), controller.setActive);
router.patch('/:id/org', validate(assignOrgSchema), controller.assignOrg);
router.delete('/:id', controller.remove);

module.exports = router;