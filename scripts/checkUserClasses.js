/**
 * Check classes for a specific user (Teacher or Student)
 * Usage: node scripts/checkUserClasses.js <email>
 * Example: node scripts/checkUserClasses.js anitapatifch@kiit.ac.in
 */

require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getStudentModel } = require('../models/Student');
const { getEnrollmentModel } = require('../models/Enrollment');
const { getTeacherAssignmentModel } = require('../models/TeacherAssignment');
const { getTimetableModel } = require('../models/Timetable');

async function checkUserClasses(userEmail) {
  try {
    console.log('\n' + '='.repeat(70));
    console.log('USER TIMETABLE CHECK');
    console.log('='.repeat(70) + '\n');

    await connectDatabase();
    console.log('✓ Connected to database\n');

    const Student = getStudentModel();
    const Enrollment = getEnrollmentModel();
    const TeacherAssignment = getTeacherAssignmentModel();
    const Timetable = getTimetableModel();

    // Find the user (teacher or student)
    console.log(`Looking for user: ${userEmail}\n`);
    const user = await Student.findOne({ email: userEmail.toLowerCase().trim() });

    if (!user) {
      console.log('✗ User not found!');
      console.log('\nPossible reasons:');
      console.log('  1. Email address is incorrect');
      console.log('  2. User not imported yet');
      console.log('  3. Email has different casing/spacing\n');
      await disconnectDatabase();
      return;
    }

    const isTeacher = user.role === 'teacher';
    const roleLabel = isTeacher ? 'Teacher' : 'Student';

    console.log(`✓ ${roleLabel} Found:`);
    console.log(`  Name: ${user.name}`);
    console.log(`  Email: ${user.email}`);
    if (user.studentId) {
      console.log(`  ID: ${user.studentId}`);
    }
    if (!isTeacher) {
      console.log(`  Schema: ${user.schema || 'Not set'}`);
      console.log(`  Section: ${user.section || 'Not set'}`);
    }
    console.log('');

    let timetableEntries = [];
    let courseInfo = [];

    if (isTeacher) {
      // Handle teacher timetable
      console.log('Fetching teacher assignments...\n');
      const assignments = await TeacherAssignment.find({
        teacher: user._id,
        isActive: true
      });

      if (assignments.length === 0) {
        console.log('✗ No course assignments found for this teacher!');
        console.log('\nThe teacher needs to be assigned courses first.');
        console.log('Use the teacher assignment API or import from CSV.\n');
        await disconnectDatabase();
        return;
      }

      console.log(`Assignments: ${assignments.length} course(s)\n`);
      console.log('Assigned Courses:');
      assignments.forEach((assignment, i) => {
        const sectionInfo = assignment.section ? ` [Section: ${assignment.section}]` : '';
        console.log(`  ${i + 1}. ${assignment.courseCode} (Schema: ${assignment.schema}${sectionInfo})`);
        courseInfo.push({
          courseCode: assignment.courseCode,
          schema: assignment.schema,
          section: assignment.section
        });
      });
      console.log('');

      // Build OR query for each schema-course-section combination
      const orConditions = assignments.map(assignment => {
        const base = {
          schema: assignment.schema,
          courseCode: assignment.courseCode,
          day: { $gte: 1, $lte: 5 } // Only Monday (1) through Friday (5)
        };
        // If section information is present, use it for exact matching
        if (assignment.section) {
          base.section = assignment.section;
        }
        return base;
      });

      console.log('Fetching timetable entries...');
      const schemas = [...new Set(assignments.map(a => a.schema))];
      const courses = [...new Set(assignments.map(a => a.courseCode))];
      console.log(`  Schemas: ${schemas.join(', ')}`);
      console.log(`  Courses: ${courses.join(', ')}\n`);

      timetableEntries = await Timetable.find({
        $or: orConditions
      }).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 }).lean();

    } else {
      // Handle student timetable
      const enrollments = await Enrollment.find({ 
        student: user._id,
        isActive: true 
      });

      console.log(`Enrollments: ${enrollments.length} course(s)`);
      if (enrollments.length === 0) {
        console.log('✗ No enrollments found for this student!');
        console.log('\nThe student needs to be enrolled in courses first.');
        console.log('Use the enrollment API or import enrollments from CSV.\n');
        await disconnectDatabase();
        return;
      }

      console.log('\nEnrolled Courses:');
      enrollments.forEach((enrollment, i) => {
        const sectionInfo = enrollment.section ? ` [Section: ${enrollment.section}]` : '';
        console.log(`  ${i + 1}. ${enrollment.courseCode}${sectionInfo}`);
        courseInfo.push({
          courseCode: enrollment.courseCode,
          section: enrollment.section
        });
      });
      console.log('');

      // Get timetable entries for enrolled courses
      const courseCodes = enrollments.map(e => e.courseCode);
      const schema = user.schema || 'A';
      const section = user.section;

      console.log('Fetching timetable entries...');
      console.log(`  Schema: ${schema}`);
      console.log(`  Section: ${section || 'Any'}`);
      console.log(`  Courses: ${courseCodes.join(', ')}\n`);

      // Query timetable
      const query = {
        courseCode: { $in: courseCodes },
        schema: schema,
        day: { $gte: 1, $lte: 5 } // Only weekdays
      };

      // If student has a section, filter by it
      if (section) {
        query.section = section;
      }

      timetableEntries = await Timetable.find(query).sort({ day: 1, 'time.start.hour': 1, 'time.start.minute': 1 }).lean();
    }

    console.log(`Found ${timetableEntries.length} class(es)\n`);

    if (timetableEntries.length === 0) {
      console.log('✗ No timetable entries found!');
      console.log('\nPossible reasons:');
      if (isTeacher) {
        console.log('  1. Timetable not imported for assigned courses/sections');
        console.log('  2. Course codes in assignments don\'t match timetable');
        console.log('  3. Section mismatch between assignments and timetable');
      } else {
        console.log('  1. Timetable not imported for this schema/section');
        console.log('  2. Course codes in enrollments don\'t match timetable');
        console.log('  3. Section mismatch');
      }
      console.log('');
      await disconnectDatabase();
      return;
    }

    // Deduplicate entries (same day, time, course, schema, section)
    const uniqueEntries = [];
    const seenKeys = new Set();

    for (const entry of timetableEntries) {
      const key = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}-${entry.courseCode}-${entry.schema || ''}-${entry.section || ''}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        uniqueEntries.push(entry);
      }
    }

    // Display timetable by day
    const dayNames = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const byDay = {};

    uniqueEntries.forEach(entry => {
      if (!byDay[entry.day]) {
        byDay[entry.day] = [];
      }
      byDay[entry.day].push(entry);
    });

    console.log('='.repeat(70));
    console.log(`WEEKLY TIMETABLE (${roleLabel})`);
    console.log('='.repeat(70) + '\n');

    for (let day = 1; day <= 5; day++) {
      if (byDay[day]) {
        console.log(`${dayNames[day].toUpperCase()}:`);
        console.log('-'.repeat(70));

        byDay[day].forEach((entry, i) => {
          const startTime = `${String(entry.time.start.hour).padStart(2, '0')}:${String(entry.time.start.minute).padStart(2, '0')}`;
          const endTime = entry.time.end 
            ? `${String(entry.time.end.hour).padStart(2, '0')}:${String(entry.time.end.minute).padStart(2, '0')}`
            : 'N/A';
          const room = entry.room || 'TBA';
          const instructor = entry.instructor || 'TBA';
          const sectionInfo = entry.section ? ` [${entry.section}]` : '';
          const schemaInfo = entry.schema ? ` (Schema ${entry.schema})` : '';

          console.log(`  ${i + 1}. ${startTime} - ${endTime} | ${entry.courseCode}${sectionInfo}${schemaInfo}`);
          console.log(`     Room: ${room}${isTeacher ? '' : ` | Instructor: ${instructor}`}`);
          if (entry.courseName) {
            console.log(`     ${entry.courseName}`);
          }
        });

        console.log('');
      }
    }

    // Summary
    console.log('='.repeat(70));
    console.log('SUMMARY');
    console.log('='.repeat(70));
    console.log(`Role: ${roleLabel}`);
    console.log(`Total Classes: ${uniqueEntries.length}`);
    console.log(`Classes per day:`);
    for (let day = 1; day <= 5; day++) {
      if (byDay[day]) {
        console.log(`  ${dayNames[day]}: ${byDay[day].length} class(es)`);
      }
    }
    console.log('');

    // Course breakdown
    const byCourse = {};
    uniqueEntries.forEach(entry => {
      if (!byCourse[entry.courseCode]) {
        byCourse[entry.courseCode] = 0;
      }
      byCourse[entry.courseCode]++;
    });

    console.log('Classes by course:');
    Object.keys(byCourse).sort().forEach(courseCode => {
      console.log(`  ${courseCode}: ${byCourse[courseCode]} class(es)/week`);
    });

    // Schema breakdown (if applicable)
    if (isTeacher) {
      const bySchema = {};
      uniqueEntries.forEach(entry => {
        const schema = entry.schema || 'Unknown';
        if (!bySchema[schema]) {
          bySchema[schema] = 0;
        }
        bySchema[schema]++;
      });
      console.log('\nClasses by schema:');
      Object.keys(bySchema).sort().forEach(schema => {
        console.log(`  Schema ${schema}: ${bySchema[schema]} class(es)/week`);
      });
    }

    console.log('\n' + '='.repeat(70) + '\n');

    await disconnectDatabase();
    console.log('✓ Done!\n');

  } catch (error) {
    console.error('\n✗ Error:', error.message);
    console.error(error.stack);
    await disconnectDatabase();
    process.exit(1);
  }
}

// Get email from command line argument
const userEmail = process.argv[2];

if (require.main === module) {
  if (!userEmail) {
    console.error('\n✗ Error: Email address is required');
    console.log('\nUsage: node scripts/checkUserClasses.js <email>');
    console.log('Example: node scripts/checkUserClasses.js anitapatifch@kiit.ac.in');
    console.log('         node scripts/checkUserClasses.js student@example.com\n');
    process.exit(1);
  }
  checkUserClasses(userEmail);
}

module.exports = { checkUserClasses };
