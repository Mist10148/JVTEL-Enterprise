// Load synchronously at the start of <body> so the header is in place before the page content.
(() => {
  const LINKS = [
    ['Home', 'index.html'],
    ['About', 'about.html'],
    ['Products', 'products.html'],
    ['Services', 'services.html'],
    ['Warranty', 'warranty.html'],
    ['Testimonials', 'testimonials.html'],
    ['FAQ', 'faq.html'],
    ['Contact', 'contact.html'],
  ];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function animateNavHighlight(nav, highlight) {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let departure;

    nav.addEventListener('click', async event => {
      const link = event.target.closest('a');
      if (!link || link.hasAttribute('aria-current') || event.defaultPrevented ||
          event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
          motion.matches) return;

      event.preventDefault();
      if (departure) return;

      const { opacity, transform } = getComputedStyle(highlight);
      departure = highlight.animate([
        { opacity, transform },
        { opacity: 0, transform: 'scale(.25, .75)' },
      ], { duration: 90, easing: 'ease-in', fill: 'forwards' });
      await departure.finished;
      window.location.assign(link.href);
    });

    window.addEventListener('pageshow', event => {
      if (!event.persisted) return;
      departure?.cancel();
      departure = undefined;
    });
  }

  function buildHeader() {
    const header = el('header', 'site-header');
    const inner = el('div', 'container site-header-inner');

    const brand = el('a', 'site-brand');
    brand.href = 'index.html';
    const logo = document.createElement('img');
    logo.src = 'assets/img/JVTEL-LOGO.png';
    logo.alt = '';
    const brandText = el('span', 'site-brand-text');
    brandText.append(el('strong', '', 'JVTEL'), el('span', '', 'ENTERPRISE'));
    brand.append(logo, brandText);

    const menu = el('button', 'btn site-menu-button');
    const menuIcon = el('span', 'site-menu-icon');
    menuIcon.setAttribute('aria-hidden', 'true');
    menu.append(menuIcon);
    menu.type = 'button';
    menu.setAttribute('aria-label', 'Menu');
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-controls', 'site-nav');

    const nav = el('nav', 'site-nav');
    nav.id = 'site-nav';
    nav.setAttribute('aria-label', 'Main');
    const page = (window.location.pathname.split('/').pop() || 'index').replace(/(?:\.html)?$/, '.html');
    const highlight = el('span', 'site-nav-highlight');
    highlight.setAttribute('aria-hidden', 'true');
    LINKS.forEach(([label, href]) => {
      const link = el('a', '', label);
      link.href = href;
      if (href === page) {
        link.setAttribute('aria-current', 'page');
        link.prepend(highlight);
      }
      nav.append(link);
    });
    if (highlight.parentElement && typeof highlight.animate === 'function') {
      animateNavHighlight(nav, highlight);
    }

    const theme = el('button', 'btn site-theme-button');
    theme.type = 'button';
    theme.dataset.themeToggle = '';
    window.paintThemeButton?.(theme);

    const compactMenu = window.matchMedia('(max-width: 1100px)');

    function setMenuOpen(open) {
      header.classList.toggle('is-open', open);
      menu.setAttribute('aria-expanded', String(open));
      nav.inert = compactMenu.matches && !open;
    }

    setMenuOpen(false);
    menu.addEventListener('click', () => setMenuOpen(!header.classList.contains('is-open')));
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented ||
          !header.classList.contains('is-open')) return;
      setMenuOpen(false);
      menu.focus();
    });
    compactMenu.addEventListener('change', () => setMenuOpen(false));
    header.addEventListener('focusout', event => {
      if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenuOpen(false);
    });

    const message = el('a', 'btn btn-primary general-button site-message', 'Message Us');
    message.href = 'contact.html';

    inner.append(brand, menu, nav, theme, message);
    header.append(inner);
    return header;
  }

  document.body.prepend(buildHeader());
})();
