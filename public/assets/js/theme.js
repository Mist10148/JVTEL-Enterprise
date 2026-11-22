// Light / dark mode.
// Any button with data-theme-toggle switches the theme.
// Load this in <head> (not as a module) so the page does not flash the wrong theme:
//   <script src="assets/js/theme.js"></script>

const THEME_KEY = 'msmease-theme';
let themeStorageKey = THEME_KEY;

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

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);

  const buttons = document.querySelectorAll('[data-theme-toggle]');
  buttons.forEach(function (button) {
    button.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    button.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
  });
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  saveTheme(next);
  applyTheme(next);
}

// Sign-in identifies which preference to apply. Public pages keep their own key.
function useStaffTheme(user) {
  themeStorageKey = THEME_KEY + ':staff:' + user.business_id + ':' + user.id;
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
