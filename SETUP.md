# Setup Guide - Timetable Notification System

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root with the following:

```env
# Required: Email Configuration
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password

# Optional: Email Service Settings
EMAIL_SERVICE=gmail
# EMAIL_HOST=smtp.gmail.com
# EMAIL_PORT=587
# EMAIL_SECURE=false

# Optional: Custom Timetable File Path
# TIMETABLE_FILE_PATH=C:\path\to\your\timetable.xlsx

# Optional: Notification Settings
# NOTIFICATION_TIME_BEFORE_CLASS=30
# CHECK_INTERVAL=5

# Optional: Timezone
# TIMEZONE=Asia/Karachi
```

### 3. Email Setup (Gmail)

1. Enable 2-Factor Authentication on your Google account
2. Generate an "App Password":
   - Go to https://myaccount.google.com/apppasswords
   - Create a new app password for "Mail"
   - Use this app password (not your regular password) in `.env`

### 4. Excel File Setup

Place your Excel file in the project directory with the name:
- `TIME TABLE SCHEME-A -SPRING- 2026.xlsx`

OR set the path in `.env`:
```env
TIMETABLE_FILE_PATH=C:\path\to\your\timetable.xlsx
```

### 5. Excel File Format

**Timetable Sheet** should have columns:
- Day (Monday/Tuesday/etc. or 1-7)
- Time (e.g., "09:00-10:30")
- Course Code (e.g., "CS101")
- Course Name (optional)
- Room (optional)
- Instructor (optional)

**Student Enrollment Sheet** should have columns:
- Student ID (optional)
- Name
- Email
- Course Code (must match timetable)

### 6. Test the System

```bash
# Test email functionality
node index.js test-email your-email@example.com

# Check system status
node index.js status

# Start the notification system
npm start
```

## Troubleshooting

### Excel File Not Found
- Verify the file exists at the path specified
- Check file permissions
- Ensure the file is not open in another program

### Email Not Sending
- Verify EMAIL_USER and EMAIL_PASSWORD in `.env`
- For Gmail, use App Password (not regular password)
- Check email service settings

### No Notifications Sent
- Verify timetable and enrollment data is parsed correctly
- Check that class times match current time (30 minutes before)
- Ensure students are enrolled in courses
- Check system logs for errors

## Commands

- `npm start` - Start the notification system
- `node index.js status` - Show system status
- `node index.js test-email <email>` - Test email sending
- `node index.js reload` - Reload data from Excel file
