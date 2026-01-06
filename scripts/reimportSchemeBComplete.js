/**
 * Reimport Scheme B timetable with improved parser
 * This script:
 * 1. Deletes existing Scheme B entries
 * 2. Parses the Excel file using the improved parser (with proper room detection)
 * 3. Imports all entries into the database
 * 4. Verifies the import
 *
 * Usage: node scripts/reimportSchemeBComplete.js
 */

require('dotenv').config();
const path = require('path');
const { loadWorkbook, parseTimetableSchemeB } = require('../excelParser');
const { saveTimetableEntries, getTimetableEntries } = require('../services/mongoDataService');
const { connectDatabase, disconnectDatabase } = require('../config/database');

async function reimportCompleteSchemeB() {
  try {
    console.log('\n=== Starting Complete Scheme B Timetable Reimport ===\n');

    // Connect to database
    await connectDatabase();
    console.log('✓ Connected to database\n');

    // Load the Excel workbook
    const filePath = path.join(__dirname, '..', 'TIME TABLE SCHEME-B -SPRING- 2026.xlsx');
    console.log('Loading Excel file...');
    await loadWorkbook(filePath);
    console.log('✓ Excel file loaded\n');

    // Parse the complete timetable using the improved parser from excelParser.js
    console.log('Parsing Scheme B timetable with improved parser...');
    const timetable = await parseTimetableSchemeB('Scheme-B', 'B');

    console.log(`\n✓ Parsed ${timetable.length} total entries\n`);

    // Show sample entries
    console.log('Sample entries (first 10):');
    const days = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    timetable.slice(0, 10).forEach((entry, i) => {
      const timeStr = `${String(entry.time.start.hour).padStart(2, '0')}:${String(entry.time.start.minute).padStart(2, '0')}`;
      console.log(`${i + 1}. ${days[entry.day]} ${timeStr} - ${entry.courseCode} - Room: ${entry.room || 'N/A'}`);
    });

    // Analyze room detection
    const withRoom = timetable.filter(e => e.room && e.room !== '');
    const withoutRoom = timetable.filter(e => !e.room || e.room === '');
    console.log(`\nRoom detection: ${withRoom.length} with rooms, ${withoutRoom.length} without rooms`);

    // Group by day
    const byDay = {};
    timetable.forEach(entry => {
      if (!byDay[entry.day]) byDay[entry.day] = 0;
      byDay[entry.day]++;
    });

    console.log('\nEntries by day:');
    Object.keys(byDay).sort().forEach(day => {
      console.log(`  ${days[day]}: ${byDay[day]} entries`);
    });

    // Delete existing Scheme B entries
    console.log('\nDeleting existing Scheme B entries...');
    const { getTimetableModel } = require('../models/Timetable');
    const Timetable = getTimetableModel();
    const deleteResult = await Timetable.deleteMany({ schema: 'B' });
    console.log(`✓ Deleted ${deleteResult.deletedCount} existing entries\n`);

    // Save new entries
    console.log('Saving new entries to database...');
    const results = await saveTimetableEntries(timetable);

    console.log('\n=== Import Results ===');
    console.log(`✓ Successfully saved: ${results.saved}`);
    console.log(`✗ Errors: ${results.errors}`);

    if (results.errors > 0) {
      console.log('\nError details (first 10):');
      results.errorsList.slice(0, 10).forEach((err, i) => {
        console.log(`${i + 1}. ${err.error}`);
        if (err.entry) {
          console.log(`   Entry: Day ${err.entry.day}, Course: ${err.entry.courseCode}`);
        }
      });
    }

    // Verify import
    console.log('\n=== Verification ===');
    const verifyEntries = await getTimetableEntries({ schema: 'B' });
    console.log(`Total entries in database (Schema B): ${verifyEntries.length}`);

    // Show distribution by day
    const distribution = {};
    verifyEntries.forEach(entry => {
      distribution[entry.day] = (distribution[entry.day] || 0) + 1;
    });

    console.log('\nDistribution by day:');
    Object.keys(distribution).sort().forEach(day => {
      console.log(`  ${days[day]}: ${distribution[day]} entries`);
    });

    // Check room quality in database
    const withRoomInDb = verifyEntries.filter(e => e.room && e.room !== '');
    const withoutRoomInDb = verifyEntries.filter(e => !e.room || e.room === '');
    console.log(`\nRoom quality in database:`);
    console.log(`  With rooms: ${withRoomInDb.length} (${Math.round(withRoomInDb.length / verifyEntries.length * 100)}%)`);
    console.log(`  Without rooms: ${withoutRoomInDb.length} (${Math.round(withoutRoomInDb.length / verifyEntries.length * 100)}%)`);

    await disconnectDatabase();
    console.log('\n✓ Database connection closed');
    console.log('\n=== Reimport Complete ===\n');

  } catch (error) {
    console.error('\n✗ Error during reimport:', error.message);
    console.error(error.stack);
    await disconnectDatabase();
    process.exit(1);
  }
}

// Run the reimport if this script is executed directly
if (require.main === module) {
  reimportCompleteSchemeB();
}

module.exports = { reimportCompleteSchemeB };
