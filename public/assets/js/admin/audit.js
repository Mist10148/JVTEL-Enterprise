import { apiGet, requireUser } from "../api.js";

const user = await requireUser();
const message = document.querySelector("#audit-message");
const result = document.querySelector("#audit-result");
if (!["owner", "manager"].includes(user?.role)) {
  message.textContent = "Only an owner or manager can view audit history.";
} else {
  await loadAudit();
  document
    .querySelector("#audit-filters")
    .addEventListener("submit", (event) => {
      event.preventDefault();
      loadAudit();
    });
}

async function loadAudit() {
  const params = new URLSearchParams();
  for (const key of ["from", "to", "action", "entity", "q"]) {
    const value = document.querySelector(`#${key}`).value.trim();
    if (value) params.set(key, value);
  }
  result.textContent = "";
  message.textContent = "Loading audit history…";
  try {
    const rows = await apiGet(`audit.php?${params.toString()}`);
    result.textContent = JSON.stringify(rows, null, 2);
    message.textContent = rows.length
      ? `${rows.length} recent change${rows.length === 1 ? "" : "s"}.`
      : "No changes match these filters.";
  } catch (error) {
    message.textContent = error.message;
    message.dataset.kind = "error";
  }
}
