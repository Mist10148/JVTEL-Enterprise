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
const REAL_SIGN_IN_KEY = "msmease-real-sign-in";
const explicitlyPreview = new URLSearchParams(window.location.search).get("preview") === "1";
let usePreviewPort = liveServerPreview;
try {
  if (explicitlyPreview && previewAllowed) sessionStorage.removeItem(REAL_SIGN_IN_KEY);
  if (sessionStorage.getItem(REAL_SIGN_IN_KEY) === "1") usePreviewPort = false;
} catch (error) {
  // Explicit preview links still work when storage is unavailable.
}
const previewRequested = previewAllowed && (explicitlyPreview || usePreviewPort);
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
    sessionStorage.setItem(REAL_SIGN_IN_KEY, "1");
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

async function request(method, path, body, signal) {
  if (signal?.aborted) throw new DOMException("Request canceled", "AbortError");
  if (previewMode) return previewRequest(method, path, body);

  const options = {
    method: method,
    signal,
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
    // The session ended (for example after inactivity). Send staff to sign in instead of
    // showing "Please sign in first" on a save button. Sign-in requests handle 401 themselves.
    if (response.status === 401 && adminPage && !path.startsWith("auth/")) {
      goToSignIn();
    }
    throw apiError;
  }

  return result.data;
}

export function apiGet(path, signal) {
  return request("GET", path, undefined, signal);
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

// Admin page names that may be used as a ?next= target after sign-in.
export function isSafeAdminPage(pageName) {
  return (
    typeof pageName === "string" &&
    /^[a-z][a-z-]*\.html$/.test(pageName) &&
    pageName !== "login.html"
  );
}

let currentPermissions = null;
// Seconds of inactivity before the server signs staff out. me.php sends the real value.
let sessionLifetimeSeconds = 1800;

export function sessionLifetime() {
  return sessionLifetimeSeconds;
}

// Feature permissions for the signed-in user ({ feature: { view, create, edit, delete } }).
export function userPermissions() {
  return currentPermissions || {};
}

export function can(feature, action = "view") {
  return Boolean(userPermissions()[feature]?.[action]);
}

const PREVIEW_FEATURES = [
  "dashboard", "sales", "inventory", "customers", "warranties", "user_management", "settings",
];

let userRequest = null;

// For admin pages: returns the signed-in user or sends them to the login page.
// The result is shared, so the admin shell and the page script make one request.
export function requireUser() {
  userRequest ||= refreshUser().catch((error) => {
    userRequest = null;
    throw error;
  });
  return userRequest;
}

export async function refreshUser(signal) {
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
    const data = await apiGet("auth/me.php", signal);
    if (signal?.aborted) return null;
    setCsrfToken(data.csrf_token);
    currentPermissions = data.permissions || {};
    if (Number(data.session_lifetime) > 0) sessionLifetimeSeconds = Number(data.session_lifetime);
    window.useStaffTheme?.(data.user);
    return data.user;
  } catch (error) {
    if (signal?.aborted) return null;
    if (error.status !== 401) throw error;
    goToSignIn();
    return null;
  }
}

export function goToSignIn() {
  const loginUrl = new URL("../../admin/login.html", import.meta.url);
  const pageName = window.location.pathname.split("/").pop();
  if (isSafeAdminPage(pageName)) {
    loginUrl.searchParams.set("next", pageName + window.location.search);
  }
  window.location.replace(loginUrl);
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
    // Only gadgets have their stock counted (track_stock); accessories are sold untracked.
    products: [
      {
        id: 1,
        sku: "DEMO-001",
        name: "USB-C charger 20W",
        category_id: 2,
        category_name: "Mobile Accessories",
        cost_price: "280.00",
        selling_price: "450.00",
        stock_qty: 0,
        reorder_point: 0,
        track_stock: false,
        warranty_days: 7,
      },
      {
        id: 2,
        sku: "DEMO-002",
        name: "Tempered glass · iPhone 13",
        category_id: 2,
        category_name: "Mobile Accessories",
        cost_price: "70.00",
        selling_price: "180.00",
        stock_qty: 0,
        reorder_point: 0,
        track_stock: false,
        warranty_days: 0,
      },
      {
        id: 3,
        sku: "DEMO-003",
        name: "Galaxy A55 5G 256GB",
        category_id: 1,
        category_name: "Smartphones",
        cost_price: "20000.00",
        selling_price: "22990.00",
        stock_qty: 3,
        reorder_point: 2,
        track_stock: true,
        warranty_days: 7,
        variant: { storage: "256GB", color: "Blue", condition: "New" },
      },
      {
        id: 4,
        sku: "DEMO-004",
        name: "iPhone 13 128GB",
        category_id: 1,
        category_name: "Smartphones",
        cost_price: "21000.00",
        selling_price: "25990.00",
        stock_qty: 1,
        reorder_point: 1,
        track_stock: true,
        warranty_days: 60,
        variant: { storage: "128GB", color: "Midnight", condition: "Pre-owned" },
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
      tagline: "Your go-to shop for high quality GADGET NEEDS and REPAIR SERVICES!",
      phone: "(033) 000 0000",
      email: "hello@example.test",
      address: "2nd Floor, Marymart Mall, Valeria Street, Iloilo City Proper",
      hours: "Mon–Sun 9:00 AM – 6:00 PM (repair technicians from 10:00 AM)",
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
    const low = state.products.filter((p) => p.track_stock !== false && p.stock_qty <= p.reorder_point);
    const openRepairs = state.repairs.filter(
      (r) => !["released", "cancelled"].includes(r.status),
    );
    return {
      date: new Date().toISOString().slice(0, 10),
      sales: {
        transaction_count: state.journals.length,
        sales_total: "12450.00",
      },
      low_stock: low.slice(0, 12),
      low_stock_count: low.filter(product => product.stock_qty > 0).length,
      out_of_stock_count: low.filter(product => product.stock_qty <= 0).length,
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
    const categories = [
        { id: 1, name: "Smartphones" },
        { id: 2, name: "Mobile Accessories" },
        { id: 3, name: "Tablets" },
      ];
    if (url.searchParams.get("view") === "categories") return categories;
    if (url.searchParams.get("view") === "workspace") return { categories, products: state.products };
    const q = (url.searchParams.get("q") || "").toLowerCase();
    const lowOnly = url.searchParams.get("view") === "low_stock";
    return state.products.filter(
      (p) =>
        (!q || `${p.name} ${p.sku}`.toLowerCase().includes(q)) &&
        (!lowOnly || (p.track_stock !== false && p.stock_qty <= p.reorder_point)),
    );
  }
  if (route === "inventory.php" && method === "POST") {
    const product = {
      ...body,
      id: Date.now(),
      category_name: "",
      stock_qty: body.track_stock === false ? 0 : Number(body.stock_qty || 0),
      warranty_days: Number(body.warranty_days || 0),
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
      payment_methods: ["cash", "gcash"],
      products: state.products.filter(
        (p) =>
          (p.track_stock === false || p.stock_qty > 0) &&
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
      if (p && p.track_stock !== false) p.stock_qty = Math.max(0, p.stock_qty - Number(item.qty));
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
  if (route === "users.php" && method === "GET") return state.users;
  if (route === "warranty.php" && url.searchParams.get("view") === "workspace") {
    return { warranties: [], claims: [] };
  }
  if (route === "warranty.php" || route === "customers.php") return [];
  return {};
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
