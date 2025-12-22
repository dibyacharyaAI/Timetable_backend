const mongoose = require('mongoose');

/**
 * Student Schema
 * Stores student information
 */
const studentSchema = new mongoose.Schema({
  studentId: {
    type: String,
    trim: true,
    sparse: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
  },
  role: {
    type: String,
    enum: ['student', 'teacher'],
    default: 'student',
    index: true
  },
  phone: {
    type: String,
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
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

/**
 * Get student model
 */
function getStudentModel() {
  return mongoose.models.Student || mongoose.model('Student', studentSchema);
}

module.exports = {
  getStudentModel,
  studentSchema
};
