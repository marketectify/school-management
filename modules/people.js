import { col } from './dsl.js';
const G = 'People & Admission';
export default {
  extend: {
    todos: 'sharedBy|Given by|text?', notes: 'sharedBy|Shared by|text?', files: 'sharedBy|Shared by|text?',
    students: 'roll|Roll number|text?; dob|Date of birth|date?; blood|Blood group|A+,A-,B+,B-,AB+,AB-,O+,O-?; religion|Religion|text?; house|House|text?; category|Category|text?; father|Father name|text?; mother|Mother name|text?; email|Email|email?; address|Address|textarea?; previousSchool|Previous school|text?; health|Allergies & medical notes|textarea?; photo|Photo|image?; machine|Number on the attendance machine|text?',
    teachers: 'gender|Gender|Male,Female,Other?; qualification|Qualification|text?; experience|Experience|text?; joined|Joining date|date?; dob|Date of birth|date?; contract|Contract|Permanent,Contract,Visiting?; shift|Shift|Morning,Evening,Full day?; address|Address|textarea?; status|Status|Active,On leave,Inactive?; photo|Photo|image?; salaryId|Salary structure|>salaryStructures?; bank|Bank and account|text?; routeId|School transport|>transport?; machine|Number on the attendance machine|text?',
    staff: 'email|Email|email?; gender|Gender|Male,Female,Other?; joined|Joining date|date?; contract|Contract|Permanent,Contract,Part time?; shift|Shift|Morning,Evening,Night,Full day?; address|Address|textarea?; status|Status|Active,On leave,Inactive?; photo|Photo|image?; salaryId|Salary structure|>salaryStructures?; bank|Bank and account|text?; routeId|School transport|>transport?; machine|Number on the attendance machine|text?',
    guardians: 'email|Email|email?; occupation|Occupation|text?; address|Address|textarea?; emergency|Emergency contact|Yes,No?; status|Status|Active,Inactive?',
    departments: 'head|Head of department|>teachers?; status|Status|Active,Inactive?',
    designations: 'status|Status|Active,Inactive?',
    admissions: 'phone|Contact number|text?; email|Email|email?; dob|Date of birth|date?; gender|Gender|Male,Female,Other?; previousSchool|Previous school|text?; address|Address|textarea?; documents|Documents checked|None,Partly,Complete?; interview|Interview date|date?; score|Test score (%)|number?; fee|Admission fee|number?; feeStatus|Admission fee status|Unpaid,Paid?',
  },
  statuses: { admissions: ['Under Review', 'Interview', 'Waiting list', 'Enrolled'] },
  flows: {
    students: { Active: ['Inactive'], Inactive: ['Active'] },
    admissions: { Pending: ['Under Review', 'Declined'], 'Under Review': ['Interview', 'Accepted', 'Waiting list', 'Declined'], Interview: ['Accepted', 'Waiting list', 'Declined'], 'Waiting list': ['Accepted', 'Declined'] },
  },
  collections: {
    promotions: col('Promotion history', G, 'studentId|Student|>students; fromClass|From class|>classes; toClass|To class|>classes?; year|New academic year; outcome|Outcome|Promoted,Detained,Graduated; date|Date|date; notes|Notes|textarea?', { system: true, family: 'student', teacher: 'view' }),
    alumni: col('Alumni', G, 'name|Full name; admission|Admission number|text?; year|Graduation year; lastClass|Last class|text?; email|Email|email?; phone|Phone|text?; occupation|Occupation|text?; company|Company or university|text?; city|City|text?; mentor|Available as mentor|Yes,No; notes|Notes|textarea?', { samples: ['Ahmed Farooq','Nimra Zahid','Saad Mehmood','Iqra Shafiq'] }),
    studentDocuments: col('Student documents', G, 'name|Document title; studentId|Student|>students; type|Document type|B-Form,Birth certificate,Photo,Report card,Leaving certificate,Medical record,Guardian CNIC,Other; status|Status|Pending,Verified,Rejected,Expired; expiry|Expiry date|date?; file|File|file?; notes|Notes|textarea?', { samples: ['B-Form copy','Birth certificate','Previous report card'], family: 'student', flow: { Pending: ['Verified', 'Rejected'], Verified: ['Expired'], Rejected: ['Pending'], Expired: ['Pending'] } }),
    staffDocuments: col('Teacher and staff documents', G, 'name|Document title; teacherId|Teacher|>teachers?; staffId|Staff member|>staff?; type|Document type|CNIC,Degree,Experience letter,Contract,Police check,Medical record,Photo,Other; status|Status|Pending,Verified,Rejected,Expired; expiry|Expiry date|date?; file|File|file?; notes|Notes|textarea?', { samples: ['CNIC copy', 'Degree', 'Signed contract'], flow: { Pending: ['Verified', 'Rejected'], Verified: ['Expired'], Rejected: ['Pending'], Expired: ['Pending'] } }),
    schoolDocuments: col('School documents', 'Settings', 'name|Document title; type|Document type|Registration,Affiliation,Building and safety,Tax,Agreement,Insurance,Other; number|Number|text?; issued|Issued on|date?; expiry|Valid until|date?; file|File|file?; notes|Notes|textarea?', { samples: ['School registration', 'Board affiliation', 'Fire safety certificate'] }),
    discipline: col('Discipline records', G, 'name|Incident; studentId|Student|>students; date|Date|date; severity|Severity|Minor,Moderate,Serious; action|Action taken|text?; status|Status|Open,Resolved; notes|Notes|textarea?', { samples: ['Late to assembly','Uniform not complete','Homework missed twice'], teacher: 'write', family: 'student', flow: { Open: ['Resolved'] } }),
    remarks: col('Teacher remarks', G, 'name|Remark; studentId|Student|>students; teacherId|Teacher|>teachers?; date|Date|date; type|Type|Praise,Concern,General; notes|Notes|textarea?', { samples: ['Helped a classmate','Needs more reading practice','Good progress in class'], teacher: 'write', family: 'student' }),
  },
  screens: {
    admissions: { title: 'Admissions', on: 'admissions', print: ['admission'], actions: ['enrol'] },
    'student-promotion': { title: 'Student Promotion', custom: 'promotion', on: 'promotions' },
    alumni: { title: 'Alumni', on: 'alumni' },
    'attendance-history': { title: 'Student Attendance History', custom: 'attendanceHistory', on: 'attendance' },
    'student-documents': { title: 'Student Documents', on: 'studentDocuments' },
    'staff-documents': { title: 'Teacher & Staff Documents', on: 'staffDocuments', adminOnly: true },
    'school-documents': { title: 'School Documents', on: 'schoolDocuments', adminOnly: true },
    'teacher-routine': { title: 'Teacher Routine', custom: 'timetable', on: 'timetable', props: { by: 'teacherId' } },
    'discipline-records': { title: 'Discipline Records', on: 'discipline' },
    remarks: { title: 'Teacher Remarks', on: 'remarks' },
  },
};
