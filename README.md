# Timetable Notification System

A Node.js application that automatically sends email notifications to students 30 minutes before their scheduled classes.

## Features

- 📅 Reads timetable data from Excel files
- 👥 Manages student enrollments and email addresses
- ⏰ Automatically checks for upcoming classes
- 📧 Sends email notifications 30 minutes before class starts
- 🔄 Continuously monitors and sends reminders
- 📊 Supports multiple Excel sheets and flexible data formats

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Excel file with timetable and student enrollment data
- SendGrid account for sending email notifications

## Installation

1. **Clone or navigate to the project directory:**
   ```bash
   cd timetable-notification-system
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   - Create a `.env` file in the project root
   - Add your SendGrid credentials:
     ```env
     SENDGRID_API_KEY=your_sendgrid_api_key_here
     SENDGRID_FROM_EMAIL=your-verified-email@yourdomain.com
     TIMEZONE=Asia/Karachi
     ```
   - See `SENDGRID_SETUP.md` for detailed setup instructions

4. **Update configuration:**
   - Edit `config.js` to set the path to your Excel file
   - Adjust notification timing if needed

## Excel File Format

The system expects an Excel file with the following structure:

### Timetable Sheet
Should contain columns for:
- **Day** (Monday, Tuesday, etc. or 1-7)
- **Time** (e.g., "09:00-10:30" or "9:00 AM")
- **Course Code** (e.g., "CS101")
- **Course Name** (optional)
- **Room** (optional)
- **Instructor** (optional)

### Student Enrollment Sheet

**Important:** Use **one row per enrollment**. If a student is enrolled in multiple courses, create multiple rows.

Should contain columns for:
- **Student ID** (optional)
- **Name** (student name)
- **Email** (student email address)
- **Course Code** (must match timetable course codes)

### Example Structure:

**Timetable Sheet:**
| Day | Time | Course Code | Course Name | Room | Instructor |
|-----|------|-------------|-------------|------|------------|
| Monday | 09:00-10:30 | CS101 | Intro to CS | R101 | Dr. Smith |
| Tuesday | 14:00-15:30 | MATH201 | Calculus | R205 | Prof. Jones |

**Enrollment Sheet (One Row Per Enrollment):**
| Student ID | Name | Email | Course Code |
|------------|------|-------|-------------|
| S001 | John Doe | john@example.com | CS101 |
| S001 | John Doe | john@example.com | MATH201 |
| S002 | Jane Smith | jane@example.com | CS101 |
| S002 | Jane Smith | jane@example.com | PHY301 |
| S003 | Bob Johnson | bob@example.com | MATH201 |

**📋 For detailed format guide with 1000+ students, see `STUDENT_DATA_FORMAT.md`**

## Usage

### Start the Notification System

```bash
npm start
```

The system will:
1. Load timetable and enrollment data from Excel
2. Check for upcoming classes every 5 minutes (configurable)
3. Send email notifications 30 minutes before each class

### Test Email Functionality

```bash
node index.js test-email your-email@example.com
```

### Check System Status

```bash
node index.js status
```

### Reload Data

```bash
node index.js reload
```

## Configuration

Edit `config.js` to customize:

- **timetableFile**: Path to your Excel file
- **notificationTimeBeforeClass**: Minutes before class to send notification (default: 30)
- **checkInterval**: How often to check for upcoming classes in minutes (default: 5)

## Email Setup

This application uses **SendGrid** for sending email notifications. The email service is centralized in `emailService.js` for easy maintenance.

### SendGrid Setup

1. **Sign up for SendGrid**: Create a free account at [https://sendgrid.com](https://sendgrid.com)

2. **Get API Key**:
   - Go to Settings → API Keys in SendGrid dashboard
   - Create a new API key with "Full Access" or "Restricted Access" (Mail Send permission)
   - Copy the API key

3. **Verify Sender Email**:
   - Go to Settings → Sender Authentication
   - Verify a Single Sender email address
   - Use this verified email as `SENDGRID_FROM_EMAIL`

4. **Configure `.env` file**:
   ```env
   SENDGRID_API_KEY=SG.your_api_key_here
   SENDGRID_FROM_EMAIL=noreply@yourdomain.com
   TIMEZONE=Asia/Karachi
   ```

For detailed instructions, see `SENDGRID_SETUP.md`.

## Project Structure

```
timetable-notification-system/
├── index.js                 # Main application entry point
├── config.js                # Configuration settings
├── excelParser.js           # Excel file parsing logic
├── emailService.js          # Email sending functionality
├── notificationScheduler.js # Scheduling and notification logic
├── package.json             # Dependencies
├── .env.example            # Environment variables template
└── README.md               # This file
```

## How It Works

1. **Data Loading**: System reads timetable and enrollment data from Excel
2. **Scheduling**: Cron job checks every X minutes for upcoming classes
3. **Matching**: Finds classes starting in 30 minutes and matches enrolled students
4. **Notification**: Sends personalized email reminders to each student
5. **Deduplication**: Prevents sending duplicate notifications for the same class

## Troubleshooting

### Email Not Sending

- Verify SendGrid API key is set correctly in `.env` (SENDGRID_API_KEY)
- Ensure sender email is verified in SendGrid dashboard (SENDGRID_FROM_EMAIL)
- Check that your SendGrid account is active and not suspended
- Review console logs for SendGrid error messages
- Verify API key has "Mail Send" permissions

### Excel File Not Loading

- Verify file path in `config.js`
- Ensure Excel file is not open in another program
- Check that sheet names and column headers match expected format
- Review console logs for parsing errors

### Notifications Not Triggering

- Verify system time matches your timezone
- Check that class times are correctly parsed
- Ensure students are enrolled in the courses
- Review console logs for scheduling information

## Development

### Run in Development Mode

```bash
npm run dev
```

This uses `nodemon` to automatically restart on file changes.

## License

ISC

## Support

For issues or questions, please check:
1. Console logs for error messages
2. Excel file format matches expected structure
3. Email configuration is correct
4. System time and timezone settings
