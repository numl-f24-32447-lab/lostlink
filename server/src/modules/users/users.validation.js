const Joi = require('joi');

const decisionSchema = Joi.object({
  decision: Joi.string().valid('approved', 'rejected').required(),
  remarks: Joi.string().max(500).allow('', null),
});

module.exports = { decisionSchema };