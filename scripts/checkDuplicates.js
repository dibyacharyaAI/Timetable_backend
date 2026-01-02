require('dotenv').config();

const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');
const { getStudentModel } = require('../models/Student');
const { getEnrollmentModel } = require('../models/Enrollment');

/**
 * Check for duplicate timetable entries and student enrollments
 * Usage: node scripts/checkDuplicates.js [email]
 */
async function checkDuplicates() {
  try {
    console.log('='.repeat(60));
    console.log('Checking for Duplicate Entries');
    console.log('='.repeat(60));
    console.log('');

    await connectDatabase();
    console.log('✓ Connected to MongoDB');
    console.log('');

    const Timetable = getTimetableModel();
    const Student = getStudentModel();
    const Enrollment = getEnrollmentModel();

    // Check for duplicate timetable entries (same day, time, course)
    console.log('1. Checking for duplicate timetable entries...');
    const allTimetableEntries = await Timetable.find({}).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1, courseCode: 1 });
    
    const duplicates = [];
    const seen = new Map();
    
    for (const entry of allTimetableEntries) {
      const key = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}-${entry.courseCode}`;
      if (seen.has(key)) {
        duplicates.push({
          key,
          entry1: seen.get(key),
          entry2: entry
        });
      } else {
        seen.set(key, entry);
      }
    }

    if (duplicates.length > 0) {
      console.log(`   ⚠ Found ${duplicates.length} duplicate timetable entries:`);
      duplicates.forEach((dup, idx) => {
        console.log(`   ${idx + 1}. Day ${dup.entry1.day}, ${dup.entry1.time.start.hour}:${String(dup.entry1.time.start.minute).padStart(2, '0')}, Course: ${dup.entry1.courseCode}`);
        console.log(`      Entry 1 ID: ${dup.entry1._id}, Room: ${dup.entry1.room || 'N/A'}`);
        console.log(`      Entry 2 ID: ${dup.entry2._id}, Room: ${dup.entry2.room || 'N/A'}`);
      });
    } else {
      console.log('   ✓ No duplicate timetable entries found');
    }
    console.log('');

    // Check student enrollments if email provided
    const email = process.argv[2];
    if (email) {
      console.log(`2. Checking timetable for student: ${email}`);
      const student = await Student.findOne({ email: email.toLowerCase() });
      
      if (!student) {
        console.log(`   ✗ Student not found: ${email}`);
      } else {
        console.log(`   ✓ Student found: ${student.name}`);
        
        const enrollments = await Enrollment.find({
          student: student._id,
          isActive: true
        });
        
        console.log(`   Enrolled courses: ${enrollments.map(e => e.courseCode).join(', ')}`);
        console.log('');

        const courseCodes = enrollments.map(e => e.courseCode);
        const timetableEntries = await Timetable.find({
          courseCode: { $in: courseCodes },
          day: { $gte: 1, $lte: 5 }
        }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 });

        console.log(`   Timetable entries found: ${timetableEntries.length}`);
        
        // Check for duplicates in student's timetable
        const studentDuplicates = [];
        const studentSeen = new Map();
        
        for (const entry of timetableEntries) {
          const key = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}-${entry.courseCode}`;
          if (studentSeen.has(key)) {
            studentDuplicates.push({
              key,
              entry1: studentSeen.get(key),
              entry2: entry
            });
          } else {
            studentSeen.set(key, entry);
          }
        }

        if (studentDuplicates.length > 0) {
          console.log(`   ⚠ Found ${studentDuplicates.length} duplicate entries in student's timetable:`);
          studentDuplicates.forEach((dup, idx) => {
            console.log(`   ${idx + 1}. Day ${dup.entry1.day}, ${dup.entry1.time.start.hour}:${String(dup.entry1.time.start.minute).padStart(2, '0')}, Course: ${dup.entry1.courseCode}`);
            console.log(`      Entry 1: Room ${dup.entry1.room || 'N/A'}, ID: ${dup.entry1._id}`);
            console.log(`      Entry 2: Room ${dup.entry2.room || 'N/A'}, ID: ${dup.entry2._id}`);
          });
        } else {
          console.log('   ✓ No duplicates in student timetable');
        }

        // Show all entries grouped by day and time
        console.log('');
        console.log('   Timetable entries by day and time:');
        const grouped = {};
        timetableEntries.forEach(entry => {
          const timeKey = `${entry.time.start.hour}:${String(entry.time.start.minute).padStart(2, '0')}`;
          const dayKey = `Day ${entry.day}`;
          if (!grouped[dayKey]) grouped[dayKey] = {};
          if (!grouped[dayKey][timeKey]) grouped[dayKey][timeKey] = [];
          grouped[dayKey][timeKey].push(entry);
        });

        Object.keys(grouped).sort().forEach(day => {
          Object.keys(grouped[day]).sort().forEach(time => {
            const entries = grouped[day][time];
            if (entries.length > 1) {
              console.log(`   ⚠ ${day} at ${time}: ${entries.length} entries`);
              entries.forEach((e, i) => {
                console.log(`      ${i + 1}. ${e.courseCode} - Room: ${e.room || 'N/A'}`);
              });
            }
          });
        });
      }
    }

    console.log('');
    console.log('='.repeat(60));
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Error checking duplicates:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
}

checkDuplicates();



