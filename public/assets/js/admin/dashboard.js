import { apiGet, requireUser } from "../api.js";
const user = await requireUser();
if (user)
  document.querySelector("#welcome").textContent =
    `Welcome, ${user.name}. Here is today's shop activity.`;
const money = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const cell = (v) => {
  const e = document.createElement("td");
  e.textContent = v ?? "—";
  return e;
};
try {
  const d = await apiGet("dashboard.php");
  document.querySelector("#sales-total").textContent = money.format(
    Number(d.sales.sales_total),
  );
  document.querySelector("#sales-count").textContent =
    `${d.sales.transaction_count} completed sales`;
  document.querySelector("#low-count").textContent = d.low_stock.length;
  document.querySelector("#repair-count").textContent = d.repair_open;
  document.querySelector("#overdue-count").textContent =
    `${d.repair_overdue} overdue`;
  document.querySelector("#ready-count").textContent = d.repair_ready;
  const rows = document.querySelector("#low-rows");
  d.low_stock.forEach((p) => {
    const tr = document.createElement("tr");
    tr.append(
      cell(p.sku),
      cell(p.name),
      cell(p.category),
      cell(p.stock_qty),
      cell(p.reorder_point),
    );
    rows.append(tr);
  });
  document.querySelector("#low-empty").hidden = d.low_stock.length > 0;
  const summary = document.querySelector("#repair-summary");
  d.repairs.forEach((r) => {
    const p = document.createElement("span");
    p.className = "card";
    p.textContent = `${r.status.replaceAll("_", " ")}: ${r.job_count}`;
    summary.append(p);
  });
  document.querySelector("#message").textContent =
    `Business activity for ${d.date}.`;
} catch (e) {
  document.querySelector("#message").textContent =
    `Could not load the dashboard: ${e.message}`;
  document.querySelector("#message").dataset.kind = "error";
}
