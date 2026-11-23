// Slide-out drawer controller that handles the scrim, Escape, focus trap and focus return

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function createDrawers(scrim) {
  let current = null;
  let returnFocus = null;
  let onCloseCurrent = null;

  function visibleFocusables(drawer) {
    return [...drawer.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  }

  function open(drawer, { focus, onClose, returnTo } = {}) {
    if (current && current !== drawer) close();
    if (!current) returnFocus = returnTo || document.activeElement;
    current = drawer;
    onCloseCurrent = onClose || null;
    drawer.hidden = false;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    scrim.classList.add('open');
    // Wait one frame so the drawer is visible (and focusable) before moving focus
    requestAnimationFrame(() => {
      const target = focus || visibleFocusables(drawer.querySelector('.drawer-body') || drawer)[0] || drawer;
      target.focus({ preventScroll: true });
    });
  }

  function close() {
    if (!current) return;
    const drawer = current;
    const callback = onCloseCurrent;
    current = null;
    onCloseCurrent = null;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    scrim.classList.remove('open');
    callback?.();
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }

  function register(drawer) {
    drawer.addEventListener('click', (event) => {
      if (event.target.closest('[data-close-drawer]')) close();
    });
    drawer.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = visibleFocusables(drawer);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  scrim.addEventListener('click', close);

  return { open, close, register, isOpen: (drawer) => current === drawer };
}
