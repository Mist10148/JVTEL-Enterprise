import { apiGet, apiPost, apiPut, requireUser } from "../api.js";
import { mountCustomerPickers } from "./customer-picker.js";

const statusLabels = {
  received: "Received",
  diagnosing: "Diagnosing",
  waiting_parts: "Waiting for parts",
  repairing: "Repairing",
  ready: "Ready",
  released: "Released",
  cancelled: "Cancelled",
};
const form = document.querySelector("#repair-form");
const formMessage = document.querySelector("#repair-message");
const boardMessage = document.querySelector("#board-message");
const rows = document.querySelector("#repair-rows");
const search = document.querySelector("#search");
const statusFilter = document.querySelector("#status-filter");

const currentUser = await requireUser();
mountCustomerPickers(form);
loadTechnicians();
await loadRepairs();

async function loadTechnicians() {
  const select = document.querySelector("#technician-id");
  try {
    const technicians = await apiGet("repairs.php?view=technicians");
    for (const technician of technicians) {
      select.append(new Option(technician.name, technician.id));
    }
  } catch (error) {
    /* Intake still works; the job can be assigned later. */
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  const payload = {
    device: values.device,
    problem: values.problem,
    customer_id: values.customer_id || null,
    technician_id: values.technician_id || null,
    serial_or_imei: values.serial_or_imei || null,
    promised_on: values.promised_on || null,
    condition_notes: values.condition_notes || null,
    accessories: values.accessories || null,
  };
  try {
    const job = await apiPost("repairs.php", payload);
    form.reset();
    form.querySelector("[data-customer-picker]")?.resetPicker?.();
    setMessage(formMessage, `Repair job ${job.job_no} created.`, "success");
    await loadRepairs();
  } catch (error) {
    setMessage(formMessage, error.message, "error");
  }
});

document.querySelector("#refresh").addEventListener("click", loadRepairs);
statusFilter.addEventListener("change", loadRepairs);
search.addEventListener("search", loadRepairs);
search.addEventListener("keydown", (event) => {
  if (event.key === "Enter") loadRepairs();
});

async function loadRepairs() {
  rows.replaceChildren();
  setMessage(boardMessage, "Loading repairs…");
  const params = new URLSearchParams();
  if (statusFilter.value) params.set("status", statusFilter.value);
  if (search.value.trim()) params.set("q", search.value.trim());
  try {
    const repairs = await apiGet(`repairs.php?${params.toString()}`);
    if (!repairs.length) {
      setMessage(boardMessage, "No repair jobs match these filters.");
      return;
    }
    for (const repair of repairs) rows.append(createRepairRow(repair));
    setMessage(
      boardMessage,
      `${repairs.length} repair job${repairs.length === 1 ? "" : "s"}.`,
    );
  } catch (error) {
    setMessage(boardMessage, error.message, "error");
  }
}

function createRepairRow(repair) {
  const row = document.createElement("tr");
  const identity = document.createElement("td");
  const job = document.createElement("strong");
  job.textContent = repair.job_no;
  const meta = document.createElement("div");
  meta.className = "admin-muted";
  meta.textContent = `${repair.technician_name || "Unassigned"}${repair.promised_on ? ` · Due ${repair.promised_on}` : ""}`;
  identity.append(job, meta);

  const device = document.createElement("td");
  device.textContent = `${repair.device}${repair.customer_name ? ` · ${repair.customer_name}` : ""}`;
  const statusCell = document.createElement("td");
  const estimate = document.createElement("td");
  estimate.textContent = `${repair.estimate ?? "No estimate"}${repair.approved_at ? " · approved" : ""}`;
  const labor = document.createElement("td");
  labor.textContent = repair.labor_charge;
  const action = document.createElement("td");
  if (["owner", "manager", "technician"].includes(currentUser?.role))
    action.append(makeRepairEditor(repair));
  else action.textContent = "View only";
  row.append(identity, device, statusCell, estimate, labor, action);

  const status = document.createElement("span");
  status.textContent = statusLabels[repair.status] || repair.status;
  statusCell.append(status);
  return row;
}

function makeRepairEditor(repair) {
  const wrapper = document.createElement("form");
  wrapper.className = "admin-stack";
  const status = document.createElement("select");
  status.setAttribute("aria-label", `New status for ${repair.job_no}`);
  for (const [value, label] of Object.entries(statusLabels)) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = value === repair.status;
    status.append(option);
  }
  const estimate = document.createElement("input");
  estimate.type = "number";
  estimate.min = "0";
  estimate.step = "0.01";
  estimate.placeholder = "Estimate";
  estimate.setAttribute("aria-label", `Estimate for ${repair.job_no}`);
  estimate.value = repair.estimate ?? "";
  const labor = document.createElement("input");
  labor.type = "number";
  labor.min = "0";
  labor.step = "0.01";
  labor.placeholder = "Labor";
  labor.setAttribute("aria-label", `Labor charge for ${repair.job_no}`);
  labor.value = repair.labor_charge ?? "0";
  const approvedLabel = document.createElement("label");
  const approved = document.createElement("input");
  approved.type = "checkbox";
  approved.checked = Boolean(repair.approved_at);
  approvedLabel.append(approved, document.createTextNode(" Customer approved"));
  const button = document.createElement("button");
  button.type = "submit";
  button.className = "btn";
  button.textContent = "Save";
  const feedback = document.createElement("span");
  feedback.className = "admin-message";
  wrapper.append(status, estimate, labor, approvedLabel, button, feedback);
  wrapper.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    try {
      await apiPut("repairs.php", {
        id: repair.id,
        status: status.value === repair.status ? undefined : status.value,
        estimate: estimate.value === "" ? null : estimate.value,
        labor_charge: labor.value,
        approved: approved.checked,
      });
      setMessage(feedback, "Saved.", "success");
      await loadRepairs();
    } catch (error) {
      setMessage(feedback, error.message, "error");
      button.disabled = false;
    }
  });
  return wrapper;
}

function setMessage(element, message, kind = "") {
  element.textContent = message;
  if (kind) element.dataset.kind = kind;
  else delete element.dataset.kind;
}
