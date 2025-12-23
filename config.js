module.exports = {
  notificationTimeBeforeClass: parseInt(process.env.NOTIFICATION_TIME_BEFORE_CLASS) || 1440,
  checkInterval: parseInt(process.env.CHECK_INTERVAL) || 5,
  timezone: process.env.TIMEZONE || 'Asia/Karachi'
};
