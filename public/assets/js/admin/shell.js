// Shared admin top bar: one navigation for every admin page.
// Add to a page with:  <script type="module" src="../assets/js/admin/shell.js"></script>
// Links are filtered by the signed-in user's permissions (the API still checks every request).
import {
  apiPost,
  requireUser,
  userPermissions,
  isAdminPreviewMode,
  exitAdminPreview,
} from '../api.js';
import { mountAssistantWidget } from './assistant-widget.js';

// [label, page, feature, action]; a null feature means every signed-in user.
const NAV_GROUPS = [
  ['Daily work', [
    ['Dashboard', 'dashboard.html', 'dashboard', 'view'],
    ['Point of sale', 'pos.html', 'sales', 'create'],
    ['Inventory', 'inventory.html', 'inventory', 'view'],
  ]],
  ['Customers & warranty', [
    ['Customers', 'customers.html', 'customers', 'view'],
    ['Warranty', 'warranty.html', 'warranties', 'view'],
  ]],
  ['Administration', [
    ['Staff directory', 'users.html', 'user_management', 'view'],
    ['Settings', 'settings.html', 'settings', 'view'],
  ]],
];

// Printable pages do not get the floating assistant widget.
const NO_WIDGET_PAGES = ['receipt.html'];

const user = await requireUser();

if (user) {
  renderShell(user, userPermissions());
}

function allowed(feature, action, user, permissions) {
  if (feature === null) return true;
  if (feature === 'owner') return user.role === 'owner';
  if (feature === 'user_management' || feature === 'settings') {
    return user.role === 'owner';
  }
  return Boolean(permissions[feature]?.[action]);
}

function renderShell(user, permissions) {
  const currentPage = window.location.pathname.split('/').pop() || 'dashboard.html';

  const header = document.createElement('header');
  header.className = 'admin-shell no-print';

  const bar = document.createElement('div');
  bar.className = 'admin-shell-bar';

  const brand = document.createElement('a');
  brand.className = 'admin-shell-brand';
  brand.href = permissions.dashboard?.view ? 'dashboard.html' : (firstAllowedPage(user, permissions) || 'dashboard.html');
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
  who.textContent = user.name;
  const role = document.createElement('small');
  role.textContent = String(user.role || '').replace(/_/g, ' ');
  who.append(role);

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

  NAV_GROUPS.forEach(function ([groupLabel, links]) {
    const visible = links.filter(([, , feature, action]) => allowed(feature, action, user, permissions));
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
      if (page === currentPage) link.setAttribute('aria-current', 'page');
      group.append(link);
    });
    nav.append(group);
  });

  menuButton.addEventListener('click', function () {
    const open = header.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded', String(open));
  });

  header.append(bar, nav);
  document.body.prepend(header);

  if (!NO_WIDGET_PAGES.includes(currentPage) && !isAdminPreviewMode()) {
    // The widget's floating styles live in ai.css; add it once if the page did not.
    if (!document.querySelector('link[href$="ai.css"]')) {
      const styles = document.createElement('link');
      styles.rel = 'stylesheet';
      styles.href = new URL('../../css/ai.css', import.meta.url).href;
      document.head.append(styles);
    }
    mountAssistantWidget();
  }
}

function firstAllowedPage(user, permissions) {
  for (const [, links] of NAV_GROUPS) {
    for (const [, page, feature, action] of links) {
      if (feature !== null && allowed(feature, action, user, permissions)) return page;
    }
  }
  return null;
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
    /* The session may already have expired; go to sign-in either way. */
  }
  window.location.href = 'login.html';
}
