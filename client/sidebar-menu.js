export const sections = [
  ["Main", [
    ["Dashboard",[["Admin Dashboard","dashboard"],["Teacher Dashboard","preview-teacher"],["Student Dashboard","preview-student"],["Parent Dashboard","preview-parent"],["Central Dashboard","s/central"],["AI Command Center","s/ai-command-center"],["Biometric Dashboard","s/biometric"]],"apps"],
    ["Application",[["Chat","messages"],["Call","contacts"],["Calendar","calendar"],["Email","email"],["To Do","todos"],["Notes","notes"],["File Manager","files"]],"stack"],
    ["Layouts",[["Default","!default"],["Mini","!mini"],["RTL","!rtl"],["Box","!boxed"],["Dark","!dark"]],"panel"]
  ]],
  ["People & Admission", [
    ["Students",[["Students","students"],["Student Profile","students"],["Admissions","s/admissions"],["Student Promotion","s/student-promotion"],["Alumni","s/alumni"],["Student Attendance History","s/attendance-history"],["Student Documents","s/student-documents"],["Discipline Records","s/discipline-records"],["Teacher Remarks","s/remarks"]],"cap"],
    ["Teachers",[["Teachers","teachers"],["Add Teacher","teachers+"],["Teacher Profile","teachers"],["Routine","s/teacher-routine"],["Documents","s/staff-documents"]],"group"],
    ["Parents","accounts~parent","group"],
    ["Guardians","guardians","guardian"],
    ["Staff",[["Staff List","staff"],["Departments","departments"],["Designation","designations"],["Documents","s/staff-documents"]],"briefcase"],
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
    ["Attendance",[["Student Attendance","s/student-attendance"],["Lesson Attendance","s/period-attendance"],["Teacher Attendance","s/teacher-attendance"],["My Attendance & Leave","s/my-work"],["Staff Attendance","s/staff-attendance"],["Biometric / RFID","s/biometric"],["Leave List","s/leave-list"]],"clipboard"]
  ]],
  ["Finance & Accounts", [
    ["Fees",[["Fee Structure","s/fee-structure"],["Fees Assign","s/fees-assign"],["Fee Collection","s/fee-collection"],["Fees & Payments","s/my-fees"],["Fees Type (Fee Categories)","s/fee-categories"],["Fee Groups","s/fee-groups"],["Fine Management","s/fines"],["Scholarships","s/scholarships"],["Due Reports","s/due-reports"],["Receipts","s/receipts"]],"wallet"],
    ["Billing",[["Invoices","s/invoices"],["Invoice Details","s/invoice-details"],["Bank Transactions","s/bank-transactions"],["Online Payments","s/online-payments"],["Payment History","s/payment-history"],["Refunds","s/refunds"]],"receipt"],
    ["Accounts",[["Expenses","s/expenses"],["Expense Category","s/expense-categories"],["Income","s/income"],["Ledger","s/ledger"],["Financial Reports","s/financial-reports"],["Tax Reports","s/tax-reports"]],"bank"]
  ]],
  ["Campus Operations", [
    ["Library",[["Books","s/library-books"],["Categories","s/library-categories"],["Issue Books","s/issue-books"],["Return Books","s/return-books"],["Books with Teachers","s/teacher-books"],["Members","s/library-members"],["Reports","s/library-reports"],["Reservations","s/reservations"]],"library"],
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
    ["Events",[["Events","s/events"],["Registrations","s/event-registrations"],["Activities","activity"]],"calendarPlus"],
    ["Multi School",[["Tenant Settings","s/tenant-settings"],["Subscription Plans","s/subscription-plans"],["Plan Features","s/plan-features"],["Usage Limits","s/usage-limits"],["Branch Management","s/branches"],["Franchise Setup","s/franchises"],["Central Dashboard","s/central"]],"school"],
    ["Mobile App",[["App Settings","set/app"],["Website","set/website"],["API Keys","s/api-keys"],["Push Configurations","set/push"]],"phoneDevice"]
  ]],
  ["Settings", [
    ["General",[["School Profile","set/school-profile"],["School Documents","s/school-documents"],["Academic Year","s/academic-year"],["Preferences","s/preferences"]],"settings"],
    ["Account & Security",[["Profile","profile"],["Security","s/security"],["Security Policy","set/security"],["OTP","s/otp"],["Social Authentication","s/social-authentication"],["Session Management","s/sessions"],["Login Activity","s/login-activity"],["Activity Logs","s/activity-logs"]],"lock"],
    ["Academic",[["School Settings","set/school-settings"],["Class Settings","set/class-settings"],["Subject Settings","set/subject-settings"],["Grading Rules","s/grade-setup"],["Academic Settings","set/academic-settings"],["Religion","s/religions"],["Section Settings","set/section-settings"],["Library Settings","set/library-settings"],["Timetable Settings","set/timetable-settings"],["Exam Settings","set/exam-settings"]],"cap"],
    ["Financial Settings",[["Payment Settings","set/payment-settings"],["Payment Gateways","s/payment-gateways"],["Tax Rates","s/tax-rates"],["Invoice Settings","set/invoice-settings"],["Fee Rules","s/fee-rules"],["Discount Rules","s/discount-rules"]],"wallet"],
    ["Communication",[["Email Settings","s/email-settings"],["Email Templates","s/email-templates"],["SMS Settings","set/sms-settings"],["OTP","s/otp"],["GDPR Cookies","set/cookies"]],"mail"],
    ["Localization",[["Language","s/languages"],["Localization","set/localization"],["Prefixes","set/prefixes"]],"globe"],
    ["Integrations",[["Connected Apps","s/connected-apps"],["API Keys","s/api-keys"],["Webhooks","s/webhooks"]],"plug"],
    ["Appearance",[["Theme Settings","set/theme"],["Custom Fields","s/custom-fields"]],"palette"],
    ["System",[["Backup & Restore","s/backup"],["Storage","s/storage"],["Ban IP","s/ban-ip"],["GDPR","s/gdpr"],["Logs","s/system-logs"],["Cache","s/cache"],["Maintenance Mode","set/maintenance"],["Sample Data","s/sample-data"]],"server"]
  ]],
  ["CMS & Pages", [
    ["Pages","s/pages","file"],
    ["Blog",[["All Blogs","s/blogs"],["Add Blog","s/blogs+"],["Categories","s/blog-categories"],["Comments","s/blog-comments"],["Tags","s/blog-tags"]],"edit"],
    ["Location",[["Countries","s/countries"],["States","s/states"],["Cities","s/cities"]],"pinMap"],
    ["Testimonials","s/testimonials","quote"],
    ["FAQ","s/faq","help"],
    ["Support",[["Contact Messages","s/contact-messages"],["Tickets","tickets"]],"headphones"],
    ["Profile",[["User Profile","profile"],["Blank Page","s/blank"]],"profile"],
    ["Authentication",[["Login",[["Cover","s/auth-login-cover"],["Illustration","s/auth-login-illustration"],["Basic","s/auth-login-basic"]]],["Register",[["Cover","s/auth-register-cover"],["Illustration","s/auth-register-illustration"],["Basic","s/auth-register-basic"]]],["Forgot Password",[["Cover","s/auth-forgot-password-cover"],["Illustration","s/auth-forgot-password-illustration"],["Basic","s/auth-forgot-password-basic"]]],["Reset Password",[["Cover","s/auth-reset-password-cover"],["Illustration","s/auth-reset-password-illustration"],["Basic","s/auth-reset-password-basic"]]],["Email Verification",[["Cover","s/auth-email-verification-cover"],["Illustration","s/auth-email-verification-illustration"],["Basic","s/auth-email-verification-basic"]]],["2 Step Verification",[["Cover","s/auth-2-step-verification-cover"],["Illustration","s/auth-2-step-verification-illustration"],["Basic","s/auth-2-step-verification-basic"]]],["Lock Screen","s/lock"]],"lock"],
    ["Error Pages",[["404 Error","s/error-404"],["500 Error","s/error-500"],["Coming Soon","s/error-soon"],["Under Maintenance","s/error-work"]],"alert"]
  ]],
  ["UI Interface", [
    ["Base UI",[["Alerts","s/ui-alerts"],["Accordion","s/ui-accordion"],["Avatar","s/ui-avatar"],["Badges","s/ui-badges"],["Buttons","s/ui-buttons"],["Button Group","s/ui-button-group"],["Breadcrumb","s/ui-breadcrumb"],["Card","s/ui-card"],["Carousel","s/ui-carousel"],["Collapse","s/ui-collapse"],["Dropdowns","s/ui-dropdowns"],["Grid","s/ui-grid"],["Images","s/ui-images"],["Links","s/ui-links"],["List Group","s/ui-list-group"],["Modals","s/ui-modals"],["Offcanvas","s/ui-offcanvas"],["Pagination","s/ui-pagination"],["Popovers","s/ui-popovers"],["Progress","s/ui-progress"],["Placeholders","s/ui-placeholders"],["Workspace","s/ui-workspace"],["Attendance","s/ui-attendance"],["Spinner","s/ui-spinner"],["Tabs","s/ui-tabs"],["Tooltips","s/ui-tooltips"],["Typography","s/ui-typography"]],"apps"],
    ["Dashboard UI",[["Statistics","s/ui-statistics"],["Widgets","s/ui-widgets"],["Lists","s/ui-lists"],["Activity","s/ui-activity"],["Analytics","s/ui-analytics"],["Insights","s/ui-insights"],["Actions","s/ui-actions"],["Dashboard Cards","s/ui-dashboard-cards"]],"grid"],
    ["Advanced UI",[["Clipboard","s/ui-clipboard"],["Drag & Drop","s/ui-drag-drop"],["Scrollbar","s/ui-scrollbar"],["Sweet Alerts","s/ui-sweet-alerts"],["Lightbox","s/ui-lightbox"]],"sliders"],
    ["Charts",[["Apex Charts","s/ui-apex-charts"],["Chart C3","s/ui-chart-c3"],["Chart Js","s/ui-chart-js"],["Morris Charts","s/ui-morris-charts"],["Flot Charts","s/ui-flot-charts"],["Peity Charts","s/ui-peity-charts"]],"chartLine"],
    ["Icons",[["Fontawesome Icons","s/ui-fontawesome-icons"],["Feather Icons","s/ui-feather-icons"],["Ionic Icons","s/ui-ionic-icons"],["Material Icons","s/ui-material-icons"],["Pe7 Icons","s/ui-pe7-icons"],["Simpleline Icons","s/ui-simpleline-icons"],["Themify Icons","s/ui-themify-icons"],["Weather Icons","s/ui-weather-icons"],["Typicon Icons","s/ui-typicon-icons"],["Flag Icons","s/ui-flag-icons"]],"badge"],
    ["Forms",[["Form Elements",[["Basic Inputs","s/ui-basic-inputs"],["Checkbox & Radios","s/ui-checkbox-radios"],["Input Groups","s/ui-input-groups"],["Grid & Gutters","s/ui-grid-gutters"],["Form Select","s/ui-form-select"],["Input Masks","s/ui-input-masks"],["File Uploads","s/ui-file-uploads"]]],["Layouts",[["Horizontal Form","s/ui-horizontal-form"],["Vertical Form","s/ui-vertical-form"],["Floating Labels","s/ui-floating-labels"]]],["Form Validation","s/ui-form-validation"],["Select2","s/ui-select2"],["Form Wizard","s/ui-form-wizard"]],"form"],
    ["Tables",[["Basic Tables","s/ui-basic-tables"],["Data Table","s/ui-data-table"]],"table"]
  ]],
  ["Help", [
    ["Documentation","s/documentation","book"],
    ["Changelog",[["v2.0","s/changelog"]],"history"],
    ["Multi Level",[["Multilevel 1","s/help-multilevel-1"],["Multilevel 2",[["Multilevel 2.1","s/help-multilevel-2-1"],["Multilevel 2.2",[["Multilevel 2.2.1","s/help-multilevel-2-2-1"],["Multilevel 2.2.2","s/help-multilevel-2-2-2"]]]]]],"layers"]
  ]]
];
