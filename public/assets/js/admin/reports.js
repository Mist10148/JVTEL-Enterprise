import { apiGet, requireUser } from "../api.js";
import { renderReport, labelFor } from "./report-view.js";
import { showMessage, showStatus, downloadCsv } from "./ui-helpers.js";

const user = await requireUser();
const reportOptions = [
  ["sales_summary", "Sales summary"],
  ["payment_methods", "Payment methods"],
  ["inventory", "Low stock"],
  ["repairs", "Repair board summary"],
  ["profit_by_product", "Profit by product"],
  ["staff_performance", "Cashier performance"],
  ["technician_performance", "Technician workload"],
  ["income_statement", "Income statement"],
  ["balance_sheet", "Balance sheet"],
  ["ar_aging", "Repair invoice aging"],
  ["tax_summary", "Tax summary"],
  ["cash_flow", "Recorded cash movement"],
];
const FINANCE_ONLY = ["income_statement", "balance_sheet", "ar_aging", "tax_summary", "cash_flow"];
const COST_REPORTS = ["profit_by_product", "staff_performance"];

const select = document.querySelector("#report");
const message = document.querySelector("#report-message");
const result = document.querySelector("#report-result");
const exportButton = document.querySelector("#export-report");
let lastTable = null;

for (const [value, label] of reportOptions) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  // The API enforces the same limits; disabled options just avoid a dead end.
  if (FINANCE_ONLY.includes(value) && !["owner", "bookkeeper"].includes(user?.role)) {
    option.disabled = true;
    option.textContent += " (owner/bookkeeper)";
  } else if (COST_REPORTS.includes(value) && !["owner", "manager", "bookkeeper"].includes(user?.role)) {
    option.disabled = true;
  }
  select.append(option);
}

const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 10);
document.querySelector("#to").value = localToday;
document.querySelector("#from").value = `${localToday.slice(0, 8)}01`;

document.querySelector("#report-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  result.replaceChildren();
  exportButton.hidden = true;
  showStatus(message, "Loading report…");
  const params = new URLSearchParams({
    report: select.value,
    from: document.querySelector("#from").value,
    to: document.querySelector("#to").value,
  });
  try {
    const data = await apiGet(`reports.php?${params.toString()}`);
    lastTable = renderReport(result, data);
    exportButton.hidden = lastTable.rows.length === 0;
    showStatus(message, select.options[select.selectedIndex].textContent + " loaded.");
  } catch (error) {
    showMessage(message, error.message, true);
  }
});

exportButton.addEventListener("click", () => {
  if (!lastTable || lastTable.rows.length === 0) return;
  downloadCsv(
    `${select.value}-${document.querySelector("#from").value}-to-${document.querySelector("#to").value}.csv`,
    lastTable.columns.map(labelFor),
    lastTable.rows.map((row) => lastTable.columns.map((key) => row[key])),
  );
});
