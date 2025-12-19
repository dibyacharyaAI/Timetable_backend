const express = require('express');
const User = require('../../models/User');
const { authenticate, authorize } = require('../../middleware/auth');
const { generateToken } = require('../../utils/jwt');

const router = express.Router();

/**
 * POST /api/auth/register
 * Register a new user (Admin can register any role, others default to student)
 */
router.post('/register', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { email, password, name, role, studentId, teachingCourses } = req.body;

    // Validation
    if (!email || !password || !name) {
      return res.status(400).json({
        success: false,
        error: 'Email, password, and name are required'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters long'
      });
    }

    const validRoles = ['admin', 'teacher', 'student'];
    const userRole = role && validRoles.includes(role.toLowerCase()) 
      ? role.toLowerCase() 
      : 'student';

    // Check if user already exists
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'User with this email already exists'
      });
    }

    // Create user
    const userData = {
      email: email.toLowerCase().trim(),
      password,
      name: name.trim(),
      role: userRole
    };

    // Add studentId for students
    if (userRole === 'student' && studentId) {
      userData.studentId = studentId.trim();
    }

    // Add teaching courses for teachers
    if (userRole === 'teacher' && teachingCourses && Array.isArray(teachingCourses)) {
      userData.teachingCourses = teachingCourses.map(course => course.toUpperCase().trim());
    }

    const user = new User(userData);
    await user.save();

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: user.toJSON(),
        token
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error registering user'
    });
  }
});

/**
 * POST /api/auth/login
 * Login user and get JWT token
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required'
      });
    }

    // Find user and include password
    const user = await User.findByEmail(email).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    // Generate token
    const token = generateToken(user._id);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: user.toJSON(),
        token
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error during login'
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get('/me', authenticate, async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        user: req.user.toJSON()
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching profile'
    });
  }
});

/**
 * PUT /api/auth/me
 * Update current user profile
 */
router.put('/me', authenticate, async (req, res) => {
  try {
    const { name, password, teachingCourses } = req.body;
    const user = req.user;

    // Update allowed fields
    if (name) user.name = name.trim();
    if (password) {
      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          error: 'Password must be at least 6 characters long'
        });
      }
      user.password = password; // Will be hashed by pre-save hook
    }
    if (user.role === 'teacher' && teachingCourses && Array.isArray(teachingCourses)) {
      user.teachingCourses = teachingCourses.map(course => course.toUpperCase().trim());
    }

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: user.toJSON()
      }
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error updating profile'
    });
  }
});

/**
 * GET /api/auth/users
 * Get all users (Admin only)
 */
router.get('/users', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { role, isActive, page = 1, limit = 50 } = req.query;

    const query = {};
    if (role) query.role = role.toLowerCase();
    if (isActive !== undefined) query.isActive = isActive === 'true';

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const limitNum = parseInt(limit);

    const [users, total] = await Promise.all([
      User.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(query)
    ]);

    res.json({
      success: true,
      count: users.length,
      total: total,
      page: parseInt(page),
      totalPages: Math.ceil(total / limitNum),
      data: users
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error fetching users'
    });
  }
});

module.exports = router;

