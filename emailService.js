const sgMail = require('@sendgrid/mail');
const config = require('./config');

// Module-level state for email service
let initialized = false;
let fromEmail = null;

/**
 * Initialize email service (SendGrid)
 */
async function initializeEmailService() {
  try {
    const apiKey = process.env.SENDGRID_API_KEY;
    const fromEnv = process.env.SENDGRID_FROM_EMAIL || process.env.EMAIL_USER;

    if (!apiKey) {
      throw new Error('SENDGRID_API_KEY not configured. Please set it in your .env file');
    }

    if (!fromEnv) {
      throw new Error('SENDGRID_FROM_EMAIL (or EMAIL_USER) not configured. Please set a sender email in your .env file');
    }

    sgMail.setApiKey(apiKey);
    fromEmail = fromEnv;

    console.log('Email service (SendGrid) initialized successfully');
    initialized = true;
    return true;
  } catch (error) {
    console.error('Error initializing email service:', error.message);
    throw error;
  }
}

/**
 * Ensure email service is initialized
 */
async function ensureInitialized() {
  if (!initialized) {
    await initializeEmailService();
  }
}

/**
 * Send class reminder notification
 */
async function sendClassReminder(student, classInfo) {
  await ensureInitialized();

  const { name, email } = student;
  const { courseCode, courseName, time, room, day, instructor } = classInfo;

  const dayNames = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const dayName = dayNames[day] || `Day ${day}`;
  
  const timeStr = time.start 
    ? `${String(time.start.hour).padStart(2, '0')}:${String(time.start.minute).padStart(2, '0')}`
    : 'N/A';

  const subject = `Class Reminder: ${courseCode || courseName} - Starting in 30 minutes`;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #4CAF50; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
        .content { background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; }
        .class-info { background-color: white; padding: 15px; margin: 10px 0; border-left: 4px solid #4CAF50; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        .highlight { color: #4CAF50; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2>📚 Class Reminder</h2>
        </div>
        <div class="content">
          <p>Hello <strong>${name}</strong>,</p>
          <p>This is a reminder that you have a class starting in <span class="highlight">30 minutes</span>.</p>
          
          <div class="class-info">
            <h3>Class Details:</h3>
            <p><strong>Course:</strong> ${courseCode} - ${courseName || 'N/A'}</p>
            <p><strong>Day:</strong> ${dayName}</p>
            <p><strong>Time:</strong> ${timeStr}</p>
            ${room ? `<p><strong>Room:</strong> ${room}</p>` : ''}
            ${instructor ? `<p><strong>Instructor:</strong> ${instructor}</p>` : ''}
          </div>
          
          <p>Please make sure to arrive on time!</p>
        </div>
        <div class="footer">
          <p>This is an automated notification from the Timetable Notification System.</p>
          <p>If you have any questions, please contact your academic office.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `
Class Reminder

Hello ${name},

This is a reminder that you have a class starting in 30 minutes.

Class Details:
- Course: ${courseCode} - ${courseName || 'N/A'}
- Day: ${dayName}
- Time: ${timeStr}
${room ? `- Room: ${room}\n` : ''}
${instructor ? `- Instructor: ${instructor}\n` : ''}

Please make sure to arrive on time!

---
This is an automated notification from the Timetable Notification System.
  `;

  try {
    const msg = {
      to: email,
      from: {
        email: fromEmail,
        name: 'Timetable System'
      },
      subject,
      text,
      html
    };

    const [response] = await sgMail.send(msg);

    console.log(`Email sent successfully to ${email} (Status: ${response.statusCode})`);
    return { success: true, messageId: response.headers['x-message-id'] || null };
  } catch (error) {
    const msg = error.response && error.response.body && error.response.body.errors
      ? JSON.stringify(error.response.body.errors)
      : error.message;
    console.error(`Error sending email to ${email}:`, msg);
    return { success: false, error: msg };
  }
}

/**
 * Send bulk notifications
 */
async function sendBulkNotifications(notifications) {
  const results = [];
  
  for (const notification of notifications) {
    const result = await sendClassReminder(notification.student, notification.classInfo);
    results.push({
      student: notification.student.email,
      ...result
    });
    
    // Add small delay to avoid overwhelming email server
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  const successCount = results.filter(r => r.success).length;
  const failCount = results.length - successCount;
  
  console.log(`Bulk notification complete: ${successCount} sent, ${failCount} failed`);
  return results;
}

module.exports = {
  initializeEmailService,
  sendClassReminder,
  sendBulkNotifications
};
