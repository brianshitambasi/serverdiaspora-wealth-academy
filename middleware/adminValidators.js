const { body, param } = require('express-validator');

// ------------------------- Course -------------------------
const courseValidators = [
  body('title').trim().notEmpty().withMessage('Title is required')
    .isLength({ max: 150 }).withMessage('Title cannot exceed 150 characters'),
  body('code').trim().notEmpty().withMessage('Code is required')
    .isLength({ max: 30 }).withMessage('Code cannot exceed 30 characters'),
  body('shortDescription').trim().notEmpty().withMessage('Short description is required')
    .isLength({ max: 300 }).withMessage('Short description cannot exceed 300 characters'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('duration').trim().notEmpty().withMessage('Duration is required'),
  body('price').isNumeric().withMessage('Price must be a number')
    .custom((v) => Number(v) >= 0).withMessage('Price cannot be negative'),
  body('currency').optional().trim().isLength({ max: 10 }),
  body('level').optional().isIn(['Beginner', 'Intermediate', 'Advanced']),
  body('learningObjectives').optional().isArray(),
  body('learningObjectives.*').optional().isString(),
  body('isFlagship').optional().isBoolean(),
  body('isPublished').optional().isBoolean(),
  body('order').optional().isNumeric(),
  body('thumbnailUrl').optional().trim().isLength({ max: 500 })
];
const courseUpdateValidators = courseValidators.map((v) => v.optional());

// ------------------------- Module -------------------------
const moduleValidators = [
  body('title').trim().notEmpty().withMessage('Module title is required')
    .isLength({ max: 200 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('order').optional().isNumeric(),
  body('isPublished').optional().isBoolean()
];
const moduleUpdateValidators = moduleValidators.map((v) => v.optional());

// ------------------------- Lesson -------------------------
const lessonValidators = [
  body('title').trim().notEmpty().withMessage('Lesson title is required')
    .isLength({ max: 200 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('type').optional().isIn(['video', 'pdf', 'worksheet', 'text']),
  body('videoUrl').optional().trim().isLength({ max: 500 }),
  body('vimeoId').optional().trim().isLength({ max: 100 }),
  body('resourceUrl').optional().trim().isLength({ max: 500 }),
  body('content').optional().isString(),
  body('durationMinutes').optional().isNumeric(),
  body('order').optional().isNumeric(),
  body('isPreview').optional().isBoolean(),
  body('isPublished').optional().isBoolean()
];
const lessonUpdateValidators = lessonValidators.map((v) => v.optional());

// ------------------------- Pricing -------------------------
const pricingValidators = [
  body('name').optional().trim().isLength({ max: 100 }),
  body('price').optional().isNumeric().withMessage('Price must be a number')
    .custom((v) => Number(v) >= 0).withMessage('Price cannot be negative'),
  body('durationDays').optional().isInt({ min: 1 })
    .withMessage('durationDays must be a positive integer'),
  body('description').optional().trim().isLength({ max: 500 }),
  body('features').optional().isArray(),
  body('features.*').optional().isString(),
  body('isActive').optional().isBoolean(),
  body('order').optional().isNumeric()
];

// ------------------------- Announcement -------------------------
const announcementValidators = [
  body('title').trim().notEmpty().withMessage('Title is required')
    .isLength({ max: 150 }).withMessage('Title cannot exceed 150 characters'),
  body('content').trim().notEmpty().withMessage('Content is required'),
  body('audience').optional().isIn(['all', 'students', 'course']),
  body('course').optional({ nullable: true }).isMongoId().withMessage('Invalid course id'),
  body('isPinned').optional().isBoolean()
];
const announcementUpdateValidators = announcementValidators.map((v) => v.optional());

// ------------------------- Live class -------------------------
const liveClassValidators = [
  body('title').trim().notEmpty().withMessage('Title is required')
    .isLength({ max: 200 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('course').optional({ nullable: true }).isMongoId().withMessage('Invalid course id'),
  body('scheduledAt').isISO8601().withMessage('scheduledAt must be a valid ISO date'),
  body('durationMinutes').optional().isInt({ min: 1 }),
  body('meetingUrl').optional().trim().isLength({ max: 500 }),
  body('recordingUrl').optional().trim().isLength({ max: 500 }),
  body('isPublished').optional().isBoolean()
];
const liveClassUpdateValidators = liveClassValidators.map((v) => v.optional());

// ------------------------- Enrollment -------------------------
const enrollmentValidators = [
  body('studentId').isMongoId().withMessage('Valid studentId is required'),
  body('courseId').isMongoId().withMessage('Valid courseId is required'),
  body('note').optional().trim().isLength({ max: 500 })
];

// ------------------------- Student status -------------------------
const studentStatusValidators = [
  body('isActive').isBoolean().withMessage('isActive must be boolean')
];

// ------------------------- Certificate issue -------------------------
const certificateIssueValidators = [
  body('studentId').isMongoId().withMessage('Valid studentId is required'),
  body('courseId').isMongoId().withMessage('Valid courseId is required'),
  body('force').optional().isBoolean()
];

// ------------------------- Shared id param -------------------------
const idParam = (name) =>
  param(name).isMongoId().withMessage(`Invalid ${name}`);

module.exports = {
  courseValidators, courseUpdateValidators,
  moduleValidators, moduleUpdateValidators,
  lessonValidators, lessonUpdateValidators,
  pricingValidators,
  announcementValidators, announcementUpdateValidators,
  liveClassValidators, liveClassUpdateValidators,
  enrollmentValidators,
  studentStatusValidators,
  certificateIssueValidators,
  idParam
};
