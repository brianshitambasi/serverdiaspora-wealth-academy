/**
 * Wraps an async Express handler and forwards any rejection to next().
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve()
    .then(() => fn(req, res, next))
    .catch(next);
};

module.exports = asyncHandler;
