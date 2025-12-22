const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin, optionalAuth } = require('../../middleware/auth');
const { 
  saveEnrollments, 
  getStudentTimetable, 
  getAllStudents,
  getCourseEnrollments 
} = require('../../services/mongoDataService');
const { parseStudentEnrollments } = require('../../excelParser');

/**
 * Upload students from Excel file
 * POST /api/students/upload
 * Requires: Admin authentication, multipart/form-data with 'file' field
 */
router.post('/upload', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Excel file is required. Upload file with field name "file"'
      });
    }

    // Parse Excel file
    const { loadWorkbook } = require('../../excelParser');
    await loadWorkbook(req.file.path);
    const enrollmentsData = await parseStudentEnrollments();

    if (enrollmentsData.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No student enrollment data found in Excel file'
      });
    }

    // Save to database
    const results = await saveEnrollments(enrollmentsData);

    res.json({
      success: true,
      message: `Students uploaded successfully`,
      data: {
        totalEntries: enrollmentsData.length,
        saved: results.saved,
        errors: results.errors,
        errorsList: results.errorsList
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error uploading students',
      error: error.message
    });
  }
});

/**
 * Get student's timetable (classes for enrolled courses)
 * GET /api/students/timetable?email=student@example.com
 */
router.get('/timetable', async (req, res) => {
  try {
    const email = req.query.email;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email parameter is required. Use ?email=student@example.com'
      });
    }

    const timetable = await getStudentTimetable(email);

    res.json({
      success: true,
      data: timetable
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching student timetable',
      error: error.message
    });
  }
});

/**
 * Get all students
 * GET /api/students
 * Requires: Admin authentication
 */
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const filters = {};
    if (req.query.isActive !== undefined) {
      filters.isActive = req.query.isActive === 'true';
    }

    const students = await getAllStudents(filters);

    res.json({
      success: true,
      count: students.length,
      data: students
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching students',
      error: error.message
    });
  }
});

/**
 * Get enrollments for a course
 * GET /api/students/course/:courseCode
 * Requires: Admin authentication
 */
router.get('/course/:courseCode', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { courseCode } = req.params;
    const enrollments = await getCourseEnrollments(courseCode);

    res.json({
      success: true,
      courseCode: courseCode.toUpperCase(),
      count: enrollments.length,
      data: enrollments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching course enrollments',
      error: error.message
    });
  }
});

module.exports = router;
