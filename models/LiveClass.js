const mongoose = require('mongoose');

const liveClassSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    description: {
      type: String,
      trim: true
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course'
    },
    scheduledAt: {
      type: Date,
      required: [true, 'Scheduled date/time is required'],
      index: true
    },
    durationMinutes: {
      type: Number,
      default: 60,
      min: 1
    },
    meetingUrl: {
      type: String,
      default: ''
    },
    recordingUrl: {
      type: String,
      default: ''
    },
    isPublished: {
      type: Boolean,
      default: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('LiveClass', liveClassSchema);
