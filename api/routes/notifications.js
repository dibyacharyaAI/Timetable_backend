const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin, optionalAuth } = require('../../middleware/auth');
const { loadSchedulerData, triggerCheck, getSchedulerState } = require('../../notificationScheduler');
const { sendBulkNotifications } = require('../../emailService');
const { initializeEmailService } = require('../../emailService');

/**
 * Trigger notification check manually
 * POST /api/notifications/check
 * Requires: Admin authentication (optional - can be made public if needed)
 * 
 * This endpoint checks for classes starting in the next 30 minutes
 * and sends notifications to enrolled students. Each notification
 * is only sent once per class per day.
 */
router.post('/check', optionalAuth, async (req, res) => {
  try {
    // Ensure email service is initialized
    try {
      await initializeEmailService();
    } catch (emailError) {
      return res.status(500).json({
        success: false,
        message: 'Email service not configured. Please set SENDGRID_API_KEY and SENDGRID_FROM_EMAIL in .env file',
        error: emailError.message
      });
    }

    // Load/refresh scheduler data from MongoDB
    try {
      await loadSchedulerData();
    } catch (loadError) {
      return res.status(500).json({
        success: false,
        message: 'Failed to load timetable and enrollment data',
        error: loadError.message
      });
    }

    // Trigger the notification check
    const startTime = new Date();
    
    // Call the trigger function
    await triggerCheck(sendBulkNotifications);

    const endTime = new Date();
    const duration = endTime - startTime;

    res.json({
      success: true,
      message: 'Notification check completed successfully',
      data: {
        timestamp: startTime.toISOString(),
        duration: `${duration}ms`,
        message: 'Check completed. If any classes were found starting in 30 minutes, notifications have been sent to enrolled students. Each notification is sent only once per class per day.'
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error during notification check',
      error: error.message
    });
  }
});

/**
 * Get notification system status
 * GET /api/notifications/status
 * Requires: Optional authentication
 */
router.get('/status', optionalAuth, async (req, res) => {
  try {
    const state = getSchedulerState();
    
    res.json({
      success: true,
      data: {
        timetableEntries: state.timetable ? state.timetable.length : 0,
        enrollments: state.enrollments ? state.enrollments.length : 0,
        currentDay: state.currentDay,
        dayName: ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][state.currentDay] || 'Unknown',
        emailServiceConfigured: !!process.env.SENDGRID_API_KEY
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error getting notification status',
      error: error.message
    });
  }
});

module.exports = router;

