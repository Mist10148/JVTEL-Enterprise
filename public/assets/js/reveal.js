// Scroll fade-in effect for images and icons.
//
// How it works:
// 1. revealOnScroll() gives each matching element the "reveal" class.
//    In CSS (home.css), "reveal" makes it invisible and slightly lower than normal.
// 2. An IntersectionObserver watches those elements. When one scrolls into view,
//    it gets the "is-visible" class, and CSS smoothly fades it in and slides it up.
// 3. Each element only animates once. After that the observer stops watching it.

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

// selector: which elements to animate, e.g. '.catalog-card-image'.
// root: where to look (defaults to the whole page). Call this again after
// new cards are added to the page so they get the effect too.
export function revealOnScroll(selector, root = document) {
  const elements = [...root.querySelectorAll(selector)].filter(element => !element.classList.contains('reveal'));
  if (!elements.length) return;

  // Older browsers without IntersectionObserver just show everything normally.
  if (!('IntersectionObserver' in window)) return;

  elements.forEach((element, index) => {
    element.classList.add('reveal');
    // A small delay between items in the same group makes them appear one after another.
    element.style.transitionDelay = Math.min(index % 6, 5) * 80 + 'ms';
    getObserver().observe(element);
  });
}
