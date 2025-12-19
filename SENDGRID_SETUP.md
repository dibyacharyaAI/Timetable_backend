# SendGrid Email Service Setup Guide

This application now uses SendGrid for sending email notifications. The email service is centralized in `emailService.js`, making it easy to switch email providers in the future if needed.

## Setup Instructions

### 1. Get SendGrid API Key

1. Sign up for a free SendGrid account at [https://sendgrid.com](https://sendgrid.com)
2. Navigate to **Settings** → **API Keys** in your SendGrid dashboard
3. Click **Create API Key**
4. Give it a name (e.g., "Timetable Notification System")
5. Select **Full Access** or **Restricted Access** with Mail Send permissions
6. Copy the API key (you won't be able to see it again!)

### 2. Verify Sender Email

1. In SendGrid dashboard, go to **Settings** → **Sender Authentication**
2. Click **Verify a Single Sender**
3. Fill in the required information and verify your email address
4. Use this verified email address as your `SENDGRID_FROM_EMAIL`

### 3. Configure Environment Variables

Create a `.env` file in the project root (or copy from `.env.example` if available) with the following:

```env
SENDGRID_API_KEY=your_sendgrid_api_key_here
SENDGRID_FROM_EMAIL=your-verified-email@yourdomain.com
TIMEZONE=Asia/Karachi
```

### 4. Install Dependencies

```bash
npm install
```

This will install `@sendgrid/mail` package along with other dependencies.

## Email Service Architecture

The email service is implemented in a single file (`emailService.js`) to ensure:

- **Single Point of Configuration**: All email settings are in one place
- **Easy Provider Switching**: To change email providers, only `emailService.js` needs to be modified
- **Consistent Interface**: The same methods (`sendClassReminder`, `sendBulkNotifications`) are used throughout the application

### Current Implementation

- **Provider**: SendGrid
- **Location**: `emailService.js`
- **Configuration**: `config.js` (reads from `.env`)

### Future Provider Changes

If you need to switch to another email provider (e.g., AWS SES, Mailgun, etc.):

1. Update `emailService.js` with the new provider's SDK
2. Update `config.js` with new configuration variables
3. Update `.env` file with new credentials
4. No other files need to be changed!

## Testing

Test the email service with:

```bash
node index.js test-email your-email@example.com
```

## Dummy Student Data

The system includes dummy student data in `dummyStudentData.json` with 30 sample students enrolled in various courses (CS101, MATH201, PHY301, ENG101, CS201).

The system will:
1. First try to load student data from the Excel file
2. If no student data is found in Excel, it will use the dummy data
3. If both exist, Excel data takes priority and dummy data fills in any gaps

This allows you to test the notification system even without a complete Excel file with student enrollments.

