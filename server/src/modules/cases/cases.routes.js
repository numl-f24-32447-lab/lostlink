const router = require('express').Router();
const controller = require('./cases.controller');
const validate = require('../../middleware/validate');
const { authenticate, authorize, requireVerified } = require('../../middleware/auth');
const { imageUpload } = require('../../config/upload');
const {
  createCaseSchema, statusSchema, noteSchema, updateSchema, updateCaseSchema,
} = require('./cases.validation');

const STAFF = ['case_officer', 'admin'];

router.use(authenticate, requireVerified);

router.get('/', controller.list);
router.post('/', authorize('family_reporter', 'org_partner'), validate(createCaseSchema), controller.create);
router.get('/:id', controller.getOne);
router.patch('/:id', validate(updateCaseSchema), controller.update);
router.delete('/:id', controller.remove);
router.get('/:id/timeline', controller.timeline);
router.get('/:id/duplicates', authorize(...STAFF), controller.duplicates);
router.post('/ref/:ref/watch', controller.watchByRef);
router.post('/:id/watch', controller.watch);
router.delete('/:id/watch', controller.unwatch);
router.post('/:id/photos', imageUpload.single('photo'), controller.addPhoto);
router.get('/:id/photos', controller.listPhotos);
router.post('/:id/notes', authorize(...STAFF), validate(noteSchema), controller.addNote);
router.get('/:id/notes', authorize(...STAFF), controller.listNotes);
router.post('/:id/updates', authorize(...STAFF), validate(updateSchema), controller.addUpdate);
router.get('/:id/updates', controller.listUpdates);
router.patch('/:id/status', validate(statusSchema), controller.changeStatus);

module.exports = router;