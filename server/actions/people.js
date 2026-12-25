import { models } from '../db.js';
import { fail, isId, readFields, today } from '../records.js';
import { catalog } from '../../catalog.js';
import { settingValue } from '../platform.js';
import { checkLimit } from '../system.js';

// The next free number, such as ADM-0042.
async function nextAdmission(schoolId) { const { student, digits } = await settingValue(schoolId, 'prefixes'), start = student || 'ADM-'; const used = (await models.students.distinct('admission')).filter(value => value?.startsWith(start) && /^\d+$/.test(value.slice(start.length))).map(value => Number(value.slice(start.length))); return start + String(Math.max(0, ...used) + 1).padStart(Math.min(8, digits || 4), '0'); }

export default {
  // Creates the student record for an accepted application.
  enrol: { resource: 'admissions', level: 'edit', needs: ['students.create'], async run({ schoolId, body }) {
    const applicant = isId(body.id) && await models.admissions.findOne({ _id: body.id, schoolId });
    if (!applicant) fail('Application not found.', 404);
    if (applicant.status === 'Enrolled') fail('This applicant is already enrolled.', 409);
    if (applicant.status !== 'Accepted') fail('Accept the application before enrolling.', 409);
    await checkLimit('students', schoolId);
    const { set } = await readFields(catalog.students, {
      name: applicant.name, admission: body.admission || await nextAdmission(schoolId), classId: String(applicant.classId), status: 'Active', guardian: applicant.guardian,
      phone: applicant.phone || body.phone, gender: applicant.gender || 'Unspecified', joined: today(), year: body.year || (await settingValue(schoolId, 'academic-year')).name || today().slice(0, 4) + '/' + (Number(today().slice(0, 4)) + 1), roll: body.roll ?? '',
      dob: applicant.dob ?? '', email: applicant.email ?? '', address: applicant.address ?? '', previousSchool: applicant.previousSchool ?? '',
    }, { schoolId });
    const claimed = await models.admissions.updateOne({ _id: applicant._id, status: 'Accepted' }, { $set: { status: 'Enrolled' } });
    if (!claimed.modifiedCount) fail('This application changed. Refresh and try again.', 409);
    try { return await models.students.create({ ...set, schoolId }); }
    catch (error) {
      await models.admissions.updateOne({ _id: applicant._id }, { $set: { status: 'Accepted' } });
      if (error.code === 11000) fail('That admission number is already used.', 409);
      throw error;
    }
  } },
  // Moves chosen students to the next class and keeps a history line for each.
  promote: { resource: 'promotions', level: 'create', needs: ['students.edit'], async run({ schoolId, body }) {
    const { ids, toClass, outcome, year } = body;
    if (!Array.isArray(ids) || !ids.length || ids.length > 300 || ids.some(id => !isId(id)) || !['Promoted', 'Detained', 'Graduated'].includes(outcome) ||
      typeof year !== 'string' || !year.trim() || year.length > 30) fail('Choose students, an outcome and the new academic year.');
    if (outcome === 'Promoted' && (!isId(toClass) || !await models.classes.exists({ _id: toClass, schoolId }))) fail('Choose the class to promote into.');
    const students = await models.students.find({ _id: { $in: ids }, schoolId, status: 'Active' });
    if (students.length !== new Set(ids).size) fail('Some of these students are no longer active. Refresh and try again.', 409);
    if (outcome === 'Promoted' && students.some(row => String(row.classId) === String(toClass))) fail('Choose a different class from the current one.');
    const date = today();
    await models.promotions.insertMany(students.map(row => ({ schoolId, studentId: row._id, fromClass: row.classId,
      ...(outcome === 'Promoted' ? { toClass } : {}), year: year.trim(), outcome, date })));
    const set = outcome === 'Graduated' ? { status: 'Graduated' } : { year: year.trim(), ...(outcome === 'Promoted' ? { classId: toClass } : {}) };
    await models.students.updateMany({ _id: { $in: ids }, schoolId }, { $set: set });
    if (outcome === 'Graduated') {
      const classes = new Map((await models.classes.find({ schoolId })).map(row => [String(row._id), row.name + ' ' + row.section]));
      await models.alumni.insertMany(students.map(row => ({ schoolId, name: row.name, admission: row.admission, year: year.trim(),
        lastClass: classes.get(String(row.classId)) ?? '', phone: row.phone, email: row.email, mentor: 'No' })));
    }
    return { changed: students.length };
  } },
};
