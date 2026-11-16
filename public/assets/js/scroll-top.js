// Shared scroll-to-top behavior for public pages.
export function setupScrollTop(triggerSelector, headingSelector) {
// Keep the control out of the tab order until the visitor reaches this section.
const aboutSection = document.querySelector(triggerSelector);
const scrollTopButton = document.querySelector('#scroll-top');
let scrollAnimation = 0;
function updateScrollTopVisibility() {
  const visible = aboutSection.getBoundingClientRect().top <= window.innerHeight * 0.75;
  scrollTopButton.classList.toggle('is-concealed', !visible);
  scrollTopButton.tabIndex = visible ? 0 : -1;
  scrollTopButton.setAttribute('aria-hidden', String(!visible));
  if (!visible && document.activeElement === scrollTopButton) {
    const heading = document.querySelector(headingSelector);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}
function cancelScrollTop() {
  if (scrollAnimation) cancelAnimationFrame(scrollAnimation);
  scrollAnimation = 0;
}
window.addEventListener('scroll', updateScrollTopVisibility, { passive: true });
window.addEventListener('resize', updateScrollTopVisibility);
window.addEventListener('wheel', cancelScrollTop, { passive: true });
window.addEventListener('touchstart', cancelScrollTop, { passive: true });
window.addEventListener('pointerdown', cancelScrollTop, { passive: true });
window.addEventListener('keydown', event => {
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) cancelScrollTop();
});
scrollTopButton.addEventListener('click', () => {
  cancelScrollTop();
  const heading = document.querySelector(headingSelector);
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, 0);
    return;
  }
  const startY = window.scrollY;
  const duration = Math.min(1200, Math.max(500, startY * 0.45));
  let startTime;
  function step(time) {
    if (startTime === undefined) startTime = time;
    const progress = Math.min((time - startTime) / duration, 1);
    window.scrollTo(0, startY * Math.pow(1 - progress, 3));
    if (progress < 1) scrollAnimation = requestAnimationFrame(step);
    else scrollAnimation = 0;
  }
  scrollAnimation = requestAnimationFrame(step);
});
updateScrollTopVisibility();

}
