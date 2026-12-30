const { body } = require('express-validator');

const initiatePaymentValidators = [
  body('itemType')
    .isIn(['course', 'membership', 'session'])
    .withMessage('itemType must be course, membership, or session'),

  body('phoneNumber')
    .trim()
    .notEmpty().withMessage('Phone number is required')
    .matches(/^\+?[0-9\s\-()]{9,15}$/)
    .withMessage('Please provide a valid phone number'),

  body('courseId')
    .if(body('itemType').equals('course'))
    .notEmpty().withMessage('courseId is required for course payments')
    .isMongoId().withMessage('Invalid courseId'),

  body('planCode')
    .if(body('itemType').equals('membership'))
    .notEmpty().withMessage('planCode is required for membership payments')
    .isIn(['monthly', 'six_month'])
    .withMessage('planCode must be monthly, six_month, or annual')
];

module.exports = { initiatePaymentValidators };
