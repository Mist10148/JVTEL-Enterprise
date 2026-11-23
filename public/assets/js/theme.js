// Light / dark mode.
// Any button with data-theme-toggle switches the theme.
// Load this in <head> (not as a module) so the page does not flash the wrong theme:
//   <script src="assets/js/theme.js"></script>

const THEME_KEY = 'msmease-theme';
const LAST_STAFF_KEY = THEME_KEY + ':last-staff';
let themeStorageKey = THEME_KEY;

// Staff pages only learn who is signed in after auth/me.php answers. Until then, use
// the key of the last staff member on this browser so the page does not flash the
// public theme first. The sign-in page keeps the public key.
function isStaffWorkspacePage() {
  const path = window.location.pathname;
  return path.includes('/admin/') && !path.endsWith('/login.html');
}

if (isStaffWorkspacePage()) {
  try {
    themeStorageKey = localStorage.getItem(LAST_STAFF_KEY) || THEME_KEY;
  } catch (error) {
    themeStorageKey = THEME_KEY;
  }
}

function getSavedTheme() {
  try {
    return localStorage.getItem(themeStorageKey);
  } catch (error) {
    return null;
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(themeStorageKey, theme);
  } catch (error) {
    // Private mode can block localStorage; the theme still works for this visit.
  }
}

function getStartingTheme() {
  const saved = getSavedTheme();
  if (saved === 'light' || saved === 'dark') {
    return saved;
  }

  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

// Icon shown on the toggle: a moon offers dark mode, a sun offers light mode.
const THEME_ICONS = {
  moon: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
};

// Turns any [data-theme-toggle] button into an icon button for the current theme.
// Pages that build the button in JS call window.paintThemeButton(button) right away.
function paintThemeButton(button, theme) {
  const dark = (theme || document.documentElement.getAttribute('data-theme')) === 'dark';
  const hint = dark ? 'Switch to light mode' : 'Switch to dark mode';
  button.classList.add('theme-toggle');
  button.setAttribute('aria-label', 'Dark mode');
  button.setAttribute('aria-pressed', dark ? 'true' : 'false');
  button.title = hint;
  button.innerHTML = dark ? THEME_ICONS.sun : THEME_ICONS.moon;
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);

  const buttons = document.querySelectorAll('[data-theme-toggle]');
  buttons.forEach(function (button) {
    paintThemeButton(button, theme);
  });
}

window.paintThemeButton = paintThemeButton;

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  saveTheme(next);
  applyTheme(next);
}

// Sign-in identifies which preference to apply. Public pages keep their own key.
function useStaffTheme(user) {
  themeStorageKey = THEME_KEY + ':staff:' + user.business_id + ':' + user.id;
  try {
    localStorage.setItem(LAST_STAFF_KEY, themeStorageKey);
  } catch (error) {
    // Without storage the theme still switches once the user is known.
  }
  applyTheme(getStartingTheme());
}

applyTheme(getStartingTheme());

document.addEventListener('DOMContentLoaded', function () {
  applyTheme(document.documentElement.getAttribute('data-theme'));

  document.addEventListener('click', function (event) {
    if (event.target.closest('[data-theme-toggle]')) {
      toggleTheme();
    }
  });
});
