const Joi = require('joi');

const createOrgSchema = Joi.object({
  name: Joi.string().min(2).max(150).required(),
  registration_no: Joi.string().min(2).max(50).required(),
  type: Joi.string().max(50).allow('', null),
  contact_email: Joi.string().email().allow('', null),
});

const orgDecisionSchema = Joi.object({
  decision: Joi.string().valid('approved', 'rejected').required(),
  remarks: Joi.string().max(500).allow('', null),
});

module.exports = { createOrgSchema, orgDecisionSchema };