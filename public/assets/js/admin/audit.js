import { apiGet, requireUser, can } from "../api.js";
import { formatDateTime } from "./format.js";
import { showMessage, showStatus, createCell, createEmptyRow, downloadCsv } from "./ui-helpers.js";
import { labelFor } from "./report-view.js";

const user = await requireUser();
const message = document.querySelector("#audit-message");
const rowsBody = document.querySelector("#audit-rows");
const exportButton = document.querySelector("#export-audit");
let lastRows = [];

// Short "field: old → new" text so a change can be read at a glance.
function describeChange(oldValue, newValue) {
  const before = oldValue && typeof oldValue === "object" ? oldValue : {};
  const after = newValue && typeof newValue === "object" ? newValue : {};
  const keys = [...new Set([...Object.keys(after), ...Object.keys(before)])];
  const show = (value) =>
    value === null || value === undefined ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return keys
    .slice(0, 6)
    .map((key) => {
      if (!(key in before)) return `${labelFor(key)}: ${show(after[key])}`;
      if (!(key in after)) return `${labelFor(key)}: ${show(before[key])} (removed)`;
      if (show(before[key]) === show(after[key])) return null;
      return `${labelFor(key)}: ${show(before[key])} → ${show(after[key])}`;
    })
    .filter(Boolean)
    .join("; ")
    .slice(0, 400);
}

function render(rows) {
  rowsBody.replaceChildren();
  if (rows.length === 0) {
    rowsBody.append(createEmptyRow(5, "No changes match these filters."));
    return;
  }
  rows.forEach((row) => {
    const tr = document.createElement("tr");
    tr.append(
      createCell(formatDateTime(row.created_at)),
      createCell(row.actor_name || row.actor_email || "System"),
      createCell(labelFor(row.action)),
      createCell(labelFor(row.entity) + (row.entity_id ? ` #${row.entity_id}` : "")),
      createCell(describeChange(row.old_value, row.new_value), "audit-detail"),
    );
    rowsBody.append(tr);
  });
}

async function loadAudit() {
  const params = new URLSearchParams();
  for (const key of ["from", "to", "action", "entity", "q"]) {
    const value = document.querySelector(`#${key}`).value.trim();
    if (value) params.set(key, value);
  }
  showStatus(message, "Loading audit history…");
  try {
    lastRows = await apiGet(`audit.php?${params.toString()}`);
    render(lastRows);
    exportButton.hidden = lastRows.length === 0;
    showStatus(
      message,
      lastRows.length
        ? `${lastRows.length} recent change${lastRows.length === 1 ? "" : "s"}${lastRows.length >= 300 ? " (newest 300 shown)" : ""}.`
        : "No changes match these filters.",
    );
  } catch (error) {
    rowsBody.replaceChildren();
    showMessage(message, error.message, true);
  }
}

if (user && !can("audit")) {
  showMessage(message, "You do not have access to the audit history.", true);
} else if (user) {
  await loadAudit();
  document.querySelector("#audit-filters").addEventListener("submit", (event) => {
    event.preventDefault();
    loadAudit();
  });
  exportButton.addEventListener("click", () => {
    downloadCsv(
      "audit-log.csv",
      ["Time", "User", "Action", "Record", "Record ID", "Before", "After"],
      lastRows.map((row) => [
        row.created_at, row.actor_name || row.actor_email || "System", row.action, row.entity, row.entity_id,
        JSON.stringify(row.old_value ?? null), JSON.stringify(row.new_value ?? null),
      ]),
    );
  });
}
