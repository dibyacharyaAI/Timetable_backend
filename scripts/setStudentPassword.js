require('dotenv').config();

const { connectDatabase, disconnectDatabase } = require('../config/database');
const { getStudentModel } = require('../models/Student');

/**
 * Set password for a student/teacher
 * Usage: node scripts/setStudentPassword.js <email> <password>
 */
async function setStudentPassword() {
  try {
    const args = process.argv.slice(2);
    
    if (args.length < 2) {
      console.error('Usage: node scripts/setStudentPassword.js <email> <password>');
      console.error('Example: node scripts/setStudentPassword.js student@example.com password123');
      process.exit(1);
    }

    const [email, password] = args;

    if (password.length < 6) {
      console.error('Error: Password must be at least 6 characters');
      process.exit(1);
    }

    // Connect to database
    await connectDatabase();

    const Student = getStudentModel();

    // Find student/teacher by email
    const student = await Student.findOne({ email: email.toLowerCase() });

    if (!student) {
      console.error(`Error: Student/Teacher with email ${email} not found`);
      console.error('Make sure to import students first using: npm run import:students:csv');
      process.exit(1);
    }

    // Set password (will be hashed automatically by pre-save hook)
    student.password = password;
    await student.save();

    console.log('='.repeat(60));
    console.log('Password set successfully!');
    console.log('='.repeat(60));
    console.log(`Email: ${student.email}`);
    console.log(`Name: ${student.name}`);
    console.log(`Role: ${student.role}`);
    console.log('='.repeat(60));
    console.log('\nUser can now login using:');
    console.log(`  Email: ${student.email}`);
    console.log(`  Password: ${password}`);
    console.log('\nLogin endpoint: POST /api/auth/student-login');

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('Error setting password:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
}

setStudentPassword();
