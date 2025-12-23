const mongoose = require('mongoose');

/**
 * Timetable Schema
 * Stores class schedule information
 */
const timetableSchema = new mongoose.Schema({
  day: {
    type: Number,
    required: true,
    min: 1,
    max: 7,
    index: true,
    comment: '1=Monday, 7=Sunday'
  },
  time: {
    start: {
      hour: {
        type: Number,
        required: true,
        min: 0,
        max: 23
      },
      minute: {
        type: Number,
        required: true,
        min: 0,
        max: 59
      }
    },
    end: {
      hour: {
        type: Number,
        min: 0,
        max: 23
      },
      minute: {
        type: Number,
        min: 0,
        max: 59
      }
    }
  },
  courseCode: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    index: true
  },
  courseName: {
    type: String,
    trim: true
  },
  room: {
    type: String,
    trim: true
  },
  instructor: {
    type: String,
    trim: true
  },
  semester: {
    type: String,
    trim: true,
    default: 'SPRING-2026'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
timetableSchema.index({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });
timetableSchema.index({ courseCode: 1, day: 1 });
// Unique index to prevent duplicate entries (same day, time, course)
timetableSchema.index({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1, courseCode: 1 }, { unique: true, sparse: true });

/**
 * Get timetable entry model
 */
function getTimetableModel() {
  return mongoose.models.Timetable || mongoose.model('Timetable', timetableSchema);
}

module.exports = {
  getTimetableModel,
  timetableSchema
};
