import { animateMenu } from './js/menuAnimation.js';
import { pageLoad, animateSectionText, whenIntroDone } from './js/textAnimate.js';
import setClock from './js/time.js';
import { progressCards3D } from './js/progressCards3D.js';
import { progressFog } from './js/progressFog.js';
import { animateReveals } from './js/reveal-animations.js';
import { parallaxAnimations } from './js/parallax-animations.js';
import { sectionOverlap } from './js/section-overlap.js';
import { skillsSmokeReveal } from './js/skillsSmokeReveal.js';
import { skillsProgressReveal } from './js/skillsProgressReveal.js';
import { processEyes } from './js/processEyes.js';
import { progressCardHover } from './js/progressCardHover.js';
import { footerReveal } from './js/footer-reveal.js';
import { initHeroZoomTransition } from './js/hero-zoom-transition.js';
import { headerTheme } from './js/headerTheme.js';
import { initCursor } from './js/cursor.js';
import { initHeroSubtitleEyes } from './js/heroSubtitleEyes.js';
import { initFooterTitleMagnet } from './js/footerTitleMagnet.js';
import { initProjectDialog } from './js/projectDialog.js';
import { initContactDialog } from './js/contactDialog.js';
import { magneticBackToTop } from './js/magnetic-button.js';
import { footerNavRoll } from './js/footerNavRoll.js';
import { initSmoothScroll, startSmoothScroll } from './js/smoothScroll.js';
import ScrollTrigger from 'gsap/ScrollTrigger';

history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

// El refresh GLOBAL mide los triggers mientras revierte el pin del hero
// (spacer sin padding) y calcula starts corruptos que no corrige. El refresh
// INDIVIDUAL de cada trigger mide contra el layout real y sí es correcto.
// Además se encola hasta terminar la intro (whenIntroDone) para no competir
// con la entrada del titular; se deduplica en un solo refresh por frame.
let refreshScheduled = false;
const runRefresh = () => {
  refreshScheduled = false;
  ScrollTrigger.getAll().forEach((t) => t.refresh());
};
const refreshTriggers = () => {
  whenIntroDone(() => {
    if (refreshScheduled) return;
    refreshScheduled = true;
    requestAnimationFrame(runRefresh);
  });
};

// Las <img> sin dimensiones intrínsecas cambian el layout al cargar:
// recalcular triggers cuando el documento llega a su estado definitivo
let imgRefreshTimeout;
const debouncedImgRefresh = () => {
  clearTimeout(imgRefreshTimeout);
  imgRefreshTimeout = setTimeout(refreshTriggers, 150);
};
document.querySelectorAll('img').forEach((img) => {
  if (!img.complete) img.addEventListener('load', debouncedImgRefresh);
});
window.addEventListener('load', () => refreshTriggers());
document.fonts?.ready.then(() => refreshTriggers());

document.addEventListener('DOMContentLoaded', () => {
  // Lenis se crea ANTES del bloqueo del preloader: mide el documento real y
  // queda detenido hasta que la intro libera el scroll.
  initSmoothScroll();
  pageLoad({
    // Los triggers se crean recién cuando el preloader termina: layout final,
    // scroll en 0. Si se crean antes (documento colapsado por no-scroll),
    // sus starts quedan corruptos y ningún refresh los corrige.
    onReady: () => {
      animateSectionText();
      initHeroZoomTransition();
      progressCards3D();
      progressCardHover();
      progressFog();
      animateReveals();
      parallaxAnimations();
      sectionOverlap();
      const skillsReveal = skillsSmokeReveal();
      skillsProgressReveal(skillsReveal);
      processEyes();
      footerReveal();
    },
  });
  animateMenu();
  setClock();
  headerTheme();
  magneticBackToTop();
  footerNavRoll();
  initFooterTitleMagnet();
  initProjectDialog();
  initContactDialog();
  // recién terminada la intro: antes el cursor nativo sigue siendo el ref
  whenIntroDone(() => {
    startSmoothScroll();
    initCursor();
    initHeroSubtitleEyes();
  });
});
