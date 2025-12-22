# System Overview - Timetable Notification System

## 🎯 Complete MongoDB-Based System

The system now operates using **MongoDB** for data storage with a **REST API** for data management. The notification system automatically uses MongoDB when available, falling back to Excel files if MongoDB is not connected.

## 🏗️ Architecture

### Function-Based Architecture
- All modules use functional programming patterns
- No classes - pure functions with module-level state
- Clean separation of concerns

### Components

1. **MongoDB Database** (`config/database.js`)
   - Connection management
   - Auto-connects on startup

2. **Models** (`models/`)
   - `Timetable.js` - Class schedule entries
   - `Student.js` - Student information
   - `Enrollment.js` - Student-course relationships
   - `User.js` - Admin authentication

3. **API Server** (`api/server.js`)
   - Express.js REST API
   - File upload support (Multer)
   - JWT authentication
   - CORS enabled

4. **Routes** (`api/routes/`)
   - `auth.js` - Login/Register
   - `timetable.js` - Timetable management
   - `students.js` - Student management

5. **Services** (`services/mongoDataService.js`)
   - Database operations
   - Business logic

6. **Notification System** (`notificationScheduler.js`)
   - Automatically uses MongoDB if available
   - Falls back to Excel if MongoDB unavailable
   - Sends email reminders 30 minutes before classes

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup MongoDB
- Install MongoDB locally OR use MongoDB Atlas (cloud)
- Add connection string to `.env`:
```env
MONGODB_URI=mongodb://localhost:27017/timetable-system
```

### 3. Configure Environment
Create `.env` file:
```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/timetable-system

# Email
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d

# API
PORT=3000
```

### 4. Create Admin User
```bash
node scripts/createAdmin.js admin admin@example.com password123
```

### 5. Start Services

**Terminal 1 - API Server:**
```bash
npm run api
```

**Terminal 2 - Notification System:**
```bash
npm start
```

## 📡 API Endpoints

### Public Endpoints
- `GET /api/students/timetable?email=...` - Get student timetable
- `GET /api/timetable` - Get timetable entries
- `POST /api/auth/register` - Register admin
- `POST /api/auth/login` - Admin login

### Admin Endpoints (Require Authentication)
- `POST /api/timetable/upload` - Upload timetable from Excel
- `POST /api/timetable` - Add timetable entry
- `POST /api/students/upload` - Upload students from Excel
- `GET /api/students` - Get all students
- `GET /api/students/course/:courseCode` - Get course enrollments

See `API_DOCUMENTATION.md` for complete API reference.

## 🔄 Data Flow

### Upload Process
1. Admin uploads Excel file via API
2. System parses Excel file
3. Data saved to MongoDB
4. Notification system reads from MongoDB

### Notification Process
1. System checks MongoDB every 5 minutes
2. Finds classes starting in 30 minutes
3. Matches enrolled students
4. Sends email notifications

### Student Access
1. Student requests timetable via API
2. System queries MongoDB for student enrollments
3. Returns timetable for enrolled courses

## 📊 Database Schema

### Timetable
```javascript
{
  day: 1-7,              // 1=Monday, 7=Sunday
  time: {
    start: { hour, minute },
    end: { hour, minute }
  },
  courseCode: "CS101",
  courseName: "...",
  room: "...",
  instructor: "...",
  semester: "SPRING-2026"
}
```

### Student
```javascript
{
  studentId: "S001",
  name: "John Doe",
  email: "john@example.com",
  phone: "...",
  isActive: true
}
```

### Enrollment
```javascript
{
  student: ObjectId,     // Reference to Student
  courseCode: "CS101",
  semester: "SPRING-2026",
  isActive: true
}
```

## 🔐 Authentication

- JWT-based authentication
- Admin routes require valid token
- Token expires in 7 days (configurable)
- Include token in header: `Authorization: Bearer <token>`

## 📁 Project Structure

```
timetable-notification-system/
├── api/
│   ├── routes/
│   │   ├── auth.js          # Authentication routes
│   │   ├── timetable.js     # Timetable routes
│   │   └── students.js      # Student routes
│   └── server.js            # Express API server
├── config/
│   └── database.js          # MongoDB connection
├── models/
│   ├── Timetable.js         # Timetable model
│   ├── Student.js           # Student model
│   ├── Enrollment.js        # Enrollment model
│   └── User.js              # User model
├── services/
│   └── mongoDataService.js   # Database operations
├── middleware/
│   └── auth.js              # Authentication middleware
├── utils/
│   └── jwt.js               # JWT utilities
├── scripts/
│   └── createAdmin.js       # Admin creation script
├── index.js                  # Notification system
├── notificationScheduler.js # Scheduler logic
├── emailService.js           # Email service
├── excelParser.js            # Excel parsing
└── config.js                 # Configuration
```

## 🎯 Key Features

✅ **MongoDB Integration** - Fast database operations  
✅ **REST API** - Full CRUD operations  
✅ **Excel Upload** - Bulk data import  
✅ **Student Timetable** - Get personalized schedules  
✅ **Email Notifications** - Automatic reminders  
✅ **Authentication** - Secure admin access  
✅ **Function-Based** - Clean architecture  
✅ **Auto-Fallback** - Works with or without MongoDB  

## 📝 Next Steps

1. **Install dependencies**: `npm install`
2. **Setup MongoDB**: See `MONGODB_SETUP.md`
3. **Create admin**: `node scripts/createAdmin.js admin admin@example.com password123`
4. **Start API**: `npm run api`
5. **Upload data**: Use API endpoints to upload Excel files
6. **Start notifications**: `npm start`

## 📚 Documentation

- `API_DOCUMENTATION.md` - Complete API reference
- `MONGODB_SETUP.md` - MongoDB setup guide
- `GETTING_STARTED.md` - Quick start guide
- `SETUP.md` - Detailed setup instructions

## 🆘 Support

For issues:
1. Check error messages in console
2. Verify MongoDB connection
3. Check API documentation
4. Review setup guides

---

**The system is now fully functional with MongoDB and REST API!** 🎉
