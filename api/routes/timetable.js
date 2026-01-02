const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticateToken, requireAdmin, optionalAuth } = require('../../middleware/auth');
const { saveTimetableEntries, getTimetableEntries } = require('../../services/mongoDataService');
const { parseTimetable } = require('../../excelParser');
const { 
  formatTimetableEntries, 
  organizeDaily, 
  organizeWeekly, 
  organizeMonthly 
} = require('../../utils/timeFormatter');

// Configure multer for file uploads
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.xlsx', '.xls', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only Excel files (.xlsx, .xls, .csv) are allowed.'));
    }
  }
});

/**
 * Upload timetable from Excel file
 * POST /api/timetable/upload
 * Requires: Admin authentication, multipart/form-data with 'file' field
 */
router.post('/upload', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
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
    const { day, time, courseCode, courseName, room, instructor, semester, schema } = req.body;

    if (!day || !time || !time.start || !courseCode || !schema) {
      return res.status(400).json({
        success: false,
        message: 'Day, time.start, courseCode, and schema are required'
      });
    }

    if (!['A', 'B'].includes(schema.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'Schema must be either A or B'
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
      semester: semester || 'SPRING-2026',
      schema: schema.toUpperCase()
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
 * Optional: Query params: day, courseCode, semester, schema, view (daily|weekly|monthly)
 */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const filters = {};
    if (req.query.day) filters.day = parseInt(req.query.day);
    if (req.query.courseCode) filters.courseCode = req.query.courseCode;
    if (req.query.semester) filters.semester = req.query.semester;
    if (req.query.schema && ['A', 'B'].includes(req.query.schema.toUpperCase())) {
      filters.schema = req.query.schema.toUpperCase();
    }

    const entries = await getTimetableEntries(filters);
    const formattedEntries = formatTimetableEntries(entries);
    
    // Support different view types
    const view = req.query.view ? req.query.view.toLowerCase() : 'flat';
    
    let responseData;
    switch (view) {
      case 'daily':
        responseData = organizeDaily(formattedEntries, filters.day || null);
        break;
      case 'weekly':
        responseData = organizeWeekly(formattedEntries);
        break;
      case 'monthly':
        const weeks = req.query.weeks ? parseInt(req.query.weeks) : 4;
        responseData = organizeMonthly(formattedEntries, weeks);
        break;
      default:
        // Default: flat array (backward compatible)
        responseData = formattedEntries;
    }

    res.json({
      success: true,
      view: view === 'flat' ? undefined : view,
      count: formattedEntries.length,
      data: responseData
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
 * Optional: Query param: schema, view (flat|daily)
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

    const filters = { day };
    if (req.query.schema && ['A', 'B'].includes(req.query.schema.toUpperCase())) {
      filters.schema = req.query.schema.toUpperCase();
    }

    const entries = await getTimetableEntries(filters);
    const formattedEntries = formatTimetableEntries(entries);
    
    const view = req.query.view ? req.query.view.toLowerCase() : 'flat';
    let responseData;
    
    if (view === 'daily') {
      responseData = organizeDaily(formattedEntries, day);
    } else {
      // Default: flat array (backward compatible)
      responseData = formattedEntries;
    }

    res.json({
      success: true,
      day,
      dayName: responseData.dayName || (view === 'daily' ? responseData.dayName : undefined),
      view: view === 'flat' ? undefined : view,
      count: formattedEntries.length,
      data: responseData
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
 * Advanced search/filter for timetable (Admin only)
 * POST /api/timetable/search
 * Supports multiple filters: schema, day, courseCode, instructor, room, timeRange
 */
router.post('/search', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { schema, day, courseCode, instructor, room, semester, timeRange } = req.body;

    const filters = {};

    // Helper function to check if value is not empty
    const isValidValue = (value) => {
      return value !== null && value !== undefined && value !== '' && String(value).trim() !== '';
    };

    if (isValidValue(schema) && ['A', 'B'].includes(String(schema).toUpperCase())) {
      filters.schema = String(schema).toUpperCase();
    }

    if (isValidValue(day)) {
      if (Array.isArray(day)) {
        const validDays = day.filter(d => isValidValue(d)).map(d => parseInt(d));
        if (validDays.length > 0) {
          filters.day = { $in: validDays };
        }
      } else {
        const dayNum = parseInt(day);
        if (!isNaN(dayNum)) {
          filters.day = dayNum;
        }
      }
    }

    if (isValidValue(courseCode)) {
      if (Array.isArray(courseCode)) {
        const validCodes = courseCode.filter(c => isValidValue(c)).map(c => String(c).toUpperCase().trim());
        if (validCodes.length > 0) {
          filters.courseCode = { $in: validCodes };
        }
      } else {
        filters.courseCode = String(courseCode).toUpperCase().trim();
      }
    }

    if (isValidValue(instructor)) {
      const instructorStr = String(instructor).trim();
      // Escape special regex characters
      const escapedInstructor = instructorStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filters.instructor = { $regex: escapedInstructor, $options: 'i' };
    }

    if (isValidValue(room)) {
      const roomStr = String(room).trim();
      // Escape special regex characters
      const escapedRoom = roomStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filters.room = { $regex: escapedRoom, $options: 'i' };
    }

    if (isValidValue(semester)) {
      filters.semester = String(semester).trim();
    }

    // Time range filter (e.g., find classes between 9 AM and 12 PM)
    if (timeRange && timeRange.startHour !== undefined && timeRange.endHour !== undefined) {
      const startHour = parseInt(timeRange.startHour);
      const endHour = parseInt(timeRange.endHour);
      if (!isNaN(startHour) && !isNaN(endHour)) {
        filters['time.start.hour'] = {
          $gte: startHour,
          $lte: endHour
        };
      }
    }

    const entries = await getTimetableEntries(filters);
    const formattedEntries = formatTimetableEntries(entries);

    res.json({
      success: true,
      filters: filters,
      count: formattedEntries.length,
      data: formattedEntries
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error searching timetable',
      error: error.message
    });
  }
});

/**
 * Get all unique instructors (Admin only)
 * GET /api/timetable/instructors
 */
router.get('/instructors', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { getTimetableModel } = require('../../models/Timetable');
    const Timetable = getTimetableModel();

    const schema = req.query.schema;
    const filter = {};

    if (schema && ['A', 'B'].includes(schema.toUpperCase())) {
      filter.schema = schema.toUpperCase();
    }

    const instructors = await Timetable.distinct('instructor', filter);
    const filteredInstructors = instructors.filter(i => i && i.trim() !== '');

    res.json({
      success: true,
      count: filteredInstructors.length,
      data: filteredInstructors.sort()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching instructors',
      error: error.message
    });
  }
});

/**
 * Get all unique course codes (Admin only)
 * GET /api/timetable/courses
 */
router.get('/courses', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { getTimetableModel } = require('../../models/Timetable');
    const Timetable = getTimetableModel();

    const schema = req.query.schema;
    const filter = {};

    if (schema && ['A', 'B'].includes(schema.toUpperCase())) {
      filter.schema = schema.toUpperCase();
    }

    const courses = await Timetable.distinct('courseCode', filter);

    res.json({
      success: true,
      count: courses.length,
      data: courses.sort()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching courses',
      error: error.message
    });
  }
});

/**
 * Get timetable statistics (Admin only)
 * GET /api/timetable/stats
 */
router.get('/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { getTimetableModel } = require('../../models/Timetable');
    const Timetable = getTimetableModel();

    const totalEntries = await Timetable.countDocuments();
    const schemaACount = await Timetable.countDocuments({ schema: 'A' });
    const schemaBCount = await Timetable.countDocuments({ schema: 'B' });

    const uniqueCourses = await Timetable.distinct('courseCode');
    const uniqueInstructors = await Timetable.distinct('instructor');
    const uniqueRooms = await Timetable.distinct('room');

    const dayDistribution = await Timetable.aggregate([
      { $group: { _id: '$day', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    const schemaDistribution = await Timetable.aggregate([
      { $group: { _id: '$schema', count: { $sum: 1 } } }
    ]);

    res.json({
      success: true,
      statistics: {
        total: totalEntries,
        bySchema: {
          A: schemaACount,
          B: schemaBCount
        },
        uniqueCourses: uniqueCourses.length,
        uniqueInstructors: uniqueInstructors.filter(i => i && i.trim() !== '').length,
        uniqueRooms: uniqueRooms.filter(r => r && r.trim() !== '').length,
        byDay: dayDistribution,
        bySchemaDetailed: schemaDistribution
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics',
      error: error.message
    });
  }
});

module.exports = router;
