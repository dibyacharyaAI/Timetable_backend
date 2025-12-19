# API Documentation

## Base URL
```
http://localhost:3000
```

## Endpoints

### Health Check
- **GET** `/health`
- Returns API status and database connection status

### Timetable Endpoints

#### Upload Timetable File
- **POST** `/api/timetable/upload`
- **Content-Type**: `multipart/form-data`
- **Body**: 
  - `timetable` (file): Excel file (.xlsx, .xls)
- **Response**:
```json
{
  "success": true,
  "message": "Timetable uploaded and processed successfully",
  "data": {
    "totalEntries": 150,
    "deleted": 0,
    "inserted": 150
  }
}
```

#### Get All Timetable Entries
- **GET** `/api/timetable`
- **Query Parameters**:
  - `day` (optional): Filter by day (1-7)
  - `courseCode` (optional): Filter by course code
  - `isActive` (optional): Filter by active status (true/false)
- **Response**:
```json
{
  "success": true,
  "count": 150,
  "data": [...]
}
```

#### Get Single Timetable Entry
- **GET** `/api/timetable/:id`
- **Response**:
```json
{
  "success": true,
  "data": {...}
}
```

#### Delete All Timetable Entries
- **DELETE** `/api/timetable`
- **Response**:
```json
{
  "success": true,
  "message": "Deleted 150 timetable entries"
}
```

### Student Endpoints

#### Create Single Student Enrollment
- **POST** `/api/students`
- **Body**:
```json
{
  "studentId": "STU001",
  "name": "Ahmed Ali",
  "email": "ahmed.ali@example.com",
  "courseCode": "CS101"
}
```
- **Response**:
```json
{
  "success": true,
  "message": "Student enrollment created successfully",
  "data": {...}
}
```

#### Bulk Create Student Enrollments
- **POST** `/api/students/bulk`
- **Body**:
```json
{
  "enrollments": [
    {
      "studentId": "STU001",
      "name": "Ahmed Ali",
      "email": "ahmed.ali@example.com",
      "courseCode": "CS101"
    },
    {
      "studentId": "STU001",
      "name": "Ahmed Ali",
      "email": "ahmed.ali@example.com",
      "courseCode": "MATH201"
    }
  ]
}
```
- **Response**:
```json
{
  "success": true,
  "message": "Student enrollments created successfully",
  "data": {
    "total": 2,
    "inserted": 2,
    "errors": []
  }
}
```

#### Upload Student File
- **POST** `/api/students/upload`
- **Content-Type**: `multipart/form-data`
- **Body**: 
  - `students` (file): Excel/CSV file (.xlsx, .xls, .csv)
- **Response**:
```json
{
  "success": true,
  "message": "Student enrollments uploaded and processed successfully",
  "data": {
    "total": 1000,
    "inserted": 1000,
    "skipped": 0,
    "errors": []
  }
}
```

#### Get All Student Enrollments
- **GET** `/api/students`
- **Query Parameters**:
  - `courseCode` (optional): Filter by course code
  - `email` (optional): Filter by student email
  - `studentId` (optional): Filter by student ID
  - `isActive` (optional): Filter by active status (true/false)
  - `page` (optional): Page number (default: 1)
  - `limit` (optional): Items per page (default: 100)
- **Response**:
```json
{
  "success": true,
  "count": 100,
  "total": 1000,
  "page": 1,
  "totalPages": 10,
  "data": [...]
}
```

#### Get Students by Course
- **GET** `/api/students/course/:courseCode`
- **Query Parameters**:
  - `isActive` (optional): Filter by active status
- **Response**:
```json
{
  "success": true,
  "count": 50,
  "courseCode": "CS101",
  "data": [...]
}
```

#### Get Courses by Student Email
- **GET** `/api/students/email/:email`
- **Query Parameters**:
  - `isActive` (optional): Filter by active status
- **Response**:
```json
{
  "success": true,
  "count": 4,
  "email": "ahmed.ali@example.com",
  "data": [...]
}
```

#### Update Student Enrollment
- **PUT** `/api/students/:id`
- **Body** (all fields optional):
```json
{
  "name": "Ahmed Ali Updated",
  "email": "newemail@example.com",
  "courseCode": "CS201",
  "isActive": true
}
```

#### Delete Student Enrollment
- **DELETE** `/api/students/:id`
- **Response**:
```json
{
  "success": true,
  "message": "Student enrollment deleted successfully"
}
```

## Example Usage

### Using cURL

#### Upload Timetable
```bash
curl -X POST http://localhost:3000/api/timetable/upload \
  -F "timetable=@/path/to/timetable.xlsx"
```

#### Upload Students
```bash
curl -X POST http://localhost:3000/api/students/upload \
  -F "students=@/path/to/students.xlsx"
```

#### Create Single Student
```bash
curl -X POST http://localhost:3000/api/students \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "STU001",
    "name": "Ahmed Ali",
    "email": "ahmed.ali@example.com",
    "courseCode": "CS101"
  }'
```

#### Get Students by Course
```bash
curl http://localhost:3000/api/students/course/CS101
```

### Using JavaScript (Fetch API)

```javascript
// Upload timetable
const formData = new FormData();
formData.append('timetable', fileInput.files[0]);

fetch('http://localhost:3000/api/timetable/upload', {
  method: 'POST',
  body: formData
})
.then(res => res.json())
.then(data => console.log(data));

// Create student
fetch('http://localhost:3000/api/students', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    studentId: 'STU001',
    name: 'Ahmed Ali',
    email: 'ahmed.ali@example.com',
    courseCode: 'CS101'
  })
})
.then(res => res.json())
.then(data => console.log(data));
```

## Error Responses

All errors follow this format:
```json
{
  "success": false,
  "error": "Error message here"
}
```

Common HTTP status codes:
- `400`: Bad Request (validation errors, missing fields)
- `404`: Not Found (resource doesn't exist)
- `409`: Conflict (duplicate enrollment)
- `500`: Internal Server Error

