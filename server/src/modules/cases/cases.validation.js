const Joi = require('joi');

const contactSchema = Joi.object({
  name: Joi.string().max(100).required(),
  relationship: Joi.string().max(50).allow('', null),
  phone: Joi.string().max(30).allow('', null),
  email: Joi.string().email().allow('', null),
  is_guardian: Joi.boolean().default(false),
  consent_given: Joi.boolean().default(false),
});

const createCaseSchema = Joi.object({
  full_name: Joi.string().min(2).max(150).required(),
  gender: Joi.string().valid('male', 'female', 'other').allow(null),
  age: Joi.number().integer().min(0).max(120).allow(null),
  height_cm: Joi.number().integer().min(30).max(250).allow(null),
  hair_color: Joi.string().max(40).allow('', null),
  eye_color: Joi.string().max(40).allow('', null),
  marks: Joi.string().max(500).allow('', null),
  clothing: Joi.string().max(500).allow('', null),
  last_seen_at: Joi.date().max('now').required(),
  last_seen_city: Joi.string().max(80).required(),
  last_seen_area: Joi.string().max(120).allow('', null),
  lat: Joi.number().min(-90).max(90).allow(null),
  lng: Joi.number().min(-180).max(180).allow(null),
  description: Joi.string().max(2000).allow('', null),
  privacy_level: Joi.string().valid('public', 'limited', 'restricted').default('limited'),
  contacts: Joi.array().items(contactSchema).default([]),
});

const statusSchema = Joi.object({
  status: Joi.string().valid('pending_verification', 'rejected', 'verified', 'active',
    'located', 'reunification_pending', 'closed').required(),
  remarks: Joi.string().max(500).allow('', null),
});

const noteSchema = Joi.object({ note: Joi.string().min(2).max(2000).required() });
const updateSchema = Joi.object({ message: Joi.string().min(2).max(1000).required() });

// No defaults here: a partial edit must only change the fields that were sent
const updateCaseSchema = Joi.object({
  full_name: Joi.string().min(2).max(150),
  gender: Joi.string().valid('male', 'female', 'other').allow(null),
  age: Joi.number().integer().min(0).max(120).allow(null),
  height_cm: Joi.number().integer().min(30).max(250).allow(null),
  hair_color: Joi.string().max(40).allow('', null),
  eye_color: Joi.string().max(40).allow('', null),
  marks: Joi.string().max(500).allow('', null),
  clothing: Joi.string().max(500).allow('', null),
  last_seen_at: Joi.date().max('now'),
  last_seen_city: Joi.string().max(80),
  last_seen_area: Joi.string().max(120).allow('', null),
  lat: Joi.number().min(-90).max(90).allow(null),
  lng: Joi.number().min(-180).max(180).allow(null),
  description: Joi.string().max(2000).allow('', null),
  privacy_level: Joi.string().valid('public', 'limited', 'restricted'),
}).min(1);

module.exports = { createCaseSchema, statusSchema, noteSchema, updateSchema, updateCaseSchema };