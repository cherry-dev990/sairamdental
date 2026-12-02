const menuButton = document.querySelector('.menu-button');
const nav = document.querySelector('.nav-links');

menuButton?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.textContent = open ? '×' : '☰';
});

document.querySelectorAll('.nav-links a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.textContent = '☰';
}));

document.getElementById('year').textContent = new Date().getFullYear();

const scenes = [...document.querySelectorAll('.hero-scene')];
const progressButtons = [...document.querySelectorAll('.sequence-progress button')];
let activeScene = 0;
let sceneTimer;

function showScene(index) {
  activeScene = index;
  scenes.forEach((scene, sceneIndex) => {
    const active = sceneIndex === index;
    scene.classList.toggle('is-active', active);
    scene.setAttribute('aria-hidden', String(!active));
  });
  progressButtons.forEach((button, buttonIndex) => button.classList.toggle('is-active', buttonIndex === index));
}

function startSequence() {
  clearInterval(sceneTimer);
  sceneTimer = setInterval(() => showScene((activeScene + 1) % scenes.length), 5000);
}

progressButtons.forEach(button => button.addEventListener('click', () => {
  showScene(Number(button.dataset.go));
  startSequence();
}));

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if (!reduceMotion.matches) startSequence();
reduceMotion.addEventListener?.('change', event => {
  if (event.matches) clearInterval(sceneTimer);
  else startSequence();
});

const heroDepth = document.querySelector('.luxury-hero');
const desktopPointer = window.matchMedia('(pointer: fine) and (min-width: 851px)');
let heroPointerFrame = 0;
let heroOffsetX = 0;
let heroOffsetY = 0;
function updateHeroDepth() {
  heroPointerFrame = 0;
  heroDepth?.style.setProperty('--hero-offset-x', `${heroOffsetX}px`);
  heroDepth?.style.setProperty('--hero-offset-y', `${heroOffsetY}px`);
}
if (heroDepth && desktopPointer.matches) {
  heroDepth.addEventListener('pointermove', event => {
    if (reduceMotion.matches || event.pointerType !== 'mouse') return;
    const bounds = heroDepth.getBoundingClientRect();
    heroOffsetX = ((event.clientX - bounds.left) / bounds.width - .5) * -10;
    heroOffsetY = ((event.clientY - bounds.top) / bounds.height - .5) * -8;
    if (!heroPointerFrame) heroPointerFrame = requestAnimationFrame(updateHeroDepth);
  }, { passive: true });
  heroDepth.addEventListener('pointerleave', () => {
    heroOffsetX = 0;
    heroOffsetY = 0;
    if (!heroPointerFrame) heroPointerFrame = requestAnimationFrame(updateHeroDepth);
  }, { passive: true });
  reduceMotion.addEventListener?.('change', event => {
    if (!event.matches) return;
    heroOffsetX = 0;
    heroOffsetY = 0;
    if (!heroPointerFrame) heroPointerFrame = requestAnimationFrame(updateHeroDepth);
  });
}

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: .16 });

document.querySelectorAll('.reveal').forEach(item => revealObserver.observe(item));

const taglineWords = document.querySelectorAll('.tagline-word');
taglineWords.forEach((word, index) => word.style.setProperty('--word-index', index));
if (reduceMotion.matches) {
  taglineWords.forEach(word => word.classList.add('is-revealed'));
} else if ('IntersectionObserver' in window) {
  const wordObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-revealed');
      wordObserver.unobserve(entry.target);
    });
  }, { threshold: 0.65, rootMargin: '0px 0px -18% 0px' });
  taglineWords.forEach(word => wordObserver.observe(word));
} else {
  taglineWords.forEach(word => word.classList.add('is-revealed'));
}

const lightbox = document.querySelector('.lightbox');
const lightboxImage = lightbox?.querySelector('img');
const closeLightbox = () => {
  if (!lightbox) return;
  lightbox.classList.remove('is-open');
  lightbox.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('lightbox-open');
  if (lightboxImage) lightboxImage.src = '';
};

document.querySelector('.work-grid')?.addEventListener('click', event => {
  const button = event.target.closest('.work-image');
  if (!button) return;
  const image = button.querySelector('img');
  if (!button || !lightbox || !lightboxImage || !image) return;
  lightboxImage.src = image.src;
  lightboxImage.alt = image.alt;
  lightbox.classList.add('is-open');
  lightbox.setAttribute('aria-hidden', 'false');
  document.body.classList.add('lightbox-open');
  lightbox.querySelector('.lightbox-close')?.focus();
});

lightbox?.querySelector('.lightbox-close')?.addEventListener('click', closeLightbox);
lightbox?.addEventListener('click', event => {
  if (event.target === lightbox) closeLightbox();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && lightbox?.classList.contains('is-open')) closeLightbox();
});

function enableHorizontalDrag(track, preserveClicks = false) {
  if (!track) return;
  let startX = 0;
  let startScroll = 0;
  let dragging = false;
  let moved = false;
  let suppressClick = false;
  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    startX = event.clientX;
    startScroll = track.scrollLeft;
    dragging = true;
    moved = false;
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener('pointermove', event => {
    if (!dragging) return;
    const distance = event.clientX - startX;
    if (Math.abs(distance) > 4) {
      moved = true;
      track.classList.add('is-dragging');
      track.scrollLeft = startScroll - distance;
    }
  });
  const stopDrag = () => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('is-dragging');
    if (preserveClicks && moved) suppressClick = true;
  };
  track.addEventListener('pointerup', stopDrag);
  track.addEventListener('pointercancel', stopDrag);
  track.addEventListener('lostpointercapture', stopDrag);
  if (preserveClicks) track.addEventListener('click', event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, true);
}

enableHorizontalDrag(document.querySelector('.work-grid'), true);
enableHorizontalDrag(document.querySelector('.reviews-track'));

// Duplicate each row once, then move its native scroll position for a seamless, swipeable loop.
function startMarquee(track, content) {
  if (!track || !content) return;
  const originals = [...content.children];
  if (!originals.length) return;
  originals.forEach(card => {
    const clone = card.cloneNode(true);
    clone.classList.add('is-visible');
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('[id]').forEach(item => item.removeAttribute('id'));
    clone.querySelectorAll('a, button, input, select, textarea, [tabindex]').forEach(item => item.setAttribute('tabindex', '-1'));
    content.append(clone);
  });

  let frame = 0;
  let lastTime = 0;
  let resumeTimer;
  let pausedByTouch = false;
  const isPaused = () => document.hidden || document.body.classList.contains('lightbox-open') || track.matches(':hover, :focus-within') || pausedByTouch;
  const tick = time => {
    if (!isPaused() && lastTime) {
      const halfWidth = content.scrollWidth / 2;
      track.scrollLeft += (time - lastTime) * 0.024;
      if (halfWidth && track.scrollLeft >= halfWidth) track.scrollLeft -= halfWidth;
    }
    lastTime = time;
    frame = requestAnimationFrame(tick);
  };
  track.addEventListener('pointerdown', () => {
    pausedByTouch = true;
    clearTimeout(resumeTimer);
  }, { passive: true });
  ['pointerup', 'pointercancel', 'touchend'].forEach(type => track.addEventListener(type, () => {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => { pausedByTouch = false; }, 1800);
  }, { passive: true }));
  track.addEventListener('wheel', event => {
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      pausedByTouch = true;
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => { pausedByTouch = false; }, 1800);
    }
  }, { passive: true });
  if (!reduceMotion.matches) frame = requestAnimationFrame(tick);
  reduceMotion.addEventListener?.('change', event => {
    if (event.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    else if (!frame) {
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    }
  });
}

const workTrack = document.querySelector('.work-grid');
if (workTrack) {
  const workContent = document.createElement('div');
  workContent.className = 'work-content';
  while (workTrack.firstChild) workContent.append(workTrack.firstChild);
  workTrack.append(workContent);
  startMarquee(workTrack, workContent);
}
const reviewTrack = document.querySelector('.reviews-track');
startMarquee(reviewTrack, reviewTrack?.querySelector('.reviews-content'));

const header = document.querySelector('.site-header');
const topSentinel = document.getElementById('page-top-sentinel');
if (header && topSentinel && 'IntersectionObserver' in window) {
  const headerObserver = new IntersectionObserver(([entry]) => {
    header.classList.toggle('is-scrolled', !entry.isIntersecting);
  }, { rootMargin: '30px 0px 0px 0px', threshold: 0 });
  headerObserver.observe(topSentinel);
}

/* ============================
   LOCATION SECTION ANIMATION
============================ */

const locationSection = document.querySelector(".location-section");

if (locationSection) {

    const observer = new IntersectionObserver((entries) => {

        entries.forEach(entry => {

            if (entry.isIntersecting) {

                locationSection.classList.add("show-location");

            }

        });

    }, {
        threshold: 0.2
    });

    observer.observe(locationSection);

}

/* ============================
   FLOATING CARD EFFECT
============================ */

// The map remains stationary so touch and pointer interactions stay predictable.



