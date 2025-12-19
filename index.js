require('dotenv').config();
const ExcelParser = require('./excelParser');
const EmailService = require('./emailService');
const NotificationScheduler = require('./notificationScheduler');
const config = require('./config');
const database = require('./config/database');
const mongoDataService = require('./services/mongoDataService');
const path = require('path');

class TimetableNotificationSystem {
  constructor() {
    this.excelParser = null;
    this.emailService = null;
    this.scheduler = null;
  }

  /**
   * Initialize the system
   */
  async initialize() {
    try {
      console.log('='.repeat(60));
      console.log('Timetable Notification System');
      console.log('='.repeat(60));
      console.log('');

      // Initialize Data Source
      let dataSource;
      if (config.dataSource === 'mongodb') {
        console.log('1. Connecting to MongoDB...');
        await database.connect();
        dataSource = mongoDataService;
        console.log('   Using MongoDB as data source');
        console.log('');
      } else {
        console.log('1. Initializing Excel Parser...');
        this.excelParser = new ExcelParser(config.timetableFile);
        await this.excelParser.loadWorkbook();
        dataSource = this.excelParser;
        
        // Show available sheets
        const sheetNames = this.excelParser.getSheetNames();
        console.log(`   Found ${sheetNames.length} sheet(s): ${sheetNames.join(', ')}`);
        console.log('');
      }

      // Initialize Email Service
      console.log('2. Initializing Email Service...');
      this.emailService = new EmailService();
      await this.emailService.initialize();
      console.log('');

      // Initialize Notification Scheduler
      console.log('3. Initializing Notification Scheduler...');
      this.scheduler = new NotificationScheduler(dataSource, this.emailService);
      await this.scheduler.loadData();
      console.log('');

      console.log('='.repeat(60));
      console.log('System initialized successfully!');
      console.log('='.repeat(60));
      console.log('');

      return true;
    } catch (error) {
      console.error('Error initializing system:', error.message);
      console.error('\nPlease check:');
      if (config.dataSource === 'mongodb') {
        console.error('1. MongoDB connection string is set in .env file (MONGODB_URI)');
        console.error('2. MongoDB server is running and accessible');
      } else {
        console.error('1. Excel file path is correct');
        console.error('2. Excel file format matches expected structure');
      }
      console.error('3. SendGrid API key is set in .env file (SENDGRID_API_KEY)');
      console.error('4. SendGrid sender email is set in .env file (SENDGRID_FROM_EMAIL)');
      throw error;
    }
  }

  /**
   * Start the notification system
   */
  start() {
    if (!this.scheduler) {
      throw new Error('System not initialized. Call initialize() first.');
    }

    console.log('Starting notification system...');
    console.log(`Notification will be sent ${config.notificationTimeBeforeClass} minutes before each class`);
    console.log(`System will check every ${config.checkInterval} minutes`);
    console.log('');
    console.log('Press Ctrl+C to stop the system');
    console.log('');

    this.scheduler.start();

    // Handle graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n\nShutting down gracefully...');
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      console.log('\n\nShutting down gracefully...');
      process.exit(0);
    });
  }

  /**
   * Test email functionality
   */
  async testEmail(testEmail) {
    console.log('Testing email functionality...');
    
    if (!this.emailService) {
      await this.initialize();
    }

    const testStudent = {
      name: 'Test Student',
      email: testEmail || config.email.fromEmail,
      studentId: 'TEST001'
    };

    const testClass = {
      courseCode: 'CS101',
      courseName: 'Introduction to Computer Science',
      day: this.scheduler.getCurrentDay(),
      time: {
        start: {
          hour: new Date().getHours(),
          minute: new Date().getMinutes() + 30
        }
      },
      room: 'Room 101',
      instructor: 'Dr. Test'
    };

    const result = await this.emailService.sendClassReminder(testStudent, testClass);
    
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
  async showStatus() {
    if (!this.scheduler) {
      await this.initialize();
    }

    console.log('\n' + '='.repeat(60));
    console.log('System Status');
    console.log('='.repeat(60));
    console.log(`Timetable entries: ${this.scheduler.timetable.length}`);
    console.log(`Student enrollments: ${this.scheduler.enrollments.length}`);
    console.log(`Current day: ${this.scheduler.getCurrentDay()}`);
    console.log(`Current time: ${new Date().toLocaleTimeString()}`);
    console.log(`Notification time before class: ${config.notificationTimeBeforeClass} minutes`);
    console.log(`Check interval: ${config.checkInterval} minutes`);
    console.log('='.repeat(60) + '\n');
  }
}

// Main execution
async function main() {
  const system = new TimetableNotificationSystem();

  // Parse command line arguments
  const args = process.argv.slice(2);
  const command = args[0];

  try {
    if (command === 'test-email') {
      const testEmail = args[1];
      await system.testEmail(testEmail);
    } else if (command === 'status') {
      await system.showStatus();
    } else if (command === 'reload') {
      await system.initialize();
      await system.scheduler.reloadData();
      console.log('Data reloaded successfully!');
    } else {
      // Default: start the system
      await system.initialize();
      system.start();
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

module.exports = TimetableNotificationSystem;
