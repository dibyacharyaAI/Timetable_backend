const ExcelJS = require('exceljs');
const path = require('path');

// Module-level state for workbook
let workbook = null;
let currentFilePath = null;

/**
 * Load the Excel workbook
 */
async function loadWorkbook(filePath) {
  try {
    const fs = require('fs');
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      throw new Error(`Excel file not found: ${filePath}`);
    }

    // Check if file is readable
    try {
      fs.accessSync(filePath, fs.constants.R_OK);
    } catch (accessError) {
      throw new Error(`Cannot read Excel file: ${filePath}. Check file permissions.`);
    }

    workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    currentFilePath = filePath;
    console.log('   ✓ Excel file loaded successfully');
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`Excel file not found: ${filePath}`);
    } else if (error.message.includes('not found')) {
      throw error;
    } else {
      throw new Error(`Error loading Excel file: ${error.message}`);
    }
  }
}

/**
 * Get all sheet names
 */
function getSheetNames() {
  if (!workbook) {
    throw new Error('Workbook not loaded. Call loadWorkbook() first.');
  }
  return workbook.worksheets.map(sheet => sheet.name);
}

/**
 * Parse timetable data from a sheet
 * Assumes timetable format with columns: Day, Time, Course Code, Course Name, Room, etc.
 */
async function parseTimetable(sheetName = null, schema = 'A') {
  if (!workbook) {
    throw new Error('Workbook not loaded. Call loadWorkbook() first.');
  }

  const sheet = sheetName 
    ? workbook.getWorksheet(sheetName)
    : workbook.worksheets[0]; // Default to first sheet

    if (!sheet) {
      throw new Error(`Sheet "${sheetName || 'first sheet'}" not found`);
    }

    const timetable = [];
    const rows = [];
    
    // Get all rows
    sheet.eachRow((row, rowNumber) => {
      const rowData = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        rowData.push(cell.value);
      });
      rows.push({ rowNumber, data: rowData });
    });

    // Try to find header row (usually row 1 or 2)
    let headerRowIndex = 0;
    let headers = [];
    
    // Look for common header keywords
    for (let i = 0; i < Math.min(5, rows.length); i++) {
      const rowData = rows[i].data;
      const rowText = rowData.join(' ').toLowerCase();
      
      if (rowText.includes('day') || rowText.includes('time') || 
          rowText.includes('course') || rowText.includes('room')) {
        headerRowIndex = i;
        headers = rowData.map(h => h ? String(h).trim() : '');
        break;
      }
    }

    if (headers.length === 0) {
      // Use first row as headers
      headers = rows[0].data.map(h => h ? String(h).trim() : '');
      headerRowIndex = 0;
    }

    // Find column indices for important fields
    const dayIndex = findColumnIndex(headers, ['day', 'days', 'weekday']);
    const timeIndex = findColumnIndex(headers, ['time', 'time slot', 'schedule']);
    // Look for course code in multiple possible column names (including "subject code")
    const courseCodeIndex = findColumnIndex(headers, ['course code', 'code', 'course id', 'subject code', 'subject code', 'course code/subject code']);
    const courseNameIndex = findColumnIndex(headers, ['course name', 'course', 'subject', 'subject name']);
    const roomIndex = findColumnIndex(headers, ['room', 'classroom', 'venue']);
    const instructorIndex = findColumnIndex(headers, ['instructor', 'teacher', 'faculty']);

    // Parse data rows
    for (let i = headerRowIndex + 1; i < rows.length; i++) {
      const row = rows[i].data;
      
      // Skip empty rows
      if (row.every(cell => !cell || String(cell).trim() === '')) {
        continue;
      }

      const day = dayIndex >= 0 ? parseDay(row[dayIndex]) : null;
      const time = timeIndex >= 0 ? parseTime(row[timeIndex]) : null;
      let courseCode = courseCodeIndex >= 0 ? String(row[courseCodeIndex] || '').trim() : '';
      const courseName = courseNameIndex >= 0 ? String(row[courseNameIndex] || '').trim() : '';
      const room = roomIndex >= 0 ? String(row[roomIndex] || '').trim() : '';
      const instructor = instructorIndex >= 0 ? String(row[instructorIndex] || '').trim() : '';

      // Normalize course code: uppercase, remove extra spaces
      if (courseCode) {
        courseCode = courseCode.toUpperCase().trim().replace(/\s+/g, ' ');
      }

      // If courseCode is empty but courseName exists, try to extract code from name
      // (e.g., "CS101 - Introduction to Computer Science" -> "CS101")
      if (!courseCode && courseName) {
        const codeMatch = courseName.match(/^([A-Z]{2,4}\d{3,4})/i);
        if (codeMatch) {
          courseCode = codeMatch[1].toUpperCase();
        }
      }

      // Only add if we have essential data
      if (day && time && (courseCode || courseName)) {
        timetable.push({
          day,
          time,
          courseCode: courseCode || courseName, // Use courseName as fallback if no code
          courseName,
          room,
          instructor,
          schema: schema.toUpperCase(),
          rawRow: row
        });
      }
    }

  console.log(`Parsed ${timetable.length} timetable entries from sheet "${sheet.name}"`);
  return timetable;
}

/**
 * Parse timetable for the multi-row layout used in both Scheme A and Scheme B
 * This sheet has a complex multi-row layout with different time slot configurations
 * across different sections. The parser dynamically detects time slots from headers.
 *
 * @param {string} sheetName - Name of the sheet to parse (e.g., 'Scheme-A' or 'Scheme-B')
 * @param {string} schema - Schema identifier ('A' or 'B')
 */
async function parseTimetableSchemeB(sheetName = 'Scheme-B', schema = 'B') {
  if (!workbook) {
    throw new Error('Workbook not loaded. Call loadWorkbook() first.');
  }

  const sheet = workbook.getWorksheet(sheetName);
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" not found`);
  }

  const timetable = [];
  let currentDay = null;

  // Helper to parse day from text like "M O N  D A Y" or "T U E S D A Y"
  function parseDayFromText(text) {
    if (!text) return null;
    const normalized = String(text).replace(/\s+/g, '').toLowerCase();

    if (normalized.includes('monday') || normalized.startsWith('mon')) return 1;
    if (normalized.includes('tuesday') || normalized.startsWith('tue')) return 2;
    if (normalized.includes('wednesday') || normalized.startsWith('wed')) return 3;
    if (normalized.includes('thursday') || normalized.startsWith('thu')) return 4;
    if (normalized.includes('friday') || normalized.startsWith('fri')) return 5;
    if (normalized.includes('saturday') || normalized.startsWith('sat')) return 6;
    if (normalized.includes('sunday') || normalized.startsWith('sun')) return 7;

    return null;
  }

  // Helper to parse time range like "8.00 - 9.00" or "10.20 – 11.20" or "3.00 – 4.00"
  function parseTimeRange(label) {
    if (!label) return null;
    const str = String(label).replace(/[–—−]/g, '-').replace(/\[.*?\]/g, '').trim();

    // Match patterns like "8.00 - 9.00" or "10.20-11.20"
    const m = str.match(/(\d{1,2})[\.:]+(\d{2})\s*-\s*(\d{1,2})[\.:]+(\d{2})/);
    if (!m) return null;

    let sHour = parseInt(m[1], 10);
    const sMin = parseInt(m[2], 10);
    let eHour = parseInt(m[3], 10);
    const eMin = parseInt(m[4], 10);

    // Convert to 24-hour format
    // Hours 1-7 are PM (afternoon), hours 8-12 are AM/noon
    if (sHour >= 1 && sHour <= 7) {
      sHour += 12;
    }
    if (eHour >= 1 && eHour <= 7) {
      eHour += 12;
    }

    return {
      start: { hour: sHour, minute: sMin },
      end: { hour: eHour, minute: eMin }
    };
  }

  // Helper to extract clean course code
  function extractCourseCode(text) {
    if (!text) return '';
    const str = String(text).trim();

    // Skip invalid entries
    if (str === '' || str === '***' || str === '****' ||
        str.toLowerCase() === 'section' || str.toLowerCase() === 'room no') {
      return '';
    }

    // Remove time annotations like "[10.20]" or "[12.00-2.00]"
    const cleaned = str.replace(/\[.*?\]/g, '').trim();

    return cleaned.toUpperCase().replace(/\s+/g, ' ');
  }

  // Helper to check if a string is a valid room (not a course code)
  function isValidRoom(text) {
    if (!text || text === '' || text === '***' || text === '****') {
      return false;
    }

    const upper = text.toUpperCase();

    // Known course codes that should NOT be rooms
    const courseCodes = [
      'T&NM', 'PHY', 'EVS', 'SCLS', 'DE&LA',
      'PL(T) & PROGRAMMING LAB', 'PHY LAB', 'ED & GRAPHICS',
      'BCE-', 'BME-', 'BI-', 'BIOM-', 'EML-', 'SPH-', 'OT-', 'NANO-', 'SM-', 'MD-',
      'PHY.', 'PHY LAB'
    ];

    // If text matches or contains a course code, it's not a valid room
    if (courseCodes.some(code => upper.includes(code))) {
      return false;
    }

    // Valid rooms typically:
    // - Are short (less than 20 chars)
    // - Don't contain '&' (course codes often do)
    // - Match patterns like: B-201, C15-A-LAB-101, CAMPUS-3, 401, LT-201, etc.
    if (text.includes('&')) {
      return false;
    }

    return true;
  }

  // Track time slot configurations - detect them dynamically from headers
  const timeSlotConfigurations = [];

  sheet.eachRow((row, rowNumber) => {
    const A = row.getCell(1).value ? String(row.getCell(1).value).trim() : '';
    const B = row.getCell(2).value ? String(row.getCell(2).value).trim() : '';
    const C = row.getCell(3).value ? String(row.getCell(3).value).trim() : '';

    // Detect day changes from column A
    const dayFromA = parseDayFromText(A);
    if (dayFromA && dayFromA >= 1 && dayFromA <= 5) {
      currentDay = dayFromA;
    }

    // Detect header rows (B = "Section" for Scheme B, C = "Section" for Scheme A)
    const isSectionInB = B && B.toLowerCase() === 'section';
    const isSectionInC = C && C.toLowerCase() === 'section';
    const sectionColumn = isSectionInB ? 2 : (isSectionInC ? 3 : null);

    if (sectionColumn) {
      // This is a header row - detect time slot configuration
      const config = [];

      // Scan columns after section column for time headers
      for (let col = sectionColumn + 1; col <= 15; col++) {
        const headerCell = row.getCell(col);
        const headerValue = headerCell && headerCell.value ? String(headerCell.value).trim() : '';

        const timeRange = parseTimeRange(headerValue);
        if (timeRange) {
          config.push({
            col,
            time: timeRange,
            label: headerValue
          });
        } else if (headerValue.toLowerCase().includes('room')) {
          // This column contains room info
          config.push({
            col,
            type: 'room',
            label: headerValue
          });
        }
      }

      // If day is not set yet, this might be a global header (row 1)
      // Set day to 1 (Monday) as a default for the first header
      const headerDay = currentDay || 1;
      if (!currentDay) {
        currentDay = 1; // Initialize to Monday for global headers
      }

      timeSlotConfigurations.push({
        rowNumber,
        day: headerDay,
        config,
        sectionColumn  // Remember which column has sections
      });

      return; // Skip header row
    }

    // Find the most recent time slot configuration for this day
    const applicableConfig = [...timeSlotConfigurations]
      .reverse()
      .find(c => c.day === currentDay && c.rowNumber < rowNumber);

    if (!applicableConfig) {
      return; // No configuration found yet
    }

    // Get section from the correct column (B for Scheme B, C for Scheme A)
    const sectionCol = applicableConfig.sectionColumn || 2;
    const section = row.getCell(sectionCol).value ? String(row.getCell(sectionCol).value).trim() : '';

    // Skip if no valid day or no section
    if (!currentDay || !section || section.toLowerCase() === 'section' || section.toLowerCase().includes('day')) {
      return;
    }

    // Process each time slot in the configuration
    applicableConfig.config.forEach(slot => {
      if (slot.type === 'room') {
        return; // Skip room columns
      }

      const subjectCell = row.getCell(slot.col);
      const subject = subjectCell && subjectCell.value ? String(subjectCell.value).trim() : '';

      const courseCode = extractCourseCode(subject);
      if (!courseCode) {
        return; // Skip empty or invalid entries
      }

      // Try to find corresponding room
      let room = '';

      // Strategy 1: Check column to the left
      const leftCell = row.getCell(slot.col - 1);
      const leftValue = leftCell && leftCell.value ? String(leftCell.value).trim() : '';
      if (leftValue && !leftValue.toLowerCase().includes('day') && leftValue !== section) {
        // Check if it's a valid room (not a course code)
        if (isValidRoom(leftValue)) {
          room = leftValue;
        }
      }

      // Strategy 2: Check dedicated room columns
      if (!room) {
        const roomSlots = applicableConfig.config.filter(c => c.type === 'room');

        // First try rooms before the time slot
        for (const roomSlot of roomSlots) {
          if (roomSlot.col < slot.col) {
            const roomCell = row.getCell(roomSlot.col);
            const roomValue = roomCell && roomCell.value ? String(roomCell.value).trim() : '';
            if (isValidRoom(roomValue)) {
              room = roomValue;
              break;
            }
          }
        }

        // If no room found before, try rooms after the time slot (within 2 columns)
        if (!room) {
          for (const roomSlot of roomSlots) {
            if (roomSlot.col > slot.col && roomSlot.col <= slot.col + 2) {
              const roomCell = row.getCell(roomSlot.col);
              const roomValue = roomCell && roomCell.value ? String(roomCell.value).trim() : '';
              if (isValidRoom(roomValue)) {
                room = roomValue;
                break;
              }
            }
          }
        }
      }

      // Strategy 3: If still no room, check the column immediately after subject
      if (!room) {
        const rightCell = row.getCell(slot.col + 1);
        const rightValue = rightCell && rightCell.value ? String(rightCell.value).trim() : '';
        if (isValidRoom(rightValue)) {
          room = rightValue;
        }
      }

      timetable.push({
        day: currentDay,
        time: slot.time,
        courseCode: courseCode,
        courseName: subject.trim(),
        room: room || '',
        instructor: '',
        schema: schema.toUpperCase(),
        section: section,  // Add section field for Scheme B
        rawRow: [A, section, room, subject]
      });
    });
  });

  console.log(`Parsed ${timetable.length} timetable entries from sheet "${sheet.name}" (Scheme ${schema} layout)`);
  return timetable;
}

/**
 * Parse student enrollment data
 * Assumes format with: Student ID, Name, Email, Course Code, etc.
 */
async function parseStudentEnrollments(sheetName = null) {
  if (!workbook) {
    throw new Error('Workbook not loaded. Call loadWorkbook() first.');
  }

  // Try to find student sheet (common names)
  let sheet = null;
  const sheetNames = getSheetNames();
    
    const studentSheetNames = sheetNames.filter(name => 
      name.toLowerCase().includes('student') || 
      name.toLowerCase().includes('enrollment') ||
      name.toLowerCase().includes('register')
    );

  if (sheetName) {
    sheet = workbook.getWorksheet(sheetName);
  } else if (studentSheetNames.length > 0) {
    sheet = workbook.getWorksheet(studentSheetNames[0]);
  } else {
    // Try second sheet or last sheet
    sheet = workbook.worksheets[1] || workbook.worksheets[workbook.worksheets.length - 1];
  }

    if (!sheet) {
      console.warn('No student enrollment sheet found. Returning empty array.');
      return [];
    }

    const enrollments = [];
    const rows = [];
    
    sheet.eachRow((row, rowNumber) => {
      const rowData = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        rowData.push(cell.value);
      });
      rows.push({ rowNumber, data: rowData });
    });

    // Find header row
    let headerRowIndex = 0;
    let headers = [];
    
    for (let i = 0; i < Math.min(5, rows.length); i++) {
      const rowData = rows[i].data;
      const rowText = rowData.join(' ').toLowerCase();
      
      if (rowText.includes('student') || rowText.includes('email') || 
          rowText.includes('course') || rowText.includes('id')) {
        headerRowIndex = i;
        headers = rowData.map(h => h ? String(h).trim() : '');
        break;
      }
    }

    if (headers.length === 0) {
      headers = rows[0].data.map(h => h ? String(h).trim() : '');
    }

  // Find column indices
  const studentIdIndex = findColumnIndex(headers, ['student id', 'id', 'student number']);
  const nameIndex = findColumnIndex(headers, ['name', 'student name', 'full name']);
  const emailIndex = findColumnIndex(headers, ['email', 'email address', 'e-mail']);
  const courseCodeIndex = findColumnIndex(headers, ['course code', 'code', 'course id', 'subject code']);

    // Parse data rows
    for (let i = headerRowIndex + 1; i < rows.length; i++) {
      const row = rows[i].data;
      
      if (row.every(cell => !cell || String(cell).trim() === '')) {
        continue;
      }

      const studentId = studentIdIndex >= 0 ? String(row[studentIdIndex] || '').trim() : '';
      const name = nameIndex >= 0 ? String(row[nameIndex] || '').trim() : '';
      const email = emailIndex >= 0 ? String(row[emailIndex] || '').trim() : '';
      const courseCode = courseCodeIndex >= 0 ? String(row[courseCodeIndex] || '').trim() : '';

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const isValidEmail = email && emailRegex.test(email);

      if ((studentId || name) && isValidEmail && courseCode) {
        enrollments.push({
          studentId,
          name,
          email,
          courseCode: courseCode.toUpperCase().trim()
        });
      }
    }

  console.log(`Parsed ${enrollments.length} student enrollments from sheet "${sheet.name}"`);
  return enrollments;
}

/**
 * Helper: Find column index by searching for keywords
 */
function findColumnIndex(headers, keywords) {
  for (let i = 0; i < headers.length; i++) {
    const header = headers[i].toLowerCase();
    if (keywords.some(keyword => header.includes(keyword.toLowerCase()))) {
      return i;
    }
  }
  return -1;
}

/**
 * Parse day from cell value
 */
function parseDay(value) {
    if (!value) return null;
    
    const dayStr = String(value).toLowerCase().trim();
    const days = {
      'monday': 1, 'mon': 1, 'm': 1,
      'tuesday': 2, 'tue': 2, 't': 2,
      'wednesday': 3, 'wed': 3, 'w': 3,
      'thursday': 4, 'thu': 4, 'th': 4,
      'friday': 5, 'fri': 5, 'f': 5,
      'saturday': 6, 'sat': 6, 's': 6,
      'sunday': 7, 'sun': 7, 'su': 7
    };

    for (const [key, dayNum] of Object.entries(days)) {
      if (dayStr.includes(key)) {
        return dayNum;
      }
    }

    // Try to parse as number
    const num = parseInt(dayStr);
    if (num >= 1 && num <= 7) {
      return num;
    }

  return null;
}

/**
 * Parse time from cell value
 * Supports formats: "09:00-10:30", "9:00 AM", "09:00", etc.
 */
function parseTime(value) {
    if (!value) return null;

    const timeStr = String(value).trim();
    
    // Try to extract time range (e.g., "09:00-10:30")
    const rangeMatch = timeStr.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/i);
    if (rangeMatch) {
      return {
        start: {
          hour: parseInt(rangeMatch[1]),
          minute: parseInt(rangeMatch[2])
        },
        end: {
          hour: parseInt(rangeMatch[3]),
          minute: parseInt(rangeMatch[4])
        }
      };
    }

    // Try single time format
    const singleMatch = timeStr.match(/(\d{1,2}):(\d{2})/);
    if (singleMatch) {
      const hour = parseInt(singleMatch[1]);
      const minute = parseInt(singleMatch[2]);
      
      // Check for AM/PM
      const isPM = /pm/i.test(timeStr) && hour < 12;
      const isAM = /am/i.test(timeStr);
      
      return {
        start: {
          hour: isPM ? hour + 12 : (isAM && hour === 12 ? 0 : hour),
          minute
        },
        end: null
      };
    }

  return null;
}

module.exports = {
  loadWorkbook,
  getSheetNames,
  parseTimetable,
  parseStudentEnrollments,
  parseTimetableSchemeB
};
