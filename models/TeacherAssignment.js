const mongoose = require('mongoose');

/**
 * TeacherAssignment Schema
 * Maps teachers to their assigned courses
 */
const teacherAssignmentSchema = new mongoose.Schema({
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true,
    index: true,
    comment: 'Reference to teacher in Student collection (role: teacher)'
  },
  courseCode: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    index: true
  },
  schema: {
    type: String,
    enum: ['A', 'B'],
    required: true,
    index: true,
    comment: 'Schema A or B'
  },
  semester: {
    type: String,
    trim: true,
    default: 'SPRING-2026'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Compound index to prevent duplicate assignments
teacherAssignmentSchema.index({ teacher: 1, courseCode: 1, schema: 1, semester: 1 }, { unique: true });

/**
 * Get teacher assignment model
 */
function getTeacherAssignmentModel() {
  return mongoose.models.TeacherAssignment || mongoose.model('TeacherAssignment', teacherAssignmentSchema);
}

module.exports = {
  getTeacherAssignmentModel,
  teacherAssignmentSchema
};
