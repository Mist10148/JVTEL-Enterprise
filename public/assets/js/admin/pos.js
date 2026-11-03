import { apiGet, apiPost, requireUser } from "../api.js";
await requireUser();
const money = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }),
  cart = new Map();
let products = [],
  tax = { tax_rate: 0, tax_enabled: false };
const byId = (id) => document.getElementById(id);
function setMessage(el, text, error = false) {
  el.textContent = text;
  el.dataset.kind = error ? "error" : "success";
}
function td(text) {
  const e = document.createElement("td");
  e.textContent = text;
  return e;
}
async function load() {
  try {
    const q = new URLSearchParams();
    if (byId("product-search").value.trim())
      q.set("q", byId("product-search").value.trim());
    const data = await apiGet(`sales.php?${q}`);
    products = data.products;
    tax = data.checkout || tax;
    const body = byId("catalog-rows");
    body.replaceChildren();
    products.forEach((p) => {
      const tr = document.createElement("tr");
      tr.append(
        td(p.sku),
        td(p.name),
        td(p.stock_qty),
        td(money.format(Number(p.selling_price))),
      );
      const action = td("");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn";
      b.textContent = "Add";
      b.disabled = Number(p.stock_qty) < 1;
      b.addEventListener("click", () => {
        const old = cart.get(Number(p.id));
        if (old && old.qty >= Number(p.stock_qty))
          return setMessage(
            byId("sale-message"),
            `Only ${p.stock_qty} units available for ${p.name}.`,
            true,
          );
        cart.set(Number(p.id), { product: p, qty: (old?.qty || 0) + 1 });
        renderCart();
      });
      action.append(b);
      tr.append(action);
      body.append(tr);
    });
    setMessage(
      byId("product-message"),
      `${products.length} available products.`,
    );
  } catch (e) {
    setMessage(byId("product-message"), e.message, true);
  }
}
function renderCart() {
  const body = byId("cart-rows");
  body.replaceChildren();
  let subtotal = 0;
  cart.forEach(({ product, qty }, id) => {
    const total = Number(product.selling_price) * qty;
    subtotal += total;
    const row = document.createElement("tr");
    row.append(td(product.name));
    const qtyCell = td("");
    const input = document.createElement("input");
    input.type = "number";
    input.min = "1";
    input.max = product.stock_qty;
    input.step = "1";
    input.value = qty;
    input.setAttribute("aria-label", `Quantity for ${product.name}`);
    input.addEventListener("change", () => {
      const n = Number(input.value);
      if (!Number.isInteger(n) || n < 1 || n > Number(product.stock_qty)) {
        input.value = qty;
        return;
      }
      cart.set(id, { product, qty: n });
      renderCart();
    });
    qtyCell.append(input);
    row.append(qtyCell, td(money.format(Number(product.selling_price))));
    const remove = td("");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.textContent = "Remove";
    b.addEventListener("click", () => {
      cart.delete(id);
      renderCart();
    });
    remove.append(b);
    row.append(remove);
    body.append(row);
  });
  const discount = Number(byId("discount").value) || 0;
  const taxAmount = tax.tax_enabled
    ? Math.round(Math.max(0, subtotal - discount) * Number(tax.tax_rate || 0)) /
      100
    : 0;
  byId("subtotal").textContent = money.format(subtotal);
  byId("tax-total").textContent = money.format(taxAmount);
  byId("total").textContent = money.format(
    Math.max(0, subtotal - discount) + taxAmount,
  );
  byId("complete-sale").disabled =
    !cart.size || discount < 0 || discount > subtotal;
}
byId("product-search").addEventListener("input", () => {
  clearTimeout(window.posSearchTimer);
  window.posSearchTimer = setTimeout(load, 250);
});
byId("discount").addEventListener("input", renderCart);
byId("complete-sale").addEventListener("click", async () => {
  const btn = byId("complete-sale");
  btn.disabled = true;
  try {
    const subtotal = [...cart.values()].reduce(
      (s, x) => s + Number(x.product.selling_price) * x.qty,
      0,
    );
    const net = Math.max(0, subtotal - (Number(byId("discount").value) || 0));
    const taxAmount = tax.tax_enabled
      ? Math.round(net * Number(tax.tax_rate || 0)) / 100
      : 0;
    const total = net + taxAmount;
    if (total <= 0) throw new Error("Sale total must be greater than zero.");
    const res = await apiPost("sales.php", {
      customer_id: byId("customer-id").value || null,
      discount: (Number(byId("discount").value) || 0).toFixed(2),
      items: [...cart].map(([product_id, x]) => ({ product_id, qty: x.qty })),
      payments: [
        {
          method: byId("payment-method").value,
          amount: total.toFixed(2),
          reference: byId("payment-reference").value.trim(),
        },
      ],
    });
    cart.clear();
    byId("discount").value = "0";
    byId("customer-id").value = "";
    byId("payment-reference").value = "";
    renderCart();
    setMessage(
      byId("sale-message"),
      `Sale complete · receipt ${res.receipt_no} · ${money.format(Number(res.total))}`,
    );
    await load();
  } catch (e) {
    setMessage(byId("sale-message"), e.message, true);
    renderCart();
  }
});
load();
renderCart();
