import React from 'react';
import { Icon } from './icons.jsx';
import './attendance-breakdown.css';

const number = value => new Intl.NumberFormat('en-US').format(value);
const statusCards = [
  ['Present', 'Present', 'userCheck', 'green'],
  ['Absent', 'Absent', 'userX', 'red'],
  ['On leave', 'On Leave', 'userAlert', 'amber'],
  ['Late', 'Late', 'time', 'blue'],
];
const groups = [
  ['students', 'Students', 'family', 'green'],
  ['teachers', 'Teachers', 'teacher', 'indigo'],
  ['staff', 'Staff', 'briefcase', 'blue'],
];
const percent = (value, minimumFractionDigits = 0) => value === null || value === undefined ? '—'
  : new Intl.NumberFormat('en-US', { minimumFractionDigits, maximumFractionDigits: 1 }).format(value) + '%';

export default function AttendanceBreakdown({ summary, groupRates = {} }) {
  const { counts, percentages, total, present, rate, change } = summary;
  const rates = { students: rate, ...groupRates };
  return <article className="erp-card panel erp-attendance" aria-labelledby="attendance-breakdown-title">
    <div className="erp-card-title attendance-heading">
      <small>Today</small><h2 id="attendance-breakdown-title">Attendance Breakdown</h2>
    </div>
    <div className="attendance-body">
      <div className="attendance-summary">
        <div className="attendance-ring" role="img"
          aria-label={rate === null ? 'No student attendance recorded today' : percent(rate) + ' of students with attendance recorded are present, including late arrivals'}>
          <svg viewBox="0 0 128 128" aria-hidden="true" focusable="false">
            <circle className="attendance-ring-track" cx="64" cy="64" r="56" />
            <circle className="attendance-ring-value" cx="64" cy="64" r="56" pathLength="100"
              strokeDasharray={(rate ?? 0) + ' 100'} transform="rotate(-90 64 64)" />
          </svg>
          <strong>{percent(rate)}</strong>
        </div>
        <div className="attendance-summary-copy">
          <div className="attendance-total"><strong>{number(present)}</strong><span>/ {number(total)}</span></div>
          <p>Students present today</p>
          {change !== null && <span className={'attendance-change ' + (change < 0 ? 'negative' : 'positive')}
            title={number(Math.abs(change)) + ' percentage points ' + (change < 0 ? 'below' : 'above') + ' yesterday'}>
            <Icon name={change < 0 ? 'trendDown' : 'arrow'} />{number(Math.abs(change))}% Vs Yesterday
          </span>}
        </div>
      </div>
      <div className="attendance-status-grid">
        {statusCards.map(([status, label, icon, tone]) => <div className={'attendance-status attendance-' + tone} key={status}>
          <span className="attendance-status-icon"><Icon name={icon} /></span>
          <div><strong>{number(counts[status])}</strong><span>{label} · {percent(percentages[status], status === 'Late' ? 1 : 0)}</span></div>
        </div>)}
      </div>
      <section className="attendance-groups" aria-label="Attendance by group">
        <h3>By Group</h3>
        {groups.map(([key, label, icon, tone]) => {
          const value = rates[key];
          const available = typeof value === 'number' && Number.isFinite(value);
          return <div className={'attendance-group attendance-' + tone} key={key}
            title={available ? label + ': ' + percent(value) + ' present today' : 'No attendance recorded for ' + label.toLowerCase() + ' today'}>
            <div className="attendance-group-label"><span><Icon name={icon} />{label}</span><strong>{percent(available ? Math.round(value) : null)}</strong></div>
            <div className="attendance-progress" role={available ? 'progressbar' : undefined}
              aria-label={label + ' attendance'} aria-valuemin={available ? 0 : undefined}
              aria-valuemax={available ? 100 : undefined} aria-valuenow={available ? value : undefined}>
              <span style={{ width: (available ? Math.max(0, Math.min(100, value)) : 0) + '%' }} />
            </div>
          </div>;
        })}
      </section>
    </div>
  </article>;
}
