const Joi = require('joi');

const authValidators = {
  register: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    name: Joi.string().min(2).required(),
    confirmPassword: Joi.string().valid(Joi.ref('password')).required()
  }),

  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  })
};

const generationValidators = {
  generate: Joi.object({
    imageUrl: Joi.string().uri().required(),
    style: Joi.string().valid('moderno', 'elegante', 'colorido', 'natural', 'lujo').required(),
    audience: Joi.string().valid('jovenes', 'adultos', 'familias', 'profesionales', 'general').required(),
    numPhotos: Joi.number().integer().min(1).max(5).required(),
    size: Joi.string().valid('instagram', 'facebook', 'stories', 'twitter', 'custom').required()
  })
};

const userValidators = {
  updateProfile: Joi.object({
    name: Joi.string().min(2),
    email: Joi.string().email()
  }),

  recharge: Joi.object({
    stars: Joi.number().integer().min(10).max(1000).required(),
    paymentMethod: Joi.string().valid('transfer', 'paypal', 'card', 'crypto').required(),
    transactionId: Joi.string().optional()
  })
};

const validate = (schema, data) => {
  const { error, value } = schema.validate(data, { abortEarly: false });
  
  if (error) {
    const validationError = new Error('Error de validación');
    validationError.details = error.details.map(detail => ({
      field: detail.path.join('.'),
      message: detail.message
    }));
    validationError.statusCode = 400;
    throw validationError;
  }
  
  return value;
};

module.exports = {
  authValidators,
  generationValidators,
  userValidators,
  validate
};