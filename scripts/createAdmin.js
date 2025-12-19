require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const database = require('../config/database');

/**
 * Script to create an admin user
 * Usage: node scripts/createAdmin.js
 */
async function createAdmin() {
  try {
    // Connect to MongoDB
    await database.connect();

    const email = process.argv[2] || 'admin@example.com';
    const password = process.argv[3] || 'admin123';
    const name = process.argv[4] || 'Admin User';

    // Check if admin already exists
    const existingAdmin = await User.findByEmail(email);
    if (existingAdmin) {
      console.log(`❌ User with email ${email} already exists`);
      process.exit(1);
    }

    // Create admin user
    const admin = new User({
      email: email,
      password: password,
      name: name,
      role: 'admin',
      isActive: true
    });

    await admin.save();

    console.log('✅ Admin user created successfully!');
    console.log('');
    console.log('Credentials:');
    console.log(`  Email: ${email}`);
    console.log(`  Password: ${password}`);
    console.log(`  Name: ${name}`);
    console.log(`  Role: admin`);
    console.log('');
    console.log('⚠️  Please change the password after first login!');

    await database.disconnect();
    process.exit(0);

  } catch (error) {
    console.error('❌ Error creating admin:', error.message);
    await database.disconnect();
    process.exit(1);
  }
}

createAdmin();

