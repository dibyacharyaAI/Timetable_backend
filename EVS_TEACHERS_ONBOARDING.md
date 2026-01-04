# EVS Teachers Onboarding - Complete

## ✅ Onboarding Summary

**Date:** Completed  
**Course:** EVS (Environmental Studies)  
**Schema:** B (Scheme B)  
**Total Teachers:** 17 unique teachers  
**Total Sections:** 31 sections (some teachers teach multiple sections)

---

## Teachers Onboarded

1. **Dr. Anita Pati** (anitapatifch@kiit.ac.in) - ID: 103852
   - Sections: B1, B4

2. **Dr. T. K. Bastia** (tapan.bastiafch@kiit.ac.in) - ID: 102001
   - Section: B2

3. **Dr. Rojalin Sahu** (rsahufch@kiit.ac.in) - ID: 102587
   - Section: B3

4. **Dr. Jatin Kumar Sinha** (jatin.sinhafch@kiit.ac.in) - ID: 105330
   - Sections: B5, B8

5. **Dr. Dibakar Behera** (dibakar.beherafch@kiit.ac.in) - ID: 101676
   - Section: B6

6. **Dr. Jyoti Prakash Maity** (jyotiprakash.maityfch@kiit.ac.in) - ID: 106087
   - Sections: B7, B12, B15, B16

7. **Dr. Jasaswini Tripathy** (jtripathyfch@kiit.ac.in) - ID: 103513
   - Sections: B9, B10

8. **Dr. Sourav Ghoshal** (sourav.ghoshalfch@kiit.ac.in) - ID: 107948
   - Sections: B11, B19

9. **Dr. T. R. Sahoo** (trsahoofch@kiit.ac.in) - ID: 102637
   - Section: B13

10. **Dr. Basudeb Dutta** (basudeb.duttafch@kiit.ac.in) - ID: 107960
    - Sections: B14, B31

11. **Dr.R Samantray** (raghabendra.samantarayfch@kiit.ac.in) - ID: 104000
    - Section: B17

12. **Dr. Alok Kumar Panda** (alok.pandafch@kiit.ac.in) - ID: 105472
    - Sections: B18, B20

13. **Dr. Sanjoy Ku. Maji** (sanjoy.majifch@kiit.ac.in) - ID: 104249
    - Sections: B21, B22

14. **Dr. Sohini Sarkar** (sohini.sarkarfch@kiit.ac.in) - ID: 104678
    - Sections: B23, B24

15. **Dr. Nibedita Das** (nibedita.dasfch@kiit.ac.in) - ID: 106326
    - Sections: B25, B26

16. **Dr. Subhangi Devadarshini Sahoo** (subhangi.sahoofch@kiit.ac.in) - ID: 107170
    - Sections: B27, B28

17. **Dr. Venkateswara Rao Mundlapati** (venkateswara.mundlapatifch@kiit.ac.in) - ID: 107443
    - Sections: B29, B30

---

## What Was Done

### 1. Teacher Accounts Created
- ✅ 17 new teacher accounts created
- ✅ All teachers have default password: `teacher123`
- ✅ Employee IDs stored as studentId
- ✅ All accounts set to active

### 2. Course Assignments
- ✅ All teachers assigned to **EVS** course
- ✅ All assignments set to **Schema B**
- ✅ Semester: **SPRING-2026**
- ✅ All assignments marked as active

### 3. Cleanup
- ✅ Removed all previous teacher assignments (21 removed)
- ✅ Only EVS (Schema B) assignments remain

---

## Teacher Login Credentials

**Default Password for all teachers:** `teacher123`

**Teachers should:**
1. Login with their email and default password
2. Change their password after first login (recommended)

**Example Login:**
- Email: `anitapatifch@kiit.ac.in`
- Password: `teacher123`

---

## Verification

### Check Teacher Assignments
```bash
GET /api/teachers
Authorization: Bearer <admin-token>
```

### Check Specific Teacher
```bash
GET /api/teachers/availability/:teacherId
Authorization: Bearer <admin-token>
```

### Check Teacher's Timetable
```bash
GET /api/teachers/my-timetable?schema=B
Authorization: Bearer <teacher-token>
```

---

## Next Steps

1. ✅ **Teachers Onboarded** - All 17 teachers are in the system
2. ✅ **EVS Assignments Created** - All teachers assigned to EVS (Schema B)
3. ⏭️ **Upload Timetable** - Upload timetable Excel with EVS course entries
4. ⏭️ **Verify Timetable** - Ensure EVS classes are in the timetable
5. ⏭️ **Test Teacher Access** - Teachers can login and see their timetable

---

## Important Notes

### Course Code Matching
- **Course Code in Timetable:** Must be `EVS` (uppercase)
- **Schema in Timetable:** Must be `B` (for Scheme B)
- **Teacher Assignment:** Already set to `EVS` with Schema `B`

### Multiple Sections
Some teachers teach multiple sections (e.g., Dr. Jyoti Prakash Maity teaches B7, B12, B15, B16). This is normal - they will see all their EVS classes in their timetable.

### Default Password
All teachers have the default password `teacher123`. They should change it after first login for security.

---

## Script Used

**Script:** `scripts/onboardEVSTeachers.js`

**Usage:**
```bash
# Onboard teachers and remove other assignments
node scripts/onboardEVSTeachers.js --remove-others

# Onboard teachers without removing others
node scripts/onboardEVSTeachers.js
```

---

## Summary

✅ **17 teachers** successfully onboarded  
✅ **All assigned to EVS** (Schema B)  
✅ **Previous assignments removed**  
✅ **Ready for timetable upload**

The system is now ready. Once you upload the timetable with EVS course entries (Schema B), all these teachers will be able to see their scheduled classes.

