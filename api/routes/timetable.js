const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin, optionalAuth } = require('../../middleware/auth');
const { saveTimetableEntries, getTimetableEntries } = require('../../services/mongoDataService');
const { parseTimetable } = require('../../excelParser');

/**
 * Upload timetable from Excel file
 * POST /api/timetable/upload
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
    const timetableData = await parseTimetable();

    if (timetableData.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No timetable data found in Excel file'
      });
    }

    // Save to database
    const results = await saveTimetableEntries(timetableData);

    res.json({
      success: true,
      message: `Timetable uploaded successfully`,
      data: {
        totalEntries: timetableData.length,
        saved: results.saved,
        errors: results.errors,
        errorsList: results.errorsList
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error uploading timetable',
      error: error.message
    });
  }
});

/**
 * Add single timetable entry
 * POST /api/timetable
 * Requires: Admin authentication
 */
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { day, time, courseCode, courseName, room, instructor, semester } = req.body;

    if (!day || !time || !time.start || !courseCode) {
      return res.status(400).json({
        success: false,
        message: 'Day, time.start, and courseCode are required'
      });
    }

    const timetableData = [{
      day: parseInt(day),
      time: {
        start: {
          hour: parseInt(time.start.hour),
          minute: parseInt(time.start.minute)
        },
        end: time.end ? {
          hour: parseInt(time.end.hour),
          minute: parseInt(time.end.minute)
        } : null
      },
      courseCode,
      courseName: courseName || '',
      room: room || '',
      instructor: instructor || '',
      semester: semester || 'SPRING-2026'
    }];

    const results = await saveTimetableEntries(timetableData);

    res.status(201).json({
      success: true,
      message: 'Timetable entry added successfully',
      data: results
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding timetable entry',
      error: error.message
    });
  }
});

/**
 * Get timetable entries
 * GET /api/timetable
 * Optional: Query params: day, courseCode, semester
 */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const filters = {};
    if (req.query.day) filters.day = parseInt(req.query.day);
    if (req.query.courseCode) filters.courseCode = req.query.courseCode;
    if (req.query.semester) filters.semester = req.query.semester;

    const entries = await getTimetableEntries(filters);

    res.json({
      success: true,
      count: entries.length,
      data: entries
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching timetable',
      error: error.message
    });
  }
});

/**
 * Get timetable by day
 * GET /api/timetable/day/:day
 */
router.get('/day/:day', optionalAuth, async (req, res) => {
  try {
    const day = parseInt(req.params.day);
    if (day < 1 || day > 7) {
      return res.status(400).json({
        success: false,
        message: 'Day must be between 1 (Monday) and 7 (Sunday)'
      });
    }

    const entries = await getTimetableEntries({ day });

    res.json({
      success: true,
      day,
      count: entries.length,
      data: entries
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching timetable',
      error: error.message
    });
  }
});

module.exports = router;
