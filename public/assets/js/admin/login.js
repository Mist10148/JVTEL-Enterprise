import {
  apiGet,
  apiPost,
  setCsrfToken,
  isAdminPreviewMode,
  isSafeAdminPage,
  exitAdminPreview,
} from "../api.js";
import { allowedPage, firstAllowedPage } from "./access.js";

const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");
const button = document.querySelector("#login-button");
const password = document.querySelector("#password");
const passwordToggle = document.querySelector("#toggle-password");
let signingIn = false;

const capsWarning = document.querySelector("#caps-warning");
const buttonLabel = button.querySelector(".login-submit-label");

function showPassword(visible) {
  password.type = visible ? "text" : "password";
  const label = visible ? "Hide password" : "Show password";
  passwordToggle.setAttribute("aria-label", label);
  passwordToggle.setAttribute("aria-pressed", String(visible));
  passwordToggle.title = label;
}

function setBusy(busy) {
  button.disabled = busy;
  button.setAttribute("aria-busy", String(busy));
  buttonLabel.textContent = busy ? "Signing in…" : "Sign in";
}

// Warn when Caps Lock is on while typing the password.
function checkCaps(event) {
  if (typeof event.getModifierState !== "function") return;
  capsWarning.hidden = !event.getModifierState("CapsLock");
}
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
  passwordToggle.hidden = false;
  passwordToggle.addEventListener("click", () => {
    showPassword(password.type === "password");
    password.focus();
  });
  password.addEventListener("keydown", checkCaps);
  password.addEventListener("keyup", checkCaps);
  password.addEventListener("blur", () => { capsWarning.hidden = true; });

  apiGet("auth/me.php")
    .then((session) => {
      setCsrfToken(session.csrf_token);
      if (!signingIn) openPage(session);
    })
    .catch((error) => {
      if (!signingIn && error.status !== 401) setMessage("Could not check your session. You can try signing in.", "error");
    });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (signingIn) return;
    signingIn = true;
    setBusy(true);
    showPassword(false);
    setMessage("");
    const values = Object.fromEntries(new FormData(form));
    try {
      const result = await apiPost("auth/login.php", values);
      setCsrfToken(result.csrf_token);
      openPage(result);
    } catch (error) {
      setMessage(error.message, "error");
    } finally {
      signingIn = false;
      setBusy(false);
    }
  });
}

function openPage({ user, permissions = {} }) {
  if (nextPage && allowedPage(requestedPage, user, permissions)) {
    window.location.replace(nextPage);
    return;
  }
  const landing = firstAllowedPage(user, permissions);
  if (landing) window.location.replace(landing);
  else setMessage("Your account does not have access to a staff page.", "error");
}

function setMessage(text, kind = "") {
  message.textContent = text;
  if (kind) message.dataset.kind = kind;
  else delete message.dataset.kind;
}
