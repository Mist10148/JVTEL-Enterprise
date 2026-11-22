// The desktop sidebar and mobile menu share the same permission-filtered links.
import {
  apiPost,
  isAdminPreviewMode,
  exitAdminPreview,
} from '../api.js';
import { mountAssistantWidget } from './assistant-widget.js';

import { allowedPage, firstAllowedPage, NAV_GROUPS } from './access.js';
import { startWorkspace } from './workspace.js';

let updateShell;
startWorkspace((user, permissions, page) => {
  if (!updateShell) updateShell = renderShell(page);
  updateShell(user, permissions, page);
});

function renderShell(initialPage) {
  const header = document.createElement('header');
  header.className = 'admin-shell no-print';

  const bar = document.createElement('div');
  bar.className = 'admin-shell-bar';

  const brand = document.createElement('a');
  brand.className = 'admin-shell-brand';
  brand.textContent = 'MSMease';
  const brandSub = document.createElement('small');
  brandSub.textContent = 'JVTEL Enterprise';
  brand.append(brandSub);
  // Logo image shown beside the brand name (styled by .admin-logo in admin.css).
  const brandLogo = document.createElement('img');
  brandLogo.className = 'admin-logo';
  brandLogo.src = new URL('../../img/JVTEL-LOGO.png', import.meta.url).href;
  brandLogo.alt = 'JVTEL Enterprise logo';
  brandLogo.width = 44;
  brandLogo.height = 44;
  brand.prepend(brandLogo);

  const menuButton = document.createElement('button');
  menuButton.type = 'button';
  menuButton.className = 'btn admin-shell-menu';
  menuButton.textContent = 'Menu';
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-controls', 'admin-shell-nav');

  const tools = document.createElement('div');
  tools.className = 'admin-shell-tools';

  const who = document.createElement('span');
  who.className = 'admin-shell-user';
  const name = document.createTextNode("");
  const role = document.createElement('small');
  who.append(name, role);

  const themeButton = document.createElement('button');
  themeButton.type = 'button';
  themeButton.className = 'btn';
  themeButton.dataset.themeToggle = '';
  themeButton.setAttribute('aria-pressed', document.documentElement.dataset.theme === 'dark' ? 'true' : 'false');
  themeButton.textContent = document.documentElement.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode';

  const signOut = document.createElement('button');
  signOut.type = 'button';
  signOut.className = 'btn';
  signOut.textContent = isAdminPreviewMode() ? 'Exit preview' : 'Sign out';
  signOut.addEventListener('click', handleSignOut);

  tools.append(who, themeButton, signOut);
  bar.append(brand, menuButton, tools);

  const nav = document.createElement('nav');
  nav.id = 'admin-shell-nav';
  nav.className = 'admin-shell-nav';
  nav.setAttribute('aria-label', 'Admin navigation');

  menuButton.addEventListener('click', function () {
    const open = header.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded', String(open));
  });

  header.append(bar, nav);
  document.body.prepend(header);

  if (initialPage !== 'receipt.html' && !isAdminPreviewMode()) {
    // The widget's floating styles live in ai.css; add it once if the page did not.
    if (!document.querySelector('link[href$="ai.css"]')) {
      const styles = document.createElement('link');
      styles.rel = 'stylesheet';
      styles.href = new URL('../../css/ai.css', import.meta.url).href;
      document.head.append(styles);
    }
    mountAssistantWidget();
  }
  let previousAccess;
  return (user, permissions, currentPage) => {
    const visiblePages = NAV_GROUPS.flatMap(([, links]) => links
      .map(([, page]) => page)
      .filter((page) => allowedPage(page, user, permissions)));
    const access = visiblePages.join(',');
    if (access !== previousAccess) {
      previousAccess = access;
      nav.replaceChildren();
      NAV_GROUPS.forEach(function ([groupLabel, links]) {
        const visible = links.filter(([, page]) => visiblePages.includes(page));
        if (visible.length === 0) return;

        const group = document.createElement('div');
        group.className = 'admin-shell-group';
        const label = document.createElement('span');
        label.className = 'admin-shell-label';
        label.textContent = groupLabel;
        group.append(label);

        visible.forEach(function ([text, page]) {
          const link = document.createElement('a');
          link.href = page;
          link.textContent = text;
          group.append(link);
        });
        nav.append(group);
      });
    }

    brand.href = firstAllowedPage(user, permissions) || 'login.html';
    name.textContent = user.name;
    role.textContent = String(user.role || '').replace(/_/g, ' ');
    nav.querySelectorAll('a').forEach((link) => {
      if (link.getAttribute('href') === currentPage) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    header.classList.remove('is-open');
    menuButton.setAttribute('aria-expanded', 'false');
  };
}

async function handleSignOut(event) {
  if (isAdminPreviewMode()) {
    exitAdminPreview();
    return;
  }
  event.currentTarget.disabled = true;
  try {
    await apiPost('auth/logout.php', {});
  } catch (error) {
    // The session may already have expired.
  }
  window.location.href = 'login.html';
}
