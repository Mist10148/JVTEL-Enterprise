import { apiGet, apiPost, setCsrfToken, isAdminPreviewMode } from "../api.js";

const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");
const button = document.querySelector("#login-button");
const pages = [
  "accounting.html",
  "repairs.html",
  "users.html",
  "reports.html",
  "audit.html",
  "permissions.html",
  "dashboard.html",
  "inventory.html",
  "pos.html",
  "settings.html",
];
const requestedPage = new URLSearchParams(window.location.search).get("next");
const nextPage = pages.includes(requestedPage)
  ? requestedPage
  : "dashboard.html";

if (isAdminPreviewMode()) {
  form.hidden = true;
  setMessage(
    "Preview mode is active. No sign-in or database is needed to look around.",
  );
  const link = document.createElement("a");
  link.href = "dashboard.html?preview=1";
  link.className = "btn btn-primary";
  link.textContent = "Open admin preview";
  form.insertAdjacentElement("beforebegin", link);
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

function openPage(user) {
  if (
    nextPage === "accounting.html" &&
    !["owner", "bookkeeper"].includes(user.role)
  ) {
    setMessage(
      "You are signed in, but accounting access is limited to owners and bookkeepers.",
      "error",
    );
    return;
  }
  window.location.replace(nextPage);
}

function setMessage(text, kind = "") {
  message.textContent = text;
  if (kind) message.dataset.kind = kind;
  else delete message.dataset.kind;
}
