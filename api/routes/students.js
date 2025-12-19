const express = require('express');
const multer = require('multer');
const StudentEnrollment = require('../../models/Student');
const ExcelParser = require('../../excelParser');
const { authenticate, authorize } = require('../../middleware/auth');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'students-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: function (req, file, cb) {
    const allowedExtensions = ['.xlsx', '.xls', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel/CSV files (.xlsx, .xls, .csv) are allowed'));
    }
  }
});

/**
 * POST /api/students
 * Create a single student enrollment (Admin only)
 */
router.post('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { studentId, name, email, courseCode } = req.body;

    // Validation
    if (!name || !email || !courseCode) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: name, email, and courseCode are required'
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid email format'
      });
    }

    const enrollment = new StudentEnrollment({
      studentId: studentId || `STU${Date.now()}`,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      courseCode: courseCode.toUpperCase().trim(),
      isActive: true
    });

    await enrollment.save();

    res.status(201).json({
      success: true,
      message: 'Student enrollment created successfully',
      data: enrollment
    });

  } catch (error) {
    if (error.code === 11000) {
      // Duplicate key error
      return res.status(409).json({
        success: false,
        error: 'Student is already enrolled in this course'
      });
    }

    console.error('Error creating student enrollment:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error creating student enrollment'
    });
  }
});

/**
 * POST /api/students/bulk
 * Create multiple student enrollments from JSON array (Admin only)
 */
router.post('/bulk', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { enrollments } = req.body;

    if (!Array.isArray(enrollments) || enrollments.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Please provide an array of enrollments'
      });
    }

    // Validate and transform enrollments
    const validEnrollments = enrollments.map((enrollment, index) => {
      const { studentId, name, email, courseCode } = enrollment;

      if (!name || !email || !courseCode) {
        throw new Error(`Enrollment at index ${index} is missing required fields: name, email, or courseCode`);
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new Error(`Invalid email format at index ${index}: ${email}`);
      }

      return {
        studentId: studentId || `STU${Date.now()}-${index}`,
        name: name.trim(),
        email: email.toLowerCase().trim(),
        courseCode: courseCode.toUpperCase().trim(),
        isActive: true
      };
    });

    // Use bulk insert
    const result = await StudentEnrollment.bulkCreate(validEnrollments);

    res.status(201).json({
      success: true,
      message: 'Student enrollments created successfully',
      data: {
        total: validEnrollments.length,
        inserted: result.inserted || result.insertedCount || 0,
        errors: result.errors || []
      }
    });

  } catch (error) {
    console.error('Error creating bulk enrollments:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error creating bulk enrollments'
    });
  }
});

/**
 * POST /api/students/upload
 * Upload and process student enrollment Excel/CSV file (Admin only)
 */
router.post('/upload', authenticate, authorize('admin'), upload.single('students'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded. Please provide a file with field name "students"'
      });
    }

    console.log(`Processing student file: ${req.file.filename}`);

    // Parse Excel file
    const excelParser = new ExcelParser(req.file.path);
    await excelParser.loadWorkbook();
    
    // Parse student enrollment data
    const enrollmentData = await excelParser.parseStudentEnrollments();

    if (enrollmentData.length === 0) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        error: 'No student enrollment data found in the file'
      });
    }

    // Transform data for MongoDB
    const enrollments = enrollmentData.map(entry => ({
      studentId: entry.studentId || `STU${Date.now()}-${Math.random()}`,
      name: entry.name.trim(),
      email: entry.email.toLowerCase().trim(),
      courseCode: entry.courseCode.toUpperCase().trim(),
      isActive: true
    }));

    // Bulk insert (will skip duplicates due to unique index)
    const result = await StudentEnrollment.bulkCreate(enrollments);

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      message: 'Student enrollments uploaded and processed successfully',
      data: {
        total: enrollments.length,
        inserted: result.inserted || result.insertedCount || 0,
        skipped: (result.errors || []).length,
        errors: result.errors || []
      }
    });

  } catch (error) {
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    console.error('Error processing student file:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error processing student file'
    });
  }
});

/**
 * GET /api/students
 * Get all student enrollments (with optional filters)
 * Admin: can see all, Teacher/Student: filtered by their courses
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const { courseCode, email, studentId, isActive, page = 1, limit = 100 } = req.query;
    
    const query = {};
    
    if (courseCode) {
      query.courseCode = courseCode.toUpperCase();
    }
    
    if (email) {
      query.email = email.toLowerCase();
    }
    
    if (studentId) {
      query.studentId = studentId;
    }
    
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const limitNum = parseInt(limit);

    const [enrollments, total] = await Promise.all([
      StudentEnrollment.find(query)
        .sort({ email: 1, courseCode: 1 })
        .skip(skip)
        .limit(limitNum),
      StudentEnrollment.countDocuments(query)
    ]);

    res.json({
      success: true,
      count: enrollments.length,
      total: total,
      page: parseInt(page),
      totalPages: Math.ceil(total / limitNum),
      data: enrollments
    });

  } catch (error) {
    console.error('Error fetching student enrollments:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching student enrollments'
    });
  }
});

/**
 * GET /api/students/course/:courseCode
 * Get all students enrolled in a specific course
 */
router.get('/course/:courseCode', async (req, res) => {
  try {
    const { courseCode } = req.params;
    const { isActive } = req.query;

    const query = { courseCode: courseCode.toUpperCase() };
    
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    const students = await StudentEnrollment.find(query).sort({ name: 1 });

    res.json({
      success: true,
      count: students.length,
      courseCode: courseCode.toUpperCase(),
      data: students
    });

  } catch (error) {
    console.error('Error fetching students by course:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching students by course'
    });
  }
});

/**
 * GET /api/students/email/:email
 * Get all courses for a specific student
 */
router.get('/email/:email', async (req, res) => {
  try {
    const { email } = req.params;
    const { isActive } = req.query;

    const query = { email: email.toLowerCase() };
    
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    const enrollments = await StudentEnrollment.find(query).sort({ courseCode: 1 });

    res.json({
      success: true,
      count: enrollments.length,
      email: email.toLowerCase(),
      data: enrollments
    });

  } catch (error) {
    console.error('Error fetching student courses:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching student courses'
    });
  }
});

/**
 * PUT /api/students/:id
 * Update a student enrollment (Admin only)
 */
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { name, email, courseCode, isActive } = req.body;

    const updateData = {};
    if (name) updateData.name = name.trim();
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid email format'
        });
      }
      updateData.email = email.toLowerCase().trim();
    }
    if (courseCode) updateData.courseCode = courseCode.toUpperCase().trim();
    if (isActive !== undefined) updateData.isActive = isActive;

    const enrollment = await StudentEnrollment.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        error: 'Student enrollment not found'
      });
    }

    res.json({
      success: true,
      message: 'Student enrollment updated successfully',
      data: enrollment
    });

  } catch (error) {
    console.error('Error updating student enrollment:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error updating student enrollment'
    });
  }
});

/**
 * DELETE /api/students/:id
 * Delete a student enrollment (Admin only)
 */
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const enrollment = await StudentEnrollment.findByIdAndDelete(req.params.id);

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        error: 'Student enrollment not found'
      });
    }

    res.json({
      success: true,
      message: 'Student enrollment deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting student enrollment:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error deleting student enrollment'
    });
  }
});

module.exports = router;

