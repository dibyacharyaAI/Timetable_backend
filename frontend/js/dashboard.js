/**
 * Dashboard Page Script
 */

let currentTimetableData = null;

document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    if (!requireAuth()) return;
    
    // Initialize dashboard
    initializeDashboard();
    loadTimetable();
    
    // Setup event listeners
    setupEventListeners();
});

function initializeDashboard() {
    const user = getCurrentUser();
    
    if (user) {
        // Update user name in navbar
        const userNameEl = document.getElementById('userName');
        if (userNameEl) {
            userNameEl.textContent = `${user.name || user.email} (${user.role || 'user'})`;
        }
        
        // Update dashboard title
        const titleEl = document.getElementById('dashboardTitle');
        if (titleEl) {
            if (user.role === 'teacher') {
                titleEl.textContent = 'My Teaching Schedule';
            } else {
                titleEl.textContent = 'My Timetable';
            }
        }
    }
}

function setupEventListeners() {
    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to logout?')) {
                clearSession();
                window.location.href = 'index.html';
            }
        });
    }
    
    // Refresh button
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            loadTimetable();
        });
    }
    
    // Trigger notifications button
    const triggerNotificationsBtn = document.getElementById('triggerNotificationsBtn');
    if (triggerNotificationsBtn) {
        triggerNotificationsBtn.addEventListener('click', () => {
            triggerNotificationCheck();
        });
    }
    
    // Test email button
    const testEmailBtn = document.getElementById('testEmailBtn');
    if (testEmailBtn) {
        testEmailBtn.addEventListener('click', () => {
            testEmailService();
        });
    }
    
    // Change password button
    const changePasswordBtn = document.getElementById('changePasswordBtn');
    if (changePasswordBtn) {
        changePasswordBtn.addEventListener('click', () => {
            showPasswordModal();
        });
    }
    
    // Password modal close
    const closePasswordModal = document.getElementById('closePasswordModal');
    const cancelPasswordChange = document.getElementById('cancelPasswordChange');
    const passwordModal = document.getElementById('passwordModal');
    
    if (closePasswordModal) {
        closePasswordModal.addEventListener('click', hidePasswordModal);
    }
    
    if (cancelPasswordChange) {
        cancelPasswordChange.addEventListener('click', hidePasswordModal);
    }
    
    // Close modal on outside click
    if (passwordModal) {
        passwordModal.addEventListener('click', (e) => {
            if (e.target === passwordModal) {
                hidePasswordModal();
            }
        });
    }
    
    // Change password form
    const changePasswordForm = document.getElementById('changePasswordForm');
    if (changePasswordForm) {
        changePasswordForm.addEventListener('submit', handlePasswordChange);
    }
}

async function loadTimetable() {
    const container = document.getElementById('timetableContainer');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const errorMessage = document.getElementById('errorMessage');
    
    // Show loading
    if (container) container.style.display = 'none';
    if (loadingSpinner) loadingSpinner.style.display = 'block';
    if (errorMessage) errorMessage.style.display = 'none';
    
    try {
        const response = await getTimetable();
        currentTimetableData = response.data;
        
        renderTimetable(response.data);
        
        // Hide loading, show container
        if (loadingSpinner) loadingSpinner.style.display = 'none';
        if (container) container.style.display = 'block';
    } catch (error) {
        console.error('Error loading timetable:', error);
        
        // Hide loading
        if (loadingSpinner) loadingSpinner.style.display = 'none';
        if (container) container.style.display = 'block';
        
        // Show error
        if (errorMessage) {
            errorMessage.textContent = error.message || 'Failed to load timetable. Please try again.';
            errorMessage.style.display = 'block';
        }
        
        // Show empty state
        if (container) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>Error loading timetable</h3>
                    <p>${error.message || 'Please try refreshing the page.'}</p>
                </div>
            `;
        }
    }
}

function showPasswordModal() {
    const passwordModal = document.getElementById('passwordModal');
    if (passwordModal) {
        passwordModal.style.display = 'flex';
        // Reset form
        const form = document.getElementById('changePasswordForm');
        if (form) form.reset();
        const passwordError = document.getElementById('passwordError');
        if (passwordError) passwordError.style.display = 'none';
    }
}

function hidePasswordModal() {
    const passwordModal = document.getElementById('passwordModal');
    if (passwordModal) {
        passwordModal.style.display = 'none';
    }
}

async function handlePasswordChange(e) {
    e.preventDefault();
    
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const passwordError = document.getElementById('passwordError');
    const submitBtn = e.target.querySelector('button[type="submit"]');
    
    // Validation
    if (newPassword.length < 6) {
        if (passwordError) {
            passwordError.textContent = 'New password must be at least 6 characters';
            passwordError.style.display = 'block';
        }
        return;
    }
    
    if (newPassword !== confirmPassword) {
        if (passwordError) {
            passwordError.textContent = 'New passwords do not match';
            passwordError.style.display = 'block';
        }
        return;
    }
    
    // Hide previous errors
    if (passwordError) passwordError.style.display = 'none';
    
    // Disable submit button
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Updating...';
    }
    
    try {
        await changePassword(currentPassword, newPassword);
        
        // Success - close modal and show message
        hidePasswordModal();
        alert('Password updated successfully!');
        
        // Reset form
        const form = document.getElementById('changePasswordForm');
        if (form) form.reset();
    } catch (error) {
        console.error('Error changing password:', error);
        
        // Show error
        if (passwordError) {
            passwordError.textContent = error.message || 'Failed to change password. Please check your current password.';
            passwordError.style.display = 'block';
        }
    } finally {
        // Re-enable submit button
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Update Password';
        }
    }
}

async function triggerNotificationCheck() {
    const triggerBtn = document.getElementById('triggerNotificationsBtn');
    const errorMessage = document.getElementById('errorMessage');
    const successMessage = document.getElementById('successMessage');
    
    // Hide previous messages
    if (errorMessage) errorMessage.style.display = 'none';
    if (successMessage) successMessage.style.display = 'none';
    
    // Disable button and show loading
    if (triggerBtn) {
        triggerBtn.disabled = true;
        triggerBtn.textContent = '⏳ Checking...';
    }
    
    try {
        const response = await triggerNotifications();
        
        // Show success message
        if (successMessage) {
            successMessage.textContent = response.message || 'Notification check completed successfully!';
            successMessage.style.display = 'block';
            
            // Auto-hide after 5 seconds
            setTimeout(() => {
                successMessage.style.display = 'none';
            }, 5000);
        }
        
        // Show additional info if available
        if (response.data && response.data.message) {
            console.log('Notification check result:', response.data.message);
        }
    } catch (error) {
        console.error('Error triggering notifications:', error);
        
        // Show error message
        if (errorMessage) {
            errorMessage.textContent = error.message || 'Failed to trigger notification check. Please try again.';
            errorMessage.style.display = 'block';
        }
    } finally {
        // Re-enable button
        if (triggerBtn) {
            triggerBtn.disabled = false;
            triggerBtn.textContent = '🔔 Send Notifications';
        }
    }
}

async function testEmailService() {
    const user = getCurrentUser();
    const testEmailAddress = user ? user.email : '';
    
    if (!testEmailAddress) {
        alert('Unable to get your email address. Please log in again.');
        return;
    }
    
    const testBtn = document.getElementById('testEmailBtn');
    const errorMessage = document.getElementById('errorMessage');
    const successMessage = document.getElementById('successMessage');
    
    // Hide previous messages
    if (errorMessage) errorMessage.style.display = 'none';
    if (successMessage) successMessage.style.display = 'none';
    
    // Confirm before sending
    if (!confirm(`Send test email to ${testEmailAddress}?`)) {
        return;
    }
    
    // Disable button and show loading
    if (testBtn) {
        testBtn.disabled = true;
        testBtn.textContent = '⏳ Sending...';
    }
    
    try {
        const response = await testEmail(testEmailAddress);
        
        // Show success message
        if (successMessage) {
            successMessage.textContent = `Test email sent successfully to ${testEmailAddress}! Check your inbox.`;
            successMessage.style.display = 'block';
            
            // Auto-hide after 5 seconds
            setTimeout(() => {
                successMessage.style.display = 'none';
            }, 5000);
        }
    } catch (error) {
        console.error('Error sending test email:', error);
        
        // Show error message
        if (errorMessage) {
            errorMessage.textContent = error.message || 'Failed to send test email. Please check SendGrid configuration.';
            errorMessage.style.display = 'block';
        }
    } finally {
        // Re-enable button
        if (testBtn) {
            testBtn.disabled = false;
            testBtn.textContent = '📧 Test Email';
        }
    }
}

