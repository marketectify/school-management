import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attendanceSummary } from '../client/attendance-summary.js';

const records = counts => Object.entries(counts).flatMap(([status, count]) => Array.from({ length: count }, () => ({ status })));

test('attendance counts are exclusive while late arrivals count as attending school', () => {
  const summary = attendanceSummary(records({ Present: 91, Absent: 5, 'On leave': 1, Late: 3 }));
  assert.equal(summary.total, 100);
  assert.equal(summary.present, 94);
  assert.equal(summary.rate, 94);
  assert.deepEqual(summary.counts, { Present: 91, Absent: 5, 'On leave': 1, Late: 3 });
  assert.deepEqual(summary.percentages, { Present: 91, Absent: 5, 'On leave': 1, Late: 3 });
});

test('daily change compares attendance rates rather than changes in school size', () => {
  const previous = records({ Present: 90, Absent: 10 });
  assert.equal(attendanceSummary(records({ Present: 190, Absent: 10 }), previous).change, 5);
  assert.equal(attendanceSummary(records({ Present: 80, Absent: 20 }), previous).change, -10);
  assert.equal(attendanceSummary(records({ Present: 180, Absent: 20 }), previous).change, 0);
});

test('missing and unknown attendance is unavailable rather than a made-up percentage', () => {
  const empty = attendanceSummary([{ status: 'Unmarked' }]);
  assert.equal(empty.total, 0);
  assert.equal(empty.rate, null);
  assert.equal(empty.change, null);
  assert.equal(empty.percentages.Present, null);
  assert.equal(attendanceSummary(records({ Present: 2 })).change, null);
  assert.equal(attendanceSummary([], records({ Present: 2 })).change, null);
});

test('attendance percentages keep one decimal place without floating-point trend noise', () => {
  const summary = attendanceSummary(records({ Present: 2, Absent: 1 }), records({ Present: 3, Absent: 1 }));
  assert.equal(summary.rate, 66.7);
  assert.equal(summary.change, -8.3);
});
