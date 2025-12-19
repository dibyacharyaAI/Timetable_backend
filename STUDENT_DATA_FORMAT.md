# Student Enrollment Data Format Guide

## Recommended Format for 1000+ Students with Multiple Course Enrollments

For optimal performance and smooth parsing, use the **one-row-per-enrollment** format (normalized structure).

## ✅ Recommended Format: One Row Per Enrollment

Each row represents **one student enrolled in one course**. If a student is enrolled in 3 courses, they will have 3 rows.

### Excel Sheet Structure

| Student ID | Name | Email | Course Code |
|------------|------|-------|-------------|
| STU001 | Ahmed Ali | ahmed.ali@example.com | CS101 |
| STU001 | Ahmed Ali | ahmed.ali@example.com | MATH201 |
| STU001 | Ahmed Ali | ahmed.ali@example.com | PHY301 |
| STU002 | Fatima Khan | fatima.khan@example.com | CS101 |
| STU002 | Fatima Khan | fatima.khan@example.com | ENG101 |
| STU003 | Muhammad Hassan | muhammad.hassan@example.com | MATH201 |

### Why This Format?

✅ **Efficient Querying**: Easy to find all students for a specific course  
✅ **Scalable**: Handles any number of enrollments per student  
✅ **Simple Parsing**: Current parser is optimized for this format  
✅ **No Data Duplication**: Each enrollment is a separate record  
✅ **Fast Matching**: Direct course code matching without complex parsing  

### Column Headers (Flexible Naming)

The parser automatically detects these column names (case-insensitive):

**Student ID Column:**
- `Student ID`
- `ID`
- `Student Number`
- `Student ID Number`

**Name Column:**
- `Name`
- `Student Name`
- `Full Name`
- `Student Full Name`

**Email Column:**
- `Email`
- `Email Address`
- `E-mail`
- `E-Mail Address`

**Course Code Column:**
- `Course Code`
- `Code`
- `Course ID`
- `Subject Code`
- `Course`

### Example: Student with 5 Enrollments

```
Student ID | Name          | Email                    | Course Code
-----------|---------------|--------------------------|------------
STU100     | John Smith    | john.smith@example.com   | CS101
STU100     | John Smith    | john.smith@example.com   | MATH201
STU100     | John Smith    | john.smith@example.com   | PHY301
STU100     | John Smith    | john.smith@example.com   | ENG101
STU100     | John Smith    | john.smith@example.com   | CS201
```

## ❌ NOT Recommended: One Row Per Student

**Avoid this format** (one row with multiple course columns):

| Student ID | Name | Email | Course 1 | Course 2 | Course 3 | Course 4 | Course 5 |
|------------|------|-------|----------|----------|----------|----------|----------|
| STU001 | Ahmed Ali | ahmed@example.com | CS101 | MATH201 | PHY301 | ENG101 | CS201 |

**Why this is problematic:**
- ❌ Variable number of courses per student
- ❌ Complex parsing required
- ❌ Inefficient querying
- ❌ Hard to maintain and update
- ❌ Not supported by current parser

## Performance Considerations for 1000+ Students

### Estimated Data Size

- **1000 students** × **average 4 courses** = **~4000 rows**
- Excel can easily handle this (Excel supports up to 1,048,576 rows)
- Parsing time: ~1-3 seconds for 4000 enrollments

### Optimization Tips

1. **Keep data in a separate sheet** named:
   - `Students`
   - `Enrollments`
   - `Student Enrollments`
   - `Registration`

2. **Place header in row 1** (or row 2 if you have a title row)

3. **Remove empty rows** between data

4. **Ensure consistent formatting**:
   - Course codes should match exactly with timetable (case-insensitive)
   - Email addresses must be valid format
   - No extra spaces in cells

5. **Use consistent course codes**:
   - `CS101` ✅
   - `cs101` ✅ (will be converted to uppercase)
   - `CS 101` ❌ (spaces may cause issues)
   - `CS-101` ✅ (if used consistently)

## Sample Data Template

Here's a template you can copy into Excel:

```
Student ID | Name              | Email                      | Course Code
-----------|-------------------|----------------------------|------------
STU001     | Ahmed Ali         | ahmed.ali@example.com      | CS101
STU001     | Ahmed Ali         | ahmed.ali@example.com      | MATH201
STU002     | Fatima Khan       | fatima.khan@example.com    | CS101
STU002     | Fatima Khan       | fatima.khan@example.com    | PHY301
STU003     | Muhammad Hassan   | muhammad.hassan@example.com| MATH201
```

## Sheet Organization

### Option 1: Separate Sheets (Recommended)

**Sheet 1: "Timetable"** or **"Schedule"**
- Contains class schedule information

**Sheet 2: "Students"** or **"Enrollments"**
- Contains student enrollment data

### Option 2: Single Sheet

If using a single sheet, the parser will:
1. Try to find a sheet with "student", "enrollment", or "register" in the name
2. If not found, use the second sheet (assuming first is timetable)

## Data Validation Checklist

Before importing your Excel file, ensure:

- [ ] Each student has a unique email address (or same email for same student)
- [ ] All course codes match exactly with timetable course codes
- [ ] Email addresses are in valid format (e.g., `name@domain.com`)
- [ ] No empty rows in the middle of data
- [ ] Headers are in the first or second row
- [ ] Student ID and Name are consistent for the same student
- [ ] Course codes don't have extra spaces

## Example: Complete Excel Structure

### Sheet 1: "Timetable"
```
Day      | Time        | Course Code | Course Name          | Room  | Instructor
---------|-------------|-------------|----------------------|-------|------------
Monday   | 09:00-10:30 | CS101       | Intro to CS         | R101  | Dr. Smith
Tuesday  | 14:00-15:30 | MATH201     | Calculus            | R205  | Prof. Jones
```

### Sheet 2: "Students" or "Enrollments"
```
Student ID | Name          | Email                    | Course Code
-----------|---------------|--------------------------|------------
STU001     | Ahmed Ali     | ahmed.ali@example.com    | CS101
STU001     | Ahmed Ali     | ahmed.ali@example.com    | MATH201
STU002     | Fatima Khan   | fatima.khan@example.com  | CS101
```

## Troubleshooting

### Issue: Students not receiving notifications

**Check:**
1. Course codes in enrollment sheet match timetable exactly
2. Email addresses are valid
3. Student data is in the correct sheet
4. Headers are recognized (check console output)

### Issue: Slow parsing

**Solutions:**
1. Remove empty rows
2. Keep data in a separate sheet
3. Ensure Excel file is not open in another program
4. Close unnecessary applications

### Issue: Duplicate enrollments

The system automatically deduplicates based on `email + courseCode` combination. If you see duplicates, check:
- Same email with different course codes = OK (different enrollments)
- Same email + same course code = Will be deduplicated automatically

## Quick Start Template

Copy this into a new Excel sheet:

```
Student ID	Name	Email	Course Code
STU001	John Doe	john.doe@example.com	CS101
STU001	John Doe	john.doe@example.com	MATH201
STU002	Jane Smith	jane.smith@example.com	CS101
STU002	Jane Smith	jane.smith@example.com	PHY301
```

Save as `.xlsx` format and you're ready to go!

