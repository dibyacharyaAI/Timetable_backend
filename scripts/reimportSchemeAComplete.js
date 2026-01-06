require('dotenv').config();
const path = require('path');
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');
const { loadWorkbook, parseTimetableSchemeB } = require('../excelParser');

/**
 * Complete reimport of Schema A timetable data
 * Uses the same multi-row parser as Scheme B since they have identical structure
 */
async function reimportCompleteSchemeA() {
  try {
    console.log('\n=== Starting Complete Scheme A Timetable Reimport ===\n');

    await connectDatabase();
    console.log('✓ Connected to database\n');

    const Timetable = getTimetableModel();

    // Load Excel file
    console.log('Loading Excel file...');
    const excelPath = path.join(__dirname, '..', 'TIME TABLE SCHEME-A -SPRING- 2026.xlsx');
    await loadWorkbook(excelPath);
    console.log('✓ Excel file loaded\n');

    // Parse Schema A using the multi-row parser
    // NOTE: Schema A data is in the "Scheme-B" tab of the "TIME TABLE SCHEME-A" file
    console.log('Parsing Scheme A timetable with improved parser...');
    const timetable = await parseTimetableSchemeB('Scheme-B', 'A');
    console.log(`✓ Parsed ${timetable.length} total entries\n`);

    // Show sample entries
    console.log('Sample entries (first 10):');
    timetable.slice(0, 10).forEach((entry, i) => {
      const days = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
      const time = `${String(entry.time.start.hour).padStart(2, '0')}:${String(entry.time.start.minute).padStart(2, '0')}`;
      console.log(`${i + 1}. ${days[entry.day]} ${time} - ${entry.courseCode} - Room: ${entry.room}`);
    });
    console.log('');

    // Validate room quality
    const withRooms = timetable.filter(e => e.room && e.room.trim() !== '');
    const withoutRooms = timetable.filter(e => !e.room || e.room.trim() === '');
    console.log(`Room detection: ${withRooms.length} with rooms, ${withoutRooms.length} without rooms\n`);

    // Count by day
    const byDay = {
      1: timetable.filter(e => e.day === 1).length,
      2: timetable.filter(e => e.day === 2).length,
      3: timetable.filter(e => e.day === 3).length,
      4: timetable.filter(e => e.day === 4).length,
      5: timetable.filter(e => e.day === 5).length
    };

    console.log('Entries by day:');
    console.log(`  Monday: ${byDay[1]} entries`);
    console.log(`  Tuesday: ${byDay[2]} entries`);
    console.log(`  Wednesday: ${byDay[3]} entries`);
    console.log(`  Thursday: ${byDay[4]} entries`);
    console.log(`  Friday: ${byDay[5]} entries`);
    console.log('');

    // Delete existing Schema A entries
    console.log('Deleting existing Scheme A entries...');
    const deleteResult = await Timetable.deleteMany({ schema: 'A' });
    console.log(`✓ Deleted ${deleteResult.deletedCount} existing entries\n`);

    // Import new entries
    console.log('Saving new entries to database...\n');
    const { saveTimetableEntries } = require('../services/mongoDataService');
    const results = await saveTimetableEntries(timetable);

    console.log('=== Import Results ===');
    console.log(`✓ Successfully saved: ${results.saved}`);
    console.log(`✗ Errors: ${results.errors}`);

    if (results.errors > 0) {
      console.log('\nFirst 20 errors:');
      results.errorsList.slice(0, 20).forEach((errObj, i) => {
        console.log(`  ${i + 1}. ${errObj.error}`);
        if (errObj.entry) {
          console.log(`     Course: ${errObj.entry.courseCode}, Day: ${errObj.entry.day}, Section: ${errObj.entry.section}`);
        }
      });
      if (results.errorsList.length > 20) {
        console.log(`  ... and ${results.errorsList.length - 20} more errors`);
      }
    }
    console.log('');

    // Verification
    console.log('=== Verification ===');
    const totalInDb = await Timetable.countDocuments({ schema: 'A' });
    console.log(`Total entries in database (Schema A): ${totalInDb}\n`);

    // Check distribution by day
    const dbByDay = {
      1: await Timetable.countDocuments({ schema: 'A', day: 1 }),
      2: await Timetable.countDocuments({ schema: 'A', day: 2 }),
      3: await Timetable.countDocuments({ schema: 'A', day: 3 }),
      4: await Timetable.countDocuments({ schema: 'A', day: 4 }),
      5: await Timetable.countDocuments({ schema: 'A', day: 5 })
    };

    console.log('Distribution by day:');
    console.log(`  Monday: ${dbByDay[1]} entries`);
    console.log(`  Tuesday: ${dbByDay[2]} entries`);
    console.log(`  Wednesday: ${dbByDay[3]} entries`);
    console.log(`  Thursday: ${dbByDay[4]} entries`);
    console.log(`  Friday: ${dbByDay[5]} entries`);
    console.log('');

    // Check room quality in database
    const dbWithRooms = await Timetable.countDocuments({
      schema: 'A',
      room: { $exists: true, $ne: '' }
    });
    const dbWithoutRooms = await Timetable.countDocuments({
      schema: 'A',
      $or: [
        { room: { $exists: false } },
        { room: '' }
      ]
    });

    console.log('Room quality in database:');
    console.log(`  With rooms: ${dbWithRooms} (${Math.round(dbWithRooms / totalInDb * 100)}%)`);
    console.log(`  Without rooms: ${dbWithoutRooms} (${Math.round(dbWithoutRooms / totalInDb * 100)}%)`);

    await disconnectDatabase();
    console.log('\n✓ Database connection closed\n');

    console.log('=== Reimport Complete ===\n');

  } catch (error) {
    console.error('\n✗ Import failed:', error.message);
    console.error(error.stack);
    await disconnectDatabase();
    process.exit(1);
  }
}

if (require.main === module) {
  reimportCompleteSchemeA();
}

module.exports = { reimportCompleteSchemeA };
