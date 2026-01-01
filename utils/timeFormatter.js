/**
 * Time Formatting Utilities for Frontend Display
 * Converts 24-hour format to 12-hour format with AM/PM
 */

/**
 * Format time object to 12-hour format with AM/PM
 * @param {Object} timeObj - Time object with hour and minute
 * @returns {String} Formatted time string (e.g., "9:00 AM", "2:30 PM")
 */
function formatTime(timeObj) {
  if (!timeObj || timeObj.hour === undefined) return 'N/A';

  const hour = timeObj.hour;
  const minute = timeObj.minute || 0;

  // Determine AM/PM
  const period = hour >= 12 ? 'PM' : 'AM';

  // Convert to 12-hour format
  let displayHour = hour % 12;
  if (displayHour === 0) displayHour = 12; // 0 and 12 should show as 12

  // Format minute with leading zero
  const displayMinute = String(minute).padStart(2, '0');

  return `${displayHour}:${displayMinute} ${period}`;
}

/**
 * Format time range (start and end times)
 * @param {Object} timeRangeObj - Object with start and end time objects
 * @returns {String} Formatted time range (e.g., "9:00 AM - 10:30 AM")
 */
function formatTimeRange(timeRangeObj) {
  if (!timeRangeObj || !timeRangeObj.start) return 'N/A';

  const startTime = formatTime(timeRangeObj.start);
  const endTime = timeRangeObj.end ? formatTime(timeRangeObj.end) : null;

  if (endTime) {
    return `${startTime} - ${endTime}`;
  }
  return startTime;
}

/**
 * Get day name from day number
 * @param {Number} dayNum - Day number (1=Monday, 7=Sunday)
 * @returns {String} Day name
 */
function getDayName(dayNum) {
  const days = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return days[dayNum] || 'Unknown';
}

/**
 * Get short day name from day number
 * @param {Number} dayNum - Day number (1=Monday, 7=Sunday)
 * @returns {String} Short day name
 */
function getShortDayName(dayNum) {
  const days = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return days[dayNum] || '?';
}

/**
 * Add formatted time fields to timetable entry
 * This adds user-friendly display fields to each timetable entry
 * @param {Object} entry - Timetable entry from database
 * @returns {Object} Entry with added formatted fields
 */
function addFormattedTimeFields(entry) {
  // Handle both Mongoose document and plain object
  const plainEntry = entry.toObject ? entry.toObject() : entry;

  return {
    ...plainEntry,
    // Add formatted fields
    dayName: getDayName(plainEntry.day),
    dayShort: getShortDayName(plainEntry.day),
    startTime: formatTime(plainEntry.time?.start),
    endTime: plainEntry.time?.end ? formatTime(plainEntry.time.end) : null,
    timeRange: formatTimeRange(plainEntry.time),
    // Add time period indicator
    timePeriod: getTimePeriod(plainEntry.time?.start?.hour)
  };
}

/**
 * Get time period for a given hour
 * @param {Number} hour - Hour in 24-hour format
 * @returns {String} Time period (Morning, Afternoon, Evening)
 */
function getTimePeriod(hour) {
  if (hour === undefined || hour === null) return 'Unknown';

  if (hour >= 6 && hour < 12) return 'Morning';
  if (hour >= 12 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 20) return 'Evening';
  return 'Other';
}

/**
 * Format multiple timetable entries
 * @param {Array} entries - Array of timetable entries
 * @returns {Array} Entries with formatted time fields
 */
function formatTimetableEntries(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.map(entry => addFormattedTimeFields(entry));
}

module.exports = {
  formatTime,
  formatTimeRange,
  getDayName,
  getShortDayName,
  addFormattedTimeFields,
  formatTimetableEntries,
  getTimePeriod
};
