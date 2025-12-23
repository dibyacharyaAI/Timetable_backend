/**
 * Login Page Script
 */

// Redirect if already logged in
document.addEventListener('DOMContentLoaded', () => {
    redirectIfAuthenticated();
    
    const loginForm = document.getElementById('loginForm');
    const loginBtn = document.getElementById('loginBtn');
    const errorMessage = document.getElementById('errorMessage');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            
            if (!email || !password) {
                showError('Please fill in all fields');
                return;
            }
            
            // Disable button and show loading
            loginBtn.disabled = true;
            loginBtn.textContent = 'Signing in...';
            hideError();
            
            try {
                const response = await login(email, password);
                
                // Save session
                saveSession(response.token, response.user);
                
                // Redirect to dashboard
                window.location.href = 'dashboard.html';
            } catch (error) {
                let errorMsg = error.message || 'Login failed. Please check your credentials.';
                
                // Check for CORS errors
                if (error.message && (error.message.includes('CORS') || error.message.includes('Failed to fetch') || error.message.includes('NetworkError'))) {
                    errorMsg = 'CORS Error: Make sure the backend API is running on http://localhost:3000. Check console for details.';
                    console.error('CORS Error Details:', error);
                }
                
                showError(errorMsg);
                loginBtn.disabled = false;
                loginBtn.textContent = 'Sign In';
            }
        });
    }
});

function showError(message) {
    const errorMessage = document.getElementById('errorMessage');
    if (errorMessage) {
        errorMessage.textContent = message;
        errorMessage.style.display = 'block';
    }
}

function hideError() {
    const errorMessage = document.getElementById('errorMessage');
    if (errorMessage) {
        errorMessage.style.display = 'none';
    }
}

