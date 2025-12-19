const mongoose = require('mongoose');

/**
 * Student Enrollment Schema
 * Stores student enrollment information (one document per enrollment)
 */
const studentEnrollmentSchema = new mongoose.Schema({
  studentId: {
    type: String,
    required: true,
    trim: true,
    index: true // Indexed for faster student lookups
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    index: true, // Indexed for faster email lookups
    validate: {
      validator: function(v) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      },
      message: 'Please provide a valid email address'
    }
  },
  courseCode: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    index: true // Indexed for faster course lookups
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  enrolledAt: {
    type: Date,
    default: Date.now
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

// Compound unique index to prevent duplicate enrollments
// Same student cannot be enrolled in the same course twice
studentEnrollmentSchema.index({ email: 1, courseCode: 1 }, { unique: true });

// Compound index for efficient queries
studentEnrollmentSchema.index({ courseCode: 1, isActive: 1 });
studentEnrollmentSchema.index({ email: 1, isActive: 1 });

// Static method to find students by course code
studentEnrollmentSchema.statics.findByCourseCode = function(courseCode, activeOnly = true) {
  const query = { 
    courseCode: courseCode.toUpperCase(),
  };
  
  if (activeOnly) {
    query.isActive = true;
  }
  
  return this.find(query);
};

// Static method to find all courses for a student
studentEnrollmentSchema.statics.findByStudentEmail = function(email, activeOnly = true) {
  const query = { 
    email: email.toLowerCase(),
  };
  
  if (activeOnly) {
    query.isActive = true;
  }
  
  return this.find(query);
};

// Static method to bulk create enrollments
studentEnrollmentSchema.statics.bulkCreate = async function(enrollments) {
  try {
    // Use insertMany with ordered: false to continue on errors
    const result = await this.insertMany(enrollments, { 
      ordered: false,
      rawResult: true 
    });
    return {
      success: true,
      inserted: result.insertedCount,
      errors: result.writeErrors || []
    };
  } catch (error) {
    // Handle bulk write errors
    if (error.writeErrors) {
      return {
        success: false,
        inserted: error.result?.insertedCount || 0,
        errors: error.writeErrors
      };
    }
    throw error;
  }
};

const StudentEnrollment = mongoose.model('StudentEnrollment', studentEnrollmentSchema);

module.exports = StudentEnrollment;

