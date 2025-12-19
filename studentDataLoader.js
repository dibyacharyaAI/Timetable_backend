const fs = require('fs');
const path = require('path');

/**
 * Student Data Loader
 * Loads student enrollment data from JSON file or Excel
 */
class StudentDataLoader {
  /**
   * Load dummy student data from JSON file
   * @param {string} filePath - Path to the JSON file (default: dummyStudentData.json)
   * @returns {Array} Array of student enrollment objects
   */
  static loadDummyData(filePath = null) {
    try {
      const jsonPath = filePath || path.join(__dirname, 'dummyStudentData.json');
      
      if (!fs.existsSync(jsonPath)) {
        console.warn(`Dummy student data file not found at: ${jsonPath}`);
        return [];
      }

      const fileContent = fs.readFileSync(jsonPath, 'utf8');
      const students = JSON.parse(fileContent);

      // Validate data structure
      const validStudents = students.filter(student => {
        return student.email && 
               student.courseCode && 
               (student.name || student.studentId);
      });

      console.log(`Loaded ${validStudents.length} dummy student records from ${path.basename(jsonPath)}`);
      return validStudents;
    } catch (error) {
      console.error('Error loading dummy student data:', error.message);
      return [];
    }
  }

  /**
   * Merge student data from multiple sources
   * @param {Array} excelStudents - Students from Excel file
   * @param {Array} dummyStudents - Students from dummy data file
   * @returns {Array} Merged and deduplicated student array
   */
  static mergeStudentData(excelStudents = [], dummyStudents = []) {
    const studentMap = new Map();

    // First, add Excel students (they take priority)
    excelStudents.forEach(student => {
      const key = `${student.email}-${student.courseCode}`.toLowerCase();
      if (!studentMap.has(key)) {
        studentMap.set(key, student);
      }
    });

    // Then, add dummy students (only if not already present)
    dummyStudents.forEach(student => {
      const key = `${student.email}-${student.courseCode}`.toLowerCase();
      if (!studentMap.has(key)) {
        studentMap.set(key, student);
      }
    });

    const merged = Array.from(studentMap.values());
    console.log(`Merged student data: ${merged.length} total enrollments (${excelStudents.length} from Excel, ${dummyStudents.length} from dummy data)`);
    return merged;
  }
}

module.exports = StudentDataLoader;

