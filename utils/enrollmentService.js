const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const PricingConfig = require('../models/PricingConfig');

const enrollStudentInCourse = async (studentId, courseId, paymentId) => {
  const existing = await Enrollment.findOne({ student: studentId, course: courseId });

  if (existing) {
    if (['active', 'completed'].includes(existing.status)) {
      return { enrollment: existing, action: 'no-op' };
    }
    existing.status = 'active';
    existing.enrolledAt = new Date();
    existing.completedAt = undefined;
    existing.payment = paymentId;
    await existing.save();
    return { enrollment: existing, action: 'reactivated' };
  }

  const enrollment = await Enrollment.create({
    student: studentId,
    course: courseId,
    payment: paymentId,
    status: 'active',
    enrolledAt: new Date()
  });
  return { enrollment, action: 'created' };
};

const activateMembership = async (studentId, planCode, paymentId) => {
  const plan = await PricingConfig.findOne({ planCode });
  const durationDays = plan?.durationDays || 30;

  const user = await User.findById(studentId);
  if (!user) throw new Error('User not found');

  const now = new Date();
  const existingExpiry = user.membership?.expiresAt;
  const base =
    existingExpiry && new Date(existingExpiry) > now ? new Date(existingExpiry) : now;
  const expiresAt = new Date(base.getTime() + durationDays * 24 * 60 * 60 * 1000);

  user.membership = {
    planCode,
    startedAt: user.membership?.startedAt || now,
    expiresAt,
    lastPaymentId: paymentId
  };
  await user.save();

  return user.membership;
};

module.exports = { enrollStudentInCourse, activateMembership };
