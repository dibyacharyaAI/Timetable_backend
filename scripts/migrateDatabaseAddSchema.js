require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');
const { loadWorkbook, parseTimetable, parseTimetableSchemeB } = require('../excelParser');
const { saveTimetableEntries } = require('../services/mongoDataService');
const path = require('path');

async function migrateDatabaseAddSchema() {
  try {
    console.log('='.repeat(60));
    console.log('Database Migration: Add Schema Field to Timetable');
    console.log('='.repeat(60));
    console.log('');

    await connectDatabase();
    console.log('✓ Connected to MongoDB');
    console.log('');

    const Timetable = getTimetableModel();

    // Step 1: Update existing timetable entries to have schema 'A'
    console.log('Step 1: Updating existing timetable entries...');
    const existingCount = await Timetable.countDocuments({ schema: { $exists: false } });

    if (existingCount > 0) {
      console.log(`   Found ${existingCount} entries without schema field`);
      const result = await Timetable.updateMany(
        { schema: { $exists: false } },
        { $set: { schema: 'A' } }
      );
      console.log(`   ✓ Updated ${result.modifiedCount} entries to schema 'A'`);
    } else {
      console.log('   ✓ All entries already have schema field');
    }
    console.log('');

    // Step 2: Upload Schema B data from Excel file
    console.log('Step 2: Uploading Schema B timetable...');
    const schemaBFile = path.join(__dirname, '..', 'TIME TABLE SCHEME-B -SPRING- 2026.xlsx');

    try {
      await loadWorkbook(schemaBFile);
      console.log('   ✓ Loaded Schema B Excel file');

      // Parse Schema B sheet using the special parser
      const schemaBData = await parseTimetableSchemeB('Scheme-B', 'B');
      console.log(`   ✓ Parsed ${schemaBData.length} entries from Schema B`);

      if (schemaBData.length > 0) {
        const results = await saveTimetableEntries(schemaBData);
        console.log(`   ✓ Saved ${results.saved} Schema B entries`);
        if (results.errors > 0) {
          console.log(`   ⚠ ${results.errors} errors occurred`);
          // Show first 10 errors with details
          const errorsToShow = results.errorsList.slice(0, 10);
          errorsToShow.forEach(errObj => {
            if (errObj.error) {
              console.log(`      - ${errObj.error}`);
              if (errObj.entry && errObj.entry.courseCode) {
                console.log(`        Course: ${errObj.entry.courseCode}, Day: ${errObj.entry.day}`);
              }
            }
          });
          if (results.errorsList.length > 10) {
            console.log(`      ... and ${results.errorsList.length - 10} more errors`);
          }
        }
      }
    } catch (error) {
      console.log(`   ⚠ Could not upload Schema B: ${error.message}`);
      console.log('   You can upload Schema B manually later using the API');
    }
    console.log('');

    // Step 3: Show summary
    console.log('Step 3: Migration Summary');
    const schemaACount = await Timetable.countDocuments({ schema: 'A' });
    const schemaBCount = await Timetable.countDocuments({ schema: 'B' });
    const totalCount = await Timetable.countDocuments();

    console.log(`   Schema A entries: ${schemaACount}`);
    console.log(`   Schema B entries: ${schemaBCount}`);
    console.log(`   Total entries: ${totalCount}`);
    console.log('');

    console.log('='.repeat(60));
    console.log('Migration completed successfully!');
    console.log('='.repeat(60));

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

if (require.main === module) {
  migrateDatabaseAddSchema();
}

module.exports = { migrateDatabaseAddSchema };
