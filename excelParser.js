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
 * Parse timetable for the specific layout used in "Scheme B"
 * This sheet contains all days, with columns:
 * A: Day (header only)
 * B: Section
 * C: Room No (8.00–10.00)
 * D: 8.00–10.00
 * E: Room No (10.20–11.20)
 * F: 10.20–11.20
 * G: 12.30–1.30
 * H: Room No (12.30–1.30)
 * I: 2.00–3.00 (Elective)
 * J: 3.20–4.20
 * K: 4.20–5.20
 *
 * We convert this matrix to one entry per class with:
 * - day (1–7, based on block order)
 * - time (parsed from header text)
 * - courseCode/courseName from the cell
 * - room from the appropriate room column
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

  // Helper to parse time range like "8.00 - 10.00" or "10.20 – 11.20" or "2.00 - 3.00" (PM)
  function parseTimeRange(label) {
    if (!label) return null;
    const str = String(label).replace(/[–—]/g, '-');
    const m = str.match(/(\d{1,2})\.?(\d{2})?\s*-\s*(\d{1,2})\.?(\d{2})?/);
    if (!m) return null;
    let sHour = parseInt(m[1], 10);
    const sMin = m[2] ? parseInt(m[2], 10) : 0;
    let eHour = parseInt(m[3], 10);
    const eMin = m[4] ? parseInt(m[4], 10) : 0;
    
    // Convert to 24-hour format
    // Timetable format typically uses:
    // - Morning: 8.00, 10.20, 11.20, 12.30 (8:00 AM, 10:20 AM, 11:20 AM, 12:30 PM)
    // - Afternoon: 2.00, 3.20, 4.20 (2:00 PM, 3:20 PM, 4:20 PM)
    // 
    // Heuristic: If hour is 1-7, it's likely PM (afternoon)
    // Exception: hour 12 stays as 12 (noon)
    // Hours 8-11 stay as is (morning)
    
    // Convert start hour
    if (sHour >= 1 && sHour <= 7) {
      sHour += 12; // Convert to 24-hour (2.00 → 14:00, 1.30 → 13:30)
    }
    // hour 12 stays as 12 (12:30 PM)
    // hours 8-11 stay as is (8:00 AM, 10:20 AM, 11:20 AM)
    
    // Convert end hour
    if (eHour >= 1 && eHour <= 7) {
      eHour += 12; // Convert to 24-hour (3.00 → 15:00, 1.30 → 13:30)
    }
    
    return {
      start: { hour: sHour, minute: sMin },
      end: { hour: eHour, minute: eMin }
    };
  }

  // Time slots and their corresponding subject/room columns
  // Adjust these if your columns change
  const SLOT_CONFIG = [
    { subjectCol: 4, roomCol: 3 }, // 8.00–10.00
    { subjectCol: 6, roomCol: 5 }, // 10.20–11.20
    { subjectCol: 7, roomCol: 8 }, // 12.30–1.30 (room often in H)
    { subjectCol: 9, roomCol: null }, // 2.00–3.00 (no explicit room column)
    { subjectCol: 10, roomCol: null }, // 3.20–4.20
    { subjectCol: 11, roomCol: null }  // 4.20–5.20
  ];

  let currentDay = 1; // Start at Monday; increment when we hit new "Day/Section" block
  let headerRow = null;
  let slotMeta = null;

  sheet.eachRow((row, rowNumber) => {
    const B = row.getCell(2).value && String(row.getCell(2).value).trim();
    const A = row.getCell(1).value && String(row.getCell(1).value).trim();

    // Detect header row for a block (B = "Section")
    if (B && B.toLowerCase() === 'section') {
      headerRow = row;
      slotMeta = SLOT_CONFIG.map(cfg => {
        const headerCell = headerRow.getCell(cfg.subjectCol);
        const label = headerCell && headerCell.value ? String(headerCell.value).trim() : '';
        return {
          subjectCol: cfg.subjectCol,
          roomCol: cfg.roomCol,
          time: parseTimeRange(label)
        };
      });

      // When we encounter a new header after having processed one, treat it as next day
      if (rowNumber > 1) {
        currentDay += 1;
        // Limit to weekdays only (Monday-Friday, 1-5), don't allow Saturday/Sunday
        if (currentDay > 5) {
          currentDay = 5; // Cap at Friday
          console.warn(`Warning: Day counter exceeded 5 (Friday). Capping at Friday. Row: ${rowNumber}`);
        }
      }
      return;
    }

    // Skip until we have a header row and slot metadata
    if (!headerRow || !slotMeta) {
      return;
    }

    // Stop at completely empty rows
    const isEmpty = row.values.every(v => v === null || String(v).trim() === '');
    if (isEmpty) {
      return;
    }

    // A crude guard: if column B doesn't look like a section (e.g., "A1"), skip
    const section = B;
    if (!section || section.toLowerCase() === 'section') {
      return;
    }

    // For each time slot column, if there is text, create an entry
    for (const slot of slotMeta) {
      const subjectCell = row.getCell(slot.subjectCol);
      const subject = subjectCell && subjectCell.value ? String(subjectCell.value).trim() : '';
      if (!subject) continue;

      const room =
        slot.roomCol
          ? (row.getCell(slot.roomCol).value ? String(row.getCell(slot.roomCol).value).trim() : '')
          : '';

      const time = slot.time;
      if (!time || !time.start) continue;

      timetable.push({
        day: currentDay,
        time,
        courseCode: subject.toUpperCase(),
        courseName: subject,
        room,
        instructor: '',
        schema: schema.toUpperCase(),
        rawRow: [A, section, room, subject]
      });
    }
  });

  console.log(`Parsed ${timetable.length} timetable entries from sheet "${sheet.name}" (Scheme B layout)`);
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
