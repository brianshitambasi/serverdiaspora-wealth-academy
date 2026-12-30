const { body } = require('express-validator');

const profileUpdateValidators = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 }).withMessage('Name must be 1-100 characters'),

  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s\-()]{7,20}$/)
    .withMessage('Please provide a valid phone number'),

  body('country').optional().trim().isLength({ max: 100 }),
  body('city').optional().trim().isLength({ max: 100 }),
  body('whatsappNumber').optional().trim().isLength({ max: 30 }),
  body('bio').optional().trim().isLength({ max: 500 }),
  body('avatarUrl').optional().trim().isLength({ max: 500 })
];

module.exports = { profileUpdateValidators };
