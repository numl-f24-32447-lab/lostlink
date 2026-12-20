const router = require('express').Router();
const controller = require('./cases.controller');
const validate = require('../../middleware/validate');
const { authenticate, authorize } = require('../../middleware/auth');
const { createCaseSchema, statusSchema } = require('./cases.validation');
const { imageUpload } = require('../../config/upload');
const { noteSchema, updateSchema } = require('./cases.validation');


router.use(authenticate);

router.get('/', controller.list);
router.post('/', authorize('family_reporter', 'org_partner'), validate(createCaseSchema), controller.create);
router.get('/:id', controller.getOne);
router.get('/:id/timeline', controller.timeline);
router.get('/:id/duplicates', authorize('case_officer', 'admin'), controller.duplicates);
router.post('/:id/watch', controller.watch);
router.delete('/:id/watch', controller.unwatch);
router.post('/:id/photos', imageUpload.single('photo'), controller.addPhoto);
router.get('/:id/photos', controller.listPhotos);
router.post('/:id/notes', authorize('case_officer', 'admin'), validate(noteSchema), controller.addNote);
router.get('/:id/notes', authorize('case_officer', 'admin'), controller.listNotes);
router.post('/:id/updates', authorize('case_officer', 'admin'), validate(updateSchema), controller.addUpdate);
router.get('/:id/updates', controller.listUpdates);

router.patch('/:id/status', validate(statusSchema), controller.changeStatus);

module.exports = router;