export const sections = [
  ["Main", [
    ["Dashboard",[["Admin Dashboard","dashboard"],["Teacher Dashboard","preview-teacher"],["Student Dashboard","preview-student"],["Parent Dashboard","preview-parent"]],"apps"],
    ["Application",[["Chat","messages"],["Call","contacts"],["Calendar","calendar"],["Email","email"],["To Do","todos"],["Notes","notes"],["File Manager","files"]],"stack"],
    ["Layouts",[["Default","!default"],["Mini","!mini"],["RTL","!rtl"],["Box","!boxed"],["Dark","!dark"]],"panel"]
  ]],
  ["People & Admission", [
    ["Students",[["Students","students"],["Student Profile","students"],["Admissions","s/admissions"],["Student Promotion","s/student-promotion"],["Alumni","s/alumni"],["Student Attendance History","s/attendance-history"],["Student Documents","s/student-documents"],["Discipline Records","s/discipline-records"],["Teacher Remarks","s/remarks"]],"cap"],
    ["Teachers",[["Teachers","teachers"],["Add Teacher","teachers+"],["Teacher Profile","teachers"],["Routine","s/teacher-routine"]],"group"],
    ["Parents","accounts~parent","group"],
    ["Guardians","guardians","guardian"],
    ["Staff",[["Staff List","staff"],["Departments","departments"],["Designation","designations"]],"briefcase"],
    ["Users",[["Users","accounts"],["Roles & Permissions","roles"],["Delete Account Request","deletion-requests"]],"userMinus"]
  ]],
  ["Academic", [
    ["Classes & Sections",[["Classes","classes"],["Classrooms","s/classrooms"],["Sections","s/sections"],["Class Routine","s/class-routine"],["Class Schedule","s/class-schedule"],["Academic Calendar","s/academic-calendar"]],"classroom"],
    ["Subjects & Curriculum",[["Subjects","subjects"],["Curriculum","s/curriculum"],["Syllabus Tracking","s/syllabus-tracking"]],"book"],
    ["Timetable",[["Class Timetable","s/class-timetable"],["Teacher Timetable","s/teacher-timetable"]],"calendar"],
    ["Learning",[["Lesson Planning","s/lesson-planning"],["Study Materials","s/study-materials"],["Homework","s/homework"],["Homework Checking","s/homework-check"]],"book"],
    ["Examination",[["Exams","s/exams"],["Exam Types","s/exam-types"],["Schedule Exam","s/schedule-exam"],["Admit Card","s/admit-card"],["Marks Entry","s/marks-entry"],["Grade Setup","s/grade-setup"],["Exam Attendance","s/exam-attendance"],["Exam Results","s/exam-results"],["Report Cards","s/report-cards"],["Performance Analytics","s/performance-analytics"],["Subject Performance","s/subject-performance"],["Progress Reports","s/progress-reports"],["Ranking System","s/ranking"]],"certificate"]
  ]],
  ["HRM", [
    ["HR & Payroll",[["Employee Payroll","s/payroll"],["Salary Structure","s/salary-structure"],["Payslips","s/payslips"],["Leave Policies","s/leave-policies"],["Attendance Rules","s/attendance-rules"]],"briefcase"],
    ["Holidays","s/holidays","calendar"],
    ["Attendance",[["Student Attendance","s/student-attendance"],["Teacher Attendance","s/teacher-attendance"],["My Attendance & Leave","s/my-work"],["Staff Attendance","s/staff-attendance"],["Biometric / RFID","s/biometric"],["Leave List","s/leave-list"]],"clipboard"]
  ]],
  ["Finance & Accounts", [
    ["Fees",[["Fee Structure","s/fee-structure"],["Fees Assign","s/fees-assign"],["Fee Collection","s/fee-collection"],["Fees & Payments","s/my-fees"],["Fees Type (Fee Categories)","s/fee-categories"],["Fee Groups","s/fee-groups"],["Fine Management","s/fines"],["Scholarships","s/scholarships"],["Due Reports","s/due-reports"],["Receipts","s/receipts"]],"wallet"],
    ["Billing",[["Invoices","s/invoices"],["Invoice Details","s/invoice-details"],["Bank Transactions","s/bank-transactions"],["Online Payments","s/online-payments"],["Payment History","s/payment-history"],["Refunds","s/refunds"]],"receipt"],
    ["Accounts",[["Expenses","s/expenses"],["Expense Category","s/expense-categories"],["Income","s/income"],["Ledger","s/ledger"],["Financial Reports","s/financial-reports"],["Tax Reports","s/tax-reports"]],"bank"]
  ]],
  ["Campus Operations", [
    ["Library",[["Books","s/library-books"],["Categories","s/library-categories"],["Issue Books","s/issue-books"],["Return Books","s/return-books"],["Members","s/library-members"],["Reports","s/library-reports"],["Reservations","s/reservations"]],"library"],
    ["Transport",[["Routes","s/routes"],["Pickup Points","s/pickup-points"],["Vehicles","s/vehicles"],["Drivers","s/drivers"],["Assign Vehicle","s/assign-vehicle"],["Assign Students","s/assign-students"],["GPS Tracking","s/gps"],["Route Scheduling","s/route-scheduling"],["Transport Fees","s/transport-fees"],["Fleet Logs","fleet"]],"bus"],
    ["Sports",[["Sports","s/sports"],["Players","s/players"]],"ball"],
    ["Hostel",[["Hostel List","s/hostels"],["Hostel Rooms","s/hostel-rooms"],["Room Types","s/room-types"],["Allocation","s/room-allocation"],["Fees","s/hostel-fees"],["Wardens","s/wardens"],["Visitor Log","s/hostel-visitors"]],"house"],
    ["Cafeteria",[["Menu Management","s/cafeteria-menu"],["Meal Plans","s/meal-plans"],["Orders","s/cafeteria-orders"],["Billing","s/cafeteria-billing"]],"food"],
    ["Assets",[["Assets","s/assets"],["Asset Allocation","s/asset-allocation"],["Asset Maintenance","s/asset-maintenance"],["Stock Management","s/stock"]],"package"],
    ["Security",[["Gate Entry","s/gate-entry"],["Exit Pass","s/exit-pass"],["Staff Entry","s/staff-entry"],["Visitor Verification","s/visitor-verification"],["Visitor Log","s/visitor-log"],["Gate Pass","s/gate-pass"],["Appointment Requests","s/appointments"]],"shield"],
    ["Medical",[["Sick Room Log","s/sick-room"],["Medical Visits","s/medical-visits"],["Health Alerts","s/health-alerts"]],"medical"]
  ]],
  ["Communication", [
    ["Broadcast",[["Announcements","s/announcements"],["Notice Board","s/notice-board"],["Broadcast Scheduler","s/broadcasts"]],"megaphone"],
    ["SMS",[["Send SMS","s/send-sms"],["Bulk SMS","s/bulk-sms"],["Templates","s/sms-templates"],["Logs","s/sms-logs"]],"chat"],
    ["WhatsApp",[["Send Message","s/send-whatsapp"],["Bulk Messaging","s/bulk-whatsapp"],["Templates","s/whatsapp-templates"],["Log","s/whatsapp-log"],["Chat Inbox","messages"]],"phoneChat"],
    ["Notifications",[["Email Notifications","s/email-notifications"],["Push Notifications","s/push-notifications"],["Parent Communication","s/parent-communication"]],"bell"],
    ["Automation",[["Workflow Rules","s/workflow-rules"],["Trigger Actions","s/trigger-actions"],["Scheduled Tasks","s/scheduled-tasks"]],"workflow"]
  ]],
  ["Reports", [
    ["Reports & Analytics",[["Attendance Reports","s/attendance-reports"],["Academic Reports","s/academic-reports"],["Student Performance","s/student-performance"],["Class Analytics","s/class-analytics"],["Grade Reports","s/grade-reports"],["Fee Collection","s/fee-collection-report"],["Teacher Performance","s/teacher-performance"],["Custom Reports","s/custom-reports"]],"chart"],
    ["AI Insights",[["AI Command Center","s/ai-command-center"],["Attendance Predictor","s/ai-attendance"],["Risk Detection","s/ai-risk"],["Student Intelligence","s/ai-student"],["Report Generator","s/ai-report"],["Timetable Optimizer","s/ai-timetable"],["Homework Evaluation","s/ai-homework"],["Teacher Productivity","s/ai-teacher"],["Parent Insights","s/ai-parents"],["Fee Forecast","s/ai-fees"],["Student Assistant","s/ai-assistant"]],"sparkle"],
    ["Achievements",[["Student Awards","s/student-awards"],["Competitions","s/competitions"],["Certificate Records","s/certificate-records"]],"trophy"],
    ["Certificates",[["Generate Certificates","s/generate-certificates"],["Student ID Cards","s/id-cards"],["Bonafide Certificate","s/bonafide"],["Transfer Certificate","s/transfer-certificate"],["ID Card Templates","s/card-templates"]],"certificate"]
  ]],
  ["Administration", [
    ["Events",[["Events","calendar"],["Activities","activity"]],"calendarPlus"],
    ["Multi School",[["Tenant Settings"],["Subscription Plans"],["Plan Features"],["Usage Limits"],["Branch Management","#schools"],["Franchise Setup"],["Central Dashboard","dashboard"]],"school"],
    ["Mobile App",[["App Settings"],["API Keys"],["Push Configurations"]],"phoneDevice"]
  ]],
  ["Settings", [
    ["General",[["School Profile","set/school-profile"],["Academic Year","#year"],["Preferences","#layouts"]],"settings"],
    ["Account & Security",[["Profile","profile"],["Security"],["OTP"],["Social Authentication"],["Session Management"],["Login Activity"],["Activity Logs","activity"]],"lock"],
    ["Academic",[["School Settings"],["Class Settings"],["Subject Settings"],["Grading Rules"],["Academic Settings"],["Religion"],["Section Settings"],["Library Settings","set/library-settings"],["Timetable Settings"],["Exam Settings","set/exam-settings"]],"cap"],
    ["Financial Settings",[["Payment Settings","set/payment-settings"],["Payment Gateways"],["Tax Rates","s/tax-rates"],["Invoice Settings","set/invoice-settings"],["Fee Rules","s/fee-rules"],["Discount Rules","s/discount-rules"]],"wallet"],
    ["Communication",[["Email Settings"],["Email Templates","s/email-templates"],["SMS Settings"],["OTP"],["GDPR Cookies"]],"mail"],
    ["Localization",[["Language"],["Localization","set/localization"],["Prefixes"]],"globe"],
    ["Integrations",[["Connected Apps"],["API Keys"],["Webhooks"]],"plug"],
    ["Appearance",[["Theme Settings","#layouts"],["Custom Fields"]],"palette"],
    ["System",[["Backup & Restore"],["Storage"],["Ban IP"],["GDPR"],["Logs","activity"],["Cache"],["Maintenance Mode"],["Sample Data","s/sample-data"]],"server"]
  ]],
  ["CMS & Pages", [
    ["Pages",null,"file"],
    ["Blog",[["All Blogs"],["Add Blog"],["Categories"],["Comments"],["Tags"]],"edit"],
    ["Location",[["Countries"],["States"],["Cities"]],"pinMap"],
    ["Testimonials",null,"quote"],
    ["FAQ",null,"help"],
    ["Support",[["Contact Messages","s/contact-messages"],["Tickets","tickets"]],"headphones"],
    ["Profile",[["User Profile","profile"],["Blank Page"]],"profile"],
    ["Authentication",[["Login",[["Cover"],["Illustration"],["Basic"]]],["Register",[["Cover"],["Illustration"],["Basic"]]],["Forgot Password",[["Cover"],["Illustration"],["Basic"]]],["Reset Password",[["Cover"],["Illustration"],["Basic"]]],["Email Verification",[["Cover"],["Illustration"],["Basic"]]],["2 Step Verification",[["Cover"],["Illustration"],["Basic"]]],["Lock Screen"]],"lock"],
    ["Error Pages",[["404 Error"],["500 Error"],["Coming Soon"],["Under Maintenance"]],"alert"]
  ]],
  ["UI Interface", [
    ["Base UI",[["Alerts"],["Accordion"],["Avatar"],["Badges"],["Buttons"],["Button Group"],["Breadcrumb"],["Card"],["Carousel"],["Collapse"],["Dropdowns"],["Grid"],["Images"],["Links"],["List Group"],["Modals"],["Offcanvas"],["Pagination"],["Popovers"],["Progress"],["Placeholders"],["Workspace"],["Attendance"],["Spinner"],["Tabs"],["Tooltips"],["Typography"]],"apps"],
    ["Dashboard UI",[["Statistics"],["Widgets"],["Lists"],["Activity"],["Analytics"],["Insights"],["Actions"],["Dashboard Cards"]],"grid"],
    ["Advanced UI",[["Clipboard"],["Drag & Drop"],["Scrollbar"],["Sweet Alerts"],["Lightbox"]],"sliders"],
    ["Charts",[["Apex Charts"],["Chart C3"],["Chart Js"],["Morris Charts"],["Flot Charts"],["Peity Charts"]],"chartLine"],
    ["Icons",[["Fontawesome Icons"],["Feather Icons"],["Ionic Icons"],["Material Icons"],["Pe7 Icons"],["Simpleline Icons"],["Themify Icons"],["Weather Icons"],["Typicon Icons"],["Flag Icons"]],"badge"],
    ["Forms",[["Form Elements",[["Basic Inputs"],["Checkbox & Radios"],["Input Groups"],["Grid & Gutters"],["Form Select"],["Input Masks"],["File Uploads"]]],["Layouts",[["Horizontal Form"],["Vertical Form"],["Floating Labels"]]],["Form Validation"],["Select2"],["Form Wizard"]],"form"],
    ["Tables",[["Basic Tables"],["Data Table"]],"table"]
  ]],
  ["Help", [
    ["Documentation",null,"book"],
    ["Changelog",[["v2.0"]],"history"],
    ["Multi Level",[["Multilevel 1"],["Multilevel 2",[["Multilevel 2.1"],["Multilevel 2.2",[["Multilevel 2.2.1"],["Multilevel 2.2.2"]]]]]],"layers"]
  ]]
];
