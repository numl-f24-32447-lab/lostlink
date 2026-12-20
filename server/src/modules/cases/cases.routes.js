const router = require('express').Router();
const controller = require('./cases.controller');
const validate = require('../../middleware/validate');
const { authenticate, authorize } = require('../../middleware/auth');
const { createCaseSchema, statusSchema } = require('./cases.validation');

router.use(authenticate);

router.get('/', controller.list);
router.post('/', authorize('family_reporter', 'org_partner'), validate(createCaseSchema), controller.create);
router.get('/:id', controller.getOne);
router.get('/:id/timeline', controller.timeline);
router.get('/:id/duplicates', authorize('case_officer', 'admin'), controller.duplicates);
router.post('/:id/watch', controller.watch);
router.delete('/:id/watch', controller.unwatch);
router.patch('/:id/status', validate(statusSchema), controller.changeStatus);

module.exports = router;