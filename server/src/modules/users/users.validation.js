const Joi = require('joi');

const decisionSchema = Joi.object({
  decision: Joi.string().valid('approved', 'rejected').required(),
  remarks: Joi.string().max(500).allow('', null),
});

const activeSchema = Joi.object({ is_active: Joi.boolean().required() });
const assignOrgSchema = Joi.object({ org_id: Joi.number().integer().allow(null).required() });

module.exports = { decisionSchema, activeSchema, assignOrgSchema };