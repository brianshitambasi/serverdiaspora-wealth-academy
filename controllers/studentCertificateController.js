const mongoose = require('mongoose');
const Certificate = require('../models/Certificate');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/student/certificates
const listMyCertificates = asyncHandler(async (req, res) => {
  const certificates = await Certificate.find({ student: req.user._id })
    .sort({ issuedAt: -1 })
    .populate('course', 'title code duration level')
    .lean();

  res.status(200).json({
    success: true,
    count: certificates.length,
    certificates
  });
});

// GET /api/student/certificates/:id
const getMyCertificate = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400);
    throw new Error('Invalid certificate ID');
  }

  const certificate = await Certificate.findById(id)
    .populate('course', 'title code duration level')
    .lean();

  if (!certificate) {
    res.status(404);
    throw new Error('Certificate not found');
  }

  // Only the student who owns it (or an admin) may view
  if (
    certificate.student.toString() !== req.user._id.toString() &&
    req.user.role !== 'admin'
  ) {
    res.status(403);
    throw new Error('Not authorized to view this certificate');
  }

  res.status(200).json({ success: true, certificate });
});

module.exports = { listMyCertificates, getMyCertificate };
