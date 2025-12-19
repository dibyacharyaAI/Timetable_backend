const cron = require('node-cron');
const config = require('./config');
const StudentDataLoader = require('./studentDataLoader');

class NotificationScheduler {
  constructor(dataSource, emailService) {
    // dataSource can be excelParser (for Excel) or mongoDataService (for MongoDB)
    this.dataSource = dataSource;
    this.emailService = emailService;
    this.timetable = [];
    this.enrollments = [];
    this.sentNotifications = new Set(); // Track sent notifications to avoid duplicates
    this.isRunning = false;
    this.useMongoDB = dataSource && typeof dataSource.getTimetable === 'function';
  }

  /**
   * Load timetable and enrollment data
   * Supports both Excel and MongoDB data sources
   */
  async loadData() {
    try {
      console.log('Loading timetable and enrollment data...');
      
      if (this.useMongoDB) {
        // Load from MongoDB
        console.log('Loading data from MongoDB...');
        this.timetable = await this.dataSource.getTimetable();
        this.enrollments = await this.dataSource.getStudentEnrollments();
      } else {
        // Load from Excel (backward compatibility)
        console.log('Loading data from Excel...');
        this.timetable = await this.dataSource.parseTimetable();
        
        // Load student enrollments from Excel
        const excelEnrollments = await this.dataSource.parseStudentEnrollments();
        
        // Load dummy student data as fallback
        const dummyEnrollments = StudentDataLoader.loadDummyData();
        
        // Merge Excel and dummy data (Excel takes priority)
        this.enrollments = StudentDataLoader.mergeStudentData(excelEnrollments, dummyEnrollments);
      }
      
      console.log(`Loaded ${this.timetable.length} timetable entries`);
      console.log(`Loaded ${this.enrollments.length} student enrollments`);
      
      return true;
    } catch (error) {
      console.error('Error loading data:', error.message);
      throw error;
    }
  }

  /**
   * Get current day of week (1 = Monday, 7 = Sunday)
   */
  getCurrentDay() {
    const now = new Date();
    const day = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
    return day === 0 ? 7 : day; // Convert to 1-7 format
  }

  /**
   * Get current time in minutes since midnight
   */
  getCurrentTimeInMinutes() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  /**
   * Convert time object to minutes since midnight
   */
  timeToMinutes(time) {
    if (!time || !time.start) return null;
    return time.start.hour * 60 + time.start.minute;
  }

  /**
   * Check for upcoming classes and send notifications
   */
  async checkAndNotify() {
    if (this.isRunning) {
      console.log('Notification check already in progress, skipping...');
      return;
    }

    this.isRunning = true;
    const currentDay = this.getCurrentDay();
    const currentTime = this.getCurrentTimeInMinutes();
    const notificationTime = config.notificationTimeBeforeClass; // 30 minutes

    console.log(`\n[${new Date().toLocaleString()}] Checking for classes starting in ${notificationTime} minutes...`);

    const upcomingClasses = [];
    
    // Find classes happening today that start in 30 minutes
    for (const classEntry of this.timetable) {
      if (classEntry.day !== currentDay) continue;

      const classStartTime = this.timeToMinutes(classEntry.time);
      if (!classStartTime) continue;

      // Calculate time difference
      const timeDifference = classStartTime - currentTime;

      // Check if class starts in exactly 30 minutes (with 2-minute tolerance)
      if (timeDifference >= notificationTime - 2 && timeDifference <= notificationTime + 2) {
        // Create unique key for this notification
        const notificationKey = `${classEntry.courseCode}-${classEntry.day}-${classStartTime}-${new Date().toDateString()}`;
        
        // Skip if already sent
        if (this.sentNotifications.has(notificationKey)) {
          continue;
        }

        // Find enrolled students for this course
        const enrolledStudents = this.enrollments.filter(
          enrollment => enrollment.courseCode.toUpperCase() === classEntry.courseCode.toUpperCase()
        );

        if (enrolledStudents.length > 0) {
          upcomingClasses.push({
            classInfo: classEntry,
            students: enrolledStudents,
            notificationKey
          });
        }
      }
    }

    if (upcomingClasses.length === 0) {
      console.log('No classes found starting in 30 minutes.');
      this.isRunning = false;
      return;
    }

    console.log(`Found ${upcomingClasses.length} class(es) starting in ${notificationTime} minutes`);

    // Send notifications
    for (const upcomingClass of upcomingClasses) {
      const { classInfo, students, notificationKey } = upcomingClass;
      
      console.log(`\nSending notifications for: ${classInfo.courseCode} - ${classInfo.courseName}`);
      console.log(`  Time: ${classInfo.time.start.hour}:${String(classInfo.time.start.minute).padStart(2, '0')}`);
      console.log(`  Room: ${classInfo.room || 'N/A'}`);
      console.log(`  Students enrolled: ${students.length}`);

      const notifications = students.map(student => ({
        student,
        classInfo
      }));

      // Send emails
      await this.emailService.sendBulkNotifications(notifications);

      // Mark as sent
      this.sentNotifications.add(notificationKey);
    }

    // Clean up old notification keys (older than 24 hours)
    this.cleanupOldNotifications();

    this.isRunning = false;
    console.log('Notification check complete.\n');
  }

  /**
   * Clean up old notification keys to prevent memory buildup
   */
  cleanupOldNotifications() {
    // Simple cleanup: if we have more than 1000 keys, clear all
    // In production, you might want to track timestamps and remove keys older than 24 hours
    if (this.sentNotifications.size > 1000) {
      console.log('Cleaning up old notification keys...');
      this.sentNotifications.clear();
    }
  }

  /**
   * Start the scheduler
   */
  start() {
    // Check every X minutes (as configured)
    const cronExpression = `*/${config.checkInterval} * * * *`; // Every X minutes
    
    console.log(`Starting notification scheduler (checking every ${config.checkInterval} minutes)...`);
    
    // Run immediately on start
    this.checkAndNotify().catch(err => {
      console.error('Error in initial notification check:', err);
    });

    // Schedule periodic checks
    cron.schedule(cronExpression, () => {
      this.checkAndNotify().catch(err => {
        console.error('Error in scheduled notification check:', err);
      });
    });

    console.log('Notification scheduler started successfully!');
  }

  /**
   * Manually trigger a notification check (useful for testing)
   */
  async triggerCheck() {
    await this.checkAndNotify();
  }

  /**
   * Reload data from data source (MongoDB or Excel)
   */
  async reloadData() {
    if (this.useMongoDB) {
      console.log('Reloading data from MongoDB...');
    } else {
      console.log('Reloading data from Excel file...');
    }
    await this.loadData();
    this.sentNotifications.clear(); // Clear sent notifications when reloading
    console.log('Data reloaded successfully.');
  }
}

module.exports = NotificationScheduler;
