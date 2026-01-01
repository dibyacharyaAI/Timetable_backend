const { getTimetableModel } = require('../models/Timetable');
const { getStudentModel } = require('../models/Student');
const { getEnrollmentModel } = require('../models/Enrollment');

/**
 * Save timetable entries to database
 */
async function saveTimetableEntries(timetableData) {
  try {
    const Timetable = getTimetableModel();
    const results = {
      saved: 0,
      errors: 0,
      errorsList: []
    };

    for (const entry of timetableData) {
      try {
        // Skip entries for Saturday (6) and Sunday (7) - only weekdays allowed
        if (entry.day === 6 || entry.day === 7) {
          results.errors++;
          results.errorsList.push({
            entry,
            error: 'Weekend days (Saturday/Sunday) are not allowed. Only weekdays (Monday-Friday) are supported.'
          });
          continue;
        }
        
        // Check if entry already exists (same day, time, course, and schema)
        const existing = await Timetable.findOne({
          day: entry.day,
          'time.start.hour': entry.time.start.hour,
          'time.start.minute': entry.time.start.minute,
          courseCode: entry.courseCode.toUpperCase(),
          schema: entry.schema || 'A' // Include schema in duplicate check
        });

        if (existing) {
          // Update existing entry (merge room, instructor if new values provided)
          await Timetable.findByIdAndUpdate(existing._id, {
            courseCode: entry.courseCode.toUpperCase(),
            courseName: entry.courseName || existing.courseName,
            room: entry.room || existing.room,
            instructor: entry.instructor || existing.instructor,
            semester: entry.semester || existing.semester,
            schema: entry.schema || existing.schema || 'A',
            time: entry.time,
            updatedAt: new Date()
          });
        } else {
          // Create new entry
          await Timetable.create({
            ...entry,
            courseCode: entry.courseCode.toUpperCase(),
            schema: entry.schema || 'A' // Ensure schema is set
          });
        }
        results.saved++;
      } catch (error) {
        results.errors++;
        results.errorsList.push({
          entry,
          error: error.message
        });
      }
    }

    return results;
  } catch (error) {
    throw new Error(`Error saving timetable: ${error.message}`);
  }
}

/**
 * Get timetable entries from database
 */
async function getTimetableEntries(filters = {}) {
  try {
    const Timetable = getTimetableModel();
    const query = {};

    if (filters.day) query.day = filters.day;
    if (filters.courseCode) query.courseCode = filters.courseCode.toUpperCase();
    if (filters.semester) query.semester = filters.semester;

    const entries = await Timetable.find(query).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });
    return entries;
  } catch (error) {
    throw new Error(`Error fetching timetable: ${error.message}`);
  }
}

/**
 * Save or update student in database
 */
async function saveOrUpdateStudent(studentData) {
  try {
    const Student = getStudentModel();
    
    // Check if student exists by email
    let student = await Student.findOne({ email: studentData.email.toLowerCase() });

    if (student) {
      // Update existing student
      student.name = studentData.name || student.name;
      student.studentId = studentData.studentId || student.studentId;
      student.phone = studentData.phone || student.phone;
      student.isActive = studentData.isActive !== undefined ? studentData.isActive : student.isActive;
      if (studentData.role) {
        student.role = studentData.role;
      }
      await student.save();
    } else {
      // Create new student
      student = await Student.create({
        ...studentData,
        email: studentData.email.toLowerCase()
      });
    }

    return student;
  } catch (error) {
    throw new Error(`Error saving student: ${error.message}`);
  }
}

/**
 * Save student enrollments
 */
async function saveEnrollments(enrollmentsData) {
  try {
    const Enrollment = getEnrollmentModel();
    const Student = getStudentModel();
    const results = {
      saved: 0,
      errors: 0,
      errorsList: []
    };

    for (const enrollment of enrollmentsData) {
      try {
        // Find or create student
        let student = await Student.findOne({ email: enrollment.email.toLowerCase() });

        if (!student) {
          const role = enrollment.role || 'student';
          const defaultPassword = role === 'teacher' ? 'teacher123' : 'student123';

          student = await Student.create({
            name: enrollment.name,
            email: enrollment.email.toLowerCase(),
            studentId: enrollment.studentId || null,
            role,
            // Default password based on role; can be changed later by user
            password: defaultPassword
          });
        } else if (enrollment.role && student.role !== enrollment.role) {
          // Optionally update role if provided
          student.role = enrollment.role;
          await student.save();
        }

        // If student exists but has no password yet, assign default based on role
        if (!student.password) {
          const role = student.role || enrollment.role || 'student';
          const defaultPassword = role === 'teacher' ? 'teacher123' : 'student123';
          student.password = defaultPassword;
          await student.save();
        }

        // Check if enrollment already exists
        const existing = await Enrollment.findOne({
          student: student._id,
          courseCode: enrollment.courseCode.toUpperCase(),
          semester: enrollment.semester || 'SPRING-2026'
        });

        if (!existing) {
          await Enrollment.create({
            student: student._id,
            courseCode: enrollment.courseCode.toUpperCase(),
            semester: enrollment.semester || 'SPRING-2026'
          });
          results.saved++;
        }
      } catch (error) {
        results.errors++;
        results.errorsList.push({
          enrollment,
          error: error.message
        });
      }
    }

    return results;
  } catch (error) {
    throw new Error(`Error saving enrollments: ${error.message}`);
  }
}

/**
 * Get student timetable (classes for enrolled courses)
 */
async function getStudentTimetable(studentEmail) {
  try {
    const Student = getStudentModel();
    const Enrollment = getEnrollmentModel();
    const Timetable = getTimetableModel();

    // Find student
    const student = await Student.findOne({ email: studentEmail.toLowerCase() });
    if (!student) {
      throw new Error('Student not found');
    }

    // Get enrollments
    const enrollments = await Enrollment.find({
      student: student._id,
      isActive: true
    });

    if (enrollments.length === 0) {
      return {
        user: {
          name: student.name,
          email: student.email,
          studentId: student.studentId,
          role: student.role
        },
        timetable: []
      };
    }

    // Get course codes (deduplicate in case of multiple enrollments for same course)
    const courseCodes = [...new Set(enrollments.map(e => e.courseCode))];

    // Get timetable entries for enrolled courses (only weekdays: Monday-Friday, day 1-5)
    const timetableEntries = await Timetable.find({
      courseCode: { $in: courseCodes },
      day: { $gte: 1, $lte: 5 } // Only Monday (1) through Friday (5)
    }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1, courseCode: 1 });

    // Step 1: Deduplicate entries: same day, same time, same course (in case of duplicate DB entries)
    const uniqueEntries = [];
    const seenCourseKeys = new Set();
    
    for (const entry of timetableEntries) {
      const courseKey = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}-${entry.courseCode}`;
      if (!seenCourseKeys.has(courseKey)) {
        seenCourseKeys.add(courseKey);
        uniqueEntries.push(entry);
      }
    }

    // Step 2: Handle time conflicts - a student cannot attend multiple courses at the same time
    // If multiple enrolled courses are scheduled at the same time slot, keep only the first one
    const conflictFreeEntries = [];
    const timeSlotMap = new Map(); // Key: day-time, Value: entry
    
    const conflicts = []; // Track conflicts for logging
    
    for (const entry of uniqueEntries) {
      const timeSlotKey = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}`;
      
      if (timeSlotMap.has(timeSlotKey)) {
        // Conflict detected - student enrolled in multiple courses at same time
        const existingEntry = timeSlotMap.get(timeSlotKey);
        conflicts.push({
          day: entry.day,
          time: `${entry.time.start.hour}:${String(entry.time.start.minute).padStart(2, '0')}`,
          course1: existingEntry.courseCode,
          course2: entry.courseCode
        });
        // Keep the first one (already in map), skip this one
        continue;
      }
      
      // No conflict, add to map and result
      timeSlotMap.set(timeSlotKey, entry);
      conflictFreeEntries.push(entry);
    }

    // Log conflicts if any (for debugging/admin awareness)
    if (conflicts.length > 0) {
      console.warn(`⚠ Time conflicts detected for student ${studentEmail}:`);
      conflicts.forEach(conflict => {
        console.warn(`  Day ${conflict.day} at ${conflict.time}: ${conflict.course1} vs ${conflict.course2} (keeping ${conflict.course1})`);
      });
    }

    return {
      user: {
        name: student.name,
        email: student.email,
        studentId: student.studentId,
        role: student.role
      },
      timetable: conflictFreeEntries,
      enrolledCourses: courseCodes,
      conflicts: conflicts.length > 0 ? conflicts : undefined // Include conflicts info if any
    };
  } catch (error) {
    throw new Error(`Error fetching student timetable: ${error.message}`);
  }
}

/**
 * Get teacher timetable (classes they teach)
 */
async function getTeacherTimetable(teacherEmail) {
  try {
    const Student = getStudentModel();
    const Enrollment = getEnrollmentModel();
    const Timetable = getTimetableModel();

    // Find teacher
    const teacher = await Student.findOne({ 
      email: teacherEmail.toLowerCase(),
      role: 'teacher'
    });
    if (!teacher) {
      throw new Error('Teacher not found');
    }

    // Get enrollments (courses teacher is assigned to)
    const enrollments = await Enrollment.find({
      student: teacher._id,
      isActive: true
    });

    if (enrollments.length === 0) {
      return {
        teacher: {
          name: teacher.name,
          email: teacher.email,
          studentId: teacher.studentId
        },
        timetable: []
      };
    }

    // Get course codes (deduplicate in case of multiple enrollments for same course)
    const courseCodes = [...new Set(enrollments.map(e => e.courseCode))];

    // Get timetable entries for courses teacher teaches (only weekdays: Monday-Friday, day 1-5)
    const timetableEntries = await Timetable.find({
      courseCode: { $in: courseCodes },
      day: { $gte: 1, $lte: 5 } // Only Monday (1) through Friday (5)
    }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1, courseCode: 1 });

    // Step 1: Deduplicate entries: same day, same time, same course (in case of duplicate DB entries)
    const uniqueEntries = [];
    const seenCourseKeys = new Set();
    
    for (const entry of timetableEntries) {
      const courseKey = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}-${entry.courseCode}`;
      if (!seenCourseKeys.has(courseKey)) {
        seenCourseKeys.add(courseKey);
        uniqueEntries.push(entry);
      }
    }

    // Step 2: Handle time conflicts - a teacher cannot teach multiple courses at the same time
    // If multiple courses are scheduled at the same time slot, keep only the first one
    const conflictFreeEntries = [];
    const timeSlotMap = new Map(); // Key: day-time, Value: entry
    
    const conflicts = []; // Track conflicts for logging
    
    for (const entry of uniqueEntries) {
      const timeSlotKey = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}`;
      
      if (timeSlotMap.has(timeSlotKey)) {
        // Conflict detected - teacher teaching multiple courses at same time
        const existingEntry = timeSlotMap.get(timeSlotKey);
        conflicts.push({
          day: entry.day,
          time: `${entry.time.start.hour}:${String(entry.time.start.minute).padStart(2, '0')}`,
          course1: existingEntry.courseCode,
          course2: entry.courseCode
        });
        // Keep the first one (already in map), skip this one
        continue;
      }
      
      // No conflict, add to map and result
      timeSlotMap.set(timeSlotKey, entry);
      conflictFreeEntries.push(entry);
    }

    // Log conflicts if any (for debugging/admin awareness)
    if (conflicts.length > 0) {
      console.warn(`⚠ Time conflicts detected for teacher ${teacherEmail}:`);
      conflicts.forEach(conflict => {
        console.warn(`  Day ${conflict.day} at ${conflict.time}: ${conflict.course1} vs ${conflict.course2} (keeping ${conflict.course1})`);
      });
    }

    return {
      teacher: {
        name: teacher.name,
        email: teacher.email,
        studentId: teacher.studentId
      },
      timetable: conflictFreeEntries,
      teachingCourses: courseCodes,
      conflicts: conflicts.length > 0 ? conflicts : undefined // Include conflicts info if any
    };
  } catch (error) {
    throw new Error(`Error fetching teacher timetable: ${error.message}`);
  }
}

/**
 * Get all students
 */
async function getAllStudents(filters = {}) {
  try {
    const Student = getStudentModel();
    const query = {};

    if (filters.isActive !== undefined) query.isActive = filters.isActive;

    const students = await Student.find(query).sort({ name: 1 });
    return students;
  } catch (error) {
    throw new Error(`Error fetching students: ${error.message}`);
  }
}

/**
 * Get enrollments for a course
 */
async function getCourseEnrollments(courseCode) {
  try {
    const Enrollment = getEnrollmentModel();
    const enrollments = await Enrollment.find({
      courseCode: courseCode.toUpperCase(),
      isActive: true
    }).populate('student', 'name email studentId');

    return enrollments;
  } catch (error) {
    throw new Error(`Error fetching enrollments: ${error.message}`);
  }
}

module.exports = {
  saveTimetableEntries,
  getTimetableEntries,
  saveOrUpdateStudent,
  saveEnrollments,
  getStudentTimetable,
  getTeacherTimetable,
  getAllStudents,
  getCourseEnrollments
};
