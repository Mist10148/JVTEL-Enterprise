// Small helpers for talking to the PHP API.
// Usage in a page script:
//   import { apiGet, apiPost } from '../api.js';
//   const products = await apiGet('products.php?q=iphone');

// Works with both "php -S" and XAMPP sub-folders because it is relative to this file.
const API_BASE = new URL("../../api/", import.meta.url);

// Preview mode shows admin screens with sample data and no PHP/database. It is a
// local design aid only: it can never turn on for a deployed site or a public page.
const PREVIEW_KEY = "msmease-admin-preview";
const PREVIEW_DATA_KEY = "msmease-admin-preview-data";
const localHost = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(
  window.location.hostname,
);
const adminPage = window.location.pathname.includes("/admin/");
const previewAllowed = localHost && adminPage;
const liveServerPreview = ["5500", "5501"].includes(window.location.port);
const previewRequested =
  previewAllowed &&
  (new URLSearchParams(window.location.search).get("preview") === "1" ||
    liveServerPreview);
if (previewRequested) {
  try {
    sessionStorage.setItem(PREVIEW_KEY, "1");
  } catch (error) {
    /* Preview still works for this page. */
  }
}
let previewMode = previewRequested;
try {
  previewMode ||= previewAllowed && sessionStorage.getItem(PREVIEW_KEY) === "1";
} catch (error) {
  /* Storage may be disabled. */
}

// Leaves preview mode and returns to the real sign-in page.
export function exitAdminPreview() {
  try {
    sessionStorage.removeItem(PREVIEW_KEY);
    sessionStorage.removeItem(PREVIEW_DATA_KEY);
  } catch (error) {
    /* Reload normally. */
  }
  window.location.href = new URL("../../admin/login.html", import.meta.url);
}

let csrfToken = "";

export function setCsrfToken(token) {
  csrfToken = token;
}

export function isAdminPreviewMode() {
  return previewMode;
}

async function request(method, path, body) {
  if (previewMode) return previewRequest(method, path, body);

  const options = {
    method: method,
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
  };

  if (csrfToken) {
    options.headers["X-CSRF-Token"] = csrfToken;
  }

  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(new URL(path, API_BASE), options);

  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error("The server did not send back JSON");
  }

  if (!result.ok) {
    const apiError = new Error(result.error || "Request failed");
    apiError.status = response.status;
    throw apiError;
  }

  return result.data;
}

export function apiGet(path) {
  return request("GET", path);
}

export function apiPost(path, body) {
  return request("POST", path, body);
}

export function apiPut(path, body) {
  return request("PUT", path, body);
}

export function apiDelete(path) {
  return request("DELETE", path);
}

// Keep file uploads available to existing AI knowledge tools. Preview mode
// must never attempt to send a file to the PHP server.
export async function apiUpload(path, formData) {
  if (previewMode) {
    throw new Error("File uploads are unavailable in preview mode.");
  }

  const headers = {};
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }

  const response = await fetch(new URL(path, API_BASE), {
    method: "POST",
    headers,
    body: formData,
    credentials: "same-origin",
  });

  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error("The server did not send back JSON");
  }

  if (!result.ok) {
    const uploadError = new Error(result.error || "Upload failed");
    uploadError.status = response.status;
    throw uploadError;
  }

  return result.data;
}

// Admin page names that may be used as a ?next= target after sign-in.
export function isSafeAdminPage(pageName) {
  return (
    typeof pageName === "string" &&
    /^[a-z][a-z-]*\.html$/.test(pageName) &&
    pageName !== "login.html"
  );
}

let currentPermissions = null;

// Feature permissions for the signed-in user ({ feature: { view, create, edit, delete } }).
export function userPermissions() {
  return currentPermissions || {};
}

export function can(feature, action = "view") {
  return Boolean(userPermissions()[feature]?.[action]);
}

const PREVIEW_FEATURES = [
  "dashboard", "sales", "inventory", "repairs", "purchases", "customers", "warranties",
  "website", "accounting", "reports", "audit", "user_management", "settings",
];

let userRequest = null;

// For admin pages: returns the signed-in user or sends them to the login page.
// The result is shared, so the admin shell and the page script make one request.
export function requireUser() {
  userRequest ||= loadUser();
  return userRequest;
}

async function loadUser() {
  if (previewMode) {
    showPreviewNotice();
    currentPermissions = Object.fromEntries(
      PREVIEW_FEATURES.map((feature) => [
        feature,
        { view: true, create: true, edit: true, delete: true },
      ]),
    );
    return {
      id: 1,
      business_id: 1,
      name: "Preview Owner",
      email: "preview@example.test",
      role: "owner",
    };
  }

  try {
    const data = await apiGet("auth/me.php");
    setCsrfToken(data.csrf_token);
    currentPermissions = data.permissions || {};
    return data.user;
  } catch (error) {
    const loginUrl = new URL("../../admin/login.html", import.meta.url);
    const pageName = window.location.pathname.split("/").pop();
    if (isSafeAdminPage(pageName)) {
      loginUrl.searchParams.set("next", pageName + window.location.search);
    }
    window.location.href = loginUrl;
    return null;
  }
}

// Local, session-only demo data. Normal pages still use the real authenticated API.
function previewState() {
  const key = PREVIEW_DATA_KEY;
  try {
    const saved = sessionStorage.getItem(key);
    if (saved) {
      const state = JSON.parse(saved);
      state.reconciliationImports ||= [];
      state.reconciliationLines ||= [];
      return state;
    }
  } catch (error) {
    /* Start with fresh sample data. */
  }
  return {
    accounts: [
      {
        id: 1,
        code: "1000",
        name: "Cash",
        account_type: "asset",
        is_system: true,
        is_active: true,
        total_debits: "12500.00",
        total_credits: "4200.00",
      },
      {
        id: 2,
        code: "1010",
        name: "E-wallets and bank",
        account_type: "asset",
        is_system: true,
        is_active: true,
        total_debits: "8200.00",
        total_credits: "3100.00",
      },
      {
        id: 3,
        code: "1200",
        name: "Inventory",
        account_type: "asset",
        is_system: true,
        is_active: true,
        total_debits: "25000.00",
        total_credits: "6000.00",
      },
      {
        id: 4,
        code: "4000",
        name: "Sales revenue",
        account_type: "revenue",
        is_system: true,
        is_active: true,
        total_debits: "0.00",
        total_credits: "18000.00",
      },
      {
        id: 5,
        code: "5000",
        name: "Cost of goods sold",
        account_type: "expense",
        is_system: true,
        is_active: true,
        total_debits: "7000.00",
        total_credits: "0.00",
      },
    ],
    products: [
      {
        id: 1,
        sku: "DEMO-001",
        name: "USB-C charger 20W",
        category_id: 1,
        category_name: "Chargers",
        cost_price: "280.00",
        selling_price: "450.00",
        stock_qty: 12,
        reorder_point: 5,
      },
      {
        id: 2,
        sku: "DEMO-002",
        name: "Tempered glass · iPhone 13",
        category_id: 2,
        category_name: "Accessories",
        cost_price: "70.00",
        selling_price: "180.00",
        stock_qty: 3,
        reorder_point: 6,
      },
      {
        id: 3,
        sku: "DEMO-003",
        name: "USB-C cable 1m",
        category_id: 1,
        category_name: "Chargers",
        cost_price: "65.00",
        selling_price: "150.00",
        stock_qty: 18,
        reorder_point: 8,
      },
    ],
    repairs: [
      {
        id: 1,
        job_no: "REP-DEMO-001",
        device: "Samsung A54",
        customer_name: "Sample Customer",
        technician_name: "Alex Technician",
        promised_on: "",
        status: "diagnosing",
        estimate: "1200.00",
        approved_at: null,
        labor_charge: "0.00",
      },
      {
        id: 2,
        job_no: "REP-DEMO-002",
        device: "iPhone 12",
        customer_name: "Walk-in Customer",
        technician_name: "Unassigned",
        promised_on: "",
        status: "ready",
        estimate: "2500.00",
        approved_at: "2026-11-01",
        labor_charge: "800.00",
      },
    ],
    journals: [
      {
        id: 1,
        entry_no: "JRN-DEMO-001",
        entry_date: new Date().toISOString().slice(0, 10),
        memo: "Sample opening cash balance",
        source_type: "manual",
        status: "posted",
        created_by_name: "Preview Owner",
        debit_total: "5000.00",
      },
    ],
    users: [
      {
        id: 1,
        name: "Preview Owner",
        email: "preview@example.test",
        role: "owner",
        is_active: true,
      },
      {
        id: 2,
        name: "Alex Technician",
        email: "alex@example.test",
        role: "technician",
        is_active: true,
      },
    ],
    business: {
      id: 1,
      name: "JVTEL Enterprise",
      tagline: "Gadgets, repairs, and service",
      phone: "(033) 000 0000",
      email: "hello@example.test",
      address: "Iloilo City",
      hours: "Mon–Sat, 9:00 AM–6:00 PM",
      vat_registered: false,
    },
    checkout: { tax_rate: 0, tax_enabled: false },
    permissions: {},
    modules: {},
    reconciliationImports: [],
    reconciliationLines: [],
  };
}

function savePreviewState(state) {
  try {
    sessionStorage.setItem(PREVIEW_DATA_KEY, JSON.stringify(state));
  } catch (error) {
    /* Keep changes in memory for this request. */
  }
}

function previewRequest(method, path, body = {}) {
  const url = new URL(path, API_BASE);
  const route = url.pathname.split("/").pop();
  const state = previewState();
  const done = (data) => {
    savePreviewState(state);
    return data;
  };

  if (route === "dashboard.php") {
    const low = state.products.filter((p) => p.stock_qty <= p.reorder_point);
    const openRepairs = state.repairs.filter(
      (r) => !["released", "cancelled"].includes(r.status),
    );
    return {
      date: new Date().toISOString().slice(0, 10),
      sales: {
        transaction_count: state.journals.length,
        sales_total: "12450.00",
      },
      low_stock: low,
      repairs: [
        { status: "diagnosing", job_count: 1 },
        { status: "ready", job_count: 1 },
      ],
      repair_open: openRepairs.length,
      repair_ready: openRepairs.filter((r) => r.status === "ready").length,
      repair_overdue: 0,
    };
  }
  if (route === "inventory.php" && method === "GET") {
    if (url.searchParams.get("view") === "movements") return [];
    if (url.searchParams.get("view") === "categories")
      return [
        { id: 1, name: "Chargers" },
        { id: 2, name: "Accessories" },
      ];
    const q = (url.searchParams.get("q") || "").toLowerCase();
    const lowOnly = url.searchParams.get("view") === "low_stock";
    return state.products.filter(
      (p) =>
        (!q || `${p.name} ${p.sku}`.toLowerCase().includes(q)) &&
        (!lowOnly || p.stock_qty <= p.reorder_point),
    );
  }
  if (route === "inventory.php" && method === "POST") {
    const product = {
      ...body,
      id: Date.now(),
      category_name: "",
      stock_qty: Number(body.stock_qty),
      cost_price: Number(body.cost_price).toFixed(2),
      selling_price: Number(body.selling_price).toFixed(2),
      reorder_point: Number(body.reorder_point),
    };
    state.products.push(product);
    return done({ id: product.id, sku: product.sku, name: product.name });
  }
  if (route === "inventory.php" && method === "PUT") {
    state.products = state.products.map((p) =>
      Number(p.id) === Number(body.id)
        ? {
            ...p,
            ...body,
            stock_qty: p.stock_qty,
            cost_price: Number(body.cost_price).toFixed(2),
            selling_price: Number(body.selling_price).toFixed(2),
          }
        : p,
    );
    return done({ id: body.id, name: body.name });
  }
  if (route === "sales.php" && method === "GET") {
    const view = url.searchParams.get("view");
    const sales = state.sales || [];
    if (view === "history") return { sales };
    if (view === "receipt") {
      const sale = sales.find((s) => String(s.id) === url.searchParams.get("id"));
      if (!sale) throw new Error("Receipt not found");
      return {
        business: state.business,
        sale: { ...sale, subtotal: sale.total, discount: "0.00", tax: "0.00", customer_name: null },
        items: sale.items,
        payments: sale.payments,
      };
    }
    const q = (url.searchParams.get("q") || "").toLowerCase();
    return {
      payment_methods: ["cash", "gcash", "maya", "card", "bank"],
      products: state.products.filter(
        (p) =>
          p.stock_qty > 0 &&
          (!q || `${p.name} ${p.sku}`.toLowerCase().includes(q)),
      ),
      checkout: state.checkout,
    };
  }
  if (route === "sales.php" && method === "POST") {
    for (const item of body.items || []) {
      const p = state.products.find(
        (x) => Number(x.id) === Number(item.product_id),
      );
      if (p) p.stock_qty = Math.max(0, p.stock_qty - Number(item.qty));
    }
    const result = {
      id: Date.now(),
      receipt_no: `DEMO-${Date.now().toString().slice(-6)}`,
      total: (body.payments || [])
        .reduce((sum, p) => sum + Number(p.amount), 0)
        .toFixed(2),
    };
    state.sales = state.sales || [];
    state.sales.unshift({
      id: result.id,
      receipt_no: result.receipt_no,
      created_at: new Date().toISOString(),
      total: result.total,
      status: "completed",
      cashier_name: "Preview Owner",
      item_count: (body.items || []).reduce((n, item) => n + Number(item.qty), 0),
      payment_methods: (body.payments || []).map((p) => p.method).join(", "),
      items: (body.items || []).map((item) => {
        const p = state.products.find((x) => Number(x.id) === Number(item.product_id)) || {};
        return {
          name: p.name || "Item",
          qty: item.qty,
          unit_price: p.selling_price || "0.00",
          line_total: (Number(p.selling_price || 0) * Number(item.qty)).toFixed(2),
        };
      }),
      payments: body.payments || [],
    });
    state.journals.unshift({
      id: result.id,
      entry_no: result.receipt_no,
      entry_date: new Date().toISOString().slice(0, 10),
      memo: "Preview sale",
      source_type: "sale",
      created_by_name: "Preview Owner",
      debit_total: result.total,
    });
    return done(result);
  }
  if (route === "settings.php" && method === "GET")
    return { business: state.business, checkout: state.checkout };
  if (route === "settings.php" && method === "PUT") {
    if (body.action === "profile")
      state.business = { ...state.business, ...body };
    if (body.action === "checkout")
      state.checkout = {
        tax_rate: Number(body.tax_rate),
        tax_enabled: body.tax_enabled === "true",
      };
    return done({ saved: true });
  }
  if (route === "accounting.php" && method === "GET") {
    const view = url.searchParams.get("view");
    if (view === "accounts") return state.accounts;
    if (view === "journals")
      return {
        from: url.searchParams.get("from"),
        to: url.searchParams.get("to"),
        journals: state.journals,
      };
    if (view === "ledger")
      return {
        account:
          state.accounts.find(
            (a) => String(a.id) === url.searchParams.get("account_id"),
          ) || state.accounts[0],
        from: url.searchParams.get("from"),
        to: url.searchParams.get("to"),
        opening_balance: "0.00",
        entries: [],
      };
    return [];
  }
  if (route === "accounting.php" && method === "POST") {
    if (body.action === "create_account") {
      const item = {
        ...body,
        id: Date.now(),
        account_type: body.account_type,
        is_active: true,
        is_system: false,
        total_debits: 0,
        total_credits: 0,
      };
      state.accounts.push(item);
      return done(item);
    }
    if (body.action === "journal") {
      const item = {
        id: Date.now(),
        entry_no: `JRN-DEMO-${Date.now().toString().slice(-5)}`,
        entry_date: body.entry_date,
        memo: body.memo,
        source_type: "manual",
        created_by_name: "Preview Owner",
        debit_total: (body.lines || [])
          .reduce((n, line) => n + Number(line.debit || 0), 0)
          .toFixed(2),
      };
      state.journals.unshift(item);
      return done(item);
    }
    return done({ saved: true });
  }
  if (route === "accounting.php" && method === "PUT") {
    state.accounts = state.accounts.map((a) =>
      Number(a.id) === Number(body.id) ? { ...a, ...body } : a,
    );
    return done({ saved: true });
  }
  if (route === "repairs.php" && method === "GET") {
    const status = url.searchParams.get("status");
    const q = (url.searchParams.get("q") || "").toLowerCase();
    return state.repairs.filter(
      (r) =>
        (!status || r.status === status) &&
        (!q ||
          `${r.job_no} ${r.device} ${r.customer_name}`
            .toLowerCase()
            .includes(q)),
    );
  }
  if (route === "repairs.php" && method === "POST") {
    const job = {
      id: Date.now(),
      job_no: `REP-DEMO-${Date.now().toString().slice(-5)}`,
      device: body.device,
      problem: body.problem,
      customer_name: "Walk-in Customer",
      technician_name: "Unassigned",
      promised_on: body.promised_on || "",
      status: "received",
      estimate: null,
      labor_charge: "0.00",
    };
    state.repairs.unshift(job);
    return done(job);
  }
  if (route === "repairs.php" && method === "PUT") {
    state.repairs = state.repairs.map((r) =>
      Number(r.id) === Number(body.id)
        ? {
            ...r,
            ...body,
            approved_at: body.approved ? new Date().toISOString() : null,
          }
        : r,
    );
    return done({ saved: true });
  }
  if (route === "users.php" && method === "GET") return state.users;
  if (route === "users.php" && method === "POST") {
    if (body.action === "reset_password") return done({ saved: true });
    const user = {
      id: Date.now(),
      name: body.name,
      email: body.email,
      role: body.role,
      is_active: true,
    };
    state.users.push(user);
    return done(user);
  }
  if (route === "users.php" && method === "PUT") {
    state.users = state.users.map((u) =>
      Number(u.id) === Number(body.id) ? { ...u, ...body } : u,
    );
    return done({ saved: true });
  }
  if (route === "permissions.php" && method === "GET")
    return {
      roles: ["owner", "manager", "cashier", "technician", "bookkeeper"],
      features: PREVIEW_FEATURES,
      permissions: state.permissions,
      modules: state.modules,
    };
  if (route === "permissions.php" && method === "POST") {
    state.permissions = body.permissions || {};
    state.modules = body.modules || {};
    return done({ updated: (body.permissions || []).length });
  }
  if (route === "audit.php" && method === "GET") return [];
  if (route === "reconciliation.php" && method === "GET") {
    const view = url.searchParams.get("view");
    if (view === "accounts") return state.accounts.filter((a) => a.account_type === "asset" && a.is_active && (/^10/.test(a.code) || /cash|bank|wallet|gcash|maya/i.test(a.name))).map((a) => ({ id: a.id, code: a.code, name: a.name }));
    if (view === "imports") return state.reconciliationImports.map((item) => ({ ...item, matched_count: state.reconciliationLines.filter((line) => line.import_id === item.id && line.matched_journal_line_id).length }));
    if (view === "lines") return state.reconciliationLines.filter((line) => line.import_id === Number(url.searchParams.get("import_id")));
    if (view === "candidates") {
      const line = state.reconciliationLines.find((item) => item.id === Number(url.searchParams.get("line_id")));
      if (!line || line.matched_journal_line_id) return [];
      return [{ journal_line_id: 900000 + line.id, entry_date: line.transaction_date, entry_no: `JRN-DEMO-${line.id}`, memo: `Preview match: ${line.description}`, description: line.reference || "Sample exact amount match", amount: Number(line.amount).toFixed(2) }];
    }
  }
  if (route === "reconciliation.php" && method === "POST") {
    if (body.action === "import") {
      const id = Date.now();
      state.reconciliationImports.unshift({ id, account_id: Number(body.account_id), account_code: state.accounts.find((a) => Number(a.id) === Number(body.account_id))?.code || "", account_name: state.accounts.find((a) => Number(a.id) === Number(body.account_id))?.name || "", source_name: body.filename || "statement.csv", row_count: body.rows.length, imported_at: new Date().toISOString() });
      body.rows.forEach((row, index) => state.reconciliationLines.push({ id: id + index + 1, import_id: id, row_number: index + 1, transaction_date: row.date, description: row.description, reference: row.reference || "", amount: Number(row.amount).toFixed(2), matched_journal_line_id: null }));
      return done({ id, row_count: body.rows.length });
    }
    const line = state.reconciliationLines.find((item) => item.id === Number(body.line_id));
    if (!line) throw new Error("Statement row not found.");
    if (body.action === "match") { line.matched_journal_line_id = Number(body.journal_line_id); line.matched_entry_no = `JRN-DEMO-${line.id}`; line.matched_memo = `Preview match: ${line.description}`; line.matched_entry_date = line.transaction_date; return done({ matched: true }); }
    if (body.action === "unmatch") { line.matched_journal_line_id = null; delete line.matched_entry_no; delete line.matched_memo; delete line.matched_entry_date; return done({ matched: false }); }
  }
  if (route === "reports.php" && method === "GET")
    return {
      report: url.searchParams.get("report"),
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
      data: previewReportData(state, url.searchParams.get("report")),
    };
  if (route === "warranty.php" || route === "customers.php") return [];
  return {};
}

function previewReportData(state, report) {
  if (report === "inventory") return state.products.filter((p) => Number(p.stock_qty) <= Number(p.reorder_point)).map((p) => ({ sku: p.sku, product: p.name, stock: p.stock_qty, reorder_point: p.reorder_point }));
  if (report === "repairs") return state.repairs.map((r) => ({ job: r.job_no, device: r.device, customer: r.customer_name, technician: r.technician_name, status: r.status }));
  if (report === "profit_by_product") return state.products.map((p) => ({ sku: p.sku, product: p.name, units_in_stock: p.stock_qty, unit_cost: p.cost_price, unit_price: p.selling_price, gross_margin: (Number(p.selling_price) - Number(p.cost_price)).toFixed(2) }));
  if (report === "staff_performance" || report === "technician_performance") return state.users.map((u) => ({ staff: u.name, role: u.role, completed_work: 0 }));
  if (report === "sales_summary" || report === "payment_methods") return [{ metric: report === "sales_summary" ? "Preview sales total" : "Cash payments", amount: "12450.00", transactions: state.journals.length }];
  return [{ account: "Preview records", amount: "0.00", note: "Sample data only; database-backed values appear when connected to PHP." }];
}

function showPreviewNotice() {
  if (document.querySelector(".preview-notice")) return;
  const notice = document.createElement("aside");
  notice.className = "preview-notice";
  notice.setAttribute("role", "status");
  notice.innerHTML =
    '<strong>Preview mode</strong><span>Sample data only. Changes stay in this browser tab and are not saved to the database.</span><button type="button">Exit preview</button>';
  notice.querySelector("button").addEventListener("click", exitAdminPreview);
  document.body.prepend(notice);
}
