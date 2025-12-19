require('dotenv').config();
const express = require('express');
const cors = require('cors');
const database = require('../config/database');
const authRoutes = require('./routes/auth');
const timetableRoutes = require('./routes/timetable');
const studentRoutes = require('./routes/students');
const scheduleRoutes = require('./routes/schedule');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString(),
    database: database.isConnected() ? 'connected' : 'disconnected'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/timetable', timetableRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/schedule', scheduleRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Timetable Notification System API',
    version: '1.0.0',
    endpoints: {
      auth: {
        register: 'POST /api/auth/register (Admin only)',
        login: 'POST /api/auth/login',
        me: 'GET /api/auth/me',
        updateProfile: 'PUT /api/auth/me',
        listUsers: 'GET /api/auth/users (Admin only)'
      },
      timetable: {
        upload: 'POST /api/timetable/upload (Admin only)',
        getAll: 'GET /api/timetable (Auth required)',
        getOne: 'GET /api/timetable/:id (Auth required)',
        deleteAll: 'DELETE /api/timetable (Admin only)'
      },
      students: {
        create: 'POST /api/students (Admin only)',
        bulkCreate: 'POST /api/students/bulk (Admin only)',
        upload: 'POST /api/students/upload (Admin only)',
        getAll: 'GET /api/students (Auth required)',
        getByCourse: 'GET /api/students/course/:courseCode (Auth required)',
        getByEmail: 'GET /api/students/email/:email (Auth required)',
        update: 'PUT /api/students/:id (Admin only)',
        delete: 'DELETE /api/students/:id (Admin only)'
      },
      schedule: {
        mySchedule: 'GET /api/schedule/my-schedule (Auth required)',
        courseSchedule: 'GET /api/schedule/course/:courseCode (Auth required)',
        daySchedule: 'GET /api/schedule/day/:day (Auth required)'
      }
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found'
  });
});

// Start server
async function startServer() {
  try {
    // Connect to MongoDB
    await database.connect();

    // Start Express server
    app.listen(PORT, () => {
      console.log('='.repeat(60));
      console.log('Timetable Notification System API');
      console.log('='.repeat(60));
      console.log(`Server running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
      console.log(`API docs: http://localhost:${PORT}/`);
      console.log('='.repeat(60));
    });

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down gracefully...');
  await database.disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nShutting down gracefully...');
  await database.disconnect();
  process.exit(0);
});

// Start the server
startServer();

module.exports = app;

