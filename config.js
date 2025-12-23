const path = require('path');

// Get the project root directory
const projectRoot = __dirname;

// Excel file path - can be set via environment variable or use default
const defaultExcelFile = path.join(projectRoot, 'TIME TABLE SCHEME-A -SPRING- 2026.xlsx');
const downloadsExcelFile = 'C:\\Users\\ANALYTICSLIV\\Downloads\\TIME TABLE SCHEME-A -SPRING- 2026.xlsx';

// Try to find the Excel file in project directory first, then Downloads
const fs = require('fs');
let timetableFile = process.env.TIMETABLE_FILE_PATH;

if (!timetableFile) {
  if (fs.existsSync(defaultExcelFile)) {
    timetableFile = defaultExcelFile;
  } else if (fs.existsSync(downloadsExcelFile)) {
    timetableFile = downloadsExcelFile;
  } else {
    timetableFile = defaultExcelFile; // Default to project directory
  }
}

module.exports = {
  // Excel file path
  timetableFile: timetableFile,
  
  // Notification settings
  notificationTimeBeforeClass: parseInt(process.env.NOTIFICATION_TIME_BEFORE_CLASS) || 1440, // minutes before class to send notification (default: 24 hours = 1440 minutes)
  
  // Email configuration (will be overridden by .env)
  email: {
    service: process.env.EMAIL_SERVICE || 'gmail', // gmail, outlook, etc.
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: process.env.EMAIL_SECURE === 'true', // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    }
  },
  
  // Check interval (in minutes) - how often to check for upcoming classes
  checkInterval: parseInt(process.env.CHECK_INTERVAL) || 5, // Check every 5 minutes
  
  // Timezone (optional, defaults to system timezone)
  timezone: process.env.TIMEZONE || 'Asia/Karachi', // Adjust based on your location
};
