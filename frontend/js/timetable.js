/**
 * Timetable Display Utilities
 */

const DAY_NAMES = {
    1: 'Monday',
    2: 'Tuesday',
    3: 'Wednesday',
    4: 'Thursday',
    5: 'Friday',
    6: 'Saturday',
    7: 'Sunday'
};

/**
 * Format time from hour and minute (24-hour format to 12-hour format)
 */
function formatTime(hour, minute) {
    // Handle edge cases for 12-hour format
    let h;
    if (hour === 0) {
        h = 12; // Midnight (0:00) → 12:00 AM
    } else if (hour === 12) {
        h = 12; // Noon (12:00) → 12:00 PM
    } else if (hour > 12) {
        h = hour - 12; // Afternoon (13-23) → 1-11 PM
    } else {
        h = hour; // Morning (1-11) → 1-11 AM
    }
    
    const m = minute.toString().padStart(2, '0');
    const ampm = hour < 12 ? 'AM' : 'PM';
    return `${h}:${m} ${ampm}`;
}

/**
 * Format time range
 */
function formatTimeRange(start, end) {
    return `${formatTime(start.hour, start.minute)} - ${formatTime(end.hour, end.minute)}`;
}

/**
 * Group timetable entries by day
 */
function groupByDay(timetable) {
    const grouped = {};
    
    timetable.forEach(entry => {
        const day = entry.day;
        if (!grouped[day]) {
            grouped[day] = [];
        }
        grouped[day].push(entry);
    });
    
    // Sort entries within each day by time
    Object.keys(grouped).forEach(day => {
        grouped[day].sort((a, b) => {
            const timeA = a.time.start.hour * 60 + a.time.start.minute;
            const timeB = b.time.start.hour * 60 + b.time.start.minute;
            return timeA - timeB;
        });
    });
    
    return grouped;
}

/**
 * Render timetable
 */
function renderTimetable(timetableData) {
    const container = document.getElementById('timetableContainer');
    
    if (!container) return;
    
    const { timetable, user, teacher, enrolledCourses, teachingCourses } = timetableData;
    
    if (!timetable || timetable.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>No classes scheduled</h3>
                <p>You don't have any classes in your timetable yet.</p>
            </div>
        `;
        return;
    }
    
    const grouped = groupByDay(timetable);
    // Only show weekdays (Monday-Friday), exclude Saturday (6) and Sunday (7)
    const dayOrder = [1, 2, 3, 4, 5];
    
    let html = '';
    
    dayOrder.forEach(day => {
        if (!grouped[day] || grouped[day].length === 0) return;
        
        const dayName = DAY_NAMES[day];
        const classes = grouped[day];
        
        html += `
            <div class="day-section">
                <div class="day-header">
                    <h2>${dayName}</h2>
                    <span class="day-count">${classes.length} ${classes.length === 1 ? 'class' : 'classes'}</span>
                </div>
                <div class="classes-list">
                    ${classes.map((entry, index) => {
                        // Generate a color based on course code for visual distinction
                        const colors = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
                        const colorIndex = index % colors.length;
                        const accentColor = colors[colorIndex];
                        
                        return `
                        <div class="class-item" style="--accent-color: ${accentColor}">
                            <div class="class-time">
                                <span class="time-icon">🕐</span>
                                ${formatTimeRange(entry.time.start, entry.time.end)}
                            </div>
                            <div class="class-course">
                                <span class="course-code">${entry.courseCode}</span>
                                ${entry.courseName && entry.courseName !== entry.courseCode ? `<span class="course-name">${entry.courseName}</span>` : ''}
                            </div>
                            <div class="class-details">
                                ${entry.room ? `
                                    <div class="class-detail-item" title="Room/Location">
                                        <span class="detail-icon">📍</span>
                                        <span class="detail-text">${entry.room}</span>
                                    </div>
                                ` : ''}
                                ${entry.instructor ? `
                                    <div class="class-detail-item" title="Instructor">
                                        <span class="detail-icon">👤</span>
                                        <span class="detail-text">${entry.instructor}</span>
                                    </div>
                                ` : ''}
                                ${entry.semester ? `
                                    <div class="class-detail-item" title="Semester">
                                        <span class="detail-icon">📅</span>
                                        <span class="detail-text">${entry.semester}</span>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    `;
                    }).join('')}
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

