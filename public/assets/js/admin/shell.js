// Builds the admin sidebar and top bar, with links filtered by NAV_GROUPS permissions
import {
  apiPost,
  isAdminPreviewMode,
  exitAdminPreview,
} from '../api.js';
import { mountAssistantWidget } from './assistant-widget.js';

import { allowedPage, firstAllowedPage, NAV_GROUPS } from './access.js';
import { icon, mountIconSprite } from './icons.js';
import { startWorkspace } from './workspace.js';

const NAV_ICONS = {
  'dashboard.html': 'grid',
  'pos.html': 'cart',
  'inventory.html': 'box',
  'customers.html': 'users',
  'warranty.html': 'shield',
  'users.html': 'badge',
  'settings.html': 'gear',
};

const PAGE_TITLES = Object.fromEntries(
  NAV_GROUPS.flatMap(([, links]) => links.map(([text, page]) => [page, text])),
);
PAGE_TITLES['receipt.html'] = 'Receipt';

const MOBILE_NAV = window.matchMedia('(max-width: 1024px)');

let updateShell;
startWorkspace((user, permissions, page) => {
  if (!updateShell) updateShell = renderShell(page);
  updateShell(user, permissions, page);
});

function renderShell(initialPage) {
  mountIconSprite();

  // Sidebar
  // .admin-shell marks links that workspace.js opens without a full page load
  const sidebar = document.createElement('aside');
  sidebar.id = 'admin-sidebar';
  sidebar.className = 'sidebar admin-shell no-print';
  sidebar.setAttribute('aria-label', 'Admin navigation');

  const brand = document.createElement('a');
  brand.className = 'brand';
  const brandLogo = document.createElement('img');
  brandLogo.src = new URL('../../img/JVTEL-LOGO_WhiteVariant.png', import.meta.url).href;
  brandLogo.alt = '';
  brandLogo.width = 40;
  brandLogo.height = 40;
  const brandText = document.createElement('div');
  const brandName = document.createElement('strong');
  brandName.textContent = 'JVTEL';
  const brandSub = document.createElement('small');
  brandSub.textContent = 'ENTERPRISE · STAFF';
  brandText.append(brandName, brandSub);
  brand.append(brandLogo, brandText);
  brand.setAttribute('aria-label', 'JVTEL Enterprise staff home');

  const nav = document.createElement('nav');
  nav.id = 'admin-shell-nav';
  nav.className = 'nav';
  nav.setAttribute('aria-label', 'Admin pages');

  const foot = document.createElement('div');
  foot.className = 'sidebar-foot';
  const publicSite = document.createElement('a');
  publicSite.href = new URL('../../../index.html', import.meta.url).href;
  publicSite.append(icon('external'), 'View public website');
  const signOut = document.createElement('button');
  signOut.type = 'button';
  signOut.append(icon('logout'), isAdminPreviewMode() ? 'Exit preview' : 'Sign out');
  signOut.addEventListener('click', handleSignOut);
  foot.append(publicSite, signOut);

  sidebar.append(brand, nav, foot);

  const scrim = document.createElement('div');
  scrim.className = 'nav-scrim no-print';
  scrim.addEventListener('click', () => setNavOpen(false));

  // Top bar
  const topbar = document.createElement('header');
  topbar.className = 'topbar no-print';

  const menuButton = document.createElement('button');
  menuButton.type = 'button';
  menuButton.className = 'btn btn-icon btn-ghost menu-btn';
  menuButton.setAttribute('aria-label', 'Open menu');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-controls', 'admin-sidebar');
  menuButton.append(icon('menu'));
  menuButton.addEventListener('click', () => setNavOpen(!document.body.classList.contains('nav-open')));

  const title = document.createElement('span');
  title.className = 'topbar-title';
  const titlePage = document.createElement('b');
  title.append('JVTEL Enterprise · ', titlePage);

  const tools = document.createElement('div');
  tools.className = 'topbar-tools';

  const themeButton = document.createElement('button');
  themeButton.type = 'button';
  themeButton.className = 'btn btn-icon btn-ghost';
  themeButton.dataset.themeToggle = '';
  window.paintThemeButton?.(themeButton);

  const chip = document.createElement('div');
  chip.className = 'user-chip';
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.setAttribute('aria-hidden', 'true');
  const who = document.createElement('div');
  const name = document.createElement('strong');
  const role = document.createElement('small');
  who.append(name, role);
  chip.append(avatar, who);

  tools.append(themeButton, chip);
  topbar.append(menuButton, title, tools);

  document.body.prepend(sidebar, scrim, topbar);

  // Mobile off-canvas menu
  function setNavOpen(open, returnFocus = true) {
    const wasOpen = document.body.classList.contains('nav-open');
    document.body.classList.toggle('nav-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) {
      (nav.querySelector('[aria-current="page"]') || nav.querySelector('a'))?.focus();
    } else if (wasOpen && returnFocus && sidebar.contains(document.activeElement)) {
      menuButton.focus();
    }
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('nav-open')) setNavOpen(false);
  });
  MOBILE_NAV.addEventListener('change', () => setNavOpen(false, false));

  if (initialPage !== 'receipt.html' && !isAdminPreviewMode()) {
    // The widget's floating styles live in ai.css; add it once if the page did not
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
        group.className = 'nav-group';
        const label = document.createElement('span');
        label.className = 'nav-label';
        label.textContent = groupLabel;
        group.append(label);

        visible.forEach(function ([text, page]) {
          const link = document.createElement('a');
          link.href = page;
          link.append(icon(NAV_ICONS[page] || 'grid'), text);
          group.append(link);
        });
        nav.append(group);
      });
    }

    brand.href = firstAllowedPage(user, permissions) || 'login.html';
    name.textContent = user.name;
    role.textContent = String(user.role || '').replace(/_/g, ' ');
    avatar.textContent = initials(user.name);
    titlePage.textContent = PAGE_TITLES[currentPage] || '';
    nav.querySelectorAll('a').forEach((link) => {
      if (link.getAttribute('href') === currentPage) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    setNavOpen(false, false);
  };
}

function initials(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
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
    // The session may already have expired
  }
  window.location.href = 'login.html';
}
