const express = require('express');
const multer = require('multer');
const ExcelParser = require('../../excelParser');
const Timetable = require('../../models/Timetable');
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
    cb(null, 'timetable-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: function (req, file, cb) {
    const allowedExtensions = ['.xlsx', '.xls'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files (.xlsx, .xls) are allowed'));
    }
  }
});

/**
 * POST /api/timetable/upload
 * Upload and process timetable Excel file (Admin only)
 */
router.post('/upload', authenticate, authorize('admin'), upload.single('timetable'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded. Please provide a file with field name "timetable"'
      });
    }

    console.log(`Processing timetable file: ${req.file.filename}`);

    // Parse Excel file
    const excelParser = new ExcelParser(req.file.path);
    await excelParser.loadWorkbook();
    
    // Parse timetable data
    const timetableData = await excelParser.parseTimetable();

    if (timetableData.length === 0) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        error: 'No timetable data found in the Excel file'
      });
    }

    // Transform data for MongoDB
    const timetableEntries = timetableData.map(entry => ({
      day: entry.day,
      time: entry.time,
      courseCode: entry.courseCode,
      courseName: entry.courseName || '',
      room: entry.room || '',
      instructor: entry.instructor || '',
      isActive: true
    }));

    // Option 1: Replace all existing entries (delete and insert)
    // Option 2: Upsert (update existing, insert new)
    // Option 3: Add new entries only
    
    // Using Option 1: Clear existing and insert new (you can change this)
    const deleteResult = await Timetable.deleteMany({});
    console.log(`Deleted ${deleteResult.deletedCount} existing timetable entries`);

    // Insert new entries
    const insertResult = await Timetable.insertMany(timetableEntries);

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      message: 'Timetable uploaded and processed successfully',
      data: {
        totalEntries: insertResult.length,
        deleted: deleteResult.deletedCount,
        inserted: insertResult.length
      }
    });

  } catch (error) {
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    console.error('Error processing timetable:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error processing timetable file'
    });
  }
});

/**
 * GET /api/timetable
 * Get all timetable entries (with optional filters)
 * Accessible by: Admin, Teacher, Student
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const { day, courseCode, isActive } = req.query;
    
    const query = {};
    
    if (day) {
      query.day = parseInt(day);
    }
    
    if (courseCode) {
      query.courseCode = courseCode.toUpperCase();
    }
    
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    const timetable = await Timetable.find(query).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });

    res.json({
      success: true,
      count: timetable.length,
      data: timetable
    });

  } catch (error) {
    console.error('Error fetching timetable:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching timetable'
    });
  }
});

/**
 * GET /api/timetable/:id
 * Get a specific timetable entry
 * Accessible by: Admin, Teacher, Student
 */
router.get('/:id', authenticate, async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);
    
    if (!timetable) {
      return res.status(404).json({
        success: false,
        error: 'Timetable entry not found'
      });
    }

    res.json({
      success: true,
      data: timetable
    });

  } catch (error) {
    console.error('Error fetching timetable entry:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching timetable entry'
    });
  }
});

/**
 * DELETE /api/timetable
 * Delete all timetable entries (Admin only)
 */
router.delete('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await Timetable.deleteMany({});
    
    res.json({
      success: true,
      message: `Deleted ${result.deletedCount} timetable entries`
    });

  } catch (error) {
    console.error('Error deleting timetable:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error deleting timetable'
    });
  }
});

module.exports = router;

