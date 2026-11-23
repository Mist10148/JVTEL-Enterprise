import { can } from "../api.js";

export async function mountPage(root, { apiGet, user }) {
  if (user) {
    const firstName = String(user.name || "").trim().split(/\s+/)[0];
    root.querySelector("#welcome").textContent = firstName
      ? `${greeting()}, ${firstName}`
      : "Dashboard";
  }
  const canInventory = can("inventory");
  root.querySelector("#manage-inventory").hidden = !canInventory;
  root.querySelector("#hero-inventory").hidden = !canInventory;
  root.querySelector("#low-see-all").hidden = !canInventory;
  root.querySelector("#hero-new-sale").hidden = !can("sales", "create");

  const money = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  });
  const cell = (v, className = "") => {
    const e = document.createElement("td");
    e.textContent = v ?? "—";
    if (className) e.className = className;
    return e;
  };
  const message = root.querySelector("#message");
  const heroDate = root.querySelector("#hero-date");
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
    const truncated = d.low_stock.length < totalNeedingAttention;
    root.querySelector("#low-limit").textContent = truncated
      ? "Showing " + d.low_stock.length + " of " + totalNeedingAttention + " items."
      : d.low_stock.length + (d.low_stock.length === 1 ? " item" : " items") + " to reorder.";

    const rows = root.querySelector("#low-rows");
    d.low_stock.forEach((p) => {
      const tr = document.createElement("tr");
      const item = document.createElement("td");
      const name = document.createElement("span");
      name.className = "cell-main";
      name.textContent = p.name ?? "—";
      item.append(name);
      const status = document.createElement("td");
      status.append(stockBadge(Number(p.stock_qty)));
      tr.append(
        cell(p.sku, "sku"),
        item,
        cell(p.category),
        cell(p.stock_qty, "num"),
        cell(p.reorder_point, "num"),
        status,
      );
      rows.append(tr);
    });

    const empty = d.low_stock.length === 0;
    root.querySelector("#low-empty").hidden = !empty;
    root.querySelector(".table-wrap").hidden = empty;
    root.querySelector("#low-foot").hidden = empty;
    heroDate.textContent = "Business activity for " + formatDay(d.date) + ".";
  } catch (e) {
    heroDate.textContent = "Today’s figures are unavailable.";
    message.textContent = `Could not load the dashboard: ${e.message}`;
    message.dataset.kind = "error";
  }
}

function stockBadge(qty) {
  const badge = document.createElement("span");
  const out = qty <= 0;
  badge.className = "badge " + (out ? "badge-danger" : "badge-warning");
  badge.textContent = out ? "Out of stock" : "Low stock";
  return badge;
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

// "2026-11-23" -> "Monday, November 23, 2026" (read as a calendar day, not UTC midnight)
function formatDay(isoDate) {
  const [y, m, d] = String(isoDate || "").split("-").map(Number);
  if (!y || !m || !d) return String(isoDate || "today");
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(y, m - 1, d));
}
