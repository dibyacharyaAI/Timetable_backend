# Notification API Documentation

## Overview

The notification system checks for classes starting in the next 30 minutes and sends email reminders to enrolled students. Each notification is sent **only once** per class per day to prevent duplicates.

## Endpoints

### 1. Trigger Notification Check

**Endpoint:** `POST /api/notifications/check`

**Description:** Manually triggers a check for classes starting in the next 30 minutes and sends notifications to enrolled students.

**Authentication:** Optional (can be made admin-only if needed)

**Request:**
```bash
POST http://localhost:3000/api/notifications/check
Content-Type: application/json
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Notification check completed successfully",
  "data": {
    "timestamp": "2026-01-15T10:30:00.000Z",
    "duration": "1250ms",
    "message": "Check completed. If any classes were found starting in 30 minutes, notifications have been sent to enrolled students. Each notification is sent only once per class per day."
  }
}
```

**Response (Error - Email not configured):**
```json
{
  "success": false,
  "message": "Email service not configured. Please set SENDGRID_API_KEY and SENDGRID_FROM_EMAIL in .env file",
  "error": "..."
}
```

**Response (Error - Data load failed):**
```json
{
  "success": false,
  "message": "Failed to load timetable and enrollment data",
  "error": "..."
}
```

### 2. Get Notification System Status

**Endpoint:** `GET /api/notifications/status`

**Description:** Get the current status of the notification system, including data counts and configuration.

**Authentication:** Optional

**Request:**
```bash
GET http://localhost:3000/api/notifications/status
```

**Response:**
```json
{
  "success": true,
  "data": {
    "timetableEntries": 150,
    "enrollments": 45,
    "currentDay": 1,
    "dayName": "Monday",
    "emailServiceConfigured": true
  }
}
```

## How It Works

### Notification Logic

1. **Time Check**: The system checks for classes starting in **exactly 30 minutes** (with a 2-minute tolerance window: 28-32 minutes)

2. **Day Filter**: Only checks classes for the **current day** (Monday-Friday, weekends excluded)

3. **Duplicate Prevention**: Each notification has a unique key:
   ```
   {courseCode}-{day}-{startTime}-{date}
   ```
   Example: `BETC-1-480-Mon Jan 15 2026`
   
   Once a notification is sent, it's tracked in memory and won't be sent again for the same class on the same day.

4. **Student Matching**: For each upcoming class, the system:
   - Finds all students enrolled in that course
   - Sends email notifications to each enrolled student
   - Uses SendGrid API for email delivery

### Example Flow

1. **Trigger**: You call `POST /api/notifications/check`
2. **Load Data**: System loads timetable and enrollments from MongoDB
3. **Check Time**: Finds classes starting in 28-32 minutes from now
4. **Check Duplicates**: Skips classes that already sent notifications today
5. **Send Emails**: Sends notifications to enrolled students
6. **Track Sent**: Marks notifications as sent to prevent duplicates

## Usage Examples

### Using cURL

```bash
# Trigger notification check
curl -X POST http://localhost:3000/api/notifications/check \
  -H "Content-Type: application/json"

# Check system status
curl http://localhost:3000/api/notifications/status
```

### Using JavaScript (Frontend)

```javascript
// Trigger notification check
async function triggerNotifications() {
  const response = await fetch('http://localhost:3000/api/notifications/check', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    }
  });
  
  const data = await response.json();
  console.log(data);
}

// Check status
async function getNotificationStatus() {
  const response = await fetch('http://localhost:3000/api/notifications/status');
  const data = await response.json();
  console.log(data);
}
```

### Using Postman

1. Create a new POST request to `http://localhost:3000/api/notifications/check`
2. Set headers: `Content-Type: application/json`
3. Send request
4. Check response for success/error messages

## Configuration

### Required Environment Variables

```env
# SendGrid Configuration
SENDGRID_API_KEY=your_sendgrid_api_key_here
SENDGRID_FROM_EMAIL=noreply@yourdomain.com

# Notification Timing (optional, defaults shown)
NOTIFICATION_TIME_BEFORE_CLASS=30  # minutes before class
CHECK_INTERVAL=5                    # minutes between checks (for cron)
```

### Notification Timing

- **Default**: Checks for classes starting in **30 minutes**
- **Tolerance**: ±2 minutes (so 28-32 minutes range)
- **Configurable**: Set `NOTIFICATION_TIME_BEFORE_CLASS` in `.env`

## Important Notes

### Duplicate Prevention

✅ **Each notification is sent only once per class per day**
- The system tracks sent notifications in memory
- Unique key: `{courseCode}-{day}-{startTime}-{date}`
- Prevents spam if endpoint is called multiple times

### Data Source

- **Primary**: MongoDB (timetable and enrollments)
- **Fallback**: Excel file (if MongoDB not available)
- Data is reloaded on each check to ensure freshness

### Email Service

- **Provider**: SendGrid
- **Format**: HTML and plain text emails
- **Content**: Class details (course, time, room, instructor)
- **Subject**: "Class Reminder: {courseCode} - Starting in 30 minutes"

## Troubleshooting

### No notifications sent

1. **Check email configuration**: Verify `SENDGRID_API_KEY` and `SENDGRID_FROM_EMAIL` are set
2. **Check timing**: Classes must start in 28-32 minutes from now
3. **Check day**: Only Monday-Friday classes are checked
4. **Check enrollments**: Students must be enrolled in the course
5. **Check duplicates**: Notification may have already been sent today

### Email service errors

- Verify SendGrid API key is valid
- Check sender email is verified in SendGrid
- Review SendGrid dashboard for delivery status

### Data loading errors

- Ensure MongoDB is connected
- Verify timetable and enrollment data exists
- Check database connection in logs

## Testing

### Test Notification Check

1. **Setup**: Ensure you have:
   - Timetable entries in database
   - Student enrollments
   - SendGrid configured

2. **Schedule a test class**:
   - Create a timetable entry for today
   - Set start time to 30 minutes from now
   - Enroll a test student

3. **Trigger check**:
   ```bash
   curl -X POST http://localhost:3000/api/notifications/check
   ```

4. **Verify**: Check email inbox for notification

### Test Status Endpoint

```bash
curl http://localhost:3000/api/notifications/status
```

Should return current system state and data counts.

