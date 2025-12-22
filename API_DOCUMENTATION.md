# API Documentation

## Base URL
```
http://localhost:3000/api
```

## Authentication

Most admin endpoints require authentication. Include the JWT token in the Authorization header:
```
Authorization: Bearer <your-token>
```

## Endpoints

### Authentication

#### Register Admin
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "admin",
  "email": "admin@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Admin registered successfully",
  "token": "jwt-token-here",
  "user": {
    "id": "user-id",
    "username": "admin",
    "email": "admin@example.com",
    "role": "admin"
  }
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "token": "jwt-token-here",
  "user": {
    "id": "user-id",
    "username": "admin",
    "email": "admin@example.com",
    "role": "admin"
  }
}
```

### Timetable

#### Upload Timetable from Excel
```http
POST /api/timetable/upload
Authorization: Bearer <token>
Content-Type: multipart/form-data

file: <excel-file>
```

**Response:**
```json
{
  "success": true,
  "message": "Timetable uploaded successfully",
  "data": {
    "totalEntries": 50,
    "saved": 50,
    "errors": 0,
    "errorsList": []
  }
}
```

#### Add Single Timetable Entry
```http
POST /api/timetable
Authorization: Bearer <token>
Content-Type: application/json

{
  "day": 1,
  "time": {
    "start": {
      "hour": 9,
      "minute": 0
    },
    "end": {
      "hour": 10,
      "minute": 30
    }
  },
  "courseCode": "CS101",
  "courseName": "Introduction to Computer Science",
  "room": "R101",
  "instructor": "Dr. Smith",
  "semester": "SPRING-2026"
}
```

#### Get Timetable Entries
```http
GET /api/timetable
GET /api/timetable?day=1
GET /api/timetable?courseCode=CS101
GET /api/timetable?semester=SPRING-2026
```

**Response:**
```json
{
  "success": true,
  "count": 10,
  "data": [
    {
      "_id": "entry-id",
      "day": 1,
      "time": {
        "start": {
          "hour": 9,
          "minute": 0
        },
        "end": {
          "hour": 10,
          "minute": 30
        }
      },
      "courseCode": "CS101",
      "courseName": "Introduction to Computer Science",
      "room": "R101",
      "instructor": "Dr. Smith",
      "semester": "SPRING-2026"
    }
  ]
}
```

#### Get Timetable by Day
```http
GET /api/timetable/day/1
```
Day: 1=Monday, 2=Tuesday, ..., 7=Sunday

### Students

#### Upload Students from Excel
```http
POST /api/students/upload
Authorization: Bearer <token>
Content-Type: multipart/form-data

file: <excel-file>
```

**Response:**
```json
{
  "success": true,
  "message": "Students uploaded successfully",
  "data": {
    "totalEntries": 100,
    "saved": 100,
    "errors": 0,
    "errorsList": []
  }
}
```

#### Get Student Timetable
```http
GET /api/students/timetable?email=student@example.com
```

**Response:**
```json
{
  "success": true,
  "data": {
    "student": {
      "name": "John Doe",
      "email": "student@example.com",
      "studentId": "S001"
    },
    "timetable": [
      {
        "_id": "entry-id",
        "day": 1,
        "time": {
          "start": {
            "hour": 9,
            "minute": 0
          }
        },
        "courseCode": "CS101",
        "courseName": "Introduction to Computer Science",
        "room": "R101",
        "instructor": "Dr. Smith"
      }
    ],
    "enrolledCourses": ["CS101", "MATH201"]
  }
}
```

#### Get All Students (Admin)
```http
GET /api/students
Authorization: Bearer <token>
GET /api/students?isActive=true
```

#### Get Course Enrollments (Admin)
```http
GET /api/students/course/CS101
Authorization: Bearer <token>
```

## Error Responses

All errors follow this format:
```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error message (in development)"
}
```

## Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error
