require('dotenv').config();

const path = require('path');
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { loadWorkbook, parseTimetableSchemeB } = require('../excelParser');
const { saveTimetableEntries } = require('../services/mongoDataService');
const config = require('../config');

async function importTimetable() {
  try {
    console.log('='.repeat(60));
    console.log('Import Timetable from Excel to MongoDB');
    console.log('='.repeat(60));
    console.log('');

    // 1. Connect to MongoDB
    console.log('1. Connecting to MongoDB...');
    await connectDatabase();
    console.log('   ✓ MongoDB connected');
    console.log('');

    // 2. Resolve Excel file path
    const excelArgPath = process.argv[2]; // optional: custom path as CLI arg
    const excelPath = excelArgPath
      ? path.resolve(excelArgPath)
      : config.timetableFile; // uses auto-detected path from config.js

    console.log('2. Loading Excel file...');
    console.log(`   Path: ${excelPath}`);
    await loadWorkbook(excelPath);

    // 3. Parse timetable from Excel (Scheme B layout)
    console.log('3. Parsing timetable data from Excel (Scheme B)...');
    const timetableData = await parseTimetableSchemeB('Scheme-B');

    if (!timetableData || timetableData.length === 0) {
      console.log('   ⚠ No timetable entries found in the Excel file.');
      console.log('   Please check sheet structure and headers.');
      return;
    }

    console.log(`   ✓ Parsed ${timetableData.length} timetable entries`);
    console.log('');

    // 4. Save timetable into MongoDB
    console.log('4. Saving timetable entries into MongoDB...');
    const results = await saveTimetableEntries(timetableData);

    console.log('');
    console.log('='.repeat(60));
    console.log('Import Summary');
    console.log('='.repeat(60));
    console.log(`Total parsed entries : ${timetableData.length}`);
    console.log(`Saved/updated        : ${results.saved}`);
    console.log(`Errors               : ${results.errors}`);
    if (results.errors > 0) {
      console.log('Some entries failed to save. Check details below:');
      console.log(JSON.stringify(results.errorsList, null, 2));
    }
    console.log('='.repeat(60));
    console.log('');
  } catch (error) {
    console.error('\nFatal error during import:', error.message);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase().catch(() => {});
  }
}

if (require.main === module) {
  importTimetable();
}

module.exports = { importTimetable };

