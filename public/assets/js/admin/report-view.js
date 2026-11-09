// Turns report API responses into summary cards and a table instead of raw JSON.
import { formatPeso, formatDate, formatDateTime } from './format.js';
import { createCell, createEmptyRow } from './ui-helpers.js';

// Field names that hold peso amounts. Counts and quantities stay plain numbers.
const MONEY = /(total|amount|revenue|cost|profit|price|balance|debit|credit|tax|sales|paid|due|expense|cash|income|equity|assets|liabilities|charge|estimate|invoice|movement|bucket|current|days_\d)/i;
const NOT_MONEY = /(count|qty|quantity|_id$|^id$|number|percent|rate|days$|jobs?$|items?$)/i;
const HIDDEN = ['report', 'from', 'to', 'as_of', 'basis', 'data'];

export function labelFor(key) {
  const text = String(key).replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function isMoneyKey(key) {
  return MONEY.test(key) && !NOT_MONEY.test(key);
}

export function formatValue(key, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  if (/(_at|^created|^updated)$/.test(key)) return formatDateTime(value);
  if (/(date|_on)$/.test(key)) return formatDate(value);
  if (isMoneyKey(key) && value !== '' && Number.isFinite(Number(value))) return formatPeso(value);
  return String(value);
}

function summaryCard(label, value) {
  const card = document.createElement('article');
  card.className = 'card admin-stack report-stat';
  const name = document.createElement('span');
  name.textContent = label;
  const amount = document.createElement('strong');
  amount.textContent = value;
  card.append(name, amount);
  return card;
}

// Returns { columns, rows } for CSV export, and renders into the given container.
export function renderReport(container, response) {
  container.replaceChildren();
  const summary = document.createElement('section');
  summary.className = 'accounting-stats';

  // Top-level numbers (e.g. revenue, net income) and nested objects like aging buckets.
  for (const [key, value] of Object.entries(response)) {
    if (HIDDEN.includes(key)) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [innerKey, innerValue] of Object.entries(value)) {
        summary.append(summaryCard(labelFor(innerKey), formatValue(key + '_' + innerKey, innerValue)));
      }
    } else if (!Array.isArray(value)) {
      summary.append(summaryCard(labelFor(key), formatValue(key, value)));
    }
  }

  // A single-row report (e.g. sales summary) is shown as cards too.
  let rows = response.data;
  if (rows && !Array.isArray(rows) && typeof rows === 'object') {
    for (const [key, value] of Object.entries(rows)) {
      summary.append(summaryCard(labelFor(key), formatValue(key, value)));
    }
    rows = [];
  }
  if (summary.children.length > 0) container.append(summary);

  const period = response.as_of
    ? 'As of ' + formatDate(response.as_of)
    : response.from && response.to ? formatDate(response.from) + ' – ' + formatDate(response.to) : '';
  if (period || response.basis) {
    const note = document.createElement('p');
    note.className = 'admin-muted';
    note.textContent = [period, response.basis].filter(Boolean).join(' · ');
    container.append(note);
  }

  rows = Array.isArray(rows) ? rows : [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  if (rows.length > 0 || summary.children.length === 0) {
    const wrap = document.createElement('div');
    wrap.className = 'admin-table-wrap';
    const table = document.createElement('table');
    table.className = 'admin-table';
    const head = document.createElement('thead');
    const headRow = document.createElement('tr');
    columns.forEach((key) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = labelFor(key);
      if (isMoneyKey(key)) th.className = 'numeric';
      headRow.append(th);
    });
    head.append(headRow);
    const body = document.createElement('tbody');
    if (rows.length === 0) {
      body.append(createEmptyRow(Math.max(columns.length, 1), 'No records for this period.'));
    }
    rows.forEach((row) => {
      const tr = document.createElement('tr');
      columns.forEach((key) => tr.append(createCell(formatValue(key, row[key]), isMoneyKey(key) ? 'numeric' : '')));
      body.append(tr);
    });
    table.append(head, body);
    wrap.append(table);
    container.append(wrap);
  }

  return { columns, rows };
}
