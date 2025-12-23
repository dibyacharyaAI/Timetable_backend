require('dotenv').config();
const { connectDatabase } = require('./config/database');
const { initializeEmailService } = require('./emailService');
const { loadSchedulerData, startScheduler, stopScheduler } = require('./notificationScheduler');
const { sendBulkNotifications } = require('./emailService');
const config = require('./config');

async function startNotificationService() {
  try {
    console.log('='.repeat(60));
    console.log('Timetable Notification Service');
    console.log('='.repeat(60));
    console.log('');

    await connectDatabase();
    console.log('✓ MongoDB connected');

    await initializeEmailService();
    console.log('✓ Email service initialized');

    await loadSchedulerData();
    console.log('✓ Scheduler data loaded');
    console.log('');

    console.log(`Notification window: ${config.notificationTimeBeforeClass} minutes (${Math.floor(config.notificationTimeBeforeClass / 60)} hours)`);
    console.log(`Check interval: ${config.checkInterval} minutes`);
    console.log('');
    console.log('Starting notification scheduler...');
    console.log('Press Ctrl+C to stop');
    console.log('');

    startScheduler(sendBulkNotifications);

    process.on('SIGINT', () => {
      console.log('\nShutting down...');
      stopScheduler();
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      console.log('\nShutting down...');
      stopScheduler();
      process.exit(0);
    });
  } catch (error) {
    console.error('Failed to start notification service:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startNotificationService();
}

module.exports = { startNotificationService };
