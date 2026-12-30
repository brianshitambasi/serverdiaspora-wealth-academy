const Announcement = require('../models/Announcement');
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const asyncHandler = require('../utils/asyncHandler');
const { sendEmailAsync } = require('../services/emailService');
const { announcementEmail } = require('../services/emailTemplates');

// GET /api/admin/announcements
const listAnnouncements = asyncHandler(async (req, res) => {
  const announcements = await Announcement.find()
    .sort({ isPinned: -1, publishedAt: -1 })
    .populate('course', 'title code')
    .populate('createdBy', 'name email')
    .lean();
  res.status(200).json({ success: true, count: announcements.length, announcements });
});

// POST /api/admin/announcements
const createAnnouncement = asyncHandler(async (req, res) => {
  const b = req.body;
  const announcement = await Announcement.create({
    title: b.title.trim(),
    content: b.content,
    audience: b.audience || 'all',
    course: b.audience === 'course' ? b.course : undefined,
    isPinned: !!b.isPinned,
    publishedAt: b.publishedAt ? new Date(b.publishedAt) : new Date(),
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Announcement created', announcement });
});

// GET /api/admin/announcements/:id
const getAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findById(req.params.id)
    .populate('course', 'title code')
    .populate('createdBy', 'name email');
  if (!announcement) { res.status(404); throw new Error('Announcement not found'); }
  res.status(200).json({ success: true, announcement });
});

// PUT /api/admin/announcements/:id
const updateAnnouncement = asyncHandler(async (req, res) => {
  const a = await Announcement.findById(req.params.id);
  if (!a) { res.status(404); throw new Error('Announcement not found'); }
  const b = req.body;
  if (b.title !== undefined) a.title = b.title.trim();
  if (b.content !== undefined) a.content = b.content;
  if (b.audience !== undefined) a.audience = b.audience;
  if (b.course !== undefined) a.course = b.audience === 'course' ? b.course : undefined;
  if (b.isPinned !== undefined) a.isPinned = !!b.isPinned;
  if (b.publishedAt !== undefined) a.publishedAt = new Date(b.publishedAt);
  await a.save();
  res.status(200).json({ success: true, message: 'Announcement updated', announcement: a });
});

// DELETE /api/admin/announcements/:id
const deleteAnnouncement = asyncHandler(async (req, res) => {
  const a = await Announcement.findById(req.params.id);
  if (!a) { res.status(404); throw new Error('Announcement not found'); }
  await a.deleteOne();
  res.status(200).json({ success: true, message: 'Announcement deleted' });
});

// POST /api/admin/announcements/:id/broadcast
const broadcastAnnouncement = asyncHandler(async (req, res) => {
  const a = await Announcement.findById(req.params.id);
  if (!a) { res.status(404); throw new Error('Announcement not found'); }

  // Build recipient list based on audience
  let recipients = [];

  if (a.audience === 'all' || a.audience === 'students') {
    recipients = await User.find({ role: 'student', isActive: true })
      .select('name email')
      .lean();
  } else if (a.audience === 'course' && a.course) {
    const studentIds = await Enrollment.find({
      course: a.course,
      status: { $in: ['active', 'completed'] }
    }).distinct('student');

    recipients = await User.find({
      _id: { $in: studentIds },
      role: 'student',
      isActive: true
    }).select('name email').lean();
  }

  if (recipients.length === 0) {
    return res.status(200).json({
      success: true,
      message: 'No recipients matched the audience. Nothing sent.',
      recipientCount: 0
    });
  }

  // Fire-and-forget: enqueue sends, respond immediately
  for (const r of recipients) {
    try {
      const tpl = announcementEmail({ announcement: a, user: r });
      sendEmailAsync({ to: r.email, ...tpl });
    } catch (e) {
      console.error(`announcementEmail template failed for ${r.email}:`, e.message);
    }
  }

  res.status(200).json({
    success: true,
    message: `Broadcast queued for ${recipients.length} recipient(s).`,
    recipientCount: recipients.length
  });
});

module.exports = {
  listAnnouncements, createAnnouncement, getAnnouncement,
  updateAnnouncement, deleteAnnouncement, broadcastAnnouncement
};
