import { applyPacks } from './modules/index.js';
export const roles = ['admin', 'teacher', 'student', 'parent'];
const field = (key, label, type = 'text', options = []) => ({ key, label, type, options });
const select = (key, label, ...options) => field(key, label, 'select', options);
const ref = (key, label, collection) => field(key, label, 'ref', [collection]);
const date = (key, label) => field(key, label, 'date');
const number = (key, label) => field(key, label, 'number');
const notes = field('notes', 'Notes', 'textarea');

export const catalog = {
  goals: { label: 'Goals & Targets', group: 'Application', personal: true, fields: [
    field('name','Goal'), select('metric','Measure','Attendance','Marks','Study hours','Assignment completion','Books read'), number('target','Target'),
  ] },
  study: { label: 'Study Log', group: 'Application', personal: true, fields: [
    field('name','Study activity'), date('date','Date'), number('minutes','Minutes'),
  ] },
  libraryRequests: { label: 'Library Requests', group: 'Campus', personal: true, fields: [
    field('name','Book title'), select('requestType','Request','Reserve','Renew'), date('date','Request date'),
  ] },
  studentTransport: { label: 'Transport Assignments', group: 'Campus', fields: [
    ref('studentId','Student','students'), ref('routeId','Route','transport'), field('name','Pickup stop'),
    field('pickup','Pickup time','time'), field('drop','Drop time','time'), field('seat','Seat'), notes,
  ] },

  submissions: { label: 'Assignment Submissions', group: 'Academics', teacherWrite: true, unique: ['homeworkId', 'studentId'], fields: [
    ref('homeworkId', 'Assignment', 'homework'), ref('studentId', 'Student', 'students'), date('date', 'Submitted on'),
    select('status', 'Status', 'Submitted', 'Graded'), notes,
  ] },
  leaves: { label: 'Leave Requests', group: 'Academics', teacherWrite: true, fields: [
    ref('studentId', 'Student', 'students'), date('date', 'Leave date'),
    select('status', 'Status', 'Pending', 'Approved', 'Denied'), field('reason', 'Reason'),
  ] },
  sessions: { label: 'Class Sessions', group: 'Academics', teacherWrite: true, unique: ['periodId', 'date'], fields: [
    ref('periodId', 'Period', 'timetable'), date('date', 'Date'), select('status', 'Status', 'Live', 'Done'), notes,
  ] },
  achievements: { label: 'Achievements', group: 'Application', personal: true, fields: [
    field('name', 'Achievement'), select('category', 'Category', 'Top Rated', 'Best Attendance', 'Recognition', 'Courses', 'Certificates', 'Performance'),
    date('date', 'Date'), notes,
  ] },
  guardians: { label: 'Guardians', group: 'People', fields: [
    field('name', 'Full name'), ref('studentId', 'Student', 'students'), field('relationship', 'Relationship'), field('phone', 'Phone'),
  ] },
  departments: { label: 'Departments', group: 'People', fields: [field('name', 'Department'), notes] },
  designations: { label: 'Designation', group: 'People', fields: [field('name', 'Designation'), field('department', 'Department'), notes] },
  loans: { label: 'Book loans', group: 'Campus', fields: [
    ref('bookId', 'Book', 'library'), ref('studentId', 'Student', 'students'), date('date', 'Issued date'),
    date('due', 'Due date'), select('status', 'Status', 'Issued', 'Returned', 'Reserved'),
  ] },
  fleet: { label: 'Fleet logs', group: 'Campus', fields: [
    ref('routeId', 'Route', 'transport'), date('date', 'Date'), number('fuel', 'Fuel (litres)'),
    number('distance', 'Distance (km)'), number('cost', 'Fuel cost'), number('trips', 'Trips'),
    number('seats', 'Seats available'), number('riders', 'Seats occupied'), number('onTime', 'On-time trips'),
    select('status', 'Status', 'Active', 'Idle', 'Service', 'Offline'),
  ] },
  delivery: { label: 'Delivery logs', group: 'Communication', fields: [
    field('name', 'Campaign'), date('date', 'Date'), select('channel', 'Channel', 'SMS', 'Email', 'App Push', 'WhatsApp'),
    number('delivered', 'Delivered'), number('failed', 'Failed'), number('pending', 'Pending'), number('queued', 'Queued'),
  ] },
  invoices: { label: 'Invoices', group: 'Finance', fields: [
    field('name', 'Invoice title'), ref('studentId', 'Student', 'students'), number('amount', 'Amount'),
    date('due', 'Due date'), select('status', 'Status', 'Draft', 'Issued', 'Paid', 'Void'),
  ] },
  tickets: { label: 'Tickets', group: 'Application', personal: true, fields: [
    field('name', 'Subject'), field('body', 'Details', 'textarea'), select('status', 'Status', 'Open', 'Resolved'),
  ] },
  files: { label: 'Files', group: 'Application', personal: true, fields: [
    field('name', 'Document name'), field('link', 'Document URL', 'url'), notes,
  ] },
  calendar: { label: 'Calendar', group: 'Application', personal: true, fields: [
    field('name', 'Event'), date('date', 'Date'), field('start', 'Start time', 'time'), notes,
  ] },
  todos: { label: 'To Do', group: 'Application', personal: true, fields: [
    field('name', 'Task'), date('due', 'Due date'), select('status', 'Status', 'Pending', 'Done'),
    select('priority', 'Priority', 'Low', 'Medium', 'High'), notes,
  ] },
  notes: { label: 'Notes', group: 'Application', personal: true, fields: [
    field('name', 'Title'), field('body', 'Note', 'textarea'), select('priority', 'Priority', 'Low', 'Medium', 'High'),
  ] },
  classes: { label: 'Classes & sections', group: 'Academics', fields: [
    field('name', 'Class name'), field('section', 'Section'), field('room', 'Classroom'),
  ] },
  subjects: { label: 'Subjects', group: 'Academics', fields: [
    field('name', 'Subject'), field('code', 'Code'), ref('classId', 'Class', 'classes'),
  ] },
  students: { label: 'Students', group: 'People', unique: ['admission'], fields: [
    field('name', 'Full name'), field('admission', 'Admission number'), ref('classId', 'Class', 'classes'),
    select('status', 'Status', 'Active', 'Inactive', 'Graduated', 'Transferred'),
    field('guardian', 'Guardian name'), field('phone', 'Contact number'),
    select('gender', 'Gender', 'Male', 'Female', 'Other', 'Unspecified'),
    date('joined', 'Admission date'), field('year', 'Academic year'),
  ] },
  teachers: { label: 'Teachers', group: 'People', fields: [
    field('name', 'Full name'), field('email', 'Email', 'email'), field('department', 'Department'), field('phone', 'Phone'),
  ] },
  staff: { label: 'Staff', group: 'People', fields: [
    field('name', 'Full name'), field('department', 'Department'), field('position', 'Designation'), field('phone', 'Phone'),
  ] },
  admissions: { label: 'Admissions', group: 'People', fields: [
    field('name', 'Applicant'), ref('classId', 'Requested class', 'classes'), field('guardian', 'Guardian name'),
    select('status', 'Status', 'Pending', 'Accepted', 'Declined'), date('date', 'Application date'), notes,
  ] },
  timetable: { label: 'Timetable', group: 'Academics', fields: [
    field('name', 'Period'), ref('classId', 'Class', 'classes'), ref('subjectId', 'Subject', 'subjects'),
    ref('teacherId', 'Teacher', 'teachers'), select('day', 'Day', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'),
    field('start', 'Start time', 'time'), field('end', 'End time', 'time'), field('room', 'Room'),
  ] },
  homework: { label: 'Homework', group: 'Academics', teacherWrite: true, fields: [
    field('name', 'Assignment'), ref('classId', 'Class', 'classes'), ref('subjectId', 'Subject', 'subjects'),
    date('due', 'Due date'), field('instructions', 'Instructions', 'textarea'),
  ] },
  attendance: { label: 'Attendance', group: 'Academics', teacherWrite: true, unique: ['studentId', 'date'], fields: [
    ref('studentId', 'Student', 'students'), date('date', 'Date'),
    select('status', 'Status', 'Present', 'Absent', 'Late', 'On leave'), notes,
  ] },
  exams: { label: 'Exams', group: 'Academics', fields: [
    field('name', 'Exam name'), ref('classId', 'Class', 'classes'), ref('subjectId', 'Subject', 'subjects'),
    date('date', 'Exam date'), number('maximum', 'Maximum marks'),
  ] },
  results: { label: 'Marks & results', group: 'Academics', teacherWrite: true, unique: ['studentId', 'examId'], fields: [
    ref('studentId', 'Student', 'students'), ref('examId', 'Exam', 'exams'), number('marks', 'Marks'), notes,
  ] },
  fees: { label: 'Student fees', group: 'Finance', fields: [
    field('name', 'Fee description'), ref('studentId', 'Student', 'students'),
    number('amount', 'Amount'), date('due', 'Due date'),
  ] },
  payments: { label: 'Fee payments', group: 'Finance', fields: [
    ref('feeId', 'Fee', 'fees'), number('amount', 'Amount'), date('date', 'Payment date'),
    select('method', 'Method', 'Cash', 'Bank transfer', 'Card'), field('reference', 'Reference'), notes,
  ] },
  library: { label: 'Library books', group: 'Campus', fields: [
    field('name', 'Title'), field('author', 'Author'), field('isbn', 'ISBN'), number('copies', 'Copies'),
    select('category', 'Category', 'Science', 'Mathematics', 'Programming', 'Literature', 'History', 'Other'),
  ] },
  transport: { label: 'Transport routes', group: 'Campus', fields: [
    field('name', 'Route name'), field('vehicle', 'Vehicle'), field('driver', 'Driver'), field('stops', 'Stops', 'textarea'),
  ] },
  hostel: { label: 'Hostel rooms', group: 'Campus', fields: [
    field('name', 'Room'), field('building', 'Building'), number('beds', 'Beds'), field('warden', 'Warden'),
  ] },
  announcements: { label: 'Announcements', group: 'Communication', teacherWrite: true, fields: [
    field('name', 'Title'), date('date', 'Publish date'), field('body', 'Announcement', 'textarea'),
  ] },
};
applyPacks(catalog);
