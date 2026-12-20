const Joi = require('joi');

const createSightingSchema = Joi.object({
  seen_at: Joi.date().max('now').required(),
  city: Joi.string().max(80).required(),
  area: Joi.string().max(120).allow('', null),
  lat: Joi.number().min(-90).max(90).allow(null),
  lng: Joi.number().min(-180).max(180).allow(null),
  notes: Joi.string().max(2000).allow('', null),
  reporter_name: Joi.string().max(100).allow('', null),
  reporter_contact: Joi.string().max(150).allow('', null),
});
const sightingStatusSchema = Joi.object({
  status: Joi.string().valid('under_review', 'credible', 'rejected', 'escalated').required(),
  remarks: Joi.string().max(500).allow('', null),
});

const infoRequestSchema = Joi.object({
  message: Joi.string().min(5).max(1000).required(),
});

const respondSchema = Joi.object({
  response: Joi.string().min(2).max(2000).required(),
});

module.exports = { createSightingSchema, sightingStatusSchema, infoRequestSchema, respondSchema };