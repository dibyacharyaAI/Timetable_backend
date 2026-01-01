# Complete Frontend API Reference Guide

**Base URL:** `http://localhost:3000`

**Version:** 1.0.0

---

## Table of Contents
1. [Authentication](#authentication)
2. [User Roles](#user-roles)
3. [Data Formats](#data-formats)
4. [Timetable APIs](#timetable-apis)
5. [Teacher APIs](#teacher-apis)
6. [Student APIs](#student-apis)
7. [Admin APIs](#admin-apis)
8. [Time Formatting](#time-formatting)
9. [Error Handling](#error-handling)
10. [Frontend Integration Examples](#frontend-integration-examples)

---

## Authentication

### Login Flow

#### 1. Admin Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "64abc123...",
    "username": "admin",
    "email": "admin@college.edu",
    "role": "admin"
  }
}
```

#### 2. Teacher/Student Login
```http
POST /api/auth/student-login
Content-Type: application/json

{
  "email": "rajesh.kumar@college.edu",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "64def456...",
    "name": "Dr. Rajesh Kumar",
    "email": "rajesh.kumar@college.edu",
    "role": "teacher"
  }
}
```

#### 3. Register Admin (First Time Setup)
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "admin",
  "email": "admin@college.edu",
  "password": "admin123"
}
```

#### 4. Change Password
```http
POST /api/auth/change-password
Authorization: Bearer <token>
Content-Type: application/json

{
  "currentPassword": "oldpass123",
  "newPassword": "newpass123"
}
```

### Using Authentication Token

Include the token in all authenticated requests:
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## User Roles

### Role Hierarchy

| Role | Access Level | Permissions |
|------|--------------|-------------|
| **Admin** | Full Access | View all schemas, all courses, manage users, check availability |
| **Teacher** | Limited | View only assigned courses, view own timetable |
| **Student** | Limited | View only enrolled courses, view own timetable |

### Demo Credentials

**Admin:** (Create via `/api/auth/register`)
- username: `admin`
- password: `admin123`

**Teacher:**
- email: `rajesh.kumar@college.edu`
- password: `password123`

**Student:**
- email: `rahul.agarwal@student.college.edu`
- password: `password123`

---

## Data Formats

### Timetable Entry Format

**Database Format (what you receive):**
```json
{
  "_id": "64abc123def456...",
  "day": 1,
  "time": {
    "start": { "hour": 9, "minute": 0 },
    "end": { "hour": 10, "minute": 30 }
  },
  "courseCode": "CS101",
  "courseName": "Introduction to Programming",
  "room": "Lab-1",
  "instructor": "Dr. Rajesh Kumar",
  "semester": "SPRING-2026",
  "schema": "A",

  "dayName": "Monday",
  "dayShort": "Mon",
  "startTime": "9:00 AM",
  "endTime": "10:30 AM",
  "timeRange": "9:00 AM - 10:30 AM",
  "timePeriod": "Morning",

  "createdAt": "2024-01-15T10:30:00.000Z",
  "updatedAt": "2024-01-15T10:30:00.000Z"
}
```

### Day Numbers

| Number | Day |
|--------|-----|
| 1 | Monday |
| 2 | Tuesday |
| 3 | Wednesday |
| 4 | Thursday |
| 5 | Friday |

**Note:** Only weekdays (1-5) are stored. No weekend entries.

### Schema Types

- **Schema A**: One set of timetable
- **Schema B**: Another set of timetable
- Teachers can teach in both schemas
- Same course can exist in both schemas at different times

---

## Timetable APIs

### 1. Get All Timetable Entries

```http
GET /api/timetable
```

**Query Parameters:**
- `schema` (optional): Filter by schema (A or B)
- `day` (optional): Filter by day (1-5)
- `courseCode` (optional): Filter by course code
- `semester` (optional): Filter by semester

**Examples:**
```http
GET /api/timetable?schema=A
GET /api/timetable?schema=B&day=1
GET /api/timetable?courseCode=CS101
```

**Response:**
```json
{
  "success": true,
  "count": 121,
  "data": [
    {
      "_id": "64abc...",
      "day": 1,
      "dayName": "Monday",
      "dayShort": "Mon",
      "startTime": "9:00 AM",
      "endTime": "10:30 AM",
      "timeRange": "9:00 AM - 10:30 AM",
      "timePeriod": "Morning",
      "courseCode": "CS101",
      "courseName": "Programming",
      "room": "Lab-1",
      "instructor": "Dr. Kumar",
      "schema": "A"
    }
  ]
}
```

### 2. Get Timetable by Day

```http
GET /api/timetable/day/:day
```

**Examples:**
```http
GET /api/timetable/day/1              # Monday, all schemas
GET /api/timetable/day/1?schema=A     # Monday, Schema A only
```

### 3. Advanced Search (Admin Only)

```http
POST /api/timetable/search
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "schema": "A",
  "day": [1, 2, 3],
  "courseCode": ["CS101", "MATH101"],
  "instructor": "Kumar",
  "room": "Lab",
  "timeRange": {
    "startHour": 9,
    "endHour": 12
  }
}
```

**All fields are optional. You can use any combination.**

**Response:**
```json
{
  "success": true,
  "filters": {
    "schema": "A",
    "day": { "$in": [1, 2, 3] }
  },
  "count": 15,
  "data": [ /* timetable entries */ ]
}
```

### 4. Get Timetable Statistics (Admin Only)

```http
GET /api/timetable/stats
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "statistics": {
    "total": 184,
    "bySchema": {
      "A": 121,
      "B": 63
    },
    "uniqueCourses": 45,
    "uniqueInstructors": 12,
    "uniqueRooms": 8,
    "byDay": [
      { "_id": 1, "count": 22 },
      { "_id": 2, "count": 18 }
    ]
  }
}
```

### 5. Get All Courses (Admin Only)

```http
GET /api/timetable/courses?schema=A
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "count": 25,
  "data": ["CS101", "CS201", "MATH101", "PHY101", ...]
}
```

### 6. Get All Instructors (Admin Only)

```http
GET /api/timetable/instructors?schema=A
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "count": 10,
  "data": ["Dr. Rajesh Kumar", "Prof. Priya Sharma", ...]
}
```

---

## Teacher APIs

### 1. Get Teacher's Assigned Courses

```http
GET /api/teachers/my-courses
Authorization: Bearer <teacher-token>
```

**Response:**
```json
{
  "success": true,
  "count": 3,
  "data": [
    {
      "courseCode": "CS101",
      "schema": "A",
      "semester": "SPRING-2026"
    },
    {
      "courseCode": "CS201",
      "schema": "A",
      "semester": "SPRING-2026"
    },
    {
      "courseCode": "CS301",
      "schema": "B",
      "semester": "SPRING-2026"
    }
  ]
}
```

### 2. Get Teacher's Timetable

```http
GET /api/teachers/my-timetable
Authorization: Bearer <teacher-token>
```

**Query Parameters:**
- `schema` (optional): Filter by schema (A or B)

**Examples:**
```http
GET /api/teachers/my-timetable           # All schemas
GET /api/teachers/my-timetable?schema=A  # Schema A only
```

**Response:**
```json
{
  "success": true,
  "count": 12,
  "data": [
    {
      "day": 1,
      "dayName": "Monday",
      "startTime": "9:00 AM",
      "endTime": "10:30 AM",
      "timeRange": "9:00 AM - 10:30 AM",
      "courseCode": "CS101",
      "courseName": "Programming",
      "room": "Lab-1",
      "schema": "A"
    }
  ]
}
```

### 3. Get All Teachers (Admin Only)

```http
GET /api/teachers
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "count": 10,
  "data": [
    {
      "id": "64abc...",
      "name": "Dr. Rajesh Kumar",
      "email": "rajesh.kumar@college.edu",
      "studentId": "T001",
      "assignments": [
        { "courseCode": "CS101", "schema": "A" },
        { "courseCode": "CS201", "schema": "A" }
      ],
      "schemasTeaching": ["A"],
      "coursesCount": 2
    }
  ]
}
```

### 4. Get Professor Availability (Admin Only)

```http
GET /api/teachers/availability/:teacherId
Authorization: Bearer <admin-token>
```

**Response:**
```json
{
  "success": true,
  "teacher": {
    "id": "64abc...",
    "name": "Dr. Rajesh Kumar",
    "email": "rajesh.kumar@college.edu"
  },
  "schemas": ["A"],
  "currentSchedule": [
    {
      "day": 1,
      "dayName": "Monday",
      "timeRange": "9:00 AM - 10:30 AM",
      "courseCode": "CS101",
      "room": "Lab-1",
      "schema": "A"
    }
  ],
  "freeSlots": [
    {
      "schema": "A",
      "day": 1,
      "dayName": "Monday",
      "start": { "hour": 8, "minute": 0 },
      "end": { "hour": 9, "minute": 0 }
    }
  ],
  "statistics": {
    "totalClasses": 12,
    "schemasTeaching": ["A"],
    "coursesTeaching": ["CS101", "CS201"]
  }
}
```

### 5. Upload Teacher-Course Assignments (Admin Only)

```http
POST /api/teachers/upload-assignments
Authorization: Bearer <admin-token>
Content-Type: multipart/form-data

file: [teacher-course-mapping.csv]
```

**CSV Format:**
```csv
email,courseCode,schema
rajesh.kumar@college.edu,CS101,A
rajesh.kumar@college.edu,CS201,A
priya.sharma@college.edu,MATH101,B
```

---

## Student APIs

### 1. Get Student's Timetable

```http
GET /api/students/timetable?email=student@college.edu
Authorization: Bearer <student-token>
```

**Response:**
```json
{
  "success": true,
  "user": {
    "name": "Rahul Agarwal",
    "email": "rahul.agarwal@student.college.edu",
    "studentId": "2026001"
  },
  "enrolledCourses": ["CS101", "MATH101", "PHY101"],
  "timetable": [
    {
      "day": 1,
      "dayName": "Monday",
      "timeRange": "9:00 AM - 10:30 AM",
      "courseCode": "CS101",
      "courseName": "Programming",
      "room": "Lab-1",
      "schema": "A"
    }
  ]
}
```

### 2. Get All Students (Admin Only)

```http
GET /api/students
Authorization: Bearer <admin-token>
```

### 3. Get Course Enrollments (Admin Only)

```http
GET /api/students/course/:courseCode
Authorization: Bearer <admin-token>
```

**Example:**
```http
GET /api/students/course/CS101
```

**Response:**
```json
{
  "success": true,
  "courseCode": "CS101",
  "count": 25,
  "enrollments": [
    {
      "student": {
        "name": "Rahul Agarwal",
        "email": "rahul.agarwal@student.college.edu",
        "studentId": "2026001"
      }
    }
  ]
}
```

---

## Admin APIs

### Upload Timetable

```http
POST /api/timetable/upload
Authorization: Bearer <admin-token>
Content-Type: multipart/form-data

file: [timetable.xlsx]
```

### Upload Students

```http
POST /api/students/upload
Authorization: Bearer <admin-token>
Content-Type: multipart/form-data

file: [students.csv]
```

**CSV Format:**
```csv
studentId,name,email,role,phone
2026001,Rahul Agarwal,rahul@student.edu,student,+91-9123456701
```

---

## Time Formatting

### Automatic Time Fields

Every timetable entry includes pre-formatted time fields:

| Field | Type | Example | Description |
|-------|------|---------|-------------|
| `dayName` | String | "Monday" | Full day name |
| `dayShort` | String | "Mon" | Short day name |
| `startTime` | String | "9:00 AM" | Start time with AM/PM |
| `endTime` | String | "10:30 AM" | End time with AM/PM |
| `timeRange` | String | "9:00 AM - 10:30 AM" | Full time range |
| `timePeriod` | String | "Morning" | Time period category |

### Time Periods

- **Morning**: 6:00 AM - 12:00 PM
- **Afternoon**: 12:00 PM - 5:00 PM
- **Evening**: 5:00 PM - 8:00 PM

### Time Conversion Reference

| 24-Hour | 12-Hour Display |
|---------|----------------|
| 8:00 | 8:00 AM |
| 9:30 | 9:30 AM |
| 12:00 | 12:00 PM |
| 12:30 | 12:30 PM |
| 14:00 | 2:00 PM |
| 16:30 | 4:30 PM |
| 18:00 | 6:00 PM |

---

## Error Handling

### Error Response Format

```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error message (dev mode only)"
}
```

### Common HTTP Status Codes

| Code | Meaning | Common Causes |
|------|---------|---------------|
| 200 | OK | Success |
| 201 | Created | Resource created successfully |
| 400 | Bad Request | Invalid input data |
| 401 | Unauthorized | Missing or invalid token |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource doesn't exist |
| 500 | Server Error | Internal server error |

### Example Error Responses

**Missing Token:**
```json
{
  "success": false,
  "message": "Access token required. Please provide token in Authorization header."
}
```

**Invalid Credentials:**
```json
{
  "success": false,
  "message": "Invalid credentials"
}
```

**Admin Access Required:**
```json
{
  "success": false,
  "message": "Admin access required"
}
```

---

## Frontend Integration Examples

### 1. Login and Store Token

```javascript
// React Example
async function login(email, password) {
  const response = await fetch('http://localhost:3000/api/auth/student-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  const data = await response.json();

  if (data.success) {
    // Store token in localStorage
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    return data.user;
  } else {
    throw new Error(data.message);
  }
}
```

### 2. Fetch Timetable with Authentication

```javascript
async function getTimetable(schema = 'A') {
  const token = localStorage.getItem('token');

  const response = await fetch(`http://localhost:3000/api/timetable?schema=${schema}`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  return data.data; // Array of timetable entries
}
```

### 3. Display Timetable (React Component)

```jsx
function TimetableView() {
  const [timetable, setTimetable] = useState([]);
  const [schema, setSchema] = useState('A');

  useEffect(() => {
    getTimetable(schema).then(setTimetable);
  }, [schema]);

  // Group by day
  const groupedByDay = timetable.reduce((acc, entry) => {
    if (!acc[entry.dayName]) acc[entry.dayName] = [];
    acc[entry.dayName].push(entry);
    return acc;
  }, {});

  return (
    <div>
      <div>
        <button onClick={() => setSchema('A')}>Schema A</button>
        <button onClick={() => setSchema('B')}>Schema B</button>
      </div>

      {Object.entries(groupedByDay).map(([day, entries]) => (
        <div key={day}>
          <h2>{day}</h2>
          {entries.map(entry => (
            <div key={entry._id} className="class-card">
              <div className="time">{entry.timeRange}</div>
              <div className="course">{entry.courseCode}</div>
              <div className="name">{entry.courseName}</div>
              <div className="room">Room: {entry.room}</div>
              <span className="badge">{entry.timePeriod}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
```

### 4. Teacher Dashboard (Vue Example)

```vue
<template>
  <div>
    <h1>My Timetable</h1>

    <select v-model="selectedSchema">
      <option value="">All Schemas</option>
      <option value="A">Schema A</option>
      <option value="B">Schema B</option>
    </select>

    <div v-for="entry in timetable" :key="entry._id" class="class-card">
      <div class="day">{{ entry.dayName }}</div>
      <div class="time">{{ entry.timeRange }}</div>
      <div class="course">{{ entry.courseCode }} - {{ entry.courseName }}</div>
      <div class="room">Room: {{ entry.room }}</div>
      <div class="schema">Schema {{ entry.schema }}</div>
    </div>
  </div>
</template>

<script>
export default {
  data() {
    return {
      timetable: [],
      selectedSchema: ''
    };
  },

  watch: {
    selectedSchema() {
      this.fetchTimetable();
    }
  },

  async mounted() {
    await this.fetchTimetable();
  },

  methods: {
    async fetchTimetable() {
      const token = localStorage.getItem('token');
      const url = this.selectedSchema
        ? `http://localhost:3000/api/teachers/my-timetable?schema=${this.selectedSchema}`
        : 'http://localhost:3000/api/teachers/my-timetable';

      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();
      this.timetable = data.data;
    }
  }
};
</script>
```

### 5. Admin Advanced Search

```javascript
async function advancedSearch(filters) {
  const token = localStorage.getItem('token');

  const response = await fetch('http://localhost:3000/api/timetable/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(filters)
  });

  const data = await response.json();
  return data.data;
}

// Usage
const results = await advancedSearch({
  schema: 'A',
  day: [1, 2, 3], // Monday, Tuesday, Wednesday
  timeRange: { startHour: 9, endHour: 12 },
  instructor: 'Kumar'
});
```

### 6. Error Handling Wrapper

```javascript
async function apiCall(url, options = {}) {
  const token = localStorage.getItem('token');

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token ? `Bearer ${token}` : '',
      ...options.headers
    }
  });

  const data = await response.json();

  if (!data.success) {
    // Handle errors
    if (response.status === 401) {
      // Redirect to login
      window.location.href = '/login';
    }
    throw new Error(data.message);
  }

  return data;
}

// Usage
try {
  const result = await apiCall('http://localhost:3000/api/timetable?schema=A');
  console.log(result.data);
} catch (error) {
  alert(error.message);
}
```

---

## Quick Reference

### Common Query Patterns

**Get Monday classes in Schema A:**
```
GET /api/timetable/day/1?schema=A
```

**Get morning classes (9 AM - 12 PM):**
```
POST /api/timetable/search
{ "timeRange": { "startHour": 9, "endHour": 12 } }
```

**Get teacher's Schema A timetable:**
```
GET /api/teachers/my-timetable?schema=A
```

**Get all courses in Schema B:**
```
GET /api/timetable/courses?schema=B
```

### Data Status

✅ **All data is loaded correctly:**
- Schema A: 121 entries
- Schema B: 63 entries
- Monday-Friday only (no weekends)
- Times: 6 AM - 6 PM
- 10 Teachers with assignments
- 30 Students with enrollments

### Best Practices

1. **Always use formatted time fields** (`startTime`, `endTime`, `timeRange`)
2. **Store token securely** (localStorage or sessionStorage)
3. **Handle 401 errors** by redirecting to login
4. **Show user role** in UI (different views for admin/teacher/student)
5. **Filter by schema** to separate Schema A and B clearly
6. **Use day names** (`dayName`) instead of numbers for better UX

---

## Support & Documentation

- **SETUP-GUIDE.md** - Complete setup instructions
- **MULTI-USER-ROLES-GUIDE.md** - Detailed role-based features
- **TIME-FORMAT-GUIDE.md** - Time formatting details
- **QUICK-START.md** - Quick reference

**Server:** `npm run api:dev`

**Health Check:** `GET /health`

---

*Last Updated: 2024-01-15*
