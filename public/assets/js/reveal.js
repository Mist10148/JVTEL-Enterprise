// Scroll fade-in effect for images and icons (styles live in general.css).
// Each element fades in once when it scrolls into view.

let observer;

function getObserver() {
  if (observer) return observer;
  observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, {
    threshold: 0.15,                 // start once 15% of the element is on screen
    rootMargin: '0px 0px -40px 0px', // ...and it is a little above the bottom edge
  });
  return observer;
}

// Call again after adding new cards so they fade in too.
export function revealOnScroll(selector, root = document) {
  const elements = [...root.querySelectorAll(selector)].filter(element => !element.classList.contains('reveal'));
  if (!elements.length) return;

  // Older browsers just show everything.
  if (!('IntersectionObserver' in window)) return;

  elements.forEach((element, index) => {
    element.classList.add('reveal');
    // Stagger items in a group so they appear one after another.
    element.style.transitionDelay = Math.min(index % 6, 5) * 80 + 'ms';
    getObserver().observe(element);
  });
}
