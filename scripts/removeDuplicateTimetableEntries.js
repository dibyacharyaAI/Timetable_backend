require('dotenv').config();

const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');

/**
 * Remove duplicate timetable entries
 * Keeps the first entry and removes duplicates (same day, time, course)
 * Usage: node scripts/removeDuplicateTimetableEntries.js
 */
async function removeDuplicates() {
  try {
    console.log('='.repeat(60));
    console.log('Remove Duplicate Timetable Entries');
    console.log('='.repeat(60));
    console.log('');

    await connectDatabase();
    console.log('✓ Connected to MongoDB');
    console.log('');

    const Timetable = getTimetableModel();

    // Get all entries sorted
    const allEntries = await Timetable.find({}).sort({ 
      day: 1, 
      'time.start.hour': 1, 
      'time.start.minute': 1, 
      courseCode: 1,
      createdAt: 1 
    });

    console.log(`Total timetable entries: ${allEntries.length}`);
    console.log('');

    // Find duplicates
    const seen = new Map();
    const duplicatesToRemove = [];

    for (const entry of allEntries) {
      const key = `${entry.day}-${entry.time.start.hour}-${entry.time.start.minute}-${entry.courseCode}`;
      
      if (seen.has(key)) {
        // This is a duplicate
        duplicatesToRemove.push(entry._id);
        console.log(`Duplicate found: Day ${entry.day}, ${entry.time.start.hour}:${String(entry.time.start.minute).padStart(2, '0')}, Course: ${entry.courseCode}`);
        console.log(`  Keeping: ${seen.get(key)._id}`);
        console.log(`  Removing: ${entry._id}`);
      } else {
        seen.set(key, entry);
      }
    }

    if (duplicatesToRemove.length === 0) {
      console.log('✓ No duplicate entries found. Database is clean!');
      await disconnectDatabase();
      process.exit(0);
    }

    console.log('');
    console.log(`Found ${duplicatesToRemove.length} duplicate entries to remove`);
    console.log('');

    // Remove duplicates
    const result = await Timetable.deleteMany({
      _id: { $in: duplicatesToRemove }
    });

    console.log('='.repeat(60));
    console.log('Cleanup Summary');
    console.log('='.repeat(60));
    console.log(`Total entries before: ${allEntries.length}`);
    console.log(`Duplicates removed: ${result.deletedCount}`);
    console.log(`Total entries after: ${allEntries.length - result.deletedCount}`);
    console.log('='.repeat(60));
    console.log('');
    console.log('✓ Duplicate entries removed successfully!');

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Error removing duplicates:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
}

removeDuplicates();



