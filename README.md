# Timetable Notification System - Backend API

A Node.js/Express REST API for managing timetables, student enrollments, and sending automated email notifications.

## Features

- 🔐 JWT-based authentication (Admin, Student, Teacher)
- 📅 Timetable management with MongoDB
- 👥 Student/Teacher enrollment management
- 📧 Automated email notifications (24-hour window)
- 📊 Excel/CSV import for bulk data
- 🚀 RESTful API design

## Prerequisites

- Node.js (v14+)
- MongoDB (local or cloud)
- SendGrid account (for email notifications)

## Installation

```bash
npm install
```

## Configuration

Create a `.env` file in the root directory:

```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/timetable-system

# JWT Secret
JWT_SECRET=your-secret-key-here

# SendGrid Email Service
SENDGRID_API_KEY=your-sendgrid-api-key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com

# Server
PORT=3000
NODE_ENV=development

# Notification Settings (optional)
NOTIFICATION_TIME_BEFORE_CLASS=1440  # 24 hours in minutes
CHECK_INTERVAL=5  # Check every 5 minutes
```

## Running the Server

```bash
# Development mode
npm run api:dev

# Production mode
npm run api
```

Server will start on `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register admin user
- `POST /api/auth/login` - Admin login
- `POST /api/auth/student-login` - Student/Teacher login
- `POST /api/auth/change-password` - Change password

### Timetable
- `POST /api/timetable/upload` - Upload timetable (Excel)
- `POST /api/timetable` - Add single timetable entry
- `GET /api/timetable` - Get all timetable entries
- `GET /api/timetable/day/:day` - Get timetable by day

### Students
- `POST /api/students/upload` - Upload students (CSV/Excel)
- `GET /api/students/timetable` - Get student timetable
- `GET /api/students/teachers/timetable` - Get teacher timetable
- `GET /api/students` - Get all students (admin)
- `GET /api/students/course/:courseCode` - Get course enrollments

### Notifications
- `POST /api/notifications/check` - Trigger notification check
- `GET /api/notifications/status` - Get system status
- `POST /api/notifications/test-email` - Test email service

## Scripts

```bash
# Import timetable from Excel
npm run import:timetable

# Import students from CSV
npm run import:students:csv

# Check for duplicate entries
npm run check:duplicates [email]

# Remove duplicate entries
npm run remove:duplicates

# Check enrollment conflicts
npm run check:conflicts [email]

# Clean weekend entries
npm run clean:weekends
```

## Project Structure

```
├── api/
│   ├── routes/          # API route handlers
│   └── server.js        # Express server setup
├── config/
│   └── database.js      # MongoDB connection
├── models/              # Mongoose schemas
├── services/            # Business logic
├── middleware/          # Auth middleware
├── utils/               # Utilities
├── scripts/             # Utility scripts
└── .env                 # Environment variables
```

## License

ISC




