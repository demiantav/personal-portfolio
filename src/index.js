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

// En Android, colapsar/expandir la barra de direcciones cambia `innerHeight` y
// dispara `resize`. Sin esto ScrollTrigger refresca todos los pins en cada paso
// del gesto (el clásico hitch al empezar a scrollear). Los cambios de ancho y
// la rotación siguen disparando refresh normal.
ScrollTrigger.config({ ignoreMobileResize: true });

history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

// El refresh GLOBAL mide los triggers mientras revierte el pin del hero
// (spacer sin padding) y calcula starts corruptos que no corrige. El refresh
// INDIVIDUAL de cada trigger mide contra el layout real y sí es correcto.
// Además se encola hasta terminar la intro (whenIntroDone) para no competir
// con la entrada del titular; se deduplica en un solo refresh por frame.
let refreshScheduled = false;
// Trigger del pin/zoom del hero: refrescarlo con el hero ya visible revierte
// el pin por un frame y produce un flash negro. Se refresca una sola vez,
// escondido detrás del preloader, y se excluye de los refreshes posteriores.
let heroPinTrigger = null;
const isHeroPin = (t) => t === heroPinTrigger || t.vars?.trigger === '.hero-pin';
const runRefresh = () => {
  refreshScheduled = false;
  ScrollTrigger.getAll().forEach((t) => {
    if (!isHeroPin(t)) t.refresh();
  });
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

// Setup de las secciones troceado. Se dispara desde la intro en cuanto termina
// el conteo, con el coral todavía opaco: el layout y los pins quedan listos
// antes de que el hero se muestre y ningún reflow aparece en pantalla.
const runSectionSetup = (onDone) => {
  const sectionSetup = [
    animateSectionText,
    () => {
      progressCards3D();
      progressCardHover();
      progressFog();
    },
    () => {
      animateReveals();
      parallaxAnimations();
      sectionOverlap();
    },
    () => {
      const skillsReveal = skillsSmokeReveal();
      skillsProgressReveal(skillsReveal);
    },
    processEyes,
    footerReveal,
  ];

  let nextTask = 0;
  const run = () => {
    const start = performance.now();
    while (nextTask < sectionSetup.length && performance.now() - start < 12) {
      sectionSetup[nextTask]();
      nextTask += 1;
    }
    if (nextTask < sectionSetup.length) {
      requestAnimationFrame(run);
      return;
    }
    const triggers = ScrollTrigger.getAll().filter((t) => !isHeroPin(t));
    let nextTrigger = 0;
    const finish = typeof onDone === 'function' ? onDone : () => {};
    const refresh = () => {
      const refreshStart = performance.now();
      while (
        nextTrigger < triggers.length &&
        performance.now() - refreshStart < 10
      ) {
        triggers[nextTrigger].refresh();
        nextTrigger += 1;
      }
      if (nextTrigger < triggers.length) requestAnimationFrame(refresh);
      else finish();
    };
    requestAnimationFrame(refresh);
  };
  requestAnimationFrame(run);
};

document.addEventListener('DOMContentLoaded', () => {
  // Lenis se crea ANTES del bloqueo del preloader: mide el documento real y
  // queda detenido hasta que la intro libera el scroll.
  initSmoothScroll();
  pageLoad({
    // Antes del portal solo queda lo crítico del hero: el pin/zoom. El resto
    // del setup se dispara desde la intro al terminar el conteo (onSections),
    // con el coral opaco y troceado, para no frenar el portal ni el hero.
    onReady: () => {
      heroPinTrigger = initHeroZoomTransition();
      return heroPinTrigger;
    },
    onSections: runSectionSetup,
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
