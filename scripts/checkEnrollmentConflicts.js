require('dotenv').config();

const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getStudentModel } = require('../models/Student');
const { getEnrollmentModel } = require('../models/Enrollment');
const { getTimetableModel } = require('../models/Timetable');

/**
 * Check for enrollment conflicts (students enrolled in multiple courses at same time)
 * Usage: node scripts/checkEnrollmentConflicts.js [email]
 */
async function checkEnrollmentConflicts() {
  try {
    console.log('='.repeat(60));
    console.log('Checking Enrollment Time Conflicts');
    console.log('='.repeat(60));
    console.log('');

    await connectDatabase();
    console.log('✓ Connected to MongoDB');
    console.log('');

    const Student = getStudentModel();
    const Enrollment = getEnrollmentModel();
    const Timetable = getTimetableModel();

    const email = process.argv[2];
    
    if (email) {
      // Check specific student
      console.log(`Checking conflicts for: ${email}`);
      console.log('');
      
      const student = await Student.findOne({ email: email.toLowerCase() });
      if (!student) {
        console.log(`✗ Student not found: ${email}`);
        await disconnectDatabase();
        process.exit(1);
      }

      await checkStudentConflicts(student, Enrollment, Timetable);
    } else {
      // Check all students
      console.log('Checking all students for enrollment conflicts...');
      console.log('');

      const students = await Student.find({ role: 'student' });
      console.log(`Found ${students.length} students to check`);
      console.log('');

      let totalConflicts = 0;
      let studentsWithConflicts = 0;

      for (const student of students) {
        const conflicts = await checkStudentConflicts(student, Enrollment, Timetable, false);
        if (conflicts && conflicts.length > 0) {
          studentsWithConflicts++;
          totalConflicts += conflicts.length;
        }
      }

      console.log('');
      console.log('='.repeat(60));
      console.log('Summary');
      console.log('='.repeat(60));
      console.log(`Total students checked: ${students.length}`);
      console.log(`Students with conflicts: ${studentsWithConflicts}`);
      console.log(`Total conflicts found: ${totalConflicts}`);
      console.log('='.repeat(60));
    }

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Error checking conflicts:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
}

async function checkStudentConflicts(student, Enrollment, Timetable, showDetails = true) {
  const enrollments = await Enrollment.find({
    student: student._id,
    isActive: true
  });

  if (enrollments.length === 0) {
    if (showDetails) {
      console.log(`  No enrollments found for ${student.email}`);
    }
    return [];
  }

  const courseCodes = [...new Set(enrollments.map(e => e.courseCode))];
  
  const timetableEntries = await Timetable.find({
    courseCode: { $in: courseCodes },
    day: { $gte: 1, $lte: 5 }
  }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1, courseCode: 1 });

  // Group by time slot
  const timeSlotMap = new Map();
  const conflicts = [];

  for (const entry of timetableEntries) {
    const timeSlotKey = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}`;
    const dayName = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][entry.day] || `Day ${entry.day}`;
    const timeStr = `${entry.time.start.hour}:${String(entry.time.start.minute).padStart(2, '0')}`;

    if (!timeSlotMap.has(timeSlotKey)) {
      timeSlotMap.set(timeSlotKey, []);
    }
    
    timeSlotMap.get(timeSlotKey).push({
      courseCode: entry.courseCode,
      courseName: entry.courseName,
      room: entry.room,
      day: entry.day,
      dayName,
      time: timeStr
    });
  }

  // Find conflicts (multiple courses at same time)
  for (const [timeSlotKey, entries] of timeSlotMap.entries()) {
    if (entries.length > 1) {
      conflicts.push({
        timeSlot: timeSlotKey,
        entries
      });
    }
  }

  if (conflicts.length > 0) {
    if (showDetails) {
      console.log(`⚠ Found ${conflicts.length} time conflict(s) for ${student.name} (${student.email}):`);
      console.log('');
      
      conflicts.forEach((conflict, idx) => {
        const firstEntry = conflict.entries[0];
        console.log(`  Conflict ${idx + 1}: ${firstEntry.dayName} at ${firstEntry.time}`);
        conflict.entries.forEach((entry, i) => {
          console.log(`    ${i + 1}. ${entry.courseCode} - ${entry.courseName || 'N/A'} (Room: ${entry.room || 'N/A'})`);
        });
        console.log('');
      });
    }
  } else {
    if (showDetails) {
      console.log(`✓ No conflicts found for ${student.name} (${student.email})`);
      console.log(`  Enrolled in ${courseCodes.length} course(s): ${courseCodes.join(', ')}`);
      console.log(`  Total timetable entries: ${timetableEntries.length}`);
    }
  }

  return conflicts;
}

checkEnrollmentConflicts();




