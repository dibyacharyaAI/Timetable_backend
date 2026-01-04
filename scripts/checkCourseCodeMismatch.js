/**
 * Check for mismatches between timetable course codes and teacher assignment course codes
 * Run with: node scripts/checkCourseCodeMismatch.js
 */

require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');
const { getTeacherAssignmentModel } = require('../models/TeacherAssignment');
const { getStudentModel } = require('../models/Student');

async function checkCourseCodeMismatch() {
  try {
    await connectDatabase();
    console.log('Connected to database\n');

    const Timetable = getTimetableModel();
    const TeacherAssignment = getTeacherAssignmentModel();
    const Student = getStudentModel();

    // Get all unique course codes from timetable
    const timetableCourseCodes = await Timetable.distinct('courseCode');
    console.log(`📚 Total unique course codes in timetable: ${timetableCourseCodes.length}`);

    // Get all unique course codes from teacher assignments
    const assignmentCourseCodes = await TeacherAssignment.distinct('courseCode');
    console.log(`👨‍🏫 Total unique course codes in teacher assignments: ${assignmentCourseCodes.length}\n`);

    // Normalize course codes (uppercase, trim)
    const normalizedTimetableCodes = new Set(timetableCourseCodes.map(c => c.toUpperCase().trim()));
    const normalizedAssignmentCodes = new Set(assignmentCourseCodes.map(c => c.toUpperCase().trim()));

    // Find codes in timetable but NOT in assignments
    const inTimetableNotInAssignments = timetableCourseCodes.filter(code => {
      const normalized = code.toUpperCase().trim();
      return !normalizedAssignmentCodes.has(normalized);
    });

    // Find codes in assignments but NOT in timetable
    const inAssignmentsNotInTimetable = assignmentCourseCodes.filter(code => {
      const normalized = code.toUpperCase().trim();
      return !normalizedTimetableCodes.has(normalized);
    });

    // Find common codes (should match)
    const commonCodes = timetableCourseCodes.filter(code => {
      const normalized = code.toUpperCase().trim();
      return normalizedAssignmentCodes.has(normalized);
    });

    console.log('='.repeat(60));
    console.log('COURSE CODE MATCHING ANALYSIS');
    console.log('='.repeat(60));

    console.log(`\n✅ Matching course codes: ${commonCodes.length}`);
    if (commonCodes.length > 0 && commonCodes.length <= 20) {
      console.log('   ', commonCodes.sort().join(', '));
    } else if (commonCodes.length > 20) {
      console.log('   ', commonCodes.sort().slice(0, 20).join(', '), '...');
    }

    console.log(`\n⚠️  Course codes in TIMETABLE but NOT in TEACHER ASSIGNMENTS: ${inTimetableNotInAssignments.length}`);
    if (inTimetableNotInAssignments.length > 0) {
      console.log('   These courses are scheduled but no teachers are assigned:');
      inTimetableNotInAssignments.forEach(code => {
        const count = timetableCourseCodes.filter(c => c.toUpperCase().trim() === code.toUpperCase().trim()).length;
        console.log(`   - ${code} (appears ${count} time(s) in timetable)`);
      });
    }

    console.log(`\n⚠️  Course codes in TEACHER ASSIGNMENTS but NOT in TIMETABLE: ${inAssignmentsNotInTimetable.length}`);
    if (inAssignmentsNotInTimetable.length > 0) {
      console.log('   These teachers are assigned but courses are not in timetable:');
      
      // Get teacher info for these courses
      for (const code of inAssignmentsNotInTimetable) {
        const assignments = await TeacherAssignment.find({ 
          courseCode: code,
          isActive: true 
        }).populate('teacher', 'name email');
        
        if (assignments.length > 0) {
          console.log(`   - ${code}:`);
          assignments.forEach(assignment => {
            const teacher = assignment.teacher;
            console.log(`     • ${teacher.name} (${teacher.email}) - Schema ${assignment.schema}`);
          });
        }
      }
    }

    // Check for teachers with assignments that don't match timetable
    console.log(`\n\n${'='.repeat(60)}`);
    console.log('TEACHER ASSIGNMENT ANALYSIS');
    console.log('='.repeat(60));

    const allTeachers = await Student.find({ role: 'teacher', isActive: true });
    const teachersWithIssues = [];

    for (const teacher of allTeachers) {
      const assignments = await TeacherAssignment.find({
        teacher: teacher._id,
        isActive: true
      });

      if (assignments.length === 0) continue;

      const teacherCourseCodes = assignments.map(a => a.courseCode.toUpperCase().trim());
      const matchingCodes = teacherCourseCodes.filter(code => 
        normalizedTimetableCodes.has(code)
      );
      const nonMatchingCodes = teacherCourseCodes.filter(code => 
        !normalizedTimetableCodes.has(code)
      );

      if (nonMatchingCodes.length > 0) {
        teachersWithIssues.push({
          teacher: {
            name: teacher.name,
            email: teacher.email
          },
          totalAssignments: assignments.length,
          matchingCodes: matchingCodes.length,
          nonMatchingCodes: nonMatchingCodes.length,
          nonMatching: nonMatchingCodes
        });
      }
    }

    if (teachersWithIssues.length > 0) {
      console.log(`\n⚠️  Teachers with assignments that don't match timetable: ${teachersWithIssues.length}\n`);
      teachersWithIssues.forEach((issue, index) => {
        console.log(`${index + 1}. ${issue.teacher.name} (${issue.teacher.email})`);
        console.log(`   Total assignments: ${issue.totalAssignments}`);
        console.log(`   ✅ Matching: ${issue.matchingCodes}`);
        console.log(`   ❌ Not matching: ${issue.nonMatchingCodes.length}`);
        console.log(`   Non-matching codes: ${issue.nonMatching.join(', ')}\n`);
      });
    } else {
      console.log('\n✅ All teacher assignments match timetable course codes!');
    }

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total timetable course codes: ${timetableCourseCodes.length}`);
    console.log(`Total assignment course codes: ${assignmentCourseCodes.length}`);
    console.log(`Matching codes: ${commonCodes.length}`);
    console.log(`Timetable-only codes: ${inTimetableNotInAssignments.length}`);
    console.log(`Assignment-only codes: ${inAssignmentsNotInTimetable.length}`);
    console.log(`Teachers with mismatched assignments: ${teachersWithIssues.length}`);

    if (inTimetableNotInAssignments.length > 0 || inAssignmentsNotInTimetable.length > 0) {
      console.log('\n⚠️  ACTION REQUIRED:');
      console.log('   1. Check if course codes in timetable match teacher assignment course codes');
      console.log('   2. Verify Excel column names (should be "Course Code" or "Subject Code")');
      console.log('   3. Ensure course codes are normalized (uppercase, no extra spaces)');
      console.log('   4. Update teacher assignments or timetable entries to match');
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

// Run the check
if (require.main === module) {
  checkCourseCodeMismatch();
}

module.exports = { checkCourseCodeMismatch };

