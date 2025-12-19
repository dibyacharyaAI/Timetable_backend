const express = require('express');
const Timetable = require('../../models/Timetable');
const StudentEnrollment = require('../../models/Student');
const { authenticate } = require('../../middleware/auth');

const router = express.Router();

/**
 * GET /api/schedule/my-schedule
 * Get schedule for current user (Student or Teacher)
 */
router.get('/my-schedule', authenticate, async (req, res) => {
  try {
    const user = req.user;
    let schedule = [];

    if (user.role === 'student') {
      // Get all courses the student is enrolled in
      const enrollments = await StudentEnrollment.find({
        email: user.email,
        isActive: true
      });

      if (enrollments.length === 0) {
        return res.json({
          success: true,
          message: 'No enrollments found',
          data: {
            schedule: [],
            courses: []
          }
        });
      }

      const courseCodes = enrollments.map(e => e.courseCode);

      // Get timetable entries for enrolled courses
      schedule = await Timetable.find({
        courseCode: { $in: courseCodes },
        isActive: true
      }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });

      res.json({
        success: true,
        data: {
          user: {
            name: user.name,
            email: user.email,
            role: user.role
          },
          enrollments: enrollments.map(e => ({
            courseCode: e.courseCode,
            enrolledAt: e.enrolledAt
          })),
          schedule: schedule.map(entry => ({
            _id: entry._id,
            day: entry.day,
            dayName: entry.getDayName(),
            time: entry.time,
            formattedTime: entry.getFormattedTime(),
            courseCode: entry.courseCode,
            courseName: entry.courseName,
            room: entry.room,
            instructor: entry.instructor
          }))
        }
      });

    } else if (user.role === 'teacher') {
      // Get courses the teacher teaches
      if (!user.teachingCourses || user.teachingCourses.length === 0) {
        return res.json({
          success: true,
          message: 'No courses assigned',
          data: {
            schedule: [],
            courses: []
          }
        });
      }

      // Get timetable entries for courses they teach
      schedule = await Timetable.find({
        courseCode: { $in: user.teachingCourses },
        isActive: true
      }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });

      // Get enrollment counts for each course
      const courseStats = await Promise.all(
        user.teachingCourses.map(async (courseCode) => {
          const count = await StudentEnrollment.countDocuments({
            courseCode: courseCode,
            isActive: true
          });
          return { courseCode, studentCount: count };
        })
      );

      res.json({
        success: true,
        data: {
          user: {
            name: user.name,
            email: user.email,
            role: user.role
          },
          courses: user.teachingCourses,
          courseStats: courseStats,
          schedule: schedule.map(entry => ({
            _id: entry._id,
            day: entry.day,
            dayName: entry.getDayName(),
            time: entry.time,
            formattedTime: entry.getFormattedTime(),
            courseCode: entry.courseCode,
            courseName: entry.courseName,
            room: entry.room,
            instructor: entry.instructor,
            studentCount: courseStats.find(s => s.courseCode === entry.courseCode)?.studentCount || 0
          }))
        }
      });

    } else {
      // Admin - return all schedules
      schedule = await Timetable.find({ isActive: true })
        .sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });

      res.json({
        success: true,
        data: {
          user: {
            name: user.name,
            email: user.email,
            role: user.role
          },
          schedule: schedule.map(entry => ({
            _id: entry._id,
            day: entry.day,
            dayName: entry.getDayName(),
            time: entry.time,
            formattedTime: entry.getFormattedTime(),
            courseCode: entry.courseCode,
            courseName: entry.courseName,
            room: entry.room,
            instructor: entry.instructor
          }))
        }
      });
    }

  } catch (error) {
    console.error('Error fetching schedule:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching schedule'
    });
  }
});

/**
 * GET /api/schedule/course/:courseCode
 * Get schedule for a specific course (Teacher and Admin can view any course)
 */
router.get('/course/:courseCode', authenticate, async (req, res) => {
  try {
    const { courseCode } = req.params;
    const user = req.user;

    // Check access
    if (user.role === 'student') {
      // Students can only view courses they're enrolled in
      const enrollment = await StudentEnrollment.findOne({
        email: user.email,
        courseCode: courseCode.toUpperCase(),
        isActive: true
      });

      if (!enrollment) {
        return res.status(403).json({
          success: false,
          error: 'You are not enrolled in this course'
        });
      }
    } else if (user.role === 'teacher') {
      // Teachers can only view courses they teach
      if (!user.teachingCourses || !user.teachingCourses.includes(courseCode.toUpperCase())) {
        return res.status(403).json({
          success: false,
          error: 'You are not assigned to teach this course'
        });
      }
    }
    // Admin can view any course

    // Get timetable entries
    const schedule = await Timetable.find({
      courseCode: courseCode.toUpperCase(),
      isActive: true
    }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });

    // Get enrolled students (for teachers and admins)
    let students = [];
    if (user.role === 'teacher' || user.role === 'admin') {
      students = await StudentEnrollment.find({
        courseCode: courseCode.toUpperCase(),
        isActive: true
      }).sort({ name: 1 });
    }

    res.json({
      success: true,
      data: {
        courseCode: courseCode.toUpperCase(),
        schedule: schedule.map(entry => ({
          _id: entry._id,
          day: entry.day,
          dayName: entry.getDayName(),
          time: entry.time,
          formattedTime: entry.getFormattedTime(),
          courseCode: entry.courseCode,
          courseName: entry.courseName,
          room: entry.room,
          instructor: entry.instructor
        })),
        students: students.map(s => ({
          studentId: s.studentId,
          name: s.name,
          email: s.email
        }))
      }
    });

  } catch (error) {
    console.error('Error fetching course schedule:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching course schedule'
    });
  }
});

/**
 * GET /api/schedule/day/:day
 * Get schedule for a specific day (1-7, where 1=Monday, 7=Sunday)
 */
router.get('/day/:day', authenticate, async (req, res) => {
  try {
    const day = parseInt(req.params.day);
    const user = req.user;

    if (day < 1 || day > 7) {
      return res.status(400).json({
        success: false,
        error: 'Day must be between 1 (Monday) and 7 (Sunday)'
      });
    }

    let query = { day: day, isActive: true };

    // Role-based filtering
    if (user.role === 'student') {
      const enrollments = await StudentEnrollment.find({
        email: user.email,
        isActive: true
      });
      const courseCodes = enrollments.map(e => e.courseCode);
      query.courseCode = { $in: courseCodes };
    } else if (user.role === 'teacher') {
      if (user.teachingCourses && user.teachingCourses.length > 0) {
        query.courseCode = { $in: user.teachingCourses };
      } else {
        query.courseCode = { $in: [] };
      }
    }
    // Admin sees all

    const schedule = await Timetable.find(query)
      .sort({ 'time.start.hour': 1, 'time.start.minute': 1 });

    const dayNames = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    res.json({
      success: true,
      data: {
        day: day,
        dayName: dayNames[day],
        schedule: schedule.map(entry => ({
          _id: entry._id,
          day: entry.day,
          dayName: entry.getDayName(),
          time: entry.time,
          formattedTime: entry.getFormattedTime(),
          courseCode: entry.courseCode,
          courseName: entry.courseName,
          room: entry.room,
          instructor: entry.instructor
        }))
      }
    });

  } catch (error) {
    console.error('Error fetching day schedule:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching day schedule'
    });
  }
});

module.exports = router;

