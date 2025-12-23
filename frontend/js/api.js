/**
 * API Configuration
 */
const API_BASE_URL = 'http://localhost:3000/api';

/**
 * Get authentication headers with JWT token
 */
function getAuthHeaders() {
    const token = localStorage.getItem('token');
    const headers = {
        'Content-Type': 'application/json'
    };
    
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    
    return headers;
}

/**
 * Handle API response
 */
async function handleResponse(response) {
    // Check if response is JSON
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return {};
    }
    
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.message || `HTTP error! status: ${response.status}`);
    }
    
    return data;
}

/**
 * Student/Teacher Login
 */
async function login(email, password) {
    const response = await fetch(`${API_BASE_URL}/auth/student-login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password }),
        credentials: 'include'
    });
    
    return handleResponse(response);
}

/**
 * Admin Login
 */
async function adminLogin(username, password) {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password }),
        credentials: 'include'
    });
    
    return handleResponse(response);
}

/**
 * Change Password
 */
async function changePassword(currentPassword, newPassword) {
    const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ currentPassword, newPassword }),
        credentials: 'include'
    });
    
    return handleResponse(response);
}

/**
 * Get Student Timetable
 */
async function getStudentTimetable() {
    const response = await fetch(`${API_BASE_URL}/students/timetable`, {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include'
    });
    
    return handleResponse(response);
}

/**
 * Get Teacher Timetable
 */
async function getTeacherTimetable() {
    const response = await fetch(`${API_BASE_URL}/students/teachers/timetable`, {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include'
    });
    
    return handleResponse(response);
}

/**
 * Get Timetable based on user role
 */
async function getTimetable() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    
    if (user.role === 'teacher') {
        return getTeacherTimetable();
    } else {
        return getStudentTimetable();
    }
}

/**
 * Trigger notification check
 */
async function triggerNotifications() {
    const response = await fetch(`${API_BASE_URL}/notifications/check`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include'
    });
    
    return handleResponse(response);
}

/**
 * Get notification system status
 */
async function getNotificationStatus() {
    const response = await fetch(`${API_BASE_URL}/notifications/status`, {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include'
    });
    
    return handleResponse(response);
}

/**
 * Test email service
 */
async function testEmail(email) {
    const response = await fetch(`${API_BASE_URL}/notifications/test-email`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ email }),
        credentials: 'include'
    });
    
    return handleResponse(response);
}

