import {
  apiGet,
  apiPost,
  setCsrfToken,
  isAdminPreviewMode,
  isSafeAdminPage,
  exitAdminPreview,
} from "../api.js";

const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");
const button = document.querySelector("#login-button");
// Only a plain admin page name (plus its own query string) is accepted, so the
// ?next= value can never send someone to another site.
const requested = new URLSearchParams(window.location.search).get("next") || "";
const [requestedPage, requestedQuery = ""] = requested.split("?");
const nextPage = isSafeAdminPage(requestedPage)
  ? requestedPage + (requestedQuery ? "?" + requestedQuery : "")
  : "";

if (isAdminPreviewMode()) {
  form.hidden = true;
  setMessage(
    "Preview mode is active. No sign-in or database is needed to look around.",
  );
  const link = document.createElement("a");
  link.href = "dashboard.html?preview=1";
  link.className = "btn btn-primary";
  link.textContent = "Open admin preview";
  const exit = document.createElement("button");
  exit.type = "button";
  exit.className = "btn";
  exit.textContent = "Exit preview and sign in";
  exit.addEventListener("click", exitAdminPreview);
  form.insertAdjacentElement("beforebegin", link);
  form.insertAdjacentElement("beforebegin", exit);
} else {
  apiGet("auth/me.php")
    .then((session) => {
      setCsrfToken(session.csrf_token);
      openPage(session.user);
    })
    .catch(() => {});

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    setMessage("Signing in…");
    const values = Object.fromEntries(new FormData(form));
    try {
      const result = await apiPost("auth/login.php", values);
      setCsrfToken(result.csrf_token);
      openPage(result.user);
    } catch (error) {
      setMessage(error.message, "error");
    } finally {
      button.disabled = false;
    }
  });
}

// Each role starts on the first screen it is allowed to use.
const LANDING_PAGES = [
  ["dashboard", "dashboard.html"],
  ["sales", "pos.html"],
  ["repairs", "repairs.html"],
  ["accounting", "accounting.html"],
  ["inventory", "inventory.html"],
];

async function openPage() {
  if (nextPage) {
    window.location.replace(nextPage);
    return;
  }
  let permissions = {};
  try {
    permissions = (await apiGet("auth/me.php")).permissions || {};
  } catch (error) {
    /* Fall back to the dashboard, which explains any access problem. */
  }
  const landing = LANDING_PAGES.find(([feature]) => permissions[feature]?.view);
  window.location.replace(landing ? landing[1] : "dashboard.html");
}

function setMessage(text, kind = "") {
  message.textContent = text;
  if (kind) message.dataset.kind = kind;
  else delete message.dataset.kind;
}
