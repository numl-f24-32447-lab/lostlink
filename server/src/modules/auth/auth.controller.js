const service = require('./auth.service');
const { sendSuccess } = require('../../utils/apiResponse');

async function register(req, res, next) {
  try {
    const data = await service.register(req.body);
    sendSuccess(res, data, 'Registration successful', 201);
  } catch (err) { next(err); }
}

async function login(req, res, next) {
  try {
    const data = await service.login(req.body);
    sendSuccess(res, data, 'Login successful');
  } catch (err) { next(err); }
}

async function me(req, res, next) {
  try {
    const data = await service.getMe(req.user.id);
    sendSuccess(res, data);
  } catch (err) { next(err); }
}

module.exports = { register, login, me };