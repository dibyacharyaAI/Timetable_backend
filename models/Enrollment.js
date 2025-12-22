const mongoose = require('mongoose');

/**
 * Enrollment Schema
 * Links students to courses they are enrolled in
 */
const enrollmentSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true,
    index: true
  },
  courseCode: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    index: true
  },
  semester: {
    type: String,
    trim: true,
    default: 'SPRING-2026'
  },
  enrolledAt: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Compound index to prevent duplicate enrollments
enrollmentSchema.index({ student: 1, courseCode: 1, semester: 1 }, { unique: true });

/**
 * Get enrollment model
 */
function getEnrollmentModel() {
  return mongoose.models.Enrollment || mongoose.model('Enrollment', enrollmentSchema);
}

module.exports = {
  getEnrollmentModel,
  enrollmentSchema
};
