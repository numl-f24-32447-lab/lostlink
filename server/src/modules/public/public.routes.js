const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const controller = require('./public.controller');

// Public endpoints have no login, so limit abuse
router.use(rateLimit({ windowMs: 60 * 1000, limit: 60 }));

router.get('/cases', controller.search);
router.get('/cases/:ref', controller.getOne);
router.get('/cases/:ref/qr', controller.qr);

module.exports = router;