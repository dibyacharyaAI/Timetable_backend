# MongoDB Setup Guide

## Quick Start

### 1. Install MongoDB

#### Option A: MongoDB Atlas (Cloud - Recommended)
1. Go to https://www.mongodb.com/cloud/atlas
2. Create a free account
3. Create a new cluster (free tier available)
4. Get your connection string
5. Add it to `.env` as `MONGODB_URI`

#### Option B: Local MongoDB
1. Download MongoDB from https://www.mongodb.com/try/download/community
2. Install and start MongoDB service
3. Default connection: `mongodb://localhost:27017/timetable-system`

### 2. Configure Environment Variables

Add to your `.env` file:

```env
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/timetable-system
# OR for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/timetable-system

# JWT Secret (for API authentication)
JWT_SECRET=your-super-secret-key-change-this-in-production
JWT_EXPIRES_IN=7d

# API Port (optional)
PORT=3000
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Create Admin User

```bash
node scripts/createAdmin.js admin admin@example.com password123
```

### 5. Start the API Server

```bash
npm run api
# OR for development with auto-reload:
npm run api:dev
```

The API will be available at `http://localhost:3000`

### 6. Start the Notification System

In a separate terminal:

```bash
npm start
```

## API Usage Examples

### 1. Register/Login

```bash
# Register (first time only)
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","email":"admin@example.com","password":"password123"}'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"password123"}'
```

Save the token from the response.

### 2. Upload Timetable

```bash
curl -X POST http://localhost:3000/api/timetable/upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "file=@timetable.xlsx"
```

### 3. Upload Students

```bash
curl -X POST http://localhost:3000/api/students/upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "file=@students.xlsx"
```

### 4. Get Student Timetable

```bash
curl http://localhost:3000/api/students/timetable?email=student@example.com
```

## Database Collections

The system creates three collections:

1. **timetables** - Stores class schedule
2. **students** - Stores student information
3. **enrollments** - Links students to courses
4. **users** - Stores admin users

## Migration from Excel to MongoDB

1. Start the API server
2. Login to get a token
3. Upload your Excel files using the API endpoints
4. The notification system will automatically use MongoDB if connected

## Troubleshooting

### MongoDB Connection Failed
- Verify MongoDB is running (if local)
- Check connection string in `.env`
- For Atlas: Ensure IP whitelist includes your IP
- Check network/firewall settings

### Authentication Errors
- Verify JWT_SECRET is set in `.env`
- Check token is included in Authorization header
- Ensure token hasn't expired

### File Upload Errors
- Check file size (max 10MB)
- Verify file format (.xlsx, .xls)
- Ensure admin is logged in

## Production Considerations

1. **Change JWT_SECRET** to a strong random string
2. **Use MongoDB Atlas** or secure your MongoDB instance
3. **Enable HTTPS** for API endpoints
4. **Set up proper CORS** for your frontend domain
5. **Use environment variables** for all sensitive data
6. **Enable MongoDB authentication** in production
