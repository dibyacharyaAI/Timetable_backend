require('dotenv').config();
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getUserModel } = require('../models/User');

/**
 * Create admin user
 * Usage: node scripts/createAdmin.js <username> <email> <password>
 */
async function createAdmin() {
  try {
    const args = process.argv.slice(2);
    
    if (args.length < 3) {
      console.error('Usage: node scripts/createAdmin.js <username> <email> <password>');
      console.error('Example: node scripts/createAdmin.js admin admin@example.com password123');
      process.exit(1);
    }

    const [username, email, password] = args;

    // Connect to database
    await connectDatabase();

    const User = getUserModel();

    // Check if admin already exists
    const existing = await User.findOne({
      $or: [
        { username: username.toLowerCase() },
        { email: email.toLowerCase() }
      ]
    });

    if (existing) {
      console.log('Admin user already exists with this username or email.');
      process.exit(1);
    }

    // Create admin user
    const admin = await User.create({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password,
      role: 'admin'
    });

    console.log('='.repeat(60));
    console.log('Admin user created successfully!');
    console.log('='.repeat(60));
    console.log(`Username: ${admin.username}`);
    console.log(`Email: ${admin.email}`);
    console.log(`Role: ${admin.role}`);
    console.log('='.repeat(60));
    console.log('\nYou can now login using these credentials.');

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Error creating admin:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
}

createAdmin();
