require('dotenv').config();
const { MongoClient } = require('mongodb');
const { loadWorkbook, parseTimetableSchemeB } = require('../excelParser');
const path = require('path');

/**
 * Direct MongoDB import for Schema B (bypasses Mongoose caching)
 */
async function directImportSchemaB() {
  let client;

  try {
    console.log('='.repeat(60));
    console.log('Schema B Direct Import (MongoDB Native Driver)');
    console.log('='.repeat(60));
    console.log('');

    // Connect using native MongoDB driver
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/timetable-system';
    client = new MongoClient(mongoUri);

    console.log('Connecting to MongoDB...');
    await client.connect();
    console.log('✓ Connected to MongoDB');
    console.log('');

    const db = client.db();
    const timetables = db.collection('timetables');

    // Step 1: Remove existing Schema B entries
    console.log('Step 1: Removing existing Schema B entries...');
    const deleteResult = await timetables.deleteMany({ schema: 'B' });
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

    // Step 3: Save to database using native MongoDB
    console.log('Step 3: Saving Schema B entries to database...');

    let saved = 0;
    let errors = 0;
    const errorsList = [];

    for (const entry of schemaBData) {
      try {
        // Skip weekend days
        if (entry.day === 6 || entry.day === 7) {
          errors++;
          errorsList.push({ entry, error: 'Weekend day' });
          continue;
        }

        // Prepare document
        const doc = {
          day: entry.day,
          time: entry.time,
          courseCode: entry.courseCode.toUpperCase(),
          courseName: entry.courseName || '',
          room: entry.room || '',
          instructor: entry.instructor || '',
          semester: entry.semester || 'SPRING-2026',
          schema: entry.schema || 'B',
          createdAt: new Date(),
          updatedAt: new Date()
        };

        // Check for duplicate
        const existing = await timetables.findOne({
          day: doc.day,
          'time.start.hour': doc.time.start.hour,
          'time.start.minute': doc.time.start.minute,
          courseCode: doc.courseCode,
          schema: doc.schema
        });

        if (existing) {
          // Update existing
          await timetables.updateOne(
            { _id: existing._id },
            { $set: doc }
          );
        } else {
          // Insert new
          await timetables.insertOne(doc);
        }

        saved++;
      } catch (error) {
        errors++;
        errorsList.push({ entry, error: error.message });
      }
    }

    console.log(`   ✓ Saved ${saved} Schema B entries`);

    if (errors > 0) {
      console.log(`   ⚠ ${errors} errors occurred`);
      console.log('');
      console.log('Error details (first 10):');
      const errorsToShow = errorsList.slice(0, 10);
      errorsToShow.forEach((errObj, index) => {
        console.log(`   ${index + 1}. ${errObj.error}`);
        if (errObj.entry) {
          console.log(`      Course: ${errObj.entry.courseCode || 'N/A'}, Day: ${errObj.entry.day || 'N/A'}`);
        }
      });
      if (errorsList.length > 10) {
        console.log(`   ... and ${errorsList.length - 10} more errors`);
      }
    }
    console.log('');

    // Step 4: Show summary
    console.log('Step 4: Summary');
    const schemaACount = await timetables.countDocuments({ schema: 'A' });
    const schemaBCount = await timetables.countDocuments({ schema: 'B' });
    const totalCount = await timetables.countDocuments();

    console.log(`   Schema A entries: ${schemaACount}`);
    console.log(`   Schema B entries: ${schemaBCount}`);
    console.log(`   Total entries: ${totalCount}`);
    console.log('');

    console.log('='.repeat(60));
    console.log('Schema B Import Complete!');
    console.log('='.repeat(60));

    await client.close();
    process.exit(0);
  } catch (error) {
    console.error('Import failed:', error.message);
    console.error(error.stack);
    if (client) await client.close();
    process.exit(1);
  }
}

if (require.main === module) {
  directImportSchemaB();
}

module.exports = { directImportSchemaB };
