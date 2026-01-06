/**
 * Drop old indexes and create new ones with section field
 * This fixes the E11000 duplicate key error
 */

require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');

async function dropOldIndexes() {
  try {
    console.log('\n=== Dropping Old Indexes ===\n');

    await connectDatabase();
    console.log('✓ Connected to database\n');

    const Timetable = getTimetableModel();

    // Get current indexes
    console.log('Current indexes:');
    const indexes = await Timetable.collection.getIndexes();
    Object.keys(indexes).forEach(indexName => {
      console.log(`  - ${indexName}`);
    });

    console.log('\nDropping problematic old index...');

    try {
      // Drop the old unique index that doesn't include section
      await Timetable.collection.dropIndex('day_1_time.start.hour_1_time.start.minute_1_courseCode_1_schema_1');
      console.log('✓ Dropped old index: day_1_time.start.hour_1_time.start.minute_1_courseCode_1_schema_1');
    } catch (err) {
      if (err.code === 27) {
        console.log('  Index already dropped or does not exist');
      } else {
        throw err;
      }
    }

    // Also drop any other old indexes that might conflict
    const oldIndexNames = [
      'day_1_time.start.hour_1_time.start.minute_1_courseCode_1',
      'day_1_time.start.hour_1_time.start.minute_1_courseCode_1_schema_1'
    ];

    for (const indexName of oldIndexNames) {
      try {
        await Timetable.collection.dropIndex(indexName);
        console.log(`✓ Dropped old index: ${indexName}`);
      } catch (err) {
        if (err.code === 27) {
          console.log(`  Index "${indexName}" already dropped or does not exist`);
        } else if (err.message.includes('not found')) {
          console.log(`  Index "${indexName}" not found (OK)`);
        } else {
          console.log(`  Could not drop "${indexName}": ${err.message}`);
        }
      }
    }

    console.log('\nRecreating indexes with section field...');

    // Force Mongoose to sync indexes (create new ones)
    await Timetable.syncIndexes();
    console.log('✓ Indexes synchronized');

    // Show new indexes
    console.log('\nNew indexes:');
    const newIndexes = await Timetable.collection.getIndexes();
    Object.keys(newIndexes).forEach(indexName => {
      console.log(`  - ${indexName}`);
    });

    await disconnectDatabase();
    console.log('\n✓ Done!\n');
    process.exit(0);

  } catch (error) {
    console.error('\n✗ Error:', error.message);
    console.error(error.stack);
    await disconnectDatabase();
    process.exit(1);
  }
}

dropOldIndexes();
