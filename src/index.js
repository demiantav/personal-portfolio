import { animateMenu } from './js/menuAnimation.js';
import { initProjectTitles } from './js/projectTitles.js';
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
import { initSmoothScroll, startSmoothScroll, getLenis } from './js/smoothScroll.js';
import ScrollTrigger from 'gsap/ScrollTrigger';

// Interacciones que sólo existen en desktop con puntero fino (y no en reduced
// motion). Se importan por demanda: en mobile ni siquiera se descargan.
const FINE_DESKTOP = '(width >= 970px) and (hover: hover) and (pointer: fine)';
const REDUCE = '(prefers-reduced-motion: reduce)';

// HUD de performance opt-in (?perf): se importa aparte y sin el flag no se
// descarga ni ejecuta. Ver js/perfHud.js.
const PERF = new URLSearchParams(window.location.search).has('perf');
if (PERF) {
  import('./js/perfHud.js').then(({ initPerfHud }) => initPerfHud());
}

// Instrumentación liviana y sólo con ?perf: mide cada tarea del setup de
// secciones y cada refresh de ScrollTrigger, y las expone en
// window.__perfSetup + User Timing para verlas en el timeline.
const perfMeasure = (name, fn) => {
  if (!PERF) return fn();
  const start = `perf:${name}:start`;
  performance.mark(start);
  const t0 = performance.now();
  try {
    return fn();
  } finally {
    const dt = performance.now() - t0;
    performance.mark(`perf:${name}:end`);
    performance.measure(`perf:${name}`, start, `perf:${name}:end`);
    (window.__perfSetup ||= []).push([name, Math.round(dt)]);
  }
};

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

// Las imágenes tienen dimensiones intrínsecas (o tamaño fijo por CSS) y las
// lazy no cambian el layout al cargar: no se refrescan todos los ScrollTriggers
// en cada load (en G84 ese refresh global costaba ~125 ms durante el scroll).
window.addEventListener('load', () => refreshTriggers());
document.fonts?.ready.then(() => refreshTriggers());

// Setup de secciones. Corre al terminar la intro, en chunks, mientras el hero
// ya está visible. El humo/velo de Progress se inicializa aparte, al acercarse
// esa sección (ver armProgressFog), para no montar capas full-screen sobre el
// hero ni pagar sus shaders al inicio.
const runSectionSetup = (onDone) => {
  const sectionSetup = [
    ['section-text', animateSectionText],
    ['progress-cards', () => {
      progressCards3D();
      progressCardHover();
    }],
    ['reveals', animateReveals],
    ['parallax', parallaxAnimations],
    ['overlap', sectionOverlap],
    ['skills', () => {
      const skillsReveal = skillsSmokeReveal();
      skillsProgressReveal(skillsReveal);
    }],
    ['process-eyes', processEyes],
    ['footer', footerReveal],
  ];

  let nextTask = 0;
  const run = () => {
    const start = performance.now();
    while (nextTask < sectionSetup.length && performance.now() - start < 6) {
      const [label, fn] = sectionSetup[nextTask];
      perfMeasure(`setup:${label}`, fn);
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
        performance.now() - refreshStart < 6
      ) {
        perfMeasure(`refresh:${nextTrigger}`, () => triggers[nextTrigger].refresh());
        nextTrigger += 1;
      }
      if (nextTrigger < triggers.length) requestAnimationFrame(refresh);
      else {
        window.dispatchEvent(new Event('sections-setup-done'));
        // El setup agregó pins/alturas: Lenis debe recalcular el límite del
        // documento antes de que el scroll llegue al fondo.
        getLenis()?.resize();
        armProgressFog();
        finish();
      }
    };
    requestAnimationFrame(refresh);
  };
  requestAnimationFrame(run);
};

// Humo/velo de Progress: se crea recién cuando esa sección está a ≤100% de
// viewport (o si se salta directo al finale). Antes estaba en el setup de la
// intro y sus canvas fijos full-screen tapaban el hero un par de frames
// (parpadeo al aparecer "Creative developer").
let fogInit = false;
let fogArmed = false;
const initProgressFog = () => {
  if (fogInit) return;
  fogInit = true;
  perfMeasure('progress-fog', progressFog);
};
const armProgressFog = () => {
  if (fogArmed || fogInit) return;
  fogArmed = true;
  const target =
    document.querySelector('.progress-reveal') ||
    document.querySelector('.main__progress-section');
  if ('IntersectionObserver' in window && target) {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        io.disconnect();
        initProgressFog();
      },
      { rootMargin: '100% 0px' },
    );
    io.observe(target);
  } else {
    initProgressFog();
  }
  // Saltos directos al finale (End / #contact): el velo debe existir antes de
  // revelar el pie, aunque Progress no haya pasado por el viewport.
  window.addEventListener('footer-force-reveal', initProgressFog, { once: true });
  // Precalentar la compilación de los dos shaders en un idle justo después del
  // setup: si caía al llegar a Skills (rootMargin 100%), en el G84 producía un
  // long task de ~80 ms justo cuando aparece la pantalla de Skills. Si el
  // usuario ya empezó a interactuar, se cancela y sigue rigiendo el observer.
  const cancelEvents = ['scroll', 'wheel', 'touchstart', 'pointerdown'];
  let idleId = null;
  const cleanupPrewarm = () => {
    cancelEvents.forEach((ev) => window.removeEventListener(ev, cancelPrewarm));
    idleId = null;
  };
  const runPrewarm = () => {
    cleanupPrewarm();
    initProgressFog();
  };
  function cancelPrewarm() {
    if (idleId == null) return;
    if ('cancelIdleCallback' in window) cancelIdleCallback(idleId);
    else clearTimeout(idleId);
    cleanupPrewarm();
  }
  cancelEvents.forEach((ev) =>
    window.addEventListener(ev, cancelPrewarm, { passive: true }),
  );
  idleId = 'requestIdleCallback' in window
    ? requestIdleCallback(runPrewarm, { timeout: 900 })
    : setTimeout(runPrewarm, 280);
};

let sectionsStarted = false;
const startSectionSetup = () => {
  if (sectionsStarted) return;
  sectionsStarted = true;
  runSectionSetup();
};

document.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Lenis se crea ANTES del bloqueo del preloader: mide el documento real y
  // queda detenido hasta que la intro libera el scroll.
  initSmoothScroll();
  pageLoad({
    // Antes del portal solo queda lo crítico del hero: el pin/zoom.
    onReady: () => {
      heroPinTrigger = initHeroZoomTransition();
      return heroPinTrigger;
    },
    // El setup de secciones (splits, pins de Skills/Progreso, shaders de
    // humo/ojos, footer) ya no corre durante el contador: se agenda después de
    // la intro y arranca con el primer gesto de scroll. Avisamos "listo" para
    // que la intro no espere. Con reduced-motion se mantiene durante la intro
    // porque varios módulos no crean animaciones y el layout debe quedar fijo.
    onSections: (done) => {
      if (reduceMotion) {
        runSectionSetup(done);
        return;
      }
      done?.();
    },
  });
  initProjectTitles();
  animateMenu();
  setClock();
  headerTheme();
  // Hover/rolls del footer y botón magnético: sólo desktop con puntero fino y
  // sin reduced-motion (los propios módulos también lo verifican).
  if (window.matchMedia(FINE_DESKTOP).matches && !window.matchMedia(REDUCE).matches) {
    import('./js/magnetic-button.js').then(({ magneticBackToTop }) => magneticBackToTop());
    import('./js/footerNavRoll.js').then(({ footerNavRoll }) => footerNavRoll());
    import('./js/footerTitleMagnet.js').then(({ initFooterTitleMagnet }) => initFooterTitleMagnet());
  }
  // recién terminada la intro: antes el cursor nativo sigue siendo el ref.
  // Cursor, ojos del subtítulo y diálogos son módulos no críticos para el
  // arranque: se piden cuando la intro termina y el usuario ya puede interactuar.
  whenIntroDone(() => {
    startSmoothScroll();
    if (window.matchMedia(FINE_DESKTOP).matches) {
      import('./js/cursor.js').then(({ initCursor }) => initCursor());
    }
    import('./js/heroSubtitleEyes.js').then(({ initHeroSubtitleEyes }) => initHeroSubtitleEyes());
    import('./js/projectDialog.js').then(({ initProjectDialog }) => initProjectDialog());
    import('./js/contactDialog.js').then(({ initContactDialog }) => initContactDialog());

    // Setup de secciones diferido: arranca al terminar la intro (fuera de la
    // ventana de carga inicial) en chunks, mientras el usuario ya ve el hero.
    // Así la carga solo paga hero/preloader y el scroll no encuentra secciones
    // sin preparar.
    if (!reduceMotion) startSectionSetup();
  });
});
