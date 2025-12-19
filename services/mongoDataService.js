const Timetable = require('../models/Timetable');
const StudentEnrollment = require('../models/Student');

/**
 * MongoDB Data Service
 * Provides methods to fetch data from MongoDB for the notification system
 */
class MongoDataService {
  /**
   * Get all active timetable entries
   */
  async getTimetable() {
    try {
      const timetable = await Timetable.find({ isActive: true })
        .sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });
      
      // Transform to match the format expected by notification scheduler
      return timetable.map(entry => ({
        day: entry.day,
        time: entry.time,
        courseCode: entry.courseCode,
        courseName: entry.courseName || '',
        room: entry.room || '',
        instructor: entry.instructor || '',
        _id: entry._id
      }));
    } catch (error) {
      console.error('Error fetching timetable from MongoDB:', error);
      throw error;
    }
  }

  /**
   * Get all active student enrollments
   */
  async getStudentEnrollments() {
    try {
      const enrollments = await StudentEnrollment.find({ isActive: true });
      
      // Transform to match the format expected by notification scheduler
      return enrollments.map(enrollment => ({
        studentId: enrollment.studentId,
        name: enrollment.name,
        email: enrollment.email,
        courseCode: enrollment.courseCode,
        _id: enrollment._id
      }));
    } catch (error) {
      console.error('Error fetching student enrollments from MongoDB:', error);
      throw error;
    }
  }

  /**
   * Get students enrolled in a specific course
   */
  async getStudentsByCourse(courseCode) {
    try {
      const students = await StudentEnrollment.findByCourseCode(courseCode, true);
      return students.map(enrollment => ({
        studentId: enrollment.studentId,
        name: enrollment.name,
        email: enrollment.email,
        courseCode: enrollment.courseCode
      }));
    } catch (error) {
      console.error(`Error fetching students for course ${courseCode}:`, error);
      throw error;
    }
  }

  /**
   * Get timetable entries for a specific day
   */
  async getTimetableByDay(day) {
    try {
      const timetable = await Timetable.find({ 
        day: day, 
        isActive: true 
      }).sort({ 'time.start.hour': 1, 'time.start.minute': 1 });
      
      return timetable.map(entry => ({
        day: entry.day,
        time: entry.time,
        courseCode: entry.courseCode,
        courseName: entry.courseName || '',
        room: entry.room || '',
        instructor: entry.instructor || ''
      }));
    } catch (error) {
      console.error(`Error fetching timetable for day ${day}:`, error);
      throw error;
    }
  }

  /**
   * Get statistics
   */
  async getStatistics() {
    try {
      const [timetableCount, enrollmentCount, courseCount, studentCount] = await Promise.all([
        Timetable.countDocuments({ isActive: true }),
        StudentEnrollment.countDocuments({ isActive: true }),
        StudentEnrollment.distinct('courseCode', { isActive: true }),
        StudentEnrollment.distinct('email', { isActive: true })
      ]);

      return {
        timetableEntries: timetableCount,
        enrollments: enrollmentCount,
        uniqueCourses: courseCount.length,
        uniqueStudents: studentCount.length
      };
    } catch (error) {
      console.error('Error fetching statistics:', error);
      throw error;
    }
  }
}

module.exports = new MongoDataService();

