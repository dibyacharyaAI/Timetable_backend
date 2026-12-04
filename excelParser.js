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

  // Helper to parse time range like "8.00 - 9.00" or "9.0 - 10.00" or "10.20 – 11.20" or "3.00 – 4.00"
  // Also handles formats with annotations like "12.30 - 1.30 /Elective" or "12.30 - 1.30 [Elective Sections]"
  function parseTimeRange(label) {
    if (!label) return null;
    
    // Convert to string and handle different dash types
    let str = String(label);
    
    // Handle object values that might be passed
    if (str === '[object Object]') {
      return null;
    }
    
    // Replace various dash types with standard dash
    str = str.replace(/[–—−]/g, '-');
    
    // Remove bracket annotations like "[Elective Sections]" or "[10.20]" but preserve the time part
    str = str.replace(/\[.*?\]/g, '');
    
    // Remove common annotations after time like "/Elective", "/Elective Sections", etc.
    // But only remove them if they come after the time pattern
    str = str.replace(/\s*\/\s*[Ee]lective(\s+[Ss]ections?)?/g, '');
    
    str = str.trim();

    // Match patterns like "8.00 - 9.00" or "9.0 - 10.00" or "10.20-11.20"
    // Updated regex to handle both "9.0" (1-2 digits) and "9.00" (2 digits) formats
    // The regex now allows 1-2 digits for minutes to catch "9.0" format
    const m = str.match(/(\d{1,2})[\.:]+(\d{1,2})\s*-\s*(\d{1,2})[\.:]+(\d{1,2})/);
    if (!m) return null;

    let sHour = parseInt(m[1], 10);
    // Parse minutes: if single digit like "9.0", pad to "00", otherwise use as-is
    let sMin = parseInt(m[2].padEnd(2, '0'), 10);
    let eHour = parseInt(m[3], 10);
    let eMin = parseInt(m[4].padEnd(2, '0'), 10);

    // Ensure minutes are in valid range (0-59)
    if (sMin > 59) sMin = 0;
    if (eMin > 59) eMin = 0;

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
    
    // Handle object values
    let str = String(text);
    if (str === '[object Object]') {
      return '';
    }
    
    str = str.trim();

    // Skip invalid entries
    if (str === '' || str === '***' || str === '****' ||
        str.toLowerCase() === 'section' || str.toLowerCase() === 'room no') {
      return '';
    }

    // Remove time annotations like "[10.20]" or "[12.00-2.00]" or "[Elective Sections]"
    let cleaned = str.replace(/\[.*?\]/g, '');
    
    // Remove elective annotations like "/Elective" or "/Elective Sections"
    cleaned = cleaned.replace(/\s*\/\s*[Ee]lective(\s+[Ss]ections?)?/g, '');
    
    // Remove standalone time patterns that might be in the cell (e.g., "12.30 - 1.30")
    // This helps if a cell has both course code and time
    cleaned = cleaned.replace(/\d{1,2}[\.:]\d{1,2}\s*-\s*\d{1,2}[\.:]\d{1,2}/g, '').trim();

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
        let headerValue = '';
        
        // Handle different cell value types (string, number, object, etc.)
        if (headerCell && headerCell.value !== null && headerCell.value !== undefined) {
          if (typeof headerCell.value === 'object') {
            // If it's an object, try to get text representation
            // ExcelJS sometimes stores rich text or formulas as objects
            if (headerCell.text) {
              headerValue = String(headerCell.text).trim();
            } else if (headerCell.value.toString && headerCell.value.toString() !== '[object Object]') {
              headerValue = String(headerCell.value).trim();
            } else {
              // Skip object values that can't be converted
              continue;
            }
          } else {
            headerValue = String(headerCell.value).trim();
          }
        }

        // Skip empty values
        if (!headerValue) {
          continue;
        }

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

    // Track processed cells to avoid duplicates from merged cells
    const processedCells = new Set();

    // Process each time slot in the configuration
    applicableConfig.config.forEach(slot => {
      if (slot.type === 'room') {
        return; // Skip room columns
      }

      const subjectCell = row.getCell(slot.col);
      
      // Handle different cell value types (string, number, object, etc.)
      let subjectValue = '';
      if (subjectCell && subjectCell.value !== null && subjectCell.value !== undefined) {
        if (typeof subjectCell.value === 'object') {
          // If it's an object, try to get text representation
          if (subjectCell.text) {
            subjectValue = String(subjectCell.text).trim();
          } else if (subjectCell.value.toString && subjectCell.value.toString() !== '[object Object]') {
            subjectValue = String(subjectCell.value).trim();
          }
          // If we can't convert, subjectValue remains empty string
        } else {
          subjectValue = String(subjectCell.value).trim();
        }
      }
      
      // Check if this cell is part of a merged cell
      let mergedRange = null;
      let isMergedCell = false;
      let masterCell = subjectCell;
      
      // ExcelJS stores merged ranges in sheet.model.merges (0-based indexing)
      // Check if this cell is in a merged range
      try {
        if (sheet.model && sheet.model.merges && Array.isArray(sheet.model.merges)) {
          for (const merge of sheet.model.merges) {
            // Skip if merge object doesn't have the expected structure
            if (!merge || !merge.start || !merge.end) {
              continue;
            }
            
            // ExcelJS merge ranges are 0-based: {start: {row: 0, col: 0}, end: {row: 0, col: 2}}
            // But getCell uses 1-based: row 1 = index 0, col 1 = index 0
            const mergeStartRow = (merge.start.row || 0) + 1; // Convert to 1-based
            const mergeEndRow = (merge.end.row || 0) + 1;
            const mergeStartCol = (merge.start.col || 0) + 1; // Convert to 1-based
            const mergeEndCol = (merge.end.col || 0) + 1;
            
            // Check if current cell is within this merged range
            if (row.number >= mergeStartRow && row.number <= mergeEndRow &&
                slot.col >= mergeStartCol && slot.col <= mergeEndCol) {
              mergedRange = {
                startCol: mergeStartCol,
                endCol: mergeEndCol,
                startRow: mergeStartRow,
                endRow: mergeEndRow
              };
              // The master cell is always the top-left cell of the merge
              masterCell = sheet.getRow(mergeStartRow).getCell(mergeStartCol);
              isMergedCell = true;
              break;
            }
          }
        }
      } catch (e) {
        // If merged cell detection fails, continue with normal processing
        // This is a fallback for cases where the API might not work as expected
        // console.warn('Merged cell detection failed:', e.message);
      }

      // Skip if this is not the master cell of a merged range (to avoid duplicates)
      if (isMergedCell && mergedRange) {
        const cellKey = `${row.number}-${mergedRange.startCol}`;
        if (processedCells.has(cellKey)) {
          return; // Already processed this merged cell
        }
        processedCells.add(cellKey);
        
        // Get value from master cell for merged cells
        if (masterCell && masterCell.value !== null && masterCell.value !== undefined) {
          if (typeof masterCell.value === 'object') {
            if (masterCell.text) {
              subjectValue = String(masterCell.text).trim();
            } else if (masterCell.value.toString && masterCell.value.toString() !== '[object Object]') {
              subjectValue = String(masterCell.value).trim();
            }
          } else {
            subjectValue = String(masterCell.value).trim();
          }
        }
      } else {
        // For non-merged cells, check if we've already processed this cell
        const cellKey = `${row.number}-${slot.col}`;
        if (processedCells.has(cellKey)) {
          return;
        }
        processedCells.add(cellKey);
      }

      // Use the subjectValue we extracted earlier (handles both merged and non-merged cells)
      const subject = subjectValue;

      const courseCode = extractCourseCode(subject);
      if (!courseCode) {
        return; // Skip empty or invalid entries
      }

      // If this is a merged cell spanning multiple time slots, create entries for each slot
      let timeSlotsToProcess = [slot];
      
      if (isMergedCell && mergedRange) {
        // Find all time slots that this merged cell spans
        timeSlotsToProcess = applicableConfig.config.filter(s => 
          s.type !== 'room' && 
          s.col >= mergedRange.startCol && 
          s.col <= mergedRange.endCol
        );
      }

      // Try to find corresponding room (only need to do this once per merged cell)
      let room = '';

      // Strategy 1: Check column to the left of the first time slot
      const firstSlotCol = timeSlotsToProcess[0].col;
      const leftCell = row.getCell(firstSlotCol - 1);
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

        // First try rooms before the first time slot
        for (const roomSlot of roomSlots) {
          if (roomSlot.col < firstSlotCol) {
            const roomCell = row.getCell(roomSlot.col);
            const roomValue = roomCell && roomCell.value ? String(roomCell.value).trim() : '';
            if (isValidRoom(roomValue)) {
              room = roomValue;
              break;
            }
          }
        }

        // If no room found before, try rooms after the last time slot (within 2 columns)
        if (!room) {
          const lastSlotCol = timeSlotsToProcess[timeSlotsToProcess.length - 1].col;
          for (const roomSlot of roomSlots) {
            if (roomSlot.col > lastSlotCol && roomSlot.col <= lastSlotCol + 2) {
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

      // Strategy 3: If still no room, check the column immediately after the last subject cell
      if (!room) {
        const lastSlotCol = timeSlotsToProcess[timeSlotsToProcess.length - 1].col;
        const rightCell = row.getCell(lastSlotCol + 1);
        const rightValue = rightCell && rightCell.value ? String(rightCell.value).trim() : '';
        if (isValidRoom(rightValue)) {
          room = rightValue;
        }
      }

      // Create entries for each time slot that this class spans
      timeSlotsToProcess.forEach(timeSlot => {
        timetable.push({
          day: currentDay,
          time: timeSlot.time,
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
  const sectionIndex = findColumnIndex(headers, ['section']);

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
      const section = sectionIndex >= 0 ? String(row[sectionIndex] || '').trim().toUpperCase() : '';

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const isValidEmail = email && emailRegex.test(email);

      if ((studentId || name) && isValidEmail && courseCode) {
        enrollments.push({
          studentId,
          name,
          email,
          courseCode: courseCode.toUpperCase().trim(),
          section: section || null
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
      'tuesday': 2, 'tues': 2, 'tue': 2, 'tu': 2,
      'wednesday': 3, 'wed': 3, 'w': 3,
      'thursday': 4, 'thurs': 4, 'thur': 4, 'thu': 4, 'th': 4,
      'friday': 5, 'fri': 5, 'f': 5,
      'saturday': 6, 'sat': 6, 'sa': 6,
      'sunday': 7, 'sun': 7, 'su': 7
    };

    // Exact abbreviations first (e.g. "T" alone is ambiguous, so it is not accepted)
    if (days[dayStr] !== undefined) {
      return days[dayStr];
    }

    // Then match the leading word, longest keys first so "th" wins over "t" etc.
    const firstWord = (dayStr.match(/^[a-z]+/) || [''])[0];
    const keys = Object.keys(days).filter(k => k.length >= 2).sort((a, b) => b.length - a.length);
    for (const key of keys) {
      if (firstWord.startsWith(key)) {
        return days[key];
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
