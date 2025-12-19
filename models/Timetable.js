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
    index: true, // Indexed for faster queries
    comment: '1=Monday, 2=Tuesday, ..., 7=Sunday'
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
    index: true // Indexed for faster course lookups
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
  isActive: {
    type: Boolean,
    default: true,
    index: true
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

// Compound index for efficient queries (day + time + courseCode)
timetableSchema.index({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1, courseCode: 1 });
timetableSchema.index({ courseCode: 1, isActive: 1 });

// Virtual for time in minutes since midnight (for easier time calculations)
timetableSchema.virtual('startTimeInMinutes').get(function() {
  return this.time.start.hour * 60 + this.time.start.minute;
});

// Method to get formatted time string
timetableSchema.methods.getFormattedTime = function() {
  const hour = String(this.time.start.hour).padStart(2, '0');
  const minute = String(this.time.start.minute).padStart(2, '0');
  return `${hour}:${minute}`;
};

// Method to get day name
timetableSchema.methods.getDayName = function() {
  const days = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return days[this.day] || `Day ${this.day}`;
};

const Timetable = mongoose.model('Timetable', timetableSchema);

module.exports = Timetable;

