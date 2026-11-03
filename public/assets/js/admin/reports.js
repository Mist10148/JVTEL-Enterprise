import { apiGet, requireUser } from "../api.js";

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
const select = document.querySelector("#report");
const message = document.querySelector("#report-message");
const result = document.querySelector("#report-result");
for (const [value, label] of reportOptions) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  if (
    [
      "income_statement",
      "balance_sheet",
      "ar_aging",
      "tax_summary",
      "cash_flow",
    ].includes(value) &&
    !["owner", "bookkeeper"].includes(user?.role)
  )
    option.disabled = true;
  else if (
    ["profit_by_product", "staff_performance"].includes(value) &&
    !["owner", "manager", "bookkeeper"].includes(user?.role)
  )
    option.disabled = true;
  select.append(option);
}
const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 10);
document.querySelector("#to").value = localToday;
document.querySelector("#from").value = `${localToday.slice(0, 8)}01`;

document
  .querySelector("#report-form")
  .addEventListener("submit", async (event) => {
    event.preventDefault();
    result.textContent = "";
    setMessage("Loading report…");
    const params = new URLSearchParams({
      report: select.value,
      from: document.querySelector("#from").value,
      to: document.querySelector("#to").value,
    });
    try {
      const data = await apiGet(`reports.php?${params.toString()}`);
      result.textContent = JSON.stringify(data, null, 2);
      setMessage("Report loaded.");
    } catch (error) {
      setMessage(error.message, "error");
    }
  });

function setMessage(text, kind = "") {
  message.textContent = text;
  if (kind) message.dataset.kind = kind;
  else delete message.dataset.kind;
}
