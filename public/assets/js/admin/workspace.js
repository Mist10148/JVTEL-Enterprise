import { apiGet, apiPost, goToSignIn, isAdminPreviewMode, refreshUser, sessionLifetime, userPermissions } from '../api.js';
import { makeSkeleton } from '../loading.js';
import { allowedPage } from './access.js';

const pages = {
  'dashboard.html': { label: 'Dashboard', layout: 'summary' },
  'inventory.html': { label: 'Inventory', layout: 'split' },
  'pos.html': { label: 'Point of sale', layout: 'split' },
  'customers.html': { label: 'Customers', layout: 'table' },
  'warranty.html': { label: 'Warranty', layout: 'table' },
  'users.html': { label: 'Staff directory', layout: 'table' },
  'settings.html': { label: 'Settings', layout: 'split' },
  'receipt.html': { label: 'Receipt', layout: 'table' },
};

export function startWorkspace(updateShell) {
  const initialUrl = window.location.href;
  // Cache only blank HTML. Each visit still checks permissions and loads current data.
  const templates = new Map();
  templates.set(location.pathname, {
    main: document.querySelector('main').cloneNode(true),
    title: document.title,
  });

  async function getTemplate(url, signal) {
    let template = templates.get(url.pathname);
    if (!template) {
      template = await loadTemplate(url, signal);
      templates.set(url.pathname, template);
    }
    return { main: template.main.cloneNode(true), title: template.title };
  }

  let controller;

  async function openPage(url, moveFocus = true) {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    const page = url.pathname.split('/').pop();
    const { label, layout } = pages[page];
    const loading = showLoading(label, layout);
    document.title = label + ' | JVTEL Enterprise';

    try {
      const [user, template, module] = await Promise.all([
        refreshUser(signal),
        getTemplate(url, signal),
        import('./' + page.replace('.html', '.js')),
      ]);
      if (signal.aborted || !user) return;

      const permissions = userPermissions();
      updateShell(user, permissions, page);
      if (!allowedPage(page, user, permissions)) {
        showNotice(loading, 'You do not have access to this page.');
        return;
      }

      const { main, title } = template;
      const get = async (path) => {
        try {
          return await apiGet(path, signal);
        } catch (error) {
          if (error.status === 401 && !signal.aborted) goToSignIn();
          throw error;
        }
      };
      await module.mountPage(main, { apiGet: get, user, url });
      if (signal.aborted) return;
      main.hidden = false;
      loading.replaceWith(main);
      document.title = main.dataset.pageTitle || title;
      if (moveFocus) focusPage(main.querySelector('h1') || main);
    } catch (error) {
      if (signal.aborted) return;
      showNotice(loading, 'Could not load this page. Check your connection and try again.', () => openPage(url));
    }
  }

  openPage(new URL(initialUrl), false);
  startIdleSignOut();
  if (new URL(initialUrl).pathname.endsWith('/receipt.html')) return;

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download') || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        !link.closest('.admin-shell') && !link.hasAttribute('data-workspace-link')) return;

    const url = new URL(link.href);
    const localUrl = new URL(url.pathname.split('/').pop(), initialUrl);
    if (url.origin !== localUrl.origin || url.pathname !== localUrl.pathname ||
        !Object.hasOwn(pages, url.pathname.split('/').pop()) || url.pathname.endsWith('/receipt.html')) return;

    event.preventDefault();
    if (url.href === window.location.href && !document.querySelector('main[aria-busy]')) return;
    if (url.href !== window.location.href) history.pushState(null, '', url);
    window.scrollTo(0, 0);
    openPage(url);
  });

  window.addEventListener('popstate', () => openPage(new URL(window.location.href)));
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) openPage(new URL(window.location.href), false);
  });
}

// PRD US-05: sign staff out after a period with no clicks, typing or scrolling, so
// customer details are not left on an unattended screen. The server has the same
// limit; this timer just makes the screen react without waiting for the next request.
function startIdleSignOut() {
  if (isAdminPreviewMode()) return;
  let idleTimer;

  async function signOutForInactivity() {
    try {
      await apiPost('auth/logout.php', {});
    } catch (error) {
      // The server may have ended the session already; sign-in still works.
    }
    goToSignIn();
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(signOutForInactivity, sessionLifetime() * 1000);
  }

  ['pointerdown', 'keydown', 'scroll'].forEach((eventName) => {
    window.addEventListener(eventName, resetIdleTimer, { passive: true });
  });
  resetIdleTimer();
}

async function loadTemplate(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Page unavailable');
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const main = page.querySelector('main');
  if (!main) throw new Error('Page content is missing');
  return { main, title: page.title };
}

function showLoading(label, layout) {
  const main = document.createElement('main');
  main.className = 'admin-page workspace-loading';
  main.setAttribute('aria-busy', 'true');
  const status = document.createElement('p');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  status.textContent = 'Loading ' + label;
  const count = layout === 'summary' ? 3 : layout === 'split' ? 2 : 5;
  main.append(status, makeSkeleton(count, layout, true));
  document.querySelector('main').replaceWith(main);
  return main;
}

function showNotice(main, message, retry) {
  main.removeAttribute('aria-busy');
  const heading = document.createElement('h1');
  heading.textContent = message;
  main.replaceChildren(heading);
  if (retry) {
    const button = document.createElement('button');
    button.className = 'btn';
    button.type = 'button';
    button.textContent = 'Try again';
    button.addEventListener('click', retry);
    main.append(button);
  }
  focusPage(heading);
}

function focusPage(heading) {
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}
