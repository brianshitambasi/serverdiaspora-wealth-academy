const LiveClass = require('../models/LiveClass');
const Course = require('../models/Course');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/live-classes?scope=upcoming|past|all
const listLiveClasses = asyncHandler(async (req, res) => {
  const scope = req.query.scope || 'all';
  const now = new Date();
  const filter = {};
  if (scope === 'upcoming') filter.scheduledAt = { $gte: now };
  if (scope === 'past') filter.scheduledAt = { $lt: now };

  const liveClasses = await LiveClass.find(filter)
    .sort({ scheduledAt: 1 })
    .populate('course', 'title code')
    .populate('createdBy', 'name email')
    .lean();

  res.status(200).json({
    success: true,
    count: liveClasses.length,
    liveClasses
  });
});

// POST /api/admin/live-classes
const createLiveClass = asyncHandler(async (req, res) => {
  const b = req.body;

  if (b.course) {
    const exists = await Course.findById(b.course);
    if (!exists) {
      res.status(400);
      throw new Error('Referenced course not found');
    }
  }

  const liveClass = await LiveClass.create({
    title: b.title.trim(),
    description: b.description,
    course: b.course || undefined,
    scheduledAt: new Date(b.scheduledAt),
    durationMinutes: Number(b.durationMinutes) || 60,
    meetingUrl: b.meetingUrl || '',
    recordingUrl: b.recordingUrl || '',
    isPublished: b.isPublished !== undefined ? !!b.isPublished : true,
    createdBy: req.user._id
  });

  res.status(201).json({ success: true, message: 'Live class created', liveClass });
});

// GET /api/admin/live-classes/:id
const getLiveClass = asyncHandler(async (req, res) => {
  const liveClass = await LiveClass.findById(req.params.id)
    .populate('course', 'title code')
    .populate('createdBy', 'name email');
  if (!liveClass) {
    res.status(404);
    throw new Error('Live class not found');
  }
  res.status(200).json({ success: true, liveClass });
});

// PUT /api/admin/live-classes/:id
const updateLiveClass = asyncHandler(async (req, res) => {
  const liveClass = await LiveClass.findById(req.params.id);
  if (!liveClass) {
    res.status(404);
    throw new Error('Live class not found');
  }
  const b = req.body;
  if (b.title !== undefined) liveClass.title = b.title.trim();
  if (b.description !== undefined) liveClass.description = b.description;
  if (b.course !== undefined) liveClass.course = b.course || undefined;
  if (b.scheduledAt !== undefined) liveClass.scheduledAt = new Date(b.scheduledAt);
  if (b.durationMinutes !== undefined) liveClass.durationMinutes = Number(b.durationMinutes);
  if (b.meetingUrl !== undefined) liveClass.meetingUrl = b.meetingUrl;
  if (b.recordingUrl !== undefined) liveClass.recordingUrl = b.recordingUrl;
  if (b.isPublished !== undefined) liveClass.isPublished = !!b.isPublished;

  await liveClass.save();
  res.status(200).json({ success: true, message: 'Live class updated', liveClass });
});

// DELETE /api/admin/live-classes/:id
const deleteLiveClass = asyncHandler(async (req, res) => {
  const liveClass = await LiveClass.findById(req.params.id);
  if (!liveClass) {
    res.status(404);
    throw new Error('Live class not found');
  }
  await liveClass.deleteOne();
  res.status(200).json({ success: true, message: 'Live class deleted' });
});

module.exports = {
  listLiveClasses,
  createLiveClass,
  getLiveClass,
  updateLiveClass,
  deleteLiveClass
};
