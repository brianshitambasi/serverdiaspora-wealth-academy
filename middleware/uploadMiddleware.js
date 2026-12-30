const multer = require('multer');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files (JPG, PNG, WEBP, GIF) are allowed'));
    }
    cb(null, true);
  }
});

// Wraps multer so limit/type errors return clean 400 JSON instead of crashing
const uploadAvatar = (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (err) {
      res.status(400);
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new Error('Image is too large. Maximum size is 5MB.'));
      }
      return next(err);
    }
    next();
  });
};

module.exports = { uploadAvatar };
