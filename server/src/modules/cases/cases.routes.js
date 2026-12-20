const router = require('express').Router();
const controller = require('./cases.controller');
const validate = require('../../middleware/validate');
const { authenticate, authorize } = require('../../middleware/auth');
const { createCaseSchema } = require('./cases.validation');

router.use(authenticate);

router.post('/', authorize('family_reporter', 'org_partner'), validate(createCaseSchema), controller.create);
router.get('/:id', controller.getOne);

module.exports = router;