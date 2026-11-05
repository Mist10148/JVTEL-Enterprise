import { apiGet } from '../api.js';
import { el, formatDate, formatDateTime, setStatus } from './common.js';

const form = document.querySelector('#track-form');
const status = document.querySelector('#track-status');
const result = document.querySelector('#track-result');

const STEPS = ['received', 'diagnosing', 'waiting_parts', 'repairing', 'ready', 'released'];
const LABELS = {
  received: 'Received at the shop',
  diagnosing: 'Checking the problem',
  waiting_parts: 'Waiting for parts',
  repairing: 'Being repaired',
  ready: 'Ready for pickup',
  released: 'Released to customer',
  cancelled: 'Cancelled',
};

function render(job) {
  const card = el('article', 'card result-card');
  const pill = el('span', 'status-pill ' + (job.status === 'ready' || job.status === 'released' ? 'is-good' : job.status === 'cancelled' ? 'is-bad' : ''), LABELS[job.status] || job.status);
  card.append(pill, el('h2', '', job.device), el('p', 'muted', 'Job ' + job.job_no + ' · received ' + formatDate(job.created_at)));
  if (job.promised_on && !['released', 'cancelled'].includes(job.status)) {
    card.append(el('p', '', 'Promised by ' + formatDate(job.promised_on) + '.'));
  }
  if (job.status === 'ready') {
    card.append(el('p', '', 'Your device is ready. Please bring your claim slip when you pick it up.'));
  }

  // Latest time each status was reached, shown along the usual repair steps.
  const reached = {};
  for (const entry of job.history || []) reached[entry.status] = entry.created_at;
  const currentIndex = STEPS.indexOf(job.status);
  const timeline = el('ol', 'timeline');
  timeline.setAttribute('aria-label', 'Repair progress');
  const steps = job.status === 'cancelled' ? [...STEPS.filter((step) => reached[step]), 'cancelled'] : STEPS;
  steps.forEach((step) => {
    if (step === 'waiting_parts' && !reached[step] && job.status !== step) return;
    const index = STEPS.indexOf(step);
    const item = el('li');
    if (step === job.status) {
      item.className = 'is-current';
      item.setAttribute('aria-current', 'step');
    } else if (reached[step] || (index > -1 && index < currentIndex)) {
      item.className = 'is-done';
    }
    item.append(el('strong', '', LABELS[step]));
    if (reached[step]) item.append(el('small', '', formatDateTime(reached[step])));
    timeline.append(item);
  });
  card.append(timeline);
  result.replaceChildren(card);
}

async function lookup(jobNo) {
  result.replaceChildren();
  setStatus(status, 'Looking up your repair…');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const job = await apiGet('repairs.php?job_no=' + encodeURIComponent(jobNo));
    setStatus(status, '');
    render(job);
    history.replaceState(null, '', '?job=' + encodeURIComponent(jobNo));
  } catch (error) {
    setStatus(status, error.status === 404 ? 'No repair was found for that job number. Check your claim slip and try again.' : error.message, 'error');
  } finally {
    button.disabled = false;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const jobNo = form.elements.job_no.value.trim();
  if (!jobNo) {
    setStatus(status, 'Enter the job number from your claim slip.', 'error');
    return;
  }
  lookup(jobNo);
});

// Allows a shareable link such as track.html?job=JOB-261105-ABC123.
const fromLink = new URLSearchParams(window.location.search).get('job');
if (fromLink) {
  form.elements.job_no.value = fromLink;
  lookup(fromLink);
}
