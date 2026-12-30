const { validationResult } = require('express-validator');

/**
 * Collects express-validator errors and returns a 400 with field details.
 * Usage: router.post('/register', registerValidators, validate, controller)
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (errors.isEmpty()) {
    return next();
  }

  return res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: errors.array().map((e) => ({
      field: e.path,
      message: e.msg
    }))
  });
};

module.exports = validate;
