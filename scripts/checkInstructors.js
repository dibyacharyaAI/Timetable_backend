require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');

/**
 * Check what instructors are in the database
 */
async function checkInstructors() {
  try {
    console.log('Checking instructors in database...\n');

    await connectDatabase();
    const Timetable = getTimetableModel();

    // Get all unique instructors
    const allInstructors = await Timetable.distinct('instructor');
    console.log('All unique instructors:');
    console.log(allInstructors);
    console.log(`\nTotal unique instructors: ${allInstructors.length}\n`);

    // Search for "rajesh" (case-insensitive)
    const rajeshEntries = await Timetable.find({
      instructor: { $regex: 'rajesh', $options: 'i' }
    }).select('instructor courseCode courseName schema day');

    console.log('Entries matching "rajesh":');
    console.log(rajeshEntries);
    console.log(`\nTotal entries with "rajesh": ${rajeshEntries.length}\n`);

    // Get sample entries to see instructor format
    const sampleEntries = await Timetable.find()
      .limit(10)
      .select('instructor courseCode schema');

    console.log('Sample entries (first 10):');
    sampleEntries.forEach((entry, i) => {
      console.log(`${i + 1}. Instructor: "${entry.instructor}" | Course: ${entry.courseCode} | Schema: ${entry.schema}`);
    });

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

checkInstructors();
