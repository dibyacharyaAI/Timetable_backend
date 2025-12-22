# SendGrid Email Setup

## Quick Setup

### 1. Get SendGrid API Key

1. Sign up at https://sendgrid.com (free tier available - 100 emails/day)
2. Go to Settings → API Keys
3. Create a new API Key with "Full Access" or "Mail Send" permissions
4. Copy the API key (you'll only see it once!)

### 2. Verify Sender Email

1. Go to Settings → Sender Authentication
2. Verify your sender email address (single sender) OR
3. Set up domain authentication (recommended for production)

### 3. Configure Environment Variables

Add to your `.env` file:

```env
# SendGrid Configuration
SENDGRID_API_KEY=SG.your-api-key-here
SENDGRID_FROM_EMAIL=your-verified-email@example.com

# Optional: If SENDGRID_FROM_EMAIL is not set, EMAIL_USER will be used as fallback
# EMAIL_USER=your-verified-email@example.com
```

### 4. Install Dependencies

```bash
npm install
```

The `@sendgrid/mail` package is already added to `package.json`.

## Usage

The email service will automatically use SendGrid when:
- `SENDGRID_API_KEY` is set in `.env`
- `SENDGRID_FROM_EMAIL` (or `EMAIL_USER`) is set

No code changes needed - the system automatically detects and uses SendGrid!

## Benefits of SendGrid

✅ **No SMTP configuration** - Just API key  
✅ **Better deliverability** - Professional email service  
✅ **Free tier** - 100 emails/day free  
✅ **Analytics** - Track email opens, clicks, bounces  
✅ **Reliable** - No need to manage SMTP servers  

## Troubleshooting

### "SENDGRID_API_KEY not configured"
- Verify `SENDGRID_API_KEY` is in your `.env` file
- Check for typos or extra spaces
- Restart your Node.js process after adding to `.env`

### "SENDGRID_FROM_EMAIL not configured"
- Set `SENDGRID_FROM_EMAIL` in `.env`
- OR set `EMAIL_USER` as fallback
- Email must be verified in SendGrid dashboard

### "Email sending failed"
- Verify API key has "Mail Send" permissions
- Check sender email is verified in SendGrid
- Review SendGrid dashboard for error details
- Check SendGrid account limits (free tier: 100/day)

## Migration from SMTP

If you were using SMTP before:
1. Remove `EMAIL_USER` and `EMAIL_PASSWORD` (or keep `EMAIL_USER` as fallback)
2. Add `SENDGRID_API_KEY` and `SENDGRID_FROM_EMAIL`
3. Restart the application

The system will automatically use SendGrid instead of SMTP!
