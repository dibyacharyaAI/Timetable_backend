# Getting Started - Timetable Notification System

## ✅ What's Been Done

The notification system has been fully refactored to use **function-based architecture** and is now ready to use. Here's what's been completed:

### 1. Architecture Conversion
- ✅ Converted all classes to function-based modules
- ✅ Improved code organization and maintainability
- ✅ All modules now use functional programming patterns

### 2. Configuration Improvements
- ✅ Smart Excel file path detection (checks project directory first, then Downloads)
- ✅ Environment variable support for all settings
- ✅ Better error messages and validation

### 3. Error Handling
- ✅ Comprehensive validation of prerequisites
- ✅ Clear error messages with troubleshooting steps
- ✅ File existence and permission checks

### 4. Documentation
- ✅ SETUP.md with detailed setup instructions
- ✅ Improved README.md
- ✅ Clear command documentation

## 🚀 Quick Start (3 Steps)

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Create .env File
Create a `.env` file in the project root:

```env
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password-here
```

**For Gmail:**
1. Enable 2-Factor Authentication
2. Go to https://myaccount.google.com/apppasswords
3. Create an App Password for "Mail"
4. Use that App Password (not your regular password)

### Step 3: Place Excel File
Place your Excel file (`TIME TABLE SCHEME-A -SPRING- 2026.xlsx`) in the project directory, OR set the path in `.env`:

```env
TIMETABLE_FILE_PATH=C:\path\to\your\file.xlsx
```

## 📋 Excel File Requirements

Your Excel file needs **two sheets**:

### Sheet 1: Timetable
Columns needed:
- **Day** (Monday, Tuesday, etc. or 1-7)
- **Time** (e.g., "09:00-10:30")
- **Course Code** (e.g., "CS101")
- Course Name (optional)
- Room (optional)
- Instructor (optional)

### Sheet 2: Student Enrollments
Columns needed:
- **Name** (student name)
- **Email** (student email)
- **Course Code** (must match timetable)
- Student ID (optional)

## 🧪 Testing

### Test Email
```bash
node index.js test-email your-email@example.com
```

### Check Status
```bash
node index.js status
```

### Start System
```bash
npm start
```

## ⚙️ Configuration Options

All settings can be configured in `.env`:

```env
# Required
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password

# Optional Settings
EMAIL_SERVICE=gmail                    # gmail, outlook, etc.
NOTIFICATION_TIME_BEFORE_CLASS=30      # minutes before class
CHECK_INTERVAL=5                       # check every X minutes
TIMEZONE=Asia/Karachi                  # your timezone
TIMETABLE_FILE_PATH=C:\path\to\file.xlsx
```

## 🔍 Troubleshooting

### "Excel file not found"
- Check the file path in config.js or set TIMETABLE_FILE_PATH in .env
- Ensure the file exists and is not open in another program

### "Email credentials not configured"
- Create a `.env` file with EMAIL_USER and EMAIL_PASSWORD
- For Gmail, use App Password (not regular password)

### "Email service initialization failed"
- Verify email credentials are correct
- Check if 2FA is enabled (for Gmail)
- Verify App Password is used (for Gmail)

## 📁 Project Structure

```
timetable-notification-system/
├── index.js                 # Main entry point
├── config.js                # Configuration (auto-detects Excel file)
├── excelParser.js           # Excel parsing functions
├── emailService.js          # Email sending functions
├── notificationScheduler.js  # Scheduling functions
├── package.json            # Dependencies
├── .env                    # Your email config (create this)
├── SETUP.md                # Detailed setup guide
└── README.md               # Project documentation
```

## 🎯 How It Works

1. **Loads Data**: Reads timetable and student enrollments from Excel
2. **Monitors**: Checks every 5 minutes (configurable) for upcoming classes
3. **Matches**: Finds classes starting in 30 minutes (configurable)
4. **Notifies**: Sends personalized email reminders to enrolled students
5. **Prevents Duplicates**: Tracks sent notifications to avoid duplicates

## 💡 Need Help?

1. Check `SETUP.md` for detailed instructions
2. Review error messages - they include troubleshooting steps
3. Use `node index.js status` to check system state
4. Test email with `node index.js test-email <your-email>`

---

**The system is now fully functional and ready to use!** 🎉
