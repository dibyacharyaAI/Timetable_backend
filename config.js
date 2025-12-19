module.exports = {
  // Excel file path
  timetableFile: 'C:\\Users\\ANALYTICSLIV\\Downloads\\TIME TABLE SCHEME-A -SPRING- 2026.xlsx',
  
  // Notification settings
  notificationTimeBeforeClass: 30, // minutes before class to send notification
  
  // Email configuration (SendGrid)
  email: {
    sendgridApiKey: process.env.SENDGRID_API_KEY,
    fromEmail: process.env.SENDGRID_FROM_EMAIL || process.env.EMAIL_USER, // Fallback to EMAIL_USER for backward compatibility
  },
  
  // Check interval (in minutes) - how often to check for upcoming classes
  checkInterval: 5, // Check every 5 minutes
  
  // Timezone (optional, defaults to system timezone)
  timezone: process.env.TIMEZONE || 'Asia/Karachi', // Adjust based on your location
};
