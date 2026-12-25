import { percent } from './kit.jsx';
const standard = [['A+', 90, 4, 'Outstanding'], ['A', 80, 3.7, 'Excellent'], ['B', 70, 3, 'Very good'], ['C', 60, 2.5, 'Good'], ['D', 50, 2, 'Satisfactory'], ['E', 40, 1, 'Needs work'], ['F', 0, 0, 'Fail']].map(([name, from, points, remark]) => ({ name, from, points, remark }));
export function gradeOf(value, scales = []) {
  const list = scales.filter(row => row.status !== 'Inactive'); const use = (list.length ? list : standard).slice().sort((a, b) => b.from - a.from);
  return use.find(row => value >= row.from) ?? use.at(-1);
}
// One line per student: every exam in the choice, with total, percentage, grade, result and rank in class.
export function scoreboard(store, settings, { classId, typeId, examIds, name } = {}) {
  const exams = store.list('exams').filter(row => (!classId || row.classId === classId) && (!typeId || row.typeId === typeId) && (!examIds || examIds.includes(row._id)) && (!name || row.name === name));
  const byId = new Map(exams.map(row => [row._id, row])); const passing = settings['exam-settings']?.passing ?? 40;
  const rows = store.list('students').filter(row => !classId || row.classId === classId).map(student => {
    const marks = store.list('results').filter(row => row.studentId === student._id && byId.get(row.examId)?.maximum).map(row => { const exam = byId.get(row.examId); const value = percent(row.marks, exam.maximum); return { ...row, exam, value, pass: row.marks >= (exam.passing ?? exam.maximum * passing / 100) }; });
    const total = marks.reduce((t, row) => t + row.marks, 0), maximum = marks.reduce((t, row) => t + row.exam.maximum, 0), score = percent(total, maximum);
    return { _id: student._id, student, marks, total, maximum, score, grade: maximum ? gradeOf(score, store.list('gradeScales')) : null, result: !maximum ? 'No marks' : marks.every(row => row.pass) ? 'Pass' : 'Fail' };
  }).filter(row => row.maximum || row.student.status === 'Active');
  const ranked = rows.filter(row => row.maximum).sort((a, b) => b.score - a.score);
  for (const row of ranked) row.rank = ranked.filter(other => other.student.classId === row.student.classId && other.score > row.score).length + 1;
  return rows.sort((a, b) => (a.rank ?? 1e6) - (b.rank ?? 1e6));
}
