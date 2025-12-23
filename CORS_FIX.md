# CORS Fix Applied

## Changes Made

### 1. Updated `api/server.js`
- Added explicit CORS configuration that allows:
  - All localhost origins (for development)
  - Common development ports (8080, 3000, 5000)
  - Credentials support for JWT tokens
  - Proper preflight handling

### 2. Updated `frontend/js/api.js`
- Added `credentials: 'include'` to all fetch requests
- Improved error handling for CORS errors

### 3. Updated `frontend/js/app.js`
- Better error messages for CORS issues

## How to Test

1. **Restart the backend server:**
   ```bash
   npm run api
   ```

2. **Start the frontend server:**
   ```bash
   cd frontend
   python -m http.server 8080
   ```

3. **Open browser:**
   ```
   http://localhost:8080
   ```

4. **Check browser console:**
   - Open Developer Tools (F12)
   - Go to Console tab
   - Try logging in
   - If you see CORS errors, check:
     - Backend is running on port 3000
     - Frontend is running on port 8080 (or another port)
     - Both are using `localhost` or `127.0.0.1`

## Common CORS Issues

### Issue: "Access-Control-Allow-Origin" error
**Solution:** Make sure backend server is restarted after the CORS changes.

### Issue: "Credentials" error
**Solution:** Already fixed - `credentials: true` is set in CORS config.

### Issue: "Preflight" error
**Solution:** Already fixed - `OPTIONS` method is allowed and handled.

### Issue: Still getting CORS errors
**Try these:**
1. Clear browser cache
2. Restart both servers
3. Check that you're using `http://localhost:8080` (not `file://`)
4. Verify backend is running: `curl http://localhost:3000/health`

## Verification

Test the API directly:
```bash
curl -X POST http://localhost:3000/api/auth/student-login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"student123"}'
```

If this works but frontend doesn't, it's a CORS issue (which should now be fixed).

## Production Note

For production, update the `allowedOrigins` array in `api/server.js` to only include your actual frontend domain(s).

