const cron = require('node-cron');
const config = require('./config');

// Module-level state for scheduler
let timetable = [];
let enrollments = [];
let teacherAssignments = []; // Store teacher assignments for notifications
let sentNotifications = new Set(); // Track sent notifications to avoid duplicates
let isRunning = false;
let cronJob = null;
let useMongoDB = false;

/**
 * Load timetable and enrollment data from MongoDB or Excel
 */
async function loadSchedulerData(parseTimetableFn = null, parseStudentEnrollmentsFn = null) {
  try {
    console.log('Loading timetable and enrollment data...');
    
    // Check if MongoDB is available
    const { isDatabaseConnected } = require('./config/database');
    const { getTimetableEntries } = require('./services/mongoDataService');
    const { getEnrollmentModel } = require('./models/Enrollment');
    const { getStudentModel } = require('./models/Student');
    
    if (isDatabaseConnected()) {
      useMongoDB = true;
      console.log('Using MongoDB as data source...');
      
      // Load from MongoDB
      timetable = await getTimetableEntries();
      
      // Get enrollments with student data
      const Enrollment = getEnrollmentModel();
      const Student = getStudentModel();
      const enrollmentDocs = await Enrollment.find({ isActive: true }).populate('student');
      
      // Skip enrollments whose student record was deleted (populate returns null)
      enrollments = enrollmentDocs
        .filter(enrollment => enrollment.student)
        .map(enrollment => ({
          studentId: enrollment.student.studentId || '',
          name: enrollment.student.name,
          email: enrollment.student.email,
          courseCode: enrollment.courseCode,
          section: enrollment.section || null
        }));
      
      // Get teacher assignments with teacher data
      const { getTeacherAssignmentModel } = require('./models/TeacherAssignment');
      const TeacherAssignment = getTeacherAssignmentModel();
      const assignmentDocs = await TeacherAssignment.find({ isActive: true })
        .populate('teacher');
      
      teacherAssignments = assignmentDocs
        .filter(assignment => assignment.teacher)
        .map(assignment => ({
        teacherId: assignment.teacher._id,
        name: assignment.teacher.name,
        email: assignment.teacher.email,
        courseCode: assignment.courseCode,
        schema: assignment.schema,
        section: assignment.section || null // Section is required for matching
      }));
      
      console.log(`Loaded ${timetable.length} timetable entries from MongoDB`);
      console.log(`Loaded ${enrollments.length} student enrollments from MongoDB`);
      console.log(`Loaded ${teacherAssignments.length} teacher assignments from MongoDB`);
    } else if (parseTimetableFn && parseStudentEnrollmentsFn) {
      useMongoDB = false;
      console.log('Using Excel file as data source...');
      
      // Load from Excel (fallback)
      timetable = await parseTimetableFn();
      enrollments = await parseStudentEnrollmentsFn();
      
      console.log(`Loaded ${timetable.length} timetable entries from Excel`);
      console.log(`Loaded ${enrollments.length} student enrollments from Excel`);
    } else {
      throw new Error('No data source available. Either connect to MongoDB or provide Excel parsing functions.');
    }
    
    return true;
  } catch (error) {
    console.error('Error loading data:', error.message);
    throw error;
  }
}

/**
 * Get current day of week (1 = Monday, 7 = Sunday)
 */
function getCurrentDay() {
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
  return day === 0 ? 7 : day; // Convert to 1-7 format
}

/**
 * Get current time in minutes since midnight
 */
function getCurrentTimeInMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

/**
 * Convert time object to minutes since midnight
 */
function timeToMinutes(time) {
  if (!time || !time.start) return null;
  return time.start.hour * 60 + time.start.minute;
}

/**
 * Check for upcoming classes and send notifications
 */
async function checkAndNotify(sendBulkNotificationsFn) {
  if (isRunning) {
    console.log('Notification check already in progress, skipping...');
    return;
  }

  isRunning = true;
  try {
    await runNotificationCheck(sendBulkNotificationsFn);
  } finally {
    // Always release the lock, even if loading or sending throws
    isRunning = false;
  }
}

async function runNotificationCheck(sendBulkNotificationsFn) {
  const currentDay = getCurrentDay();
  const currentTime = getCurrentTimeInMinutes();
  const notificationTime = config.notificationTimeBeforeClass; // Default: 24 hours (1440 minutes)

  const hours = Math.floor(notificationTime / 60);
  const minutes = notificationTime % 60;
  const timeWindowStr = hours > 0 
    ? `${hours} hour${hours > 1 ? 's' : ''}${minutes > 0 ? ` ${minutes} minute${minutes > 1 ? 's' : ''}` : ''}`
    : `${minutes} minute${minutes > 1 ? 's' : ''}`;
  
  console.log(`\n[${new Date().toLocaleString()}] Checking for classes starting in ${timeWindowStr} (${notificationTime} minutes)...`);

  const upcomingClasses = [];
  
  // Calculate how many days ahead we need to check
  const minutesPerDay = 24 * 60; // 1440 minutes
  const maxDaysAhead = Math.ceil(notificationTime / minutesPerDay); // Round up to cover all days
  
  // Find classes that start within the notification window
  for (const classEntry of timetable) {
    const classStartTime = timeToMinutes(classEntry.time);
    if (classStartTime === null) continue; // 00:00 is a valid start time

    // Check all possible days within the window
    for (let daysOffset = 0; daysOffset <= maxDaysAhead; daysOffset++) {
      // Calculate target day
      let targetDay = currentDay + daysOffset;
      // Wrap around if exceeds 7 (Sunday)
      if (targetDay > 7) {
        targetDay = ((targetDay - 1) % 7) + 1;
      }
      
      // Check if this class is on the target day
      if (classEntry.day !== targetDay) continue;

      // Calculate time difference
      let timeDifference;
      if (daysOffset === 0) {
        // Same day: simple difference
        timeDifference = classStartTime - currentTime;
      } else {
        // Different day: calculate minutes from now to that day/time
        timeDifference = (minutesPerDay - currentTime) + classStartTime + (daysOffset - 1) * minutesPerDay;
      }

      // Skip if negative (class already passed)
      if (timeDifference < 0) continue;

      // Check if class starts within the notification window
      // For 24-hour window, we want to notify for classes starting anytime in the next 24 hours
      // So we check if the class starts between now and (now + notificationTime)
      // Use a tolerance: for small windows (≤60 min), use 2 min tolerance
      // For large windows (>60 min), use a percentage (5% of window, max 30 min)
      const tolerance = notificationTime <= 60 
        ? 2 
        : Math.min(30, Math.floor(notificationTime * 0.05));
      
      // For 24-hour window, check if class starts within the window (0 to notificationTime minutes from now)
      // This means we'll notify for all classes in the next 24 hours
      // We add a small buffer (tolerance) to account for timing variations
      if (timeDifference >= 0 && timeDifference <= notificationTime + tolerance) {
        // Create unique key for this notification
        // Use a more granular key to allow re-notification if needed (e.g., different days)
        // Format: courseCode-day-startTime-date
        const today = new Date();
        const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        // Include schema and section: different sections of a course can meet at the same time
        const notificationKey = `${classEntry.courseCode}-${classEntry.schema || ''}-${classEntry.section || ''}-${classEntry.day}-${classStartTime}-${dateKey}`;
        
        // Skip if already sent today
        if (sentNotifications.has(notificationKey)) {
          continue; // Already sent today, skip this class
        }

        // Find enrolled students for this course - must be in this class's section
        const enrolledStudents = enrollments.filter(enrollment =>
          enrollment.courseCode.toUpperCase() === classEntry.courseCode.toUpperCase() &&
          enrollment.section && classEntry.section &&
          enrollment.section.toUpperCase() === classEntry.section.toUpperCase()
        );

        // Find assigned teachers for this course - MUST match section exactly
        const assignedTeachers = teacherAssignments.filter(assignment => {
          // Match course code
          if (assignment.courseCode.toUpperCase() !== classEntry.courseCode.toUpperCase()) {
            return false;
          }
          // Match schema
          if (assignment.schema !== classEntry.schema) {
            return false;
          }
          // Match section exactly (both must have section and they must match)
          if (assignment.section && classEntry.section) {
            return assignment.section.toUpperCase() === classEntry.section.toUpperCase();
          }
          // If assignment has no section, don't match (teachers must have specific section assignments)
          // If class has no section but assignment does, don't match
          return false;
        });

        // Only add to upcoming classes if there are students OR teachers to notify
        if (enrolledStudents.length > 0 || assignedTeachers.length > 0) {
          upcomingClasses.push({
            classInfo: classEntry,
            students: enrolledStudents,
            teachers: assignedTeachers,
            notificationKey,
            timeDifference: timeDifference // Include time difference for logging
          });
        }
        break; // Found a match, no need to check other days
      }
    }
  }

  if (upcomingClasses.length === 0) {
    console.log(`No classes found starting in ${notificationTime} minutes (${Math.floor(notificationTime / 60)} hours ${notificationTime % 60} minutes).`);
    console.log(`Current time: ${Math.floor(currentTime / 60)}:${String(currentTime % 60).padStart(2, '0')}, Current day: ${currentDay}`);
    return;
  }

  console.log(`Found ${upcomingClasses.length} class(es) starting in ${notificationTime} minutes`);

  // Send notifications
  for (const upcomingClass of upcomingClasses) {
    const { classInfo, students, teachers, notificationKey, timeDifference } = upcomingClass;
    
    const hoursUntil = Math.floor(timeDifference / 60);
    const minutesUntil = timeDifference % 60;
    const timeUntilStr = hoursUntil > 0 
      ? `${hoursUntil}h ${minutesUntil}m`
      : `${minutesUntil}m`;
    
    console.log(`\nSending notifications for: ${classInfo.courseCode} - ${classInfo.courseName}`);
    console.log(`  Time: ${classInfo.time.start.hour}:${String(classInfo.time.start.minute).padStart(2, '0')}`);
    console.log(`  Starts in: ${timeUntilStr}`);
    console.log(`  Room: ${classInfo.room || 'N/A'}`);
    console.log(`  Section: ${classInfo.section || 'N/A'}`);
    console.log(`  Students enrolled: ${students.length}`);
    console.log(`  Teachers assigned: ${teachers ? teachers.length : 0}`);

    // Create notifications for students
    const studentNotifications = students.map(student => ({
      student,
      classInfo,
      recipientType: 'student',
      timeUntil: timeUntilStr
    }));

    // Create notifications for teachers (only those assigned to this specific section)
    const teacherNotifications = (teachers || []).map(teacher => ({
      student: { // Use same structure as student for compatibility
        name: teacher.name,
        email: teacher.email,
        studentId: teacher.teacherId
      },
      classInfo,
      recipientType: 'teacher',
      timeUntil: timeUntilStr
    }));

    // Combine all notifications
    const allNotifications = [...studentNotifications, ...teacherNotifications];

    // Send emails
    if (allNotifications.length > 0) {
      await sendBulkNotificationsFn(allNotifications);
    }

    // Mark as sent
    sentNotifications.add(notificationKey);
  }

  // Clean up old notification keys (older than 24 hours)
  cleanupOldNotifications();

  console.log('Notification check complete.\n');
}

/**
 * Clean up old notification keys to prevent memory buildup
 */
function cleanupOldNotifications() {
  // Simple cleanup: if we have more than 1000 keys, clear all
  // In production, you might want to track timestamps and remove keys older than 24 hours
  if (sentNotifications.size > 1000) {
    console.log('Cleaning up old notification keys...');
    sentNotifications.clear();
  }
}

/**
 * Start the scheduler
 */
function startScheduler(sendBulkNotificationsFn) {
  // Check every X minutes (as configured)
  const cronExpression = `*/${config.checkInterval} * * * *`; // Every X minutes
  
  console.log(`Starting notification scheduler (checking every ${config.checkInterval} minutes)...`);
  
  // Run immediately on start
  checkAndNotify(sendBulkNotificationsFn).catch(err => {
    console.error('Error in initial notification check:', err);
  });

  // Schedule periodic checks
  cronJob = cron.schedule(cronExpression, () => {
    checkAndNotify(sendBulkNotificationsFn).catch(err => {
      console.error('Error in scheduled notification check:', err);
    });
  });

  console.log('Notification scheduler started successfully!');
}

/**
 * Stop the scheduler
 */
function stopScheduler() {
  if (cronJob) {
    cronJob.stop();
    cronJob = null;
    console.log('Notification scheduler stopped.');
  }
}

/**
 * Manually trigger a notification check (useful for testing)
 */
async function triggerCheck(sendBulkNotificationsFn) {
  await checkAndNotify(sendBulkNotificationsFn);
}

/**
 * Reload data from MongoDB or Excel file
 */
async function reloadSchedulerData(parseTimetableFn = null, parseStudentEnrollmentsFn = null) {
  console.log('Reloading data...');
  await loadSchedulerData(parseTimetableFn, parseStudentEnrollmentsFn);
  sentNotifications.clear(); // Clear sent notifications when reloading
  console.log('Data reloaded successfully.');
}

/**
 * Get current scheduler state (for status display)
 */
function getSchedulerState() {
  return {
    timetable: timetable,
    enrollments: enrollments,
    teacherAssignments: teacherAssignments,
    currentDay: getCurrentDay()
  };
}

module.exports = {
  loadSchedulerData,
  getCurrentDay,
  startScheduler,
  stopScheduler,
  triggerCheck,
  reloadSchedulerData,
  getSchedulerState
};
