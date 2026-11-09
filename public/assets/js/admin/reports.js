import { apiGet, requireUser } from "../api.js";
import { renderReport } from "./report-view.js";
import { showMessage, showStatus } from "./ui-helpers.js";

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
const exportButtons = ["#export-csv", "#export-excel", "#export-pdf"].map((id) =>
  document.querySelector(id),
);
let loadedReport = null;

for (const [value, label] of reportOptions) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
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
  loadedReport = null;
  exportButtons.forEach((button) => (button.disabled = true));
  showStatus(message, "Loading report…");
  const params = new URLSearchParams({
    report: select.value,
    from: document.querySelector("#from").value,
    to: document.querySelector("#to").value,
  });
  try {
    const data = await apiGet(`reports.php?${params.toString()}`);
    loadedReport = data;
    renderReport(result, data);
    exportButtons.forEach((button) => (button.disabled = false));
    showMessage(message, select.options[select.selectedIndex].textContent + " loaded.");
  } catch (error) {
    showMessage(message, error.message, true);
  }
});

document.querySelector("#export-csv").addEventListener("click", () => {
  if (loadedReport) downloadReport("csv", csvText(loadedReport));
});
document.querySelector("#export-excel").addEventListener("click", () => {
  if (loadedReport) downloadReport("xls", excelHtml(loadedReport));
});
document.querySelector("#export-pdf").addEventListener("click", () => {
  if (!loadedReport) return;
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    showMessage(message, "Allow pop-ups to print or save this report as PDF.", true);
    return;
  }
  printWindow.document.write(
    `<title>${escapeHtml(loadedReport.report || "Report")}</title><pre>${escapeHtml(JSON.stringify(loadedReport, null, 2))}</pre>`,
  );
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
});

function rowsFor(data) {
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.data?.rows)) return data.data.rows;
  return [{ report: data.report, from: data.from, to: data.to, result: JSON.stringify(data.data) }];
}

function csvText(data) {
  const rows = rowsFor(data);
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return [columns, ...rows.map((row) => columns.map((key) => row[key] ?? ""))]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

function csvCell(value) {
  let text = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
  if (/^[\s]*[=+@]/.test(text) || (/^[\s]*-/.test(text) && !/^\s*-?\d+(\.\d+)?\s*$/.test(text))) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

function excelHtml(data) {
  const rows = rowsFor(data);
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return `<meta charset="utf-8"><table><thead><tr>${columns.map((key) => `<th>${escapeHtml(key)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${columns.map((key) => `<td>${escapeHtml(safeSpreadsheetValue(row[key] ?? ""))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

function safeSpreadsheetValue(value) {
  const text = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
  return /^[\s]*[=+@]/.test(text) || (/^[\s]*-/.test(text) && !/^\s*-?\d+(\.\d+)?\s*$/.test(text))
    ? `'${text}`
    : text;
}

function escapeHtml(value) {
  const text = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
  return text.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function downloadReport(extension, content) {
  const blob = new Blob(["\ufeff", content], {
    type: extension === "csv" ? "text/csv;charset=utf-8" : "application/vnd.ms-excel;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${loadedReport.report || "report"}-${loadedReport.from || ""}-to-${loadedReport.to || ""}.${extension}`;
  link.click();
  URL.revokeObjectURL(link.href);
}
