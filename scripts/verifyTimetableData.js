require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');

/**
 * Verify timetable data - check days, times, and schemas
 */
async function verifyTimetableData() {
  try {
    console.log('='.repeat(60));
    console.log('Timetable Data Verification');
    console.log('='.repeat(60));
    console.log('');

    await connectDatabase();
    console.log('✓ Connected to MongoDB');
    console.log('');

    const Timetable = getTimetableModel();

    // Check 1: Day distribution
    console.log('Check 1: Day Distribution (Should be Monday-Friday only)');
    const dayDistribution = await Timetable.aggregate([
      { $group: { _id: '$day', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    const dayNames = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    dayDistribution.forEach(item => {
      const dayName = dayNames[item._id] || 'Unknown';
      const status = (item._id >= 1 && item._id <= 5) ? '✓' : '⚠️';
      console.log(`   ${status} Day ${item._id} (${dayName}): ${item.count} entries`);
    });
    console.log('');

    // Check 2: Weekend entries (should be 0)
    const weekendCount = await Timetable.countDocuments({ day: { $in: [6, 7] } });
    if (weekendCount === 0) {
      console.log('✓ No weekend entries found (correct!)');
    } else {
      console.log(`⚠️ Found ${weekendCount} weekend entries (need cleanup)`);
    }
    console.log('');

    // Check 3: Time range distribution
    console.log('Check 2: Time Range Distribution');
    const timeRanges = [
      { label: 'Early Morning (6-9 AM)', min: 6, max: 8 },
      { label: 'Morning (9-12 AM)', min: 9, max: 11 },
      { label: 'Noon (12-2 PM)', min: 12, max: 13 },
      { label: 'Afternoon (2-6 PM)', min: 14, max: 17 },
      { label: 'Evening (6+ PM)', min: 18, max: 23 }
    ];

    for (const range of timeRanges) {
      const count = await Timetable.countDocuments({
        'time.start.hour': { $gte: range.min, $lte: range.max }
      });
      console.log(`   ${range.label}: ${count} classes`);
    }
    console.log('');

    // Check 4: Schema distribution
    console.log('Check 3: Schema Distribution');
    const schemaA = await Timetable.countDocuments({ schema: 'A' });
    const schemaB = await Timetable.countDocuments({ schema: 'B' });
    const noSchema = await Timetable.countDocuments({ schema: { $exists: false } });

    console.log(`   ✓ Schema A: ${schemaA} entries`);
    console.log(`   ✓ Schema B: ${schemaB} entries`);
    if (noSchema > 0) {
      console.log(`   ⚠️ No schema: ${noSchema} entries (need migration)`);
    } else {
      console.log(`   ✓ All entries have schema field`);
    }
    console.log('');

    // Check 5: Sample entries from each schema
    console.log('Check 4: Sample Entries (Schema A)');
    const sampleA = await Timetable.find({ schema: 'A' })
      .limit(3)
      .sort({ day: 1, 'time.start.hour': 1 });

    sampleA.forEach((entry, idx) => {
      const dayName = dayNames[entry.day];
      const startTime = formatTime(entry.time.start);
      const endTime = entry.time.end ? formatTime(entry.time.end) : 'N/A';
      console.log(`   ${idx + 1}. ${dayName} | ${startTime} - ${endTime} | ${entry.courseCode} | ${entry.room || 'N/A'}`);
    });
    console.log('');

    console.log('Check 5: Sample Entries (Schema B)');
    const sampleB = await Timetable.find({ schema: 'B' })
      .limit(3)
      .sort({ day: 1, 'time.start.hour': 1 });

    sampleB.forEach((entry, idx) => {
      const dayName = dayNames[entry.day];
      const startTime = formatTime(entry.time.start);
      const endTime = entry.time.end ? formatTime(entry.time.end) : 'N/A';
      console.log(`   ${idx + 1}. ${dayName} | ${startTime} - ${endTime} | ${entry.courseCode} | ${entry.room || 'N/A'}`);
    });
    console.log('');

    // Check 6: Entries with invalid times (outside working hours)
    console.log('Check 6: Time Validation');
    const earlyClasses = await Timetable.countDocuments({ 'time.start.hour': { $lt: 6 } });
    const lateClasses = await Timetable.countDocuments({ 'time.start.hour': { $gt: 20 } });

    if (earlyClasses === 0 && lateClasses === 0) {
      console.log('   ✓ All classes within normal hours (6 AM - 8 PM)');
    } else {
      console.log(`   ⚠️ ${earlyClasses} classes before 6 AM`);
      console.log(`   ⚠️ ${lateClasses} classes after 8 PM`);
    }
    console.log('');

    console.log('='.repeat(60));
    console.log('Verification Complete!');
    console.log('='.repeat(60));

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Verification failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

/**
 * Format time object to 12-hour format with AM/PM
 */
function formatTime(timeObj) {
  if (!timeObj || timeObj.hour === undefined) return 'N/A';

  const hour = timeObj.hour;
  const minute = timeObj.minute || 0;

  // Determine AM/PM
  const period = hour >= 12 ? 'PM' : 'AM';

  // Convert to 12-hour format
  let displayHour = hour % 12;
  if (displayHour === 0) displayHour = 12; // 0 and 12 should show as 12

  // Format minute with leading zero
  const displayMinute = String(minute).padStart(2, '0');

  return `${displayHour}:${displayMinute} ${period}`;
}

if (require.main === module) {
  verifyTimetableData();
}

module.exports = { verifyTimetableData };
