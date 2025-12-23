# Frontend - Timetable System

A simple, modern frontend for the Timetable Notification System.

## Features

- ✅ **Login Page** - Student/Teacher authentication
- ✅ **Dashboard** - View personalized timetable
- ✅ **Change Password** - Update password functionality
- ✅ **Responsive Design** - Works on desktop and mobile
- ✅ **Auto-refresh** - Refresh timetable data

## Setup

### 1. Start the Backend API

Make sure your backend API server is running:

```bash
npm run api
```

The API should be running on `http://localhost:3000`

### 2. Open the Frontend

You can open the frontend in two ways:

#### Option A: Direct File Access (Simple)
Just open `index.html` in your browser. Note: Some browsers may block CORS requests.

#### Option B: Using a Simple HTTP Server (Recommended)

**Using Python:**
```bash
cd frontend
python -m http.server 8080
```
Then open: `http://localhost:8080`

**Using Node.js (http-server):**
```bash
npm install -g http-server
cd frontend
http-server -p 8080
```
Then open: `http://localhost:8080`

**Using PHP:**
```bash
cd frontend
php -S localhost:8080
```
Then open: `http://localhost:8080`

## Usage

### 1. Login

1. Open the login page
2. Enter your email (e.g., `atulverma1520@gmail.com`)
3. Enter your password:
   - **Students**: `student123` (default)
   - **Teachers**: `teacher123` (default)
4. Click "Sign In"

### 2. View Timetable

After login, you'll see your personalized timetable:
- **Students**: Classes for enrolled courses
- **Teachers**: Classes they teach

### 3. Change Password

1. Click "Change Password" button
2. Enter current password
3. Enter new password (min 6 characters)
4. Confirm new password
5. Click "Update Password"

### 4. Logout

Click the "Logout" button in the top-right corner.

## File Structure

```
frontend/
├── index.html          # Login page
├── dashboard.html      # Main dashboard
├── css/
│   └── style.css      # All styles
├── js/
│   ├── api.js         # API helper functions
│   ├── auth.js        # Authentication utilities
│   ├── timetable.js   # Timetable display logic
│   ├── app.js         # Login page script
│   └── dashboard.js   # Dashboard page script
└── README.md          # This file
```

## API Configuration

The frontend is configured to connect to:
- **API Base URL**: `http://localhost:3000/api`

To change this, edit `js/api.js`:
```javascript
const API_BASE_URL = 'http://your-api-url/api';
```

## Troubleshooting

### CORS Errors

If you see CORS errors, make sure:
1. Your backend API has CORS enabled (check `api/server.js`)
2. You're using a local server (not opening files directly)

### Login Fails

1. Check that the backend API is running
2. Verify the API URL in `js/api.js`
3. Check browser console for error messages
4. Make sure you've imported students/teachers and they have passwords

### Timetable Not Loading

1. Check that you've imported timetable data
2. Verify student/teacher enrollments exist
3. Check browser console for errors
4. Try refreshing the page

## Default Credentials

After importing students/teachers via CSV:
- **Student password**: `student123`
- **Teacher password**: `teacher123`

Users can change their password after login.

