# 24-Hour Notification Window

## Overview
The notification system has been updated to check for classes starting within the next **24 hours** (1440 minutes) instead of the previous 30-minute window.

## Changes Made

### 1. Configuration Update (`config.js`)
- Default `notificationTimeBeforeClass` changed from 800 minutes to **1440 minutes (24 hours)**
- Can still be overridden via environment variable: `NOTIFICATION_TIME_BEFORE_CLASS`

### 2. Notification Scheduler Logic (`notificationScheduler.js`)
- Updated to check for classes starting anytime in the next 24 hours
- Improved logging to show time window in human-readable format (e.g., "24 hours" instead of "1440 minutes")
- Enhanced notification tracking to prevent duplicate notifications per day
- Added time difference display in logs (shows "Starts in: Xh Ym")

### 3. API Endpoint (`api/routes/notifications.js`)
- Updated documentation to reflect 24-hour window
- Response now includes `notificationWindow: '24 hours'` in the data

## How It Works

When you trigger the notification check API (`POST /api/notifications/check`):

1. **Time Window**: The system checks for all classes starting within the next 24 hours from the current time
2. **Multi-Day Support**: Automatically handles classes that span across multiple days
3. **Duplicate Prevention**: Each notification is sent only once per class per day
4. **Student Matching**: Only enrolled students receive notifications for their courses

## Example

If you trigger the check at **Monday 10:00 AM**:
- ✅ Classes on Monday starting between 10:00 AM and 10:00 AM (next day)
- ✅ Classes on Tuesday starting before 10:00 AM
- ❌ Classes on Tuesday starting after 10:00 AM (more than 24 hours away)

## Usage

### Via API
```bash
POST http://localhost:3000/api/notifications/check
```

### Via Frontend
Click the "🔔 Send Notifications" button in the dashboard.

### Response Example
```json
{
  "success": true,
  "message": "Notification check completed successfully",
  "data": {
    "timestamp": "2026-01-15T10:00:00.000Z",
    "duration": "1250ms",
    "notificationWindow": "24 hours",
    "message": "Check completed. If any classes were found starting in the next 24 hours, notifications have been sent to enrolled students. Each notification is sent only once per class per day."
  }
}
```

## Configuration

### Default (24 hours)
The system uses 24 hours by default. No configuration needed.

### Custom Window
To use a different time window, set in `.env`:
```env
NOTIFICATION_TIME_BEFORE_CLASS=60  # 1 hour
NOTIFICATION_TIME_BEFORE_CLASS=720  # 12 hours
NOTIFICATION_TIME_BEFORE_CLASS=1440  # 24 hours (default)
```

## Logging

The system now provides better logging:
```
[2026-01-15 10:00:00] Checking for classes starting in 24 hours (1440 minutes)...
Found 5 class(es) starting in 1440 minutes

Sending notifications for: CS101 - Introduction to Computer Science
  Time: 14:00
  Starts in: 4h 0m
  Room: Room 101
  Students enrolled: 25
```

## Benefits

1. **Early Notifications**: Students get notified a full day in advance
2. **Better Planning**: Gives students time to prepare for classes
3. **Reduced Last-Minute Issues**: Fewer missed classes due to forgotten schedules
4. **Flexible**: Can be adjusted via environment variable if needed

## Notes

- Notifications are sent only once per class per day
- The system automatically handles weekend classes (only weekdays are scheduled)
- Time conflicts (multiple courses at same time) are handled in the timetable API
- Each student receives notifications only for courses they are enrolled in
