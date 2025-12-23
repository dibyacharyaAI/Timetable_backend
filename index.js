require('dotenv').config();
const { loadWorkbook, getSheetNames, parseTimetable, parseStudentEnrollments } = require('./excelParser');
const { initializeEmailService, sendClassReminder, sendBulkNotifications } = require('./emailService');
const { 
  loadSchedulerData, 
  getCurrentDay, 
  startScheduler, 
  stopScheduler,
  reloadSchedulerData,
  getSchedulerState 
} = require('./notificationScheduler');
const { connectDatabase } = require('./config/database');
const config = require('./config');
const path = require('path');
const fs = require('fs');

// Check if .env file exists and provide helpful message
if (!fs.existsSync(path.join(__dirname, '.env'))) {
  console.warn('\n⚠️  Warning: .env file not found!');
  console.warn('Please create a .env file with your email credentials.');
  console.warn('See SETUP.md for instructions.\n');
}

// Track initialization state
let isInitialized = false;

/**
 * Validate system prerequisites
 */
function validatePrerequisites() {
  const fs = require('fs');
  const errors = [];

  // Check if Excel file exists
  if (!fs.existsSync(config.timetableFile)) {
    errors.push(`Excel file not found: ${config.timetableFile}`);
    errors.push('Please ensure the Excel file exists or set TIMETABLE_FILE_PATH in .env');
  }

  // Check email configuration
  if (!config.email.auth.user || !config.email.auth.pass) {
    errors.push('Email credentials not configured');
    errors.push('Please set EMAIL_USER and EMAIL_PASSWORD in .env file');
  }

  if (errors.length > 0) {
    console.error('\n' + '='.repeat(60));
    console.error('Configuration Errors:');
    console.error('='.repeat(60));
    errors.forEach((error, index) => {
      console.error(`${index + 1}. ${error}`);
    });
    console.error('='.repeat(60) + '\n');
    throw new Error('System prerequisites not met. Please fix the errors above.');
  }
}

/**
 * Initialize the system
 */
async function initializeSystem() {
  let useMongoDB = false;
  
  try {
    console.log('='.repeat(60));
    console.log('Timetable Notification System');
    console.log('='.repeat(60));
    console.log('');

    // Try to connect to MongoDB first
    try {
      console.log('0. Connecting to MongoDB...');
      await connectDatabase();
      useMongoDB = true;
      console.log('   ✓ MongoDB connected - using database as data source');
      console.log('');
    } catch (error) {
      console.log('   ⚠ MongoDB not available - will use Excel file as fallback');
      console.log(`   Error: ${error.message}`);
      console.log('');
    }

    // Validate prerequisites
    console.log('1. Validating prerequisites...');
    if (!useMongoDB) {
      validatePrerequisites();
    }
    console.log('   ✓ All prerequisites validated');
    console.log('');

    // Initialize Excel Parser (only if not using MongoDB)
    if (!useMongoDB) {
      console.log('2. Initializing Excel Parser...');
      console.log(`   Loading file: ${config.timetableFile}`);
      await loadWorkbook(config.timetableFile);
      
      // Show available sheets
      const sheetNames = getSheetNames();
      console.log(`   ✓ Found ${sheetNames.length} sheet(s): ${sheetNames.join(', ')}`);
      console.log('');
    }

    // Initialize Email Service
    console.log(`${useMongoDB ? '2' : '3'}. Initializing Email Service...`);
    await initializeEmailService();
    console.log('');

    // Initialize Notification Scheduler
    console.log(`${useMongoDB ? '3' : '4'}. Initializing Notification Scheduler...`);
    if (useMongoDB) {
      await loadSchedulerData();
    } else {
      await loadSchedulerData(parseTimetable, parseStudentEnrollments);
    }
    console.log('');

    console.log('='.repeat(60));
    console.log('System initialized successfully!');
    console.log('='.repeat(60));
    console.log('');

    isInitialized = true;
    return true;
  } catch (error) {
    console.error('\n' + '='.repeat(60));
    console.error('Initialization Failed');
    console.error('='.repeat(60));
    console.error(`Error: ${error.message}`);
    console.error('\nTroubleshooting:');
    if (useMongoDB) {
      console.error('1. Check MongoDB connection string in .env (MONGODB_URI)');
      console.error('2. Verify MongoDB is running');
    } else {
      console.error('1. Verify Excel file exists at the configured path');
      console.error('2. Ensure Excel file format matches expected structure');
    }
    console.error('3. Check email credentials in .env file');
    console.error('4. Check file permissions');
    console.error('='.repeat(60) + '\n');
    throw error;
  }
}

/**
 * Start the notification system
 */
function startSystem() {
  if (!isInitialized) {
    throw new Error('System not initialized. Call initializeSystem() first.');
  }

  console.log('Starting notification system...');
  console.log(`Notification will be sent ${config.notificationTimeBeforeClass} minutes before each class`);
  console.log(`System will check every ${config.checkInterval} minutes`);
  console.log('');
  console.log('Press Ctrl+C to stop the system');
  console.log('');

  startScheduler(sendBulkNotifications);

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n\nShutting down gracefully...');
    stopScheduler();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n\nShutting down gracefully...');
    stopScheduler();
    process.exit(0);
  });
}

/**
 * Test email functionality
 */
async function testEmail(testEmail) {
  console.log('Testing email functionality...');
  
  if (!isInitialized) {
    await initializeSystem();
  }

  const testStudent = {
    name: 'Test Student',
    email: testEmail || config.email.auth.user,
    studentId: 'TEST001'
  };

  const testClass = {
    courseCode: 'CS101',
    courseName: 'Introduction to Computer Science',
    day: getCurrentDay(),
    time: {
      start: {
        hour: new Date().getHours(),
        minute: new Date().getMinutes() + 30
      }
    },
    room: 'Room 101',
    instructor: 'Dr. Test'
  };

  const result = await sendClassReminder(testStudent, testClass);
  
  if (result.success) {
    console.log('✓ Test email sent successfully!');
  } else {
    console.log('✗ Test email failed:', result.error);
  }

  return result;
}

/**
 * Show system status
 */
async function showStatus() {
  if (!isInitialized) {
    await initializeSystem();
  }

  const state = getSchedulerState();

  console.log('\n' + '='.repeat(60));
  console.log('System Status');
  console.log('='.repeat(60));
  console.log(`Timetable entries: ${state.timetable.length}`);
  console.log(`Student enrollments: ${state.enrollments.length}`);
  console.log(`Current day: ${state.currentDay}`);
  console.log(`Current time: ${new Date().toLocaleTimeString()}`);
  console.log(`Notification time before class: ${config.notificationTimeBeforeClass} minutes`);
  console.log(`Check interval: ${config.checkInterval} minutes`);
  console.log('='.repeat(60) + '\n');
}

// Main execution
async function main() {
  // Parse command line arguments
  const args = process.argv.slice(2);
  const command = args[0];

  try {
    if (command === 'test-email') {
      const testEmailAddress = args[1];
      await testEmail(testEmailAddress);
    } else if (command === 'status') {
      await showStatus();
    } else if (command === 'reload') {
      await initializeSystem();
      const { isDatabaseConnected } = require('./config/database');
      if (isDatabaseConnected()) {
        await reloadSchedulerData();
      } else {
        await reloadSchedulerData(parseTimetable, parseStudentEnrollments);
      }
      console.log('Data reloaded successfully!');
    } else {
      // Default: start the system
      await initializeSystem();
      startSystem();
    }
  } catch (error) {
    console.error('\nFatal error:', error.message);
    process.exit(1);
  }
}

// Run if this file is executed directly
if (require.main === module) {
  main();
}

module.exports = {
  initializeSystem,
  startSystem,
  testEmail,
  showStatus
};
