# Frontend Quick Start Guide

## 🚀 Quick Setup (3 Steps)

### Step 1: Start the Backend API

Open a terminal in the project root and run:

```bash
npm run api
```

Wait for: `Server running on http://localhost:3000`

### Step 2: Start a Simple HTTP Server

Open a **new terminal** and navigate to the frontend folder:

```bash
cd frontend
```

**Choose one of these options:**

**Option A - Python (if installed):**
```bash
python -m http.server 8080
```

**Option B - Node.js (if http-server installed):**
```bash
npx http-server -p 8080
```

**Option C - PHP (if installed):**
```bash
php -S localhost:8080
```

### Step 3: Open in Browser

Open your browser and go to:
```
http://localhost:8080
```

You should see the login page! 🎉

## 📝 Test Login

### Default Credentials

After importing students/teachers via CSV:

- **Student Email**: `atulverma1520@gmail.com` (or any student email from your CSV)
- **Student Password**: `student123`

- **Teacher Email**: `sharma@example.com` (or any teacher email from your CSV)
- **Teacher Password**: `teacher123`

## ✅ What to Test

1. **Login** - Use student or teacher credentials
2. **View Timetable** - Should show classes for enrolled courses
3. **Change Password** - Click "Change Password" button
4. **Logout** - Click logout button
5. **Login Again** - Use new password if you changed it

## 🐛 Troubleshooting

### "Failed to fetch" or CORS errors

- Make sure backend API is running (`npm run api`)
- Check that API is on `http://localhost:3000`
- Try refreshing the page

### "Invalid credentials"

- Make sure you've imported students/teachers: `npm run import:students:csv`
- Default passwords are `student123` (students) or `teacher123` (teachers)
- Check that the email exists in your database

### Timetable is empty

- Make sure you've imported timetable: `node scripts/importTimetableFromExcel.js`
- Make sure students/teachers are enrolled in courses (check CSV has Course Code column)
- Check browser console for errors

### Can't see the page

- Make sure you're using a local server (not opening HTML file directly)
- Check the URL is `http://localhost:8080` (or your chosen port)
- Check terminal for server errors

## 📁 File Structure

```
frontend/
├── index.html          ← Login page
├── dashboard.html      ← Main dashboard (after login)
├── css/style.css       ← All styling
├── js/
│   ├── api.js         ← API calls
│   ├── auth.js        ← Auth helpers
│   ├── timetable.js   ← Timetable display
│   ├── app.js         ← Login page logic
│   └── dashboard.js   ← Dashboard logic
└── README.md          ← Detailed docs
```

## 🎨 Features

- ✅ Modern, clean UI
- ✅ Responsive design (works on mobile)
- ✅ Auto-save login session
- ✅ Real-time timetable display
- ✅ Password change functionality
- ✅ Error handling and user feedback

Enjoy testing! 🎉

