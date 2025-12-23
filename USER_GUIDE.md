# User Guide - Login and Timetable Access

## Overview

After enrolling students/teachers and importing timetable data, users can:
1. **Login** using their email and password
2. **Get their scheduled classes** (students see enrolled courses, teachers see courses they teach)

## Setup Steps

### 1. Import Timetable
```bash
node scripts/importTimetableFromExcel.js
```

### 2. Import Students/Teachers
```bash
npm run import:students:csv
```

### 3. Default Passwords for Users

When you import students/teachers via CSV, **passwords are created automatically**:

- Student role → password: `student123`
- Teacher role → password: `teacher123`

You can optionally override any password later using:

```bash
node scripts/setStudentPassword.js <email> <password>
```

## API Endpoints

### Base URL
```
http://localhost:3000/api
```

### 1. Student/Teacher Login

**Endpoint:** `POST /api/auth/student-login`

**Request:**
```json
{
  "email": "atulverma1520@gmail.com",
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
    "name": "Atul Verma",
    "email": "atulverma1520@gmail.com",
    "studentId": "S001",
    "role": "student"
  }
}
```

**Save the `token`** - you'll need it for authenticated requests!

### 1.1 Change Password (Admin / Student / Teacher)

**Endpoint:** `POST /api/auth/change-password`

**Headers:**
```text
Authorization: Bearer <token-from-login>
Content-Type: application/json
```

**Request:**
```json
{
  "currentPassword": "student123",
  "newPassword": "MyNewStrongPass1"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password updated successfully"
}
```

### 2. Get Student's Timetable

**Option A: Authenticated (Recommended)**
```
GET /api/students/timetable
Authorization: Bearer <your-token>
```

**Option B: Public (for testing)**
```
GET /api/students/timetable?email=atulverma1520@gmail.com
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "name": "Atul Verma",
      "email": "atulverma1520@gmail.com",
      "studentId": "S001",
      "role": "student"
    },
    "timetable": [
      {
        "_id": "...",
        "day": 1,
        "time": {
          "start": { "hour": 8, "minute": 0 },
          "end": { "hour": 10, "minute": 0 }
        },
        "courseCode": "C19",
        "courseName": "C19",
        "room": "C7",
        "instructor": ""
      }
    ],
    "enrolledCourses": ["C19", "CHEM", "BETc"]
  }
}
```

### 3. Get Teacher's Timetable

**Option A: Authenticated (Recommended)**
```
GET /api/students/teachers/timetable
Authorization: Bearer <your-token>
```

**Option B: Public (for testing)**
```
GET /api/students/teachers/timetable?email=sharma@example.com
```

**Response:**
```json
{
  "success": true,
  "data": {
    "teacher": {
      "name": "Dr Sharma",
      "email": "sharma@example.com",
      "studentId": "T001"
    },
    "timetable": [
      {
        "_id": "...",
        "day": 1,
        "time": {
          "start": { "hour": 10, "minute": 20 },
          "end": { "hour": 11, "minute": 20 }
        },
        "courseCode": "CHEM",
        "courseName": "CHEM",
        "room": "E105",
        "instructor": ""
      }
    ],
    "teachingCourses": ["CHEM"]
  }
}
```

## Example Usage (cURL)

### 1. Login
```bash
curl -X POST http://localhost:3000/api/auth/student-login \
  -H "Content-Type: application/json" \
  -d '{"email":"atulverma1520@gmail.com","password":"password123"}'
```

Save the token from response.

### 2. Get Timetable (Authenticated)
```bash
curl http://localhost:3000/api/students/timetable \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### 3. Get Teacher Timetable
```bash
curl http://localhost:3000/api/students/teachers/timetable \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## Complete Workflow

1. **Admin imports timetable:**
   ```bash
   node scripts/importTimetableFromExcel.js
   ```

2. **Admin imports students/teachers:**
   ```bash
   npm run import:students:csv
   ```

3. **Admin sets passwords:**
   ```bash
   node scripts/setStudentPassword.js atulverma1520@gmail.com password123
   node scripts/setStudentPassword.js replyrgupta@gmail.com password123
   node scripts/setStudentPassword.js sharma@example.com teacher123
   ```

4. **Student/Teacher logs in:**
   ```bash
   POST /api/auth/student-login
   { "email": "...", "password": "..." }
   ```

5. **Student/Teacher gets timetable:**
   ```bash
   GET /api/students/timetable (with token)
   GET /api/students/teachers/timetable (with token)
   ```

## Notes

- **Students** see classes for courses they are **enrolled in**
- **Teachers** see classes for courses they are **assigned to teach** (via enrollments)
- Both use the same `Enrollment` collection - the `role` field in `Student` determines what they see
- Passwords are hashed automatically when set
- Tokens expire in 7 days (configurable via `JWT_EXPIRES_IN` in `.env`)

---

## Frontend Integration Guide

This section shows how a frontend (for example, a React app) can call the APIs.

### 1. Login Flow (Student/Teacher)

```javascript
async function login(email, password) {
  const res = await fetch('http://localhost:3000/api/auth/student-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || 'Login failed');
  }

  const data = await res.json();
  // Save token and user in storage
  localStorage.setItem('token', data.token);
  localStorage.setItem('user', JSON.stringify(data.user));

  return data.user;
}
```

### 2. Helper to Attach JWT Token

```javascript
function getAuthHeaders() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}
```

### 3. Fetch Logged-in Student Timetable

```javascript
async function fetchStudentTimetable() {
  const res = await fetch('http://localhost:3000/api/students/timetable', {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders()
    }
  });

  if (!res.ok) {
    throw new Error('Failed to load timetable');
  }

  const data = await res.json();
  return data.data; // { user, timetable, enrolledCourses }
}
```

### 4. Fetch Logged-in Teacher Timetable

```javascript
async function fetchTeacherTimetable() {
  const res = await fetch('http://localhost:3000/api/students/teachers/timetable', {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders()
    }
  });

  if (!res.ok) {
    throw new Error('Failed to load teacher timetable');
  }

  const data = await res.json();
  return data.data; // { teacher, timetable, teachingCourses }
}
```

### 5. Change Password from Frontend

```javascript
async function changePassword(currentPassword, newPassword) {
  const res = await fetch('http://localhost:3000/api/auth/change-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders()
    },
    body: JSON.stringify({ currentPassword, newPassword })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Failed to change password');
  }

  return data;
}
```

### 6. Recommended UI Flow

- **Login page**:
  - Call `login(email, password)`.
  - On success, redirect to the dashboard.
- **Dashboard page**:
  - Read `user` from `localStorage`.
  - If `user.role === 'teacher'`, call `fetchTeacherTimetable()`.
  - Otherwise, call `fetchStudentTimetable()`.
- **Profile / Settings page**:
  - Form with `currentPassword` and `newPassword`.
  - Call `changePassword(currentPassword, newPassword)` on submit and show the result message.

These examples match the current backend implementation and can be copied into your frontend as a starting point.
