/**
 * Conflict Detection Utility
 * Detects scheduling conflicts for teachers (multiple classes at same time)
 */

/**
 * Get day name from day number
 */
function getDayName(dayNum) {
  const days = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return days[dayNum] || 'Unknown';
}

/**
 * Detect conflicts in timetable entries
 * A conflict occurs when the same teacher has multiple classes at the same time and schema
 * @param {Array} entries - Array of timetable entries
 * @param {String} teacherEmail - Optional: specific teacher email to check
 * @returns {Array} Array of conflict objects
 */
function detectConflicts(entries, teacherEmail = null) {
  if (!Array.isArray(entries) || entries.length === 0) return [];

  const conflicts = [];
  
  // Group entries by day, time, and schema
  // Key format: "day-hour-minute-schema"
  // Store all entries for each time slot to handle 3+ way conflicts
  const timeSlotMap = new Map(); // Key: timeSlotKey, Value: array of entries
  
  entries.forEach((entry, index) => {
    // Convert Mongoose document to plain object if needed
    let plainEntry = entry;
    if (entry && typeof entry.toObject === 'function') {
      plainEntry = entry.toObject();
    }
    
    if (!plainEntry) return; // Skip null/undefined entries
    
    const day = plainEntry.day;
    const hour = plainEntry.time?.start?.hour;
    const minute = plainEntry.time?.start?.minute;
    const schema = plainEntry.schema;
    
    if (day === undefined || hour === undefined || minute === undefined || !schema) {
      return; // Skip invalid entries
    }
    
    const timeSlotKey = `${day}-${hour}-${minute}-${schema}`;
    
    if (!timeSlotMap.has(timeSlotKey)) {
      // First entry for this time slot
      timeSlotMap.set(timeSlotKey, [plainEntry]);
    } else {
      // Additional entry for this time slot - check if it's a different course
      const existingEntries = timeSlotMap.get(timeSlotKey);
      const isDifferentCourse = !existingEntries.some(e => e.courseCode === plainEntry.courseCode);
      
      if (isDifferentCourse) {
        // Add to the list for this time slot
        existingEntries.push(plainEntry);
      }
    }
  });
  
  // Now process time slots with multiple entries (conflicts)
  timeSlotMap.forEach((slotEntries, timeSlotKey) => {
    if (slotEntries.length > 1) {
      // Multiple different courses at same time - conflict!
      const [day, hour, minute, schema] = timeSlotKey.split('-').map((v, i) => i < 3 ? parseInt(v) : v);
      
      conflicts.push({
        day,
        dayName: getDayName(day),
        hour,
        minute,
        time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
        schema,
        entries: slotEntries.map(entry => ({
          courseCode: entry.courseCode,
          courseName: entry.courseName || '',
          room: entry.room || '',
          instructor: entry.instructor || ''
        }))
      });
    }
  });
  
  return conflicts;
}

/**
 * Remove conflicting entries, keeping the first one for each time slot
 * @param {Array} entries - Array of timetable entries
 * @param {Array} conflicts - Array of conflict objects (optional, will be detected if not provided)
 * @returns {Array} Conflict-free entries
 */
function removeConflicts(entries, conflicts = null) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  
  // Detect conflicts if not provided
  if (!conflicts) {
    conflicts = detectConflicts(entries);
  }
  
  if (conflicts.length === 0) {
    // Convert to plain objects if needed (handle Mongoose documents)
    return entries.map(entry => {
      if (entry && typeof entry.toObject === 'function') {
        return entry.toObject();
      }
      return entry;
    });
  }
  
  // Create a set of conflict keys to identify which entries to remove
  const conflictKeys = new Set();
  conflicts.forEach(conflict => {
    const key = `${conflict.day}-${conflict.hour}-${conflict.minute}-${conflict.schema}`;
    conflictKeys.add(key);
  });
  
  // Keep first entry for each time slot, remove subsequent ones
  const seenSlots = new Set();
  const conflictFreeEntries = [];
  
  entries.forEach(entry => {
    // Convert Mongoose document to plain object if needed
    let plainEntry = entry;
    if (entry && typeof entry.toObject === 'function') {
      plainEntry = entry.toObject();
    }
    
    if (!plainEntry) return; // Skip null/undefined entries
    
    const day = plainEntry.day;
    const hour = plainEntry.time?.start?.hour;
    const minute = plainEntry.time?.start?.minute;
    const schema = plainEntry.schema;
    
    if (day === undefined || hour === undefined || minute === undefined || !schema) {
      conflictFreeEntries.push(plainEntry); // Keep invalid entries (they'll be filtered elsewhere)
      return;
    }
    
    const timeSlotKey = `${day}-${hour}-${minute}-${schema}`;
    
    if (conflictKeys.has(timeSlotKey)) {
      // This is a conflict slot
      if (!seenSlots.has(timeSlotKey)) {
        // First entry for this slot - keep it
        seenSlots.add(timeSlotKey);
        conflictFreeEntries.push(plainEntry);
      }
      // Subsequent entries for this slot - skip them
    } else {
      // No conflict - keep entry
      conflictFreeEntries.push(plainEntry);
    }
  });
  
  return conflictFreeEntries;
}

/**
 * Detect conflicts for a specific teacher
 * @param {Array} entries - Array of timetable entries
 * @param {String} teacherEmail - Teacher email
 * @param {Object} teacherAssignments - Teacher's course assignments
 * @returns {Array} Array of conflict objects
 */
function detectTeacherConflicts(entries, teacherEmail, teacherAssignments) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  if (!teacherAssignments || teacherAssignments.length === 0) return [];
  
  // Filter entries to only those assigned to this teacher
  const assignedCourseCodes = new Set(teacherAssignments.map(a => a.courseCode));
  const teacherEntries = entries.filter(entry => 
    assignedCourseCodes.has(entry.courseCode)
  );
  
  return detectConflicts(teacherEntries, teacherEmail);
}

/**
 * Check for conflicts across all teachers
 * @param {Array} allEntries - All timetable entries
 * @param {Array} allAssignments - All teacher assignments
 * @returns {Object} Conflicts grouped by teacher
 */
async function checkAllTeacherConflicts(allEntries, allAssignments) {
  const { getStudentModel } = require('../models/Student');
  const Student = getStudentModel();
  
  const teacherConflicts = {};
  
  // Group assignments by teacher
  const assignmentsByTeacher = {};
  allAssignments.forEach(assignment => {
    // Handle both populated and unpopulated teacher references
    let teacherId;
    if (assignment.teacher) {
      // If teacher is populated (object), get _id
      // If teacher is ObjectId, convert to string
      teacherId = assignment.teacher._id 
        ? assignment.teacher._id.toString() 
        : assignment.teacher.toString();
    } else {
      // Skip if teacher is undefined
      return;
    }
    
    if (!assignmentsByTeacher[teacherId]) {
      assignmentsByTeacher[teacherId] = [];
    }
    assignmentsByTeacher[teacherId].push(assignment);
  });
  
  // Check conflicts for each teacher
  for (const [teacherId, assignments] of Object.entries(assignmentsByTeacher)) {
    try {
      const teacher = await Student.findById(teacherId);
      if (!teacher || teacher.role !== 'teacher') continue;
      
      const conflicts = detectTeacherConflicts(allEntries, teacher.email, assignments);
      if (conflicts.length > 0) {
        teacherConflicts[teacher.email] = {
          teacher: {
            name: teacher.name,
            email: teacher.email,
            id: teacher._id
          },
          conflicts,
          conflictCount: conflicts.length
        };
      }
    } catch (error) {
      // Skip if teacher lookup fails
      console.warn(`Error checking conflicts for teacher ${teacherId}: ${error.message}`);
      continue;
    }
  }
  
  return teacherConflicts;
}

module.exports = {
  detectConflicts,
  removeConflicts,
  detectTeacherConflicts,
  checkAllTeacherConflicts
};

