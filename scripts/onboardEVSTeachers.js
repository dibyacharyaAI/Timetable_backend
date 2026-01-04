/**
 * Onboard EVS Teachers from Faculty Allotment CSV
 * This script:
 * 1. Creates/updates teachers from the CSV
 * 2. Assigns them to EVS course with Schema B
 * 3. Optionally removes other teacher assignments
 * 
 * Run with: node scripts/onboardEVSTeachers.js [--remove-others]
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getStudentModel } = require('../models/Student');
const { getTeacherAssignmentModel } = require('../models/TeacherAssignment');

const CSV_FILE = path.join(__dirname, '..', 'Faculty Allotment for Scheme B _ Spring Semester B.Tech (2025AB).xlsx - EVS.csv');
const COURSE_CODE = 'EVS';
const SCHEMA = 'B';
const DEFAULT_PASSWORD = 'teacher123'; // Default password for teachers

async function onboardEVSTeachers(removeOthers = false) {
  try {
    await connectDatabase();
    console.log('Connected to database\n');

    if (!fs.existsSync(CSV_FILE)) {
      console.error(`❌ CSV file not found: ${CSV_FILE}`);
      process.exit(1);
    }

    const Student = getStudentModel();
    const TeacherAssignment = getTeacherAssignmentModel();

    const teachers = [];
    const errors = [];

    // Read CSV file
    console.log('📖 Reading CSV file...');
    await new Promise((resolve, reject) => {
      fs.createReadStream(CSV_FILE)
        .pipe(csv())
        .on('data', (row) => {
          // Parse CSV columns
          const email = (row['Faculty Email Id'] || row['Faculty Email Id '] || '').trim().toLowerCase();
          const name = (row['Name of the Faculty'] || '').trim();
          const employeeId = (row['Faculty Employee ID'] || '').trim();
          const section = (row['Allotted Section'] || '').trim();

          if (email && name) {
            teachers.push({
              email,
              name,
              employeeId,
              section
            });
          } else {
            errors.push(`Skipping row: Missing email or name - ${JSON.stringify(row)}`);
          }
        })
        .on('end', resolve)
        .on('error', reject);
    });

    console.log(`✅ Parsed ${teachers.length} teachers from CSV`);
    if (errors.length > 0) {
      console.log(`⚠️  ${errors.length} rows skipped due to errors`);
      errors.forEach(err => console.log(`   ${err}`));
    }

    // Remove other teacher assignments if requested
    if (removeOthers) {
      console.log('\n🗑️  Removing all existing teacher assignments...');
      const deleteResult = await TeacherAssignment.deleteMany({});
      console.log(`   Removed ${deleteResult.deletedCount} existing assignments`);
    }

    // Process teachers
    console.log(`\n👨‍🏫 Processing ${teachers.length} teachers...`);
    let created = 0;
    let updated = 0;
    let assignmentsCreated = 0;
    let assignmentsSkipped = 0;

    for (const teacherData of teachers) {
      try {
        // Find or create teacher
        let teacher = await Student.findOne({ email: teacherData.email });

        if (!teacher) {
          // Create new teacher
          teacher = await Student.create({
            name: teacherData.name,
            email: teacherData.email,
            studentId: teacherData.employeeId || null,
            role: 'teacher',
            password: DEFAULT_PASSWORD,
            isActive: true
          });
          console.log(`   ✅ Created teacher: ${teacherData.name} (${teacherData.email})`);
          created++;
        } else {
          // Update existing teacher
          const updatedFields = {};
          if (teacher.role !== 'teacher') {
            updatedFields.role = 'teacher';
          }
          if (teacherData.employeeId && teacher.studentId !== teacherData.employeeId) {
            updatedFields.studentId = teacherData.employeeId;
          }
          if (teacher.name !== teacherData.name) {
            updatedFields.name = teacherData.name;
          }
          if (Object.keys(updatedFields).length > 0) {
            Object.assign(teacher, updatedFields);
            await teacher.save();
            console.log(`   🔄 Updated teacher: ${teacherData.name} (${teacherData.email})`);
            updated++;
          } else {
            console.log(`   ⏭️  Teacher already exists: ${teacherData.name} (${teacherData.email})`);
          }
        }

        // Ensure teacher has password
        if (!teacher.password) {
          teacher.password = DEFAULT_PASSWORD;
          await teacher.save();
        }

        // Create or update EVS assignment
        const assignment = await TeacherAssignment.findOneAndUpdate(
          {
            teacher: teacher._id,
            courseCode: COURSE_CODE.toUpperCase(),
            schema: SCHEMA
          },
          {
            teacher: teacher._id,
            courseCode: COURSE_CODE.toUpperCase(),
            schema: SCHEMA,
            semester: 'SPRING-2026',
            isActive: true
          },
          { upsert: true, new: true }
        );

        if (assignment.isNew) {
          console.log(`      ✅ Assigned ${COURSE_CODE} (Schema ${SCHEMA}) to ${teacherData.name}`);
          assignmentsCreated++;
        } else {
          console.log(`      ⏭️  Assignment already exists for ${teacherData.name}`);
          assignmentsSkipped++;
        }

      } catch (error) {
        console.error(`   ❌ Error processing ${teacherData.name} (${teacherData.email}): ${error.message}`);
      }
    }

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total teachers in CSV: ${teachers.length}`);
    console.log(`Teachers created: ${created}`);
    console.log(`Teachers updated: ${updated}`);
    console.log(`EVS assignments created: ${assignmentsCreated}`);
    console.log(`EVS assignments skipped (already exist): ${assignmentsSkipped}`);
    console.log(`Course: ${COURSE_CODE}`);
    console.log(`Schema: ${SCHEMA}`);

    // Show all EVS teachers
    console.log('\n' + '='.repeat(60));
    console.log('ALL EVS TEACHERS (Schema B)');
    console.log('='.repeat(60));
    const allEVSAssignments = await TeacherAssignment.find({
      courseCode: COURSE_CODE.toUpperCase(),
      schema: SCHEMA,
      isActive: true
    }).populate('teacher', 'name email studentId');

    allEVSAssignments.forEach((assignment, index) => {
      const teacher = assignment.teacher;
      console.log(`${index + 1}. ${teacher.name} (${teacher.email}) - ID: ${teacher.studentId || 'N/A'}`);
    });

    console.log(`\n✅ Total EVS teachers: ${allEVSAssignments.length}`);

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

// Check command line arguments
const removeOthers = process.argv.includes('--remove-others') || process.argv.includes('-r');

if (removeOthers) {
  console.log('⚠️  WARNING: This will remove ALL existing teacher assignments!');
  console.log('   Only EVS (Schema B) assignments will remain.\n');
}

// Run the script
onboardEVSTeachers(removeOthers);

