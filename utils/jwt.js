const jwt = require('jsonwebtoken');

/**
 * Generate JWT token for user
 */
function generateToken(userId, username, role = 'admin') {
  const jwtSecret = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign(
    {
      userId,
      username,
      role
    },
    jwtSecret,
    { expiresIn }
  );
}

/**
 * Verify JWT token
 */
function verifyToken(token) {
  try {
    const jwtSecret = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
    return jwt.verify(token, jwtSecret);
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
}

module.exports = {
  generateToken,
  verifyToken
};
