import { can } from "../api.js";

export async function mountPage(root, { apiGet, user }) {
  if (user)
    root.querySelector("#welcome").textContent =
      `Welcome, ${user.name}. Here is today's shop activity.`;
  root.querySelector("#manage-inventory").hidden = !can("inventory");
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
    root.querySelector("#sales-total").textContent = money.format(
      Number(d.sales.sales_total),
    );
    const transactionCount = Number(d.sales.transaction_count);
    root.querySelector("#sales-count").textContent =
      transactionCount + (transactionCount === 1 ? " completed sale" : " completed sales");
    root.querySelector("#low-count").textContent = d.low_stock_count;
    root.querySelector("#out-count").textContent = d.out_of_stock_count;
    const totalNeedingAttention = Number(d.low_stock_count) + Number(d.out_of_stock_count);
    const limit = root.querySelector("#low-limit");
    limit.hidden = d.low_stock.length >= totalNeedingAttention;
    limit.textContent = 'Showing ' + d.low_stock.length + ' of ' + totalNeedingAttention + ' items.';
    const rows = root.querySelector("#low-rows");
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
    root.querySelector("#low-empty").hidden = d.low_stock.length > 0;
    root.querySelector("#message").textContent =
      `Business activity for ${d.date}.`;
  } catch (e) {
    root.querySelector("#message").textContent =
      `Could not load the dashboard: ${e.message}`;
    root.querySelector("#message").dataset.kind = "error";
  }
}
