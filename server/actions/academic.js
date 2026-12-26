import { models } from '../db.js';
import { fail, isId, today } from '../records.js';

const rowsOf = (body, limit = 400) => Array.isArray(body.rows) && body.rows.length && body.rows.length <= limit && body.rows.every(row => row && isId(row.studentId)) ? body.rows : fail('Enter at least one student.');
const shortText = (value, max = 200) => value === undefined || value === '' ? '' : typeof value === 'string' && value.length <= max ? value.trim() : fail('Shorten the note.');
async function classStudents(rows, classId, schoolId, scope) {
  const ids = [...new Set(rows.map(row => row.studentId))];
  if (ids.length !== rows.length) fail('Each student may appear once.');
  const found = await models.students.countDocuments({ _id: { $in: ids }, classId, schoolId });
  if (found !== ids.length) fail('Some students are not in this class. Refresh and try again.', 409);
  if (scope?.studentId?.$in && ids.some(id => !scope.studentId.$in.some(own => String(own) === id))) fail('These students are outside your assigned classes.', 403);
}
const upsert = (model, rows, match, schoolId) => model.bulkWrite(rows.map(set => ({ updateOne: { filter: { ...match(set) }, update: { $set: { ...set, schoolId } }, upsert: true } })), { ordered: false });
export default {
  'marks-sheet': { title: 'Marks entry', resource: 'results', level: 'create', async run({ schoolId, body }) {
    const exam = isId(body.examId) && await models.exams.findOne({ _id: body.examId, schoolId }); if (!exam) fail('Choose an exam.', 404);
    const rows = rowsOf(body); await classStudents(rows, exam.classId, schoolId);
    const save = rows.filter(row => row.marks !== null).map(row => typeof row.marks === 'number' && row.marks >= 0 && row.marks <= exam.maximum
      ? { studentId: row.studentId, examId: exam._id, marks: row.marks, notes: shortText(row.notes, 400) } : fail('Marks must be between 0 and ' + exam.maximum + '.'));
    const clear = rows.filter(row => row.marks === null).map(row => row.studentId);
    if (save.length) await upsert(models.results, save, row => ({ studentId: row.studentId, examId: row.examId }), schoolId);
    if (clear.length) await models.results.deleteMany({ examId: exam._id, studentId: { $in: clear }, schoolId });
    return { saved: save.length };
  } },
  'exam-attendance-sheet': { title: 'Exam attendance', resource: 'examAttendance', level: 'create', async run({ schoolId, body }) {
    const exam = isId(body.examId) && await models.exams.findOne({ _id: body.examId, schoolId }); if (!exam) fail('Choose an exam.', 404);
    const rows = rowsOf(body); await classStudents(rows, exam.classId, schoolId);
    const save = rows.map(row => ['Present', 'Absent', 'Late'].includes(row.status) ? { studentId: row.studentId, examId: exam._id, status: row.status, seat: shortText(row.seat, 30), notes: shortText(row.notes, 400) } : fail('Mark every student.'));
    await upsert(models.examAttendance, save, row => ({ studentId: row.studentId, examId: row.examId }), schoolId);
    return { saved: save.length };
  } },
  'homework-sheet': { title: 'Homework checking', resource: 'submissions', level: 'create', async run({ schoolId, body, scope }) {
    const homework = isId(body.homeworkId) && await models.homework.findOne({ _id: body.homeworkId, schoolId }); if (!homework) fail('Choose homework.', 404);
    const rows = rowsOf(body); await classStudents(rows, homework.classId, schoolId, await scope('submissions'));
    const missing = rows.filter(row => row.status === 'Missing').map(row => row.studentId), date = today();
    for (const row of rows.filter(item => item.status !== 'Missing')) {
      if (!['Submitted', 'Graded'].includes(row.status) || (row.marks !== null && row.marks !== undefined && !(typeof row.marks === 'number' && row.marks >= 0 && row.marks <= (homework.marks ?? 1000)))) fail('Check the marks entered.');
      const set = { status: row.status, feedback: shortText(row.feedback, 1000), ...(typeof row.marks === 'number' ? { marks: row.marks } : {}) };
      await models.submissions.updateOne({ homeworkId: homework._id, studentId: row.studentId }, { $set: set, $setOnInsert: { schoolId, date, late: date > homework.due ? 'Yes' : 'No' } }, { upsert: true });
    }
    // A student's own uploaded work is never removed here.
    if (missing.length) await models.submissions.deleteMany({ homeworkId: homework._id, studentId: { $in: missing }, schoolId, notes: { $ne: 'Student PDF submission' } });
    return { saved: rows.length - missing.length };
  } },
  // Puts a cover teacher on one lesson, or cancels it for the day.
  // Two lessons exchange their day, time and room.
  'swap-periods': { title: 'Timetable', resource: 'timetable', level: 'edit', async run({ schoolId, body }) {
    const [a, b] = await Promise.all([body.first, body.second].map(id => isId(id) ? models.timetable.findOne({ _id: id, schoolId }).lean() : null)); if (!a || !b || String(a._id) === String(b._id)) fail('Choose two different periods.');
    for (const [row, slot] of [[a, b], [b, a]]) { const busy = await models.timetable.findOne({ schoolId, _id: { $nin: [a._id, b._id] }, day: slot.day, start: { $lt: slot.end }, end: { $gt: slot.start }, $or: [{ teacherId: row.teacherId }, { classId: row.classId }] }).lean(); if (busy) fail(String(busy.teacherId) === String(row.teacherId) ? 'The teacher of ' + row.name + ' already has a class on ' + slot.day + ' at ' + slot.start + '.' : 'The class already has a lesson on ' + slot.day + ' at ' + slot.start + '.', 409); }
    const place = ({ day, start, end, room }) => ({ day, start, end, room }); await models.timetable.bulkWrite([{ updateOne: { filter: { _id: a._id }, update: { $set: place(b) } } }, { updateOne: { filter: { _id: b._id }, update: { $set: place(a) } } }]);
  } },
  'lesson-attendance': { title: 'Lesson attendance', resource: 'periodAttendance', level: 'create', async run({ schoolId, body, user }) {
    const period = isId(body.periodId) && await models.timetable.findOne({ _id: body.periodId, schoolId }); if (!period) fail('Choose a lesson.', 404); if (typeof body.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || Number.isNaN(Date.parse(body.date)) || body.date > today()) fail('Choose today or an earlier date.');
    if (user.role === 'teacher') { const me = await models.teachers.findOne({ schoolId, email: user.email }); const covering = me && await models.substitutions.exists({ periodId: period._id, date: body.date, teacherId: me._id }); if (!me || (!me._id.equals(period.teacherId) && !covering)) fail('This lesson belongs to another teacher.', 403); }
    const rows = rowsOf(body); await classStudents(rows, period.classId, schoolId); const save = rows.map(row => ['Present', 'Absent', 'Late'].includes(row.status) ? { periodId: period._id, studentId: row.studentId, date: body.date, status: row.status, notes: shortText(row.notes, 400) } : fail('Mark every student.'));
    await upsert(models.periodAttendance, save, row => ({ periodId: row.periodId, studentId: row.studentId, date: row.date }), schoolId); return { saved: save.length };
  } },
  cover: { title: 'Substitution', resource: 'substitutions', level: 'create', async run({ schoolId, body }) {
    const { periodId, date, teacherId, type = 'Substitute', reason = '' } = body;
    const period = isId(periodId) && await models.timetable.findOne({ _id: periodId, schoolId }); if (!period) fail('Period not found.', 404);
    if (typeof date !== 'string' || Number.isNaN(Date.parse(date)) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }) !== period.day) fail('Choose a ' + period.day + '.');
    if (type === 'Substitute') {
      if (!isId(teacherId) || !await models.teachers.exists({ _id: teacherId, schoolId })) fail('Choose the covering teacher.');
      if (String(teacherId) === String(period.teacherId)) fail('Choose a different teacher.');
      if (await models.timetable.exists({ schoolId, teacherId, day: period.day, start: { $lt: period.end }, end: { $gt: period.start } })) fail('That teacher already has a class at this time.', 409);
      const others = await models.substitutions.find({ schoolId, date, teacherId, type: 'Substitute', periodId: { $ne: period._id } });
      if (others.length && await models.timetable.exists({ _id: { $in: others.map(row => row.periodId) }, start: { $lt: period.end }, end: { $gt: period.start } })) fail('That teacher is already covering another class at this time.', 409);
    } else if (type === 'Moved') {
      const { toDate, start, end } = body, clock = /^([01]\d|2[0-3]):[0-5]\d$/; if (typeof toDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(toDate) || Number.isNaN(Date.parse(toDate)) || !clock.test(start ?? '') || !clock.test(end ?? '') || end <= start) fail('Enter the new date and time.');
      const day = new Date(toDate).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }), same = { start: { $lt: end }, end: { $gt: start } }; const gone = (await models.substitutions.find({ schoolId, date: toDate, type: { $in: ['Moved', 'Cancelled'] } })).map(row => row.periodId);
      if (await models.timetable.exists({ schoolId, day, ...same, _id: { $nin: [...gone, ...(toDate === date ? [period._id] : [])] }, $or: [{ teacherId: period.teacherId }, { classId: period.classId }] })) fail('The class or the teacher is busy at that time.', 409);
      const moved = await models.substitutions.find({ schoolId, type: 'Moved', toDate, periodId: { $ne: period._id }, ...same }); if (moved.length && await models.timetable.exists({ _id: { $in: moved.map(row => row.periodId) }, $or: [{ teacherId: period.teacherId }, { classId: period.classId }] })) fail('Another lesson was already moved to that time.', 409);
      await models.substitutions.updateOne({ periodId: period._id, date }, { $set: { schoolId, type, reason: shortText(reason), status: 'Planned', toDate, start, end, room: shortText(body.room, 60) }, $unset: { teacherId: 1 } }, { upsert: true }); return;
    } else if (type !== 'Cancelled') fail('Choose cover, move or cancel.');
    await models.substitutions.updateOne({ periodId: period._id, date }, { $set: { schoolId, type, reason: shortText(reason), status: 'Planned', ...(type === 'Substitute' ? { teacherId } : {}) }, ...(type === 'Cancelled' ? { $unset: { teacherId: 1, toDate: 1, start: 1, end: 1 } } : {}) }, { upsert: true });
  } },
  'grade-defaults': { title: 'Grade setup', resource: 'gradeScales', level: 'create', async run({ schoolId }) {
    if (await models.gradeScales.exists({ schoolId })) fail('Grades are already set up.', 409);
    await models.gradeScales.insertMany([['A+', 90, 100, 4, 'Outstanding'], ['A', 80, 89.99, 3.7, 'Excellent'], ['B', 70, 79.99, 3, 'Very good'], ['C', 60, 69.99, 2.5, 'Good'], ['D', 50, 59.99, 2, 'Satisfactory'], ['E', 40, 49.99, 1, 'Needs work'], ['F', 0, 39.99, 0, 'Fail']]
      .map(([name, from, to, points, remark]) => ({ schoolId, name, from, to, points, remark, status: 'Active' })));
  } },
};
