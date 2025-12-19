const sgMail = require('@sendgrid/mail');
const config = require('./config');

class EmailService {
  constructor() {
    this.initialized = false;
  }

  /**
   * Initialize SendGrid email service
   */
  async initialize() {
    try {
      // Validate SendGrid API key
      if (!config.email.sendgridApiKey) {
        throw new Error('SendGrid API key not configured. Please set SENDGRID_API_KEY in .env file');
      }

      // Set SendGrid API key
      sgMail.setApiKey(config.email.sendgridApiKey);

      // Validate sender email
      if (!config.email.fromEmail) {
        throw new Error('Sender email not configured. Please set SENDGRID_FROM_EMAIL in .env file');
      }

      console.log('Email service (SendGrid) initialized successfully');
      this.initialized = true;
      return true;
    } catch (error) {
      console.error('Error initializing email service:', error.message);
      throw error;
    }
  }

  /**
   * Send class reminder notification
   */
  async sendClassReminder(student, classInfo) {
    if (!this.initialized) {
      await this.initialize();
    }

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
          email: config.email.fromEmail,
          name: 'Timetable System'
        },
        subject: subject,
        text: text,
        html: html
      };

      const response = await sgMail.send(msg);
      
      // SendGrid response structure
      const messageId = response[0]?.headers?.['x-message-id'] || 'unknown';
      console.log(`Email sent successfully to ${email} (Message ID: ${messageId})`);
      return { success: true, messageId: messageId };
    } catch (error) {
      console.error(`Error sending email to ${email}:`, error.message);
      if (error.response) {
        console.error('SendGrid error details:', error.response.body);
      }
      return { success: false, error: error.message };
    }
  }

  /**
   * Send bulk notifications
   */
  async sendBulkNotifications(notifications) {
    const results = [];
    
    for (const notification of notifications) {
      const result = await this.sendClassReminder(notification.student, notification.classInfo);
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
}

module.exports = EmailService;
