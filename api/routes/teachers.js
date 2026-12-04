const express = require('express');
const router = express.Router();
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const { authenticateToken, requireAdmin } = require('../../middleware/auth');
const { getTeacherAssignmentModel } = require('../../models/TeacherAssignment');
const { getStudentModel } = require('../../models/Student');
const { getTimetableModel } = require('../../models/Timetable');
const { formatTimetableEntries } = require('../../utils/timeFormatter');

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

/**
 * Upload teacher-course mapping
 * POST /api/teachers/upload-assignments
 * Requires: Admin authentication, CSV file
 * CSV Format (recommended): email, courseCode, schema, section, semester
 * - section  (optional but strongly recommended): e.g. B4, B7, A1
 * - semester (optional): defaults to SPRING-2026
 */
router.post('/upload-assignments', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'CSV file is required. Upload file with field name "file"'
      });
    }

    const assignments = [];
    const errors = [];

    // Read and parse CSV
    fs.createReadStream(req.file.path)
      .pipe(csv())
      .on('data', (row) => {
        // Expected columns: email, courseCode, schema, section?, semester?
        const email = row.email || row.Email;
        const courseCode = row.courseCode || row.CourseCode || row['Course Code'];
        const schema = row.schema || row.Schema;
        const section = row.section || row.Section;
        const semester = row.semester || row.Semester;

        if (email && courseCode && schema) {
          assignments.push({
            email: email.toLowerCase().trim(),
            courseCode: courseCode.toUpperCase().trim(),
            schema: schema.toUpperCase().trim(),
            section: section ? String(section).trim().toUpperCase() : null,
            semester: semester ? String(semester).trim() : 'SPRING-2026'
          });
        }
      })
      .on('end', async () => {
        try {
          const Student = getStudentModel();
          const TeacherAssignment = getTeacherAssignmentModel();

          let saved = 0;
          let skipped = 0;

          for (const assignment of assignments) {
            // Find teacher by email
            const teacher = await Student.findOne({
              email: assignment.email,
              role: 'teacher'
            });

            if (!teacher) {
              errors.push(`Teacher not found: ${assignment.email}`);
              skipped++;
              continue;
            }

            // Validate schema
            if (!['A', 'B'].includes(assignment.schema)) {
              errors.push(`Invalid schema for ${assignment.email}, ${assignment.courseCode}: ${assignment.schema}`);
              skipped++;
              continue;
            }

            // Create or update assignment
            try {
              await TeacherAssignment.findOneAndUpdate(
                {
                  teacher: teacher._id,
                  courseCode: assignment.courseCode,
                  schema: assignment.schema,
                  section: assignment.section || null,
                  semester: assignment.semester || 'SPRING-2026'
                },
                {
                  teacher: teacher._id,
                  courseCode: assignment.courseCode,
                  schema: assignment.schema,
                  section: assignment.section || null,
                  semester: assignment.semester || 'SPRING-2026',
                  isActive: true
                },
                { upsert: true, new: true }
              );
              saved++;
            } catch (err) {
              errors.push(`Error saving ${assignment.email}, ${assignment.courseCode}: ${err.message}`);
              skipped++;
            }
          }

          // Clean up uploaded file
          fs.unlinkSync(req.file.path);

          res.json({
            success: true,
            message: 'Teacher assignments uploaded successfully',
            data: {
              total: assignments.length,
              saved,
              skipped,
              errors
            }
          });
        } catch (error) {
          // Clean up uploaded file
          if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
          }

          res.status(500).json({
            success: false,
            message: 'Error processing assignments',
            error: error.message
          });
        }
      })
      .on('error', (error) => {
        // Clean up uploaded file
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }

        res.status(500).json({
          success: false,
          message: 'Error reading CSV file',
          error: error.message
        });
      });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error uploading teacher assignments',
      error: error.message
    });
  }
});

/**
 * Get teacher's assigned courses
 * GET /api/teachers/my-courses
 * Requires: Teacher authentication
 */
router.get('/my-courses', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'teacher') {
      return res.status(403).json({
        success: false,
        message: 'Teacher access required'
      });
    }

    const TeacherAssignment = getTeacherAssignmentModel();
    const assignments = await TeacherAssignment.find({
      teacher: req.user._id,
      isActive: true
    }).select('courseCode schema semester');

    res.json({
      success: true,
      count: assignments.length,
      data: assignments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching teacher courses',
      error: error.message
    });
  }
});

/**
 * Get teacher's timetable (filtered by their assigned courses)
 * GET /api/teachers/my-timetable
 * Requires: Teacher authentication
 * Query params: schema (optional, A or B)
 */
router.get('/my-timetable', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'teacher') {
      return res.status(403).json({
        success: false,
        message: 'Teacher access required'
      });
    }

    const TeacherAssignment = getTeacherAssignmentModel();
    const Timetable = getTimetableModel();

    // Get teacher's assigned courses
    const assignmentFilter = {
      teacher: req.user._id,
      isActive: true
    };

    if (req.query.schema && ['A', 'B'].includes(req.query.schema.toUpperCase())) {
      assignmentFilter.schema = req.query.schema.toUpperCase();
    }

    const assignments = await TeacherAssignment.find(assignmentFilter);

    if (assignments.length === 0) {
      return res.json({
        success: true,
        message: 'No courses assigned',
        count: 0,
        data: []
      });
    }

    // Build OR query for each schema-course-section combination
    // Teachers teach specific sections, so we must match by section
    const orConditions = assignments.map(assignment => {
      const condition = {
        schema: assignment.schema,
        courseCode: assignment.courseCode,
        day: { $gte: 1, $lte: 5 } // Only Monday (1) through Friday (5)
      };

      // If section information is present in the assignment, use it for exact matching
      // This ensures teachers only see classes for their assigned sections
      // Normalize section to uppercase for consistent matching (timetable sections are normalized on save)
      if (assignment.section) {
        const normalizedSection = String(assignment.section).trim().toUpperCase();
        condition.section = normalizedSection;
      }
      // Note: If assignment has no section, we don't match any timetable entries
      // (prevents showing all sections when teacher should only see specific ones)

      return condition;
    });

    // Log for debugging
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Teacher Timetable] Teacher ${req.user.email} - ${assignments.length} assignments`);
      assignments.forEach(a => {
        console.log(`  Assignment: ${a.courseCode} (${a.schema}), Section: ${a.section || 'N/A'}`);
      });
    }

    const timetableEntries = await Timetable.find({
      $or: orConditions
    }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 }).lean();

    // Log results for debugging
    if (process.env.NODE_ENV !== 'production') {
      const bySection = {};
      timetableEntries.forEach(entry => {
        const section = entry.section || 'NO_SECTION';
        if (!bySection[section]) bySection[section] = 0;
        bySection[section]++;
      });
      console.log(`[Teacher Timetable] Found ${timetableEntries.length} entries by section:`, bySection);
    }

    // Detect and handle conflicts
    const { detectConflicts, removeConflicts } = require('../../utils/conflictDetector');
    const conflicts = detectConflicts(timetableEntries);
    const conflictFreeEntries = removeConflicts(timetableEntries, conflicts);

    const formattedEntries = formatTimetableEntries(conflictFreeEntries);

    res.json({
      success: true,
      count: formattedEntries.length,
      data: formattedEntries,
      conflicts: conflicts.length > 0 ? {
        count: conflicts.length,
        details: conflicts,
        warning: 'Some classes were removed due to scheduling conflicts'
      } : undefined
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching teacher timetable',
      error: error.message
    });
  }
});

/**
 * Get professor availability (Admin only)
 * GET /api/teachers/availability/:teacherId
 * Requires: Admin authentication
 * Shows: current schedule, free slots, schema info, course details
 */
router.get('/availability/:teacherId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Student = getStudentModel();
    const TeacherAssignment = getTeacherAssignmentModel();
    const Timetable = getTimetableModel();

    // Find teacher
    const teacher = await Student.findById(req.params.teacherId);
    if (!teacher || teacher.role !== 'teacher') {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    // Get teacher's assigned courses
    const assignments = await TeacherAssignment.find({
      teacher: teacher._id,
      isActive: true
    });

    if (assignments.length === 0) {
      return res.json({
        success: true,
        message: 'No courses assigned to this teacher',
        teacher: {
          id: teacher._id,
          name: teacher.name,
          email: teacher.email
        },
        schedule: [],
        freeSlots: []
      });
    }

    // Build query for timetable - group by schema, courseCode, and section
    // If teacher has section assignments, only return entries for those sections
    // If no section assigned, return all entries for that course/schema
    const orConditions = [];
    
    assignments.forEach(assignment => {
      const condition = {
        schema: assignment.schema,
        courseCode: assignment.courseCode
      };

      // If section is assigned, filter by that specific section
      // Normalize section to uppercase for consistent matching
      if (assignment.section) {
        condition.section = String(assignment.section).trim().toUpperCase();
      } else {
        // If no section assigned, don't filter by section (will match all sections)
        // This handles cases where teacher teaches all sections of a course
        condition.section = { $exists: true }; // Match entries that have any section
      }

      orConditions.push(condition);
    });

    const schedule = await Timetable.find({
      $or: orConditions
    }).sort({ schema: 1, day: 1, 'time.start.hour': 1, 'time.start.minute': 1 }).lean();

    // Detect conflicts for this teacher
    const { detectConflicts } = require('../../utils/conflictDetector');
    const conflicts = detectConflicts(schedule);

    // Calculate free slots (working hours: 8 AM - 6 PM, Monday-Friday)
    const freeSlots = calculateFreeSlots(schedule);
    const formattedSchedule = formatTimetableEntries(schedule);

    res.json({
      success: true,
      teacher: {
        id: teacher._id,
        name: teacher.name,
        email: teacher.email
      },
      schemas: [...new Set(assignments.map(a => a.schema))],
      currentSchedule: formattedSchedule,
      freeSlots,
      conflicts: conflicts.length > 0 ? {
        count: conflicts.length,
        details: conflicts,
        warning: 'This teacher has scheduling conflicts!'
      } : undefined,
      statistics: {
        totalClasses: schedule.length,
        schemasTeaching: [...new Set(schedule.map(s => s.schema))],
        coursesTeaching: [...new Set(schedule.map(s => s.courseCode))],
        conflictCount: conflicts.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching teacher availability',
      error: error.message
    });
  }
});

/**
 * Helper function to calculate free time slots
 */
function calculateFreeSlots(schedule) {
  const WORK_START = 8;  // 8 AM
  const WORK_END = 18;   // 6 PM
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  const freeSlots = [];

  // Group schedule by day and schema
  const scheduleByDaySchema = {};
  schedule.forEach(entry => {
    const key = `${entry.schema}-${entry.day}`;
    if (!scheduleByDaySchema[key]) {
      scheduleByDaySchema[key] = [];
    }
    scheduleByDaySchema[key].push({
      start: entry.time.start.hour + entry.time.start.minute / 60,
      end: entry.time.end ? entry.time.end.hour + entry.time.end.minute / 60 : entry.time.start.hour + 1
    });
  });

  // For each schema and day, find free slots
  const schemas = [...new Set(schedule.map(s => s.schema))];
  schemas.forEach(schema => {
    for (let day = 1; day <= 5; day++) {
      const key = `${schema}-${day}`;
      const daySchedule = scheduleByDaySchema[key] || [];

      // Sort by start time
      daySchedule.sort((a, b) => a.start - b.start);

      let currentTime = WORK_START;

      daySchedule.forEach(slot => {
        if (slot.start > currentTime) {
          // Found a free slot
          freeSlots.push({
            schema,
            day,
            dayName: DAYS[day - 1],
            start: {
              hour: Math.floor(currentTime),
              minute: Math.round((currentTime % 1) * 60)
            },
            end: {
              hour: Math.floor(slot.start),
              minute: Math.round((slot.start % 1) * 60)
            }
          });
        }
        currentTime = Math.max(currentTime, slot.end);
      });

      // Check for free time after last class
      if (currentTime < WORK_END) {
        freeSlots.push({
          schema,
          day,
          dayName: DAYS[day - 1],
          start: {
            hour: Math.floor(currentTime),
            minute: Math.round((currentTime % 1) * 60)
          },
          end: {
            hour: WORK_END,
            minute: 0
          }
        });
      }
    }
  });

  return freeSlots;
}

/**
 * Check for scheduling conflicts across all teachers (Admin only)
 * GET /api/teachers/conflicts
 */
router.get('/conflicts', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { getTeacherAssignmentModel } = require('../../models/TeacherAssignment');
    const TeacherAssignment = getTeacherAssignmentModel();
    const Timetable = getTimetableModel();
    const { checkAllTeacherConflicts } = require('../../utils/conflictDetector');

    // Get all timetable entries
    const allEntries = await Timetable.find({}).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 }).lean();
    
    // Get all teacher assignments (convert to plain objects to avoid Mongoose document issues)
    const allAssignments = await TeacherAssignment.find({ isActive: true }).lean();

    // Check for conflicts
    const teacherConflicts = await checkAllTeacherConflicts(allEntries, allAssignments);

    const totalConflicts = Object.values(teacherConflicts).reduce((sum, tc) => sum + tc.conflictCount, 0);
    const teachersWithConflicts = Object.keys(teacherConflicts).length;

    // Calculate unique teachers safely
    const uniqueTeacherIds = new Set();
    allAssignments.forEach(a => {
      if (a.teacher) {
        const teacherId = a.teacher._id ? a.teacher._id.toString() : a.teacher.toString();
        uniqueTeacherIds.add(teacherId);
      }
    });

    res.json({
      success: true,
      summary: {
        totalConflicts,
        teachersWithConflicts,
        totalTeachers: uniqueTeacherIds.size
      },
      conflicts: teacherConflicts,
      message: teachersWithConflicts > 0 
        ? `Found ${totalConflicts} conflicts affecting ${teachersWithConflicts} teacher(s)`
        : 'No scheduling conflicts found'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error checking conflicts',
      error: error.message
    });
  }
});

/**
 * Get all teachers with their assignments (Admin only)
 * GET /api/teachers
 * Query params:
 *   - schema (optional): Filter by schema (A or B)
 *   - courseCode (optional): Filter by course code
 *   - section (optional): Filter by section
 */
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Student = getStudentModel();
    const TeacherAssignment = getTeacherAssignmentModel();

    // Build filter for teachers
    const teacherFilter = { role: 'teacher', isActive: true };
    
    // Build filter for assignments
    const assignmentFilter = { isActive: true };
    
    // Optional filters
    if (req.query.schema && ['A', 'B'].includes(req.query.schema.toUpperCase())) {
      assignmentFilter.schema = req.query.schema.toUpperCase();
    }
    
    if (req.query.courseCode) {
      assignmentFilter.courseCode = String(req.query.courseCode).toUpperCase().trim();
    }
    
    if (req.query.section) {
      assignmentFilter.section = String(req.query.section).toUpperCase().trim();
    }

    // Get all teachers
    const teachers = await Student.find(teacherFilter).select('-password').sort({ name: 1 });

    // Get all assignments matching the filter
    const allAssignments = await TeacherAssignment.find(assignmentFilter)
      .select('teacher courseCode schema section semester')
      .lean();

    // Create a map of teacher ID to assignments
    const assignmentsByTeacher = new Map();
    allAssignments.forEach(assignment => {
      const teacherId = assignment.teacher.toString();
      if (!assignmentsByTeacher.has(teacherId)) {
        assignmentsByTeacher.set(teacherId, []);
      }
      assignmentsByTeacher.get(teacherId).push({
        courseCode: assignment.courseCode,
        schema: assignment.schema,
        section: assignment.section || null,
        semester: assignment.semester || 'SPRING-2026'
      });
    });

    // Build response with teachers and their assignments
    const teachersWithAssignments = teachers.map(teacher => {
      const teacherId = teacher._id.toString();
      const assignments = assignmentsByTeacher.get(teacherId) || [];
      
      // Group assignments by course for better organization
      const assignmentsByCourse = {};
      assignments.forEach(assignment => {
        const key = `${assignment.courseCode}-${assignment.schema}`;
        if (!assignmentsByCourse[key]) {
          assignmentsByCourse[key] = {
            courseCode: assignment.courseCode,
            schema: assignment.schema,
            sections: [],
            semester: assignment.semester
          };
        }
        if (assignment.section) {
          assignmentsByCourse[key].sections.push(assignment.section);
        }
      });

      // Convert to array and sort sections
      const organizedAssignments = Object.values(assignmentsByCourse).map(course => {
        course.sections.sort();
        return course;
      });

      return {
        id: teacher._id,
        name: teacher.name,
        email: teacher.email,
        studentId: teacher.studentId,
        phone: teacher.phone || null,
        assignments: organizedAssignments,
        assignmentsDetailed: assignments, // Full list with all section entries
        totalAssignments: assignments.length,
        uniqueCourses: organizedAssignments.length,
        schemasTeaching: [...new Set(assignments.map(a => a.schema))].sort(),
        sectionsTeaching: [...new Set(assignments.filter(a => a.section).map(a => a.section))].sort()
      };
    });

    // Filter out teachers with no assignments if filter is applied
    let filteredTeachers = teachersWithAssignments;
    if (req.query.schema || req.query.courseCode || req.query.section) {
      filteredTeachers = teachersWithAssignments.filter(teacher => teacher.totalAssignments > 0);
    }

    // Calculate summary statistics
    const summary = {
      totalTeachers: filteredTeachers.length,
      teachersWithAssignments: filteredTeachers.filter(t => t.totalAssignments > 0).length,
      totalAssignments: filteredTeachers.reduce((sum, t) => sum + t.totalAssignments, 0),
      uniqueCourses: [...new Set(filteredTeachers.flatMap(t => t.assignments.map(a => a.courseCode)))].length,
      schemas: [...new Set(filteredTeachers.flatMap(t => t.schemasTeaching))].sort()
    };

    res.json({
      success: true,
      count: filteredTeachers.length,
      summary: summary,
      data: filteredTeachers
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching teachers',
      error: error.message
    });
  }
});

module.exports = router;
