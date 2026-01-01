require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');
const { loadWorkbook, parseTimetableSchemeB } = require('../excelParser');
const { saveTimetableEntries } = require('../services/mongoDataService');
const path = require('path');

/**
 * Clean up and reimport Schema B timetable data
 */
async function reimportSchemaB() {
  try {
    console.log('='.repeat(60));
    console.log('Schema B Reimport Script');
    console.log('='.repeat(60));
    console.log('');

    await connectDatabase();
    console.log('✓ Connected to MongoDB');
    console.log('');

    const Timetable = getTimetableModel();

    // Step 1: Remove existing Schema B entries
    console.log('Step 1: Removing existing Schema B entries...');
    const deleteResult = await Timetable.deleteMany({ schema: 'B' });
    console.log(`   ✓ Deleted ${deleteResult.deletedCount} Schema B entries`);
    console.log('');

    // Step 2: Parse Schema B from Excel
    console.log('Step 2: Parsing Schema B timetable...');
    const schemaBFile = path.join(__dirname, '..', 'TIME TABLE SCHEME-B -SPRING- 2026.xlsx');

    await loadWorkbook(schemaBFile);
    console.log('   ✓ Loaded Excel file');

    const schemaBData = await parseTimetableSchemeB('Scheme-B', 'B');
    console.log(`   ✓ Parsed ${schemaBData.length} entries from Schema B`);
    console.log('');

    // Step 3: Save to database
    console.log('Step 3: Saving Schema B entries to database...');
    const results = await saveTimetableEntries(schemaBData);
    console.log(`   ✓ Saved ${results.saved} Schema B entries`);

    if (results.errors > 0) {
      console.log(`   ⚠ ${results.errors} errors occurred`);
      console.log('');
      console.log('Error details (first 20):');
      const errorsToShow = results.errorsList.slice(0, 20);
      errorsToShow.forEach((errObj, index) => {
        console.log(`   ${index + 1}. ${errObj.error}`);
        if (errObj.entry) {
          console.log(`      Course: ${errObj.entry.courseCode || 'N/A'}, Day: ${errObj.entry.day || 'N/A'}, Schema: ${errObj.entry.schema || 'N/A'}`);
        }
      });
      if (results.errorsList.length > 20) {
        console.log(`   ... and ${results.errorsList.length - 20} more errors`);
      }
    }
    console.log('');

    // Step 4: Show summary
    console.log('Step 4: Summary');
    const schemaACount = await Timetable.countDocuments({ schema: 'A' });
    const schemaBCount = await Timetable.countDocuments({ schema: 'B' });
    const totalCount = await Timetable.countDocuments();

    console.log(`   Schema A entries: ${schemaACount}`);
    console.log(`   Schema B entries: ${schemaBCount}`);
    console.log(`   Total entries: ${totalCount}`);
    console.log('');

    console.log('='.repeat(60));
    console.log('Schema B Reimport Complete!');
    console.log('='.repeat(60));

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Reimport failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

if (require.main === module) {
  reimportSchemaB();
}

module.exports = { reimportSchemaB };
