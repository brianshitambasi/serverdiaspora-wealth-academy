const mongoose = require('mongoose');

const lessonSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true
    },
    module: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Module',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Lesson title is required'],
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    type: {
      type: String,
      enum: ['video', 'pdf', 'worksheet', 'text'],
      default: 'video'
    },
    videoUrl: {
      type: String,
      default: ''
    },
    vimeoId: {
      type: String,
      default: ''
    },
    content: {
      type: String,
      default: ''
    },
    resourceUrl: {
      type: String,
      default: ''
    },
    durationMinutes: {
      type: Number,
      default: 0
    },
    order: {
      type: Number,
      default: 0
    },
    isPreview: {
      type: Boolean,
      default: false
    },
    isPublished: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Lesson', lessonSchema);
