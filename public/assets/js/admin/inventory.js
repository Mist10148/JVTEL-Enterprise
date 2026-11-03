import { apiGet, apiPost, apiPut, requireUser } from "../api.js";
await requireUser();
const form = document.querySelector("#product-form"),
  rows = document.querySelector("#product-rows"),
  money = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  });
let products = [];
function message(el, text, error = false) {
  el.textContent = text;
  el.dataset.kind = error ? "error" : "success";
}
function cell(text) {
  const td = document.createElement("td");
  td.textContent = text ?? "—";
  return td;
}
function button(text) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn";
  b.textContent = text;
  return b;
}
async function load() {
  try {
    const q = new URLSearchParams();
    if (document.querySelector("#search").value.trim())
      q.set("q", document.querySelector("#search").value.trim());
    products = await apiGet(`inventory.php?${q}`);
    render();
    message(
      document.querySelector("#list-message"),
      `${products.length} products loaded.`,
    );
  } catch (e) {
    message(document.querySelector("#list-message"), e.message, true);
  }
}
function render() {
  rows.replaceChildren();
  products.forEach((p) => {
    const tr = document.createElement("tr");
    tr.append(
      cell(p.sku),
      cell(p.name),
      cell(p.category_name),
      cell(money.format(Number(p.cost_price))),
      cell(money.format(Number(p.selling_price))),
      cell(p.stock_qty),
      cell(p.reorder_point),
    );
    const td = document.createElement("td"),
      edit = button("Edit");
    edit.addEventListener("click", () => {
      for (const [key, value] of Object.entries({
        id: p.id,
        sku: p.sku || "",
        name: p.name,
        category_id: p.category_id || "",
        cost_price: p.cost_price,
        selling_price: p.selling_price,
        stock_qty: p.stock_qty,
        reorder_point: p.reorder_point,
      }))
        form.elements.namedItem(key).value = value;
      document.querySelector("#product-form-title").textContent =
        `Edit ${p.name}`;
      document.querySelector("#cancel-edit").hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    td.append(edit);
    tr.append(td);
    rows.append(tr);
  });
}
try {
  const cats = await apiGet("inventory.php?view=categories");
  const select = document.querySelector("#category");
  cats.forEach((c) => {
    const o = document.createElement("option");
    o.value = c.id;
    o.textContent = c.name;
    select.append(o);
  });
  await load();
} catch (e) {
  message(document.querySelector("#list-message"), e.message, true);
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const id = data.id;
  delete data.id;
  try {
    if (id) await apiPut("inventory.php", { id, ...data });
    else await apiPost("inventory.php", data);
    form.reset();
    form.elements.stock_qty.value = "0";
    form.elements.cost_price.value = "0";
    form.elements.selling_price.value = "0";
    form.elements.reorder_point.value = "0";
    document.querySelector("#product-form-title").textContent = "Add product";
    document.querySelector("#cancel-edit").hidden = true;
    message(
      document.querySelector("#form-message"),
      id ? "Product updated." : "Product added.",
    );
    await load();
  } catch (err) {
    message(document.querySelector("#form-message"), err.message, true);
  }
});
document.querySelector("#cancel-edit").addEventListener("click", () => {
  form.reset();
  form.elements.stock_qty.value = "0";
  form.elements.cost_price.value = "0";
  form.elements.selling_price.value = "0";
  form.elements.reorder_point.value = "0";
  document.querySelector("#product-form-title").textContent = "Add product";
  document.querySelector("#cancel-edit").hidden = true;
});
document.querySelector("#refresh").addEventListener("click", load);
document.querySelector("#search").addEventListener("input", () => {
  clearTimeout(window.inventorySearchTimer);
  window.inventorySearchTimer = setTimeout(load, 250);
});
