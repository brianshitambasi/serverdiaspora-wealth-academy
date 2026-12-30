const mongoose = require('mongoose');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const asyncHandler = require('../utils/asyncHandler');
const slugify = require('../utils/slugify');

// ------------------------- Courses -------------------------

// GET /api/admin/courses?published=true|false
const listCourses = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.published === 'true') filter.isPublished = true;
  if (req.query.published === 'false') filter.isPublished = false;

  const courses = await Course.find(filter)
    .sort({ order: 1, createdAt: -1 })
    .lean();

  // add module/lesson counts
  const ids = courses.map((c) => c._id);
  const [moduleAgg, lessonAgg] = await Promise.all([
    Module.aggregate([
      { $match: { course: { $in: ids } } },
      { $group: { _id: '$course', total: { $sum: 1 } } }
    ]),
    Lesson.aggregate([
      { $match: { course: { $in: ids } } },
      { $group: { _id: '$course', total: { $sum: 1 } } }
    ])
  ]);
  const modMap = new Map(moduleAgg.map((m) => [m._id.toString(), m.total]));
  const lesMap = new Map(lessonAgg.map((l) => [l._id.toString(), l.total]));

  const shaped = courses.map((c) => ({
    ...c,
    moduleCount: modMap.get(c._id.toString()) || 0,
    lessonCount: lesMap.get(c._id.toString()) || 0
  }));

  res.status(200).json({ success: true, count: shaped.length, courses: shaped });
});

// POST /api/admin/courses
const createCourse = asyncHandler(async (req, res) => {
  const body = req.body;
  const normalizedCode = body.code.trim().toUpperCase();

  const existing = await Course.findOne({ code: normalizedCode });
  if (existing) {
    res.status(400);
    throw new Error(`Course with code ${normalizedCode} already exists`);
  }

  let slug = slugify(body.title);
  if (await Course.findOne({ slug })) {
    slug = `${slug}-${Date.now().toString(36)}`;
  }

  const course = await Course.create({
    title: body.title.trim(),
    slug,
    code: normalizedCode,
    shortDescription: body.shortDescription.trim(),
    description: body.description,
    learningObjectives: body.learningObjectives || [],
    duration: body.duration.trim(),
    price: Number(body.price),
    currency: body.currency || 'KES',
    level: body.level || 'Beginner',
    thumbnailUrl: body.thumbnailUrl || '',
    isFlagship: !!body.isFlagship,
    isPublished: !!body.isPublished,
    offerPrice: Number(body.offerPrice) || 0,
    offerLabel: body.offerLabel || '',
    isOfferActive: !!body.isOfferActive,
    order: Number(body.order) || 0,
    createdBy: req.user._id
  });

  res.status(201).json({ success: true, message: 'Course created', course });
});

// GET /api/admin/courses/:id
const getCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }
  const modules = await Module.find({ course: course._id }).sort({ order: 1, createdAt: 1 });
  const lessons = await Lesson.find({ course: course._id }).sort({ order: 1, createdAt: 1 });

  const byModule = new Map();
  lessons.forEach((l) => {
    const k = l.module.toString();
    if (!byModule.has(k)) byModule.set(k, []);
    byModule.get(k).push(l);
  });

  const shapedModules = modules.map((m) => ({
    ...m.toObject(),
    lessons: byModule.get(m._id.toString()) || []
  }));

  res.status(200).json({ success: true, course, modules: shapedModules });
});

// PUT /api/admin/courses/:id
const updateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const body = req.body;
  const fields = [
    'title', 'shortDescription', 'description', 'duration', 'currency',
    'level', 'thumbnailUrl', 'isFlagship', 'isPublished', 'offerLabel'
  ];

  for (const f of fields) {
    if (body[f] !== undefined) course[f] = body[f];
  }
  if (body.code !== undefined) course.code = body.code.trim().toUpperCase();
  if (body.price !== undefined) course.price = Number(body.price);
  if (body.order !== undefined) course.order = Number(body.order);
  if (body.offerPrice !== undefined) course.offerPrice = Number(body.offerPrice) || 0;
  if (body.isOfferActive !== undefined) course.isOfferActive = !!body.isOfferActive;
  if (body.learningObjectives !== undefined) course.learningObjectives = body.learningObjectives;
  if (body.title !== undefined && !course.slug) course.slug = slugify(body.title);

  await course.save();
  res.status(200).json({ success: true, message: 'Course updated', course });
});

// PATCH /api/admin/courses/:id/publish
const toggleCoursePublish = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }
  course.isPublished = !course.isPublished;
  await course.save();
  res.status(200).json({
    success: true,
    message: course.isPublished ? 'Course published' : 'Course unpublished',
    isPublished: course.isPublished
  });
});

// DELETE /api/admin/courses/:id?force=true
const deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const force = req.query.force === 'true';
  const enrollmentCount = await Enrollment.countDocuments({ course: course._id });

  if (enrollmentCount > 0 && !force) {
    res.status(409);
    throw new Error(
      `Course has ${enrollmentCount} enrollment(s). Re-run with ?force=true to delete enrollments too.`
    );
  }

  if (enrollmentCount > 0) {
    await Enrollment.deleteMany({ course: course._id });
  }
  await Lesson.deleteMany({ course: course._id });
  await Module.deleteMany({ course: course._id });
  await course.deleteOne();

  res.status(200).json({ success: true, message: 'Course deleted' });
});

// ------------------------- Modules -------------------------

// POST /api/admin/courses/:courseId/modules
const createModule = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const course = await Course.findById(courseId);
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const mod = await Module.create({
    course: courseId,
    title: req.body.title.trim(),
    description: req.body.description,
    order: Number(req.body.order) || 0,
    isPublished: req.body.isPublished !== undefined ? !!req.body.isPublished : true
  });

  res.status(201).json({ success: true, message: 'Module created', module: mod });
});

// PUT /api/admin/modules/:id
const updateModule = asyncHandler(async (req, res) => {
  const mod = await Module.findById(req.params.id);
  if (!mod) {
    res.status(404);
    throw new Error('Module not found');
  }
  if (req.body.title !== undefined) mod.title = req.body.title.trim();
  if (req.body.description !== undefined) mod.description = req.body.description;
  if (req.body.order !== undefined) mod.order = Number(req.body.order);
  if (req.body.isPublished !== undefined) mod.isPublished = !!req.body.isPublished;

  await mod.save();
  res.status(200).json({ success: true, message: 'Module updated', module: mod });
});

// PATCH /api/admin/modules/:id/publish
const toggleModulePublish = asyncHandler(async (req, res) => {
  const mod = await Module.findById(req.params.id);
  if (!mod) {
    res.status(404);
    throw new Error('Module not found');
  }
  mod.isPublished = !mod.isPublished;
  await mod.save();
  res.status(200).json({
    success: true,
    message: mod.isPublished ? 'Module published' : 'Module unpublished',
    isPublished: mod.isPublished
  });
});

// DELETE /api/admin/modules/:id
const deleteModule = asyncHandler(async (req, res) => {
  const mod = await Module.findById(req.params.id);
  if (!mod) {
    res.status(404);
    throw new Error('Module not found');
  }
  await Lesson.deleteMany({ module: mod._id });
  await mod.deleteOne();
  res.status(200).json({ success: true, message: 'Module and its lessons deleted' });
});

// ------------------------- Lessons -------------------------

// POST /api/admin/modules/:moduleId/lessons
const createLesson = asyncHandler(async (req, res) => {
  const { moduleId } = req.params;
  const mod = await Module.findById(moduleId);
  if (!mod) {
    res.status(404);
    throw new Error('Module not found');
  }

  const lesson = await Lesson.create({
    course: mod.course,
    module: mod._id,
    title: req.body.title.trim(),
    description: req.body.description,
    type: req.body.type || 'video',
    videoUrl: req.body.videoUrl || '',
    vimeoId: req.body.vimeoId || '',
    content: req.body.content || '',
    resourceUrl: req.body.resourceUrl || '',
    durationMinutes: Number(req.body.durationMinutes) || 0,
    order: Number(req.body.order) || 0,
    isPreview: !!req.body.isPreview,
    isPublished: req.body.isPublished !== undefined ? !!req.body.isPublished : true
  });

  res.status(201).json({ success: true, message: 'Lesson created', lesson });
});

// PUT /api/admin/lessons/:id
const updateLesson = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findById(req.params.id);
  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }
  const b = req.body;
  const strFields = ['title', 'description', 'videoUrl', 'vimeoId', 'content', 'resourceUrl'];
  strFields.forEach((f) => { if (b[f] !== undefined) lesson[f] = b[f]; });
  if (b.type !== undefined) lesson.type = b.type;
  if (b.durationMinutes !== undefined) lesson.durationMinutes = Number(b.durationMinutes);
  if (b.order !== undefined) lesson.order = Number(b.order);
  if (b.isPreview !== undefined) lesson.isPreview = !!b.isPreview;
  if (b.isPublished !== undefined) lesson.isPublished = !!b.isPublished;

  await lesson.save();
  res.status(200).json({ success: true, message: 'Lesson updated', lesson });
});

// PATCH /api/admin/lessons/:id/publish
const toggleLessonPublish = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findById(req.params.id);
  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }
  lesson.isPublished = !lesson.isPublished;
  await lesson.save();
  res.status(200).json({
    success: true,
    message: lesson.isPublished ? 'Lesson published' : 'Lesson unpublished',
    isPublished: lesson.isPublished
  });
});

// DELETE /api/admin/lessons/:id
const deleteLesson = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findById(req.params.id);
  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }
  await lesson.deleteOne();
  res.status(200).json({ success: true, message: 'Lesson deleted' });
});

module.exports = {
  listCourses, createCourse, getCourse, updateCourse, toggleCoursePublish, deleteCourse,
  createModule, updateModule, toggleModulePublish, deleteModule,
  createLesson, updateLesson, toggleLessonPublish, deleteLesson
};
