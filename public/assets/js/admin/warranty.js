import { apiPost, apiPut, can } from '../api.js';
import { formatDate, formatDateTime, statusLabel } from './format.js';
import { showMessage, showStatus, createCell, createButton, createEmptyRow } from './ui-helpers.js';

export async function mountPage(root, { apiGet, user }) {
  const searchForm = root.querySelector('#warranty-search-form');
  const searchInput = root.querySelector('#warranty-search');
  const warrantyRows = root.querySelector('#warranty-rows');
  const warrantyMessage = root.querySelector('#warranty-message');
  const claimForm = root.querySelector('#claim-form');
  const claimRows = root.querySelector('#claim-rows');
  const claimsMessage = root.querySelector('#claims-message');
  const claimStatus = root.querySelector('#claim-status');

  // Matches warranty.php: approve/deny are manager decisions; later steps need edit access
  const NEXT_STATUSES = {
    new: ['approved', 'denied'],
    approved: ['repaired', 'closed'],
    denied: ['closed'],
    repaired: ['closed'],
    closed: [],
  };
  const isManager = ['owner', 'manager'].includes(user?.role);
  const canCreate = can('warranties', 'create');
  const canEdit = can('warranties', 'edit');

  function badge(status) {
    const span = document.createElement('span');
    // Design colors: new = amber, approved = blue, repaired/active = green, denied/expired = red, others grey
    const kind = { active: 'success', approved: 'info', repaired: 'success', expired: 'danger', denied: 'danger', new: 'warning' }[status];
    span.className = 'badge' + (kind ? ' badge-' + kind : '');
    span.textContent = statusLabel(status);
    const cell = document.createElement('td');
    cell.append(span);
    return cell;
  }

  // Technicians may only update claims linked to a repair assigned to them (warranty.php)
  function canUpdateClaim(claim) {
    if (user?.role !== 'technician') return canEdit;
    return canEdit && claim.technician_id != null && Number(claim.technician_id) === Number(user.id);
  }

  // A cell with a bold main line and an optional muted line underneath
  function stackedCell(main, sub, className = '') {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    const top = document.createElement('span');
    top.className = 'cell-main';
    top.textContent = main === null || main === undefined || main === '' ? '—' : String(main);
    cell.append(top);
    if (sub) {
      const bottom = document.createElement('span');
      bottom.className = 'cell-sub';
      bottom.textContent = sub;
      cell.append(bottom);
    }
    return cell;
  }

  function closeClaimForm() {
    const focusWasInside = claimForm.contains(document.activeElement);
    const opener = warrantyRows.querySelector('tr.is-selected button');
    claimForm.hidden = true;
    warrantyRows.querySelectorAll('tr.is-selected').forEach((row) => row.classList.remove('is-selected'));
    if (focusWasInside) (opener || searchInput).focus();
  }

  let latestSearch = 0;
  let latestClaims = 0;
  let filingClaim = false;
  let hasSearched = false;

  async function searchWarranties() {
    const request = ++latestSearch;
    const term = searchInput.value.trim();
    hasSearched = true;
    showStatus(warrantyMessage, 'Searching…');
    try {
      const warranties = await apiGet('warranty.php?view=warranties&q=' + encodeURIComponent(term));
      if (request !== latestSearch) return;
      showWarranties(warranties);
    } catch (error) {
      if (request === latestSearch) showMessage(warrantyMessage, error.message, true);
    }
  }

  function showWarranties(warranties) {
    warrantyRows.replaceChildren();
    const emptyText = hasSearched ? 'No warranty matches that search.' : 'No warranty records yet.';
    if (warranties.length === 0) warrantyRows.append(createEmptyRow(7, emptyText));
    warranties.forEach((w) => {
      const row = document.createElement('tr');
      const action = document.createElement('td');
      action.className = 'num';
      // The API refuses claims on expired warranties, so don't offer the button
      if (canCreate && w.status !== 'expired') {
        const file = createButton('File claim', 'btn btn-outline btn-sm');
        file.setAttribute('aria-label', 'File claim for ' + (w.coverage || w.receipt_no || 'this warranty'));
        file.addEventListener('click', () => openClaimForm(w, row));
        action.append(file);
      }
      row.append(
        stackedCell(w.coverage || statusLabel(w.source_type), w.coverage ? statusLabel(w.source_type) : ''),
        createCell(w.receipt_no),
        createCell(w.serial_or_imei, 'sku'),
        createCell(w.customer_name || 'Walk-in'),
        createCell(formatDate(w.ends_on)),
        badge(w.status),
        action,
      );
      warrantyRows.append(row);
    });
    showStatus(warrantyMessage, warranties.length + (warranties.length === 1 ? ' warranty.' : ' warranties.'));
  }

  function openClaimForm(warranty, row) {
    warrantyRows.querySelectorAll('tr.is-selected').forEach((r) => r.classList.remove('is-selected'));
    row?.classList.add('is-selected');
    claimForm.hidden = false;
    claimForm.elements.warranty_id.value = warranty.id;
    root.querySelector('#claim-title').textContent = 'File a claim';
    root.querySelector('#claim-subtitle').textContent = [
      warranty.coverage || statusLabel(warranty.source_type),
      warranty.serial_or_imei ? 'IMEI ' + warranty.serial_or_imei : warranty.receipt_no,
      'ends ' + formatDate(warranty.ends_on),
    ].filter(Boolean).join(' · ');
    claimForm.scrollIntoView({ block: 'nearest' });
    claimForm.elements.issue.focus({ preventScroll: true });
  }

  async function loadClaims() {
    const request = ++latestClaims;
    showStatus(claimsMessage, 'Loading claims…');
    try {
      const claims = await apiGet('warranty.php' + (claimStatus.value ? '?status=' + claimStatus.value : ''));
      if (request !== latestClaims) return;
      showClaims(claims);
    } catch (error) {
      if (request !== latestClaims) return;
      claimRows.replaceChildren();
      showMessage(claimsMessage, error.message, true);
    }
  }

  function showClaims(claims) {
    claimRows.replaceChildren();
    if (claims.length === 0) claimRows.append(createEmptyRow(5, 'No claims yet.'));
    claims.forEach((claim) => claimRows.append(claimRow(claim)));
    showStatus(claimsMessage, claims.length + (claims.length === 1 ? ' claim.' : ' claims.'));
  }

  function claimRow(claim) {
    const row = document.createElement('tr');
    const options = (NEXT_STATUSES[claim.status] || []).filter((status) =>
      ['approved', 'denied'].includes(status) ? isManager : canUpdateClaim(claim),
    );

    const update = document.createElement('td');
    if (options.length) {
      const wrap = document.createElement('div');
      wrap.className = 'claim-update';
      const select = document.createElement('select');
      select.className = 'select input-sm';
      select.setAttribute('aria-label', 'New status for ' + claim.claim_no);
      options.forEach((status) => select.append(new Option(statusLabel(status), status)));
      const note = document.createElement('input');
      note.className = 'input input-sm';
      note.maxLength = 2000;
      note.placeholder = 'Resolution note';
      note.setAttribute('aria-label', 'Resolution note for ' + claim.claim_no);
      const save = createButton('Update', 'btn btn-primary btn-sm');
      save.addEventListener('click', async () => {
        save.disabled = true;
        try {
          await apiPut('warranty.php', { id: claim.id, status: select.value, resolution: note.value.trim() });
          showMessage(claimsMessage, claim.claim_no + ' updated.');
          await loadClaims();
        } catch (error) {
          showMessage(claimsMessage, error.message, true);
          save.disabled = false;
        }
      });
      wrap.append(select, note, save);
      update.append(wrap);
    } else {
      update.className = 'claim-resolution';
      update.textContent = claim.resolution || '—';
    }

    row.append(
      stackedCell(claim.claim_no, formatDateTime(claim.created_at)),
      stackedCell(claim.customer_name || 'Walk-in', claim.serial_or_imei ? 'IMEI ' + claim.serial_or_imei : claim.receipt_no),
      createCell(claim.issue, 'claim-issue'),
      badge(claim.status),
      update,
    );
    return row;
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    searchWarranties();
  });
  claimForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    // A double click must not file the same claim twice
    if (filingClaim) return;
    filingClaim = true;
    const submitButton = claimForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    try {
      const claim = await apiPost('warranty.php', {
        warranty_id: Number(claimForm.elements.warranty_id.value),
        issue: claimForm.elements.issue.value.trim(),
      });
      claimForm.reset();
      closeClaimForm();
      showMessage(warrantyMessage, 'Claim ' + claim.claim_no + ' filed.');
      await loadClaims();
    } catch (error) {
      showMessage(warrantyMessage, error.message, true);
    } finally {
      filingClaim = false;
      submitButton.disabled = false;
    }
  });
  root.querySelector('#cancel-claim').addEventListener('click', closeClaimForm);
  root.querySelector('[data-cancel-claim]').addEventListener('click', closeClaimForm);
  claimForm.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeClaimForm();
  });
  claimStatus.addEventListener('change', loadClaims);

  try {
    const { warranties, claims } = await apiGet('warranty.php?view=workspace');
    showWarranties(warranties);
    showClaims(claims);
  } catch (error) {
    showMessage(warrantyMessage, 'Could not load warranties. ' + error.message, true);
    showMessage(claimsMessage, 'Could not load claims. ' + error.message, true);
  }
}
