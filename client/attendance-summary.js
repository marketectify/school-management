const statuses = ['Present', 'Absent', 'On leave', 'Late'];
const percentage = (count, total) => total ? Math.round(count / total * 1000) / 10 : null;

function summarize(records) {
  const counts = Object.fromEntries(statuses.map(status => [status, 0]));
  for (const record of records) {
    if (Object.hasOwn(counts, record.status)) counts[record.status]++;
  }
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const present = counts.Present + counts.Late;
  return {
    counts, total, present, rate: percentage(present, total),
    percentages: Object.fromEntries(statuses.map(status => [status, percentage(counts[status], total)])),
  };
}

export function attendanceSummary(records, previousRecords = []) {
  const current = summarize(records);
  const previous = summarize(previousRecords);
  return {
    ...current,
    change: current.rate === null || previous.rate === null ? null
      : Math.round((current.rate - previous.rate) * 10) / 10,
  };
}
