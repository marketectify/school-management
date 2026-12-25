export default async ({ admin, accounts, students, ok, day }) => {
  const classId = students[0].classId, group = students.filter(row => row.classId === classId), subject = (await admin('GET', 'records/subjects')).data.find(row => row.classId === classId);
  const exam = (await admin('POST', 'records/exams', { name: 'Test exam', classId, subjectId: subject._id, date: day(), maximum: 50, status: 'Scheduled' })).data;
  const send = rows => admin('POST', 'actions/marks-sheet', { examId: exam._id, rows });
  ok((await send(group.map((row, i) => ({ studentId: row._id, marks: 40 - i })))).data.saved === group.length, 'saves a class of marks');
  ok((await send([{ studentId: group[0]._id, marks: 51 }])).status === 400, 'refuses marks above the maximum');
  ok((await send([{ studentId: students.find(row => row.classId !== classId)._id, marks: 5 }])).status === 409, 'refuses another class');
  await send([{ studentId: group[0]._id, marks: 45 }, { studentId: group[1]._id, marks: null }]);
  const results = (await admin('GET', 'records/results')).data.filter(row => row.examId === exam._id);
  ok(results.length === group.length - 1 && results.find(row => row.studentId === group[0]._id).marks === 45, 'updates and clears marks without doubles');
  ok((await accounts.teacher('POST', 'actions/marks-sheet', { examId: exam._id, rows: [{ studentId: group[2]._id, marks: 30 }] })).status === 200, 'teacher enters marks');
  ok((await accounts.student('POST', 'actions/marks-sheet', { examId: exam._id, rows: [{ studentId: group[0]._id, marks: 50 }] })).status === 403, 'student cannot enter marks');
  ok((await admin('POST', 'actions/exam-attendance-sheet', { examId: exam._id, rows: group.map(row => ({ studentId: row._id, status: 'Present' })) })).data.saved === group.length, 'saves exam attendance');
  const homework = (await admin('POST', 'records/homework', { name: 'Check me', classId, subjectId: subject._id, due: day(-1), instructions: 'x', marks: 10 })).data;
  ok((await admin('POST', 'actions/homework-sheet', { homeworkId: homework._id, rows: group.map((row, i) => ({ studentId: row._id, status: i ? 'Graded' : 'Missing', marks: i ? 8 : null, feedback: 'Good' })) })).data.saved === group.length - 1, 'checks homework');
  const handed = (await admin('GET', 'records/submissions')).data.filter(row => row.homeworkId === homework._id); ok(handed.every(row => row.late === 'Yes' && row.feedback === 'Good'), 'notes late work and feedback');
  ok((await admin('POST', 'actions/homework-sheet', { homeworkId: homework._id, rows: [{ studentId: group[1]._id, status: 'Graded', marks: 11 }] })).status === 400, 'homework marks have a limit');
  // Cover: the free teacher is accepted, a busy one is not.
  const slots = (await admin('GET', 'records/timetable')).data, period = slots.find(row => row.day === 'Monday'), teachers = (await admin('GET', 'records/teachers')).data;
  let monday = 0; while (new Date(day(monday) + 'T12:00:00Z').getUTCDay() !== 1) monday++;
  const busy = slots.find(row => row.day === 'Monday' && row.teacherId !== period.teacherId && row.start === period.start);
  if (busy) ok((await admin('POST', 'actions/cover', { periodId: period._id, date: day(monday), teacherId: busy.teacherId })).status === 409, 'a busy teacher cannot cover');
  const free = (await admin('POST', 'records/teachers', { name: 'Free Teacher', email: 'free@example.com', department: 'x', phone: '1' })).data;
  ok((await admin('POST', 'actions/cover', { periodId: period._id, date: day(monday), teacherId: free._id })).status === 200, 'a free teacher covers'); ok((await admin('POST', 'actions/cover', { periodId: period._id, date: day(monday + 1), teacherId: free._id })).status === 400, 'cover needs the right day');
  for (const row of (await admin('GET', 'records/gradeScales')).data) await admin('DELETE', 'records/gradeScales/' + row._id);
  ok((await admin('POST', 'actions/grade-defaults', {})).status === 200 && (await admin('GET', 'records/gradeScales')).data.length === 7, 'standard grades'); ok((await admin('POST', 'actions/grade-defaults', {})).status === 409, 'standard grades once');
};
