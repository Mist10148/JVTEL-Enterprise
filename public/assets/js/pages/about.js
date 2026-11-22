import { setupScrollTop } from '../scroll-top.js';
import { loadVisitDetails } from '../visit.js';
import { revealOnScroll } from '../reveal.js';

setupScrollTop('#about-story', '#about-title');
loadVisitDetails();

// Fade in About page photos and icons on scroll.
revealOnScroll('.about-story-photo');
revealOnScroll('.about-purpose-card svg');
revealOnScroll('.about-advantages .catalog-card-image');
revealOnScroll('.about-offerings .service-card-icon');
revealOnScroll('.about-team-photo');
