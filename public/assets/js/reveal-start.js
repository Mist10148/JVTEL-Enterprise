// Set the starting state before the browser paints the page.
if ('IntersectionObserver' in window) {
  const root = document.documentElement;
  root.classList.add('reveal-pending');
  // Restore static content if a page module fails to initialize.
  document.addEventListener('DOMContentLoaded', () => root.classList.remove('reveal-pending'), { once: true });
}
