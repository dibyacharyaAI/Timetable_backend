/**
 * Verify both Schema A and Schema B imports
 */

require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getTimetableModel } = require('../models/Timetable');

async function verifyBothSchemas() {
  try {
    console.log('\n' + '='.repeat(60));
    console.log('COMPLETE TIMETABLE VERIFICATION');
    console.log('='.repeat(60) + '\n');

    await connectDatabase();
    console.log('✓ Connected to database\n');

    const Timetable = getTimetableModel();

    // Schema A verification
    console.log('SCHEMA A:');
    console.log('-'.repeat(60));

    const sectionsA = await Timetable.distinct('section', { schema: 'A' });
    const sortedSectionsA = sectionsA.filter(s => s).sort((a, b) => {
      const numA = parseInt(a.replace('A', ''));
      const numB = parseInt(b.replace('A', ''));
      return numA - numB;
    });

    console.log(`Sections: ${sortedSectionsA.length} (${sortedSectionsA.join(', ')})`);

    const dayNames = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    console.log('\nDistribution by day:');
    let totalA = 0;
    for (let day = 1; day <= 5; day++) {
      const count = await Timetable.countDocuments({ schema: 'A', day });
      console.log(`  ${dayNames[day]}: ${count} entries`);
      totalA += count;
    }
    console.log(`Total: ${totalA} entries\n`);

    // Schema B verification
    console.log('SCHEMA B:');
    console.log('-'.repeat(60));

    const sectionsB = await Timetable.distinct('section', { schema: 'B' });
    const sortedSectionsB = sectionsB.filter(s => s).sort((a, b) => {
      const numA = parseInt(a.replace('B', ''));
      const numB = parseInt(b.replace('B', ''));
      return numA - numB;
    });

    console.log(`Sections: ${sortedSectionsB.length} (${sortedSectionsB.join(', ')})`);

    console.log('\nDistribution by day:');
    let totalB = 0;
    for (let day = 1; day <= 5; day++) {
      const count = await Timetable.countDocuments({ schema: 'B', day });
      console.log(`  ${dayNames[day]}: ${count} entries`);
      totalB += count;
    }
    console.log(`Total: ${totalB} entries\n`);

    // Overall summary
    console.log('OVERALL SUMMARY:');
    console.log('-'.repeat(60));
    console.log(`Total timetable entries: ${totalA + totalB}`);
    console.log(`  Schema A: ${totalA} entries across ${sortedSectionsA.length} sections`);
    console.log(`  Schema B: ${totalB} entries across ${sortedSectionsB.length} sections`);
    console.log(`Total sections: ${sortedSectionsA.length + sortedSectionsB.length}`);

    // Room quality check
    console.log('\nRoom Quality:');
    const withRoomsA = await Timetable.countDocuments({
      schema: 'A',
      room: { $exists: true, $ne: '' }
    });
    const withRoomsB = await Timetable.countDocuments({
      schema: 'B',
      room: { $exists: true, $ne: '' }
    });

    console.log(`  Schema A: ${withRoomsA}/${totalA} (${Math.round(withRoomsA/totalA*100)}%) with rooms`);
    console.log(`  Schema B: ${withRoomsB}/${totalB} (${Math.round(withRoomsB/totalB*100)}%) with rooms`);

    console.log('\n' + '='.repeat(60));
    console.log('✓ VERIFICATION COMPLETE');
    console.log('='.repeat(60) + '\n');

    await disconnectDatabase();

  } catch (error) {
    console.error('Error:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
}

verifyBothSchemas();
