// Runtime values arrive through the service declaration, never from the
// environment: the database binding and the service input (secrets included).
const service = require('../service.mjs').default;

const { db } = service.load();
const input = service.input();

module.exports = { db, input };
