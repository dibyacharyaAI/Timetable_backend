require('dotenv').config();

const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');

/**
 * Remove all timetable entries for Saturday (day 6) and Sunday (day 7)
 * Usage: node scripts/cleanWeekendEntries.js
 */
async function cleanWeekendEntries() {
  try {
    console.log('='.repeat(60));
    console.log('Clean Weekend Entries (Saturday/Sunday)');
    console.log('='.repeat(60));
    console.log('');

    // Connect to database
    await connectDatabase();
    console.log('✓ Connected to MongoDB');
    console.log('');

    const Timetable = getTimetableModel();

    // Find all weekend entries
    const weekendEntries = await Timetable.find({
      day: { $in: [6, 7] }
    });

    console.log(`Found ${weekendEntries.length} weekend entries (Saturday/Sunday)`);
    console.log('');

    if (weekendEntries.length === 0) {
      console.log('No weekend entries to clean. Database is already clean!');
      await disconnectDatabase();
      process.exit(0);
    }

    // Show what will be deleted
    console.log('Entries to be deleted:');
    weekendEntries.forEach((entry, index) => {
      const dayName = entry.day === 6 ? 'Saturday' : 'Sunday';
      console.log(`  ${index + 1}. ${dayName} - ${entry.courseCode} at ${entry.time.start.hour}:${entry.time.start.minute.toString().padStart(2, '0')}`);
    });
    console.log('');

    // Delete weekend entries
    const result = await Timetable.deleteMany({
      day: { $in: [6, 7] }
    });

    console.log('='.repeat(60));
    console.log('Cleanup Summary');
    console.log('='.repeat(60));
    console.log(`Deleted entries: ${result.deletedCount}`);
    console.log('='.repeat(60));
    console.log('');
    console.log('✓ Weekend entries removed successfully!');
    console.log('Only weekday entries (Monday-Friday) remain in the database.');

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Error cleaning weekend entries:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
}

cleanWeekendEntries();

