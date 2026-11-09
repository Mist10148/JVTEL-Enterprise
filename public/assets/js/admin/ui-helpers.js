// Small DOM helpers shared by admin screens. Everything uses textContent, never innerHTML,
// so data from the database cannot inject markup.

// Shows a success (isError = false) or error message in a role="status" element.
export function showMessage(element, text, isError = false) {
  if (!element) return;
  element.textContent = text;
  element.dataset.kind = isError ? 'error' : 'success';
}

// Shows a neutral progress or info message (no success/error colour).
export function showStatus(element, text) {
  if (!element) return;
  element.textContent = text;
  delete element.dataset.kind;
}

export function createCell(value, className = '') {
  const cell = document.createElement('td');
  cell.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
  if (className) cell.className = className;
  return cell;
}

export function createButton(label, className = 'btn btn-small') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  return button;
}

// A full-width row for "no results" and similar table states.
export function createEmptyRow(columnCount, text) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = columnCount;
  cell.className = 'admin-empty';
  cell.textContent = text;
  row.append(cell);
  return row;
}

// Waits for a pause in calls (e.g. typing) before running fn.
export function debounce(fn, wait = 300) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

// Turns rows of plain values into a CSV download.
export function downloadCsv(filename, header, rows) {
  const escape = (value) => {
    const text = value === null || value === undefined ? '' : String(value);
    return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  const csv = [header, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
