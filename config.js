module.exports = {
  // Excel file path
  timetableFile: 'C:\\Users\\ANALYTICSLIV\\Downloads\\TIME TABLE SCHEME-A -SPRING- 2026.xlsx',
  
  // Notification settings
  notificationTimeBeforeClass: 30, // minutes before class to send notification
  
  // Email configuration (will be overridden by .env)
  email: {
    service: process.env.EMAIL_SERVICE || 'gmail', // gmail, outlook, etc.
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT || 587,
    secure: process.env.EMAIL_SECURE === 'true', // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    }
  },
  
  // Check interval (in minutes) - how often to check for upcoming classes
  checkInterval: 5, // Check every 5 minutes
  
  // Timezone (optional, defaults to system timezone)
  timezone: process.env.TIMEZONE || 'Asia/Karachi', // Adjust based on your location
};
