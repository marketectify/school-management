import { col, f } from './dsl.js';
const G = 'HRM';
export default {
  extend: { leaves: 'to|Until|date?; type|Leave type|Sick,Casual,Family,Other?; reply|Reply|text?' },
  statuses: {},
  choices: [['attendance', 'status', ['Half day']]],
  flows: { leaves: { Pending: ['Approved', 'Denied'], Approved: ['Denied'], Denied: ['Pending'] } },
  collections: {
    salaryStructures: col('Salary structures', G, 'name|Structure name; person|Paid to|Teachers,Staff,Everyone; basic|Basic salary|number; housing|House allowance|number?; medical|Medical allowance|number?; transport|Transport allowance|number?; tax|Tax|number?; fund|Provident fund|number?; other|Other deductions|number?; status|Status|Active,Inactive; notes|Notes|textarea?', { roles: ['accountant'], samples: ['Senior teacher', 'Junior teacher', 'Office staff'], flow: { Active: ['Inactive'], Inactive: ['Active'] } }),
    payroll: col('Payroll', G, 'name|Employee; teacherId|Teacher|>teachers?; staffId|Staff member|>staff?; month|Month; basic|Basic salary|number; allowances|Allowances|number?; bonus|Bonus|number?; deductions|Deductions|number?; absent|Absence cut|number?; net|Net salary|number; method|Paid by|Cash,Bank transfer,Cheque,JazzCash,Easypaisa?; paidOn|Paid on|date?; status|Status|Draft,Approved,Paid,Cancelled; notes|Notes|textarea?', { roles: ['accountant'], teacher: 'own', published: ['Approved', 'Paid'], noSample: true, flow: { Draft: ['Approved', 'Cancelled'], Approved: ['Paid', 'Cancelled'] }, testRecord: { month: '2026-01', basic: 1000, net: 1000, allowances: 0, bonus: 0, deductions: 0, absent: 0 } }),
    leavePolicies: col('Leave policies', G, 'name|Leave type; days|Days allowed a year|number; for|For|Teachers,Staff,Everyone; paid|Paid leave|Yes,No; carry|Carry unused days forward|Yes,No?; proof|Proof needed|Yes,No?; status|Status|Active,Inactive; notes|Notes|textarea?', { teacher: 'view', samples: ['Casual leave', 'Sick leave', 'Annual leave', 'Maternity leave'], flow: { Active: ['Inactive'], Inactive: ['Active'] } }),
    shifts: col('Attendance rules', G, 'name|Rule or shift name; for|For|Teachers,Staff,Everyone; start|Start time|time; end|End time|time; grace|Late after (minutes)|number; half|Half day before (hours worked)|number?; status|Status|Active,Inactive; notes|Notes|textarea?', { teacher: 'view', samples: ['Morning shift', 'Evening shift', 'Office hours'], flow: { Active: ['Inactive'], Inactive: ['Active'] } }),
    holidays: col('Holidays', G, 'name|Holiday; type|Type|Public,Religious,School,Optional; date|From|date; endDate|To|date?; branch|Branch|text?; status|Status|Active,Cancelled; notes|Notice for families|textarea?', { teacher: 'view', family: 'all', samples: ['Pakistan Day', 'Labour Day', 'Independence Day', 'Iqbal Day'], flow: { Active: ['Cancelled'], Cancelled: ['Active'] } }),
    teacherAttendance: col('Teacher attendance', G, 'teacherId|Teacher|>teachers; date|Date|date; status|Status|Present,Absent,Late,Half day,On leave; in|Time in|time?; out|Time out|time?; notes|Notes|textarea?', { teacher: 'own', unique: ['teacherId', 'date'], noSample: true }),
    staffAttendance: col('Staff attendance', G, 'staffId|Staff member|>staff; date|Date|date; status|Status|Present,Absent,Late,Half day,On leave; in|Time in|time?; out|Time out|time?; notes|Notes|textarea?', { unique: ['staffId', 'date'], noSample: true }),
    devices: col('Biometric and RFID devices', G, 'name|Device name; type|Type|Fingerprint,RFID card,Face,Mobile QR; serial|Serial number; location|Location; direct|Sends by itself|Off,On?; lastSync|Last import|text?; status|Status|Online,Offline,Maintenance; notes|Notes|textarea?', { samples: ['Main gate fingerprint', 'Staff room RFID', 'Reception face device'], flow: { Online: ['Offline', 'Maintenance'], Offline: ['Online'], Maintenance: ['Online'] } }),
    staffLeaves: col('Staff leave', G, 'name|Employee; teacherId|Teacher|>teachers?; staffId|Staff member|>staff?; policyId|Leave type|>leavePolicies?; date|From|date; to|To|date; reason|Reason|textarea; status|Status|Pending,Forwarded,Approved,Rejected; reply|Reply|text?', { teacher: 'own', samples: ['Sara Ahmed', 'Hamza Raza', 'Mehwish Akram'], flow: { Pending: ['Approved', 'Rejected', 'Forwarded'], Forwarded: ['Approved', 'Rejected'], Approved: ['Rejected'], Rejected: ['Pending'] } }),
  },
  screens: {
    payroll: { title: 'Employee Payroll', on: 'payroll', custom: 'payroll', adminOnly: true },
    'salary-structure': { title: 'Salary Structure', on: 'salaryStructures', adminOnly: true },
    payslips: { title: 'Payslips', on: 'payroll', actions: ['emailPayslip'], filter: { status: ['Approved', 'Paid'] }, print: ['payslip'], columns: ['name', 'month', 'basic', 'allowances', 'deductions', 'net', 'status'], readOnly: true, skipFlow: ['Paid', 'Cancelled'], adminOnly: true },
    'leave-policies': { title: 'Leave Policies', on: 'leavePolicies' },
    'attendance-rules': { title: 'Attendance Rules', on: 'shifts', note: 'Teacher and staff attendance uses the active rule to mark someone late or half day from their time in and out.' },
    holidays: { title: 'Holidays', on: 'holidays' },
    'student-attendance': { title: 'Student Attendance', on: 'attendance', custom: 'attendanceSheet', props: { kind: 'students' }, roles: ['admin', 'teacher'] },
    'teacher-attendance': { title: 'Teacher Attendance', on: 'teacherAttendance', custom: 'attendanceSheet', props: { kind: 'teachers' }, adminOnly: true },
    'staff-attendance': { title: 'Staff Attendance', on: 'staffAttendance', custom: 'attendanceSheet', props: { kind: 'staff' }, adminOnly: true },
    biometric: { title: 'Biometric / RFID', on: 'devices', custom: 'biometric', adminOnly: true },
    'my-work': { title: 'My Attendance & Leave', on: 'staffLeaves', custom: 'myWork', roles: ['teacher'] },
    'leave-list': { title: 'Leave List', on: 'staffLeaves', custom: 'leaveList', adminOnly: true },
  },
};
