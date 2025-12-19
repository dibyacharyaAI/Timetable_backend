# MongoDB Setup Guide

## Quick Start

### 1. Install MongoDB

#### Option A: MongoDB Atlas (Cloud - Recommended)
1. Sign up at [https://www.mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)
2. Create a free cluster
3. Get your connection string from "Connect" → "Connect your application"
4. It will look like: `mongodb+srv://username:password@cluster.mongodb.net/timetable-system`

#### Option B: Local MongoDB
1. Download from [https://www.mongodb.com/try/download/community](https://www.mongodb.com/try/download/community)
2. Install and start MongoDB service
3. Default connection: `mongodb://localhost:27017/timetable-system`

### 2. Configure Environment Variables

Add to your `.env` file:

```env
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/timetable-system
# OR for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/timetable-system

# Data Source (mongodb or excel)
DATA_SOURCE=mongodb
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the API Server

```bash
npm run api
# or for development with auto-reload:
npm run api:dev
```

The API will be available at `http://localhost:3000`

## Using the API

### Step 1: Upload Timetable

```bash
curl -X POST http://localhost:3000/api/timetable/upload \
  -F "timetable=@/path/to/your/timetable.xlsx"
```

### Step 2: Upload Students

```bash
curl -X POST http://localhost:3000/api/students/upload \
  -F "students=@/path/to/your/students.xlsx"
```

### Step 3: Start Notification System

The notification system will now read from MongoDB instead of Excel files.

```bash
npm start
```

## API Endpoints Summary

### Timetable
- `POST /api/timetable/upload` - Upload timetable Excel file
- `GET /api/timetable` - Get all timetable entries
- `GET /api/timetable/:id` - Get specific timetable entry
- `DELETE /api/timetable` - Delete all timetable entries

### Students
- `POST /api/students` - Create single student enrollment
- `POST /api/students/bulk` - Create multiple enrollments (JSON)
- `POST /api/students/upload` - Upload student Excel/CSV file
- `GET /api/students` - Get all enrollments (with filters)
- `GET /api/students/course/:courseCode` - Get students by course
- `GET /api/students/email/:email` - Get courses by student email
- `PUT /api/students/:id` - Update enrollment
- `DELETE /api/students/:id` - Delete enrollment

See `API_DOCUMENTATION.md` for detailed API documentation.

## Data Flow

1. **Upload Phase** (One-time setup):
   - Upload timetable Excel file → Stored in MongoDB
   - Upload student enrollment Excel/CSV → Stored in MongoDB

2. **Notification Phase** (Continuous):
   - Notification system reads from MongoDB
   - Queries are fast and efficient
   - No need to process Excel files repeatedly

## Benefits of MongoDB

✅ **Fast Queries**: Indexed lookups are much faster than parsing Excel  
✅ **Scalable**: Handles 1000+ students easily  
✅ **Flexible**: Easy to add/update/delete records via API  
✅ **Reliable**: No file locking issues  
✅ **Real-time**: Changes reflect immediately without file reloads  

## Switching Between Excel and MongoDB

In `config.js` or `.env`, set:

```env
DATA_SOURCE=mongodb  # Use MongoDB
# OR
DATA_SOURCE=excel    # Use Excel files (legacy mode)
```

## Troubleshooting

### MongoDB Connection Error
- Check MongoDB is running (if local)
- Verify connection string in `.env`
- Check network/firewall settings (if Atlas)

### No Data Found
- Make sure you've uploaded timetable and students via API
- Check MongoDB database has collections: `timetables` and `studentenrollments`

### API Not Starting
- Check MongoDB connection string is correct
- Ensure MongoDB server is accessible
- Check port 3000 is not in use

