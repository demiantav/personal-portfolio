import { gsap } from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import SplitText from 'gsap/SplitText';
import { progressState } from './progressState.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

// Anticipación del trigger de cada bloque respecto del borde del aro: el velo
// sigue siendo el que revela visualmente, pero el bloque ya está visible y
// clickeable cuando el agujero lo descubre (el nav es el último por distancia).
const REVEAL_LEAD = 120;

// Footer reveal: el pie vive FIJO en su posición final durante toda la sesión,
// oculto tras el lienzo opaco de la sección de proceso. El documento reserva su
// alto (margin en #hero) como ventana de scroll: al final, el proceso sale
// revelando el pie sin que este se mueva un pixel.
// Finale: cuando los ojos cierran (evento eyesClosed) el humo ya fue absorbido y
// un aro en tiempo fijo revela el pie a través de un agujero del velo (progressFog.js).
// La escena del pie avanza con ese aro. Si los ojos se reabren, todo se revierte.
export const footerReveal = () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const progress = document.querySelector('.main__progress-section');
  const footer = document.querySelector('.main__contact-section');
  const page = document.querySelector('#hero');
  if (!progress || !footer || !page || reduceMotion) return;

  // Fija el pie detrás del contenido y reserva su alto como runway
  document.body.classList.add('footer-reveal-active');
  const syncRunway = () => {
    page.style.marginBottom = `${footer.offsetHeight}px`;
  };
  syncRunway();
  // Mismo patrón de progressCards3D: recalcular antes de cada medición
  // de triggers (el alto del pie cambia con breakpoints/orientación)
  ScrollTrigger.addEventListener('refreshInit', syncRunway);

  // Alto del documento y viewport cacheados: nearBottom/awayFromBottom se
  // consultan en cada ticker mientras el estado está forzado y no deben forzar
  // layout leyendo scrollHeight/innerHeight por frame. Se refrescan con resize,
  // cambios de layout (ResizeObserver) y refresh de ScrollTrigger.
  let docH = 0;
  let viewH = 0;
  const measurePage = () => {
    viewH = window.innerHeight;
    docH = document.documentElement.scrollHeight;
  };
  // La medida inicial del documento se deja al ResizeObserver (corre después
  // del layout del navegador): leer scrollHeight justo después de escribir
  // marginBottom/la clase forzaba un reflow síncrono en el arranque.
  if ('ResizeObserver' in window) {
    new ResizeObserver(measurePage).observe(document.body);
  } else {
    measurePage();
  }
  window.addEventListener('load', measurePage, { once: true });
  document.fonts?.ready.then(measurePage);
  ScrollTrigger.addEventListener('refresh', measurePage);

  // ─── Coreografía de entrada ─────────────────────────────────────────
  const wrapper = footer.querySelector('.main__contact-section-wrapper');
  const header = footer.querySelector('.main__contact-header');
  const titleEl = footer.querySelector('.contact-title');
  const nav = footer.querySelector('.contact-section__nav-wrapper');
  const btn = footer.querySelector('.contact-section__btn-contact');
  const line = footer.querySelector('.contact-section_footer-line');
  const bottom = footer.querySelector('.contact-section__bottom-info');
  if (!wrapper || !titleEl) return;

  // Título por palabras con máscara (mismo ADN que los títulos de sección).
  // Sin autoSplit: título corto, evitamos re-splits.
  // Compensación de recorte para descendentes (g, y), igual que #projects
  titleEl.style.padding = '0.14em 0.05em';
  titleEl.style.margin = '-0.14em -0.05em';
  // chars + words: la entrada sigue por palabra (máscara), pero las letras
  // quedan disponibles para el imán del cursor (footerTitleMagnet.js).
  const titleSplit = SplitText.create(titleEl, { type: 'chars, words', mask: 'words' });
  const titleWords = titleSplit.words;
  const titleMasks = titleSplit.masks;
  // El tracking negativo (-5px) hace que la tinta de la última letra desborde
  // la caja de la palabra; mientras la máscara está activa (overflow: clip)
  // se corta. Holgura con margen negativo: mismo layout, sin recorte.
  titleMasks.forEach((m) => {
    m.style.paddingInline = '0.08em';
    m.style.marginInline = '-0.08em';
  });
  // SplitText deja las máscaras en `overflow: clip`. Al revertir el reveal hay
  // que restaurar ESE valor, no `hidden`: `hidden` le da al inline-block su
  // propia baseline y cambia el alto del título (~60px). Con el space-around
  // del pie, ese cambio reacomoda todo el resto en vertical.
  const maskRest = titleMasks[0]?.style.overflow || 'clip';

  // Publica las letras: propiedad + evento, así el módulo del imán funciona
  // tanto si se inicializa antes como después del split.
  titleEl.__titleChars = titleSplit.chars;
  window.dispatchEvent(
    new CustomEvent('footerTitleReady', { detail: { chars: titleSplit.chars, titleEl } }),
  );

  // Meta del header: "Torino, Italy" es texto estático → chars con máscara.
  // La hora NO puede splitearse a caracteres: setClock reescribe el
  // textContent de .hour/.minutes cada segundo y rompería las máscaras en
  // pleno vuelo. Cada unidad se envuelve en su propia máscara (estructura
  // estable para el reloj) y anima como bloque con el mismo ADN.
  const locationEl = header?.querySelector('p:not(.time)');
  const wrapMask = (el) => {
    if (!el) return null;
    // los transforms no aplican sobre elementos inline: la unidad debe ser
    // inline-block para poder volar dentro de su máscara
    el.style.display = 'inline-block';
    const mask = document.createElement('span');
    mask.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:bottom;';
    el.replaceWith(mask);
    mask.appendChild(el);
    return el;
  };
  const timeUnits = [
    wrapMask(footer.querySelector('.hour')),
    wrapMask(footer.querySelector('.colon')),
    wrapMask(footer.querySelector('.minutes')),
  ].filter(Boolean);

  // ADN Skills/Projects: ráfaga caótica de caracteres con máscara
  const burstDNA = {
    duration: 0.35,
    yPercent: 'random([-100, 100])',
    ease: 'back.out',
    stagger: { from: 'random', amount: 0.45 },
  };

  // Estados iniciales con .set: se aplican SÍ o SÍ al ejecutarse
  gsap.set(titleWords, { yPercent: 110 });
  if (nav) gsap.set(nav, { autoAlpha: 0, y: 24 });
  if (line) gsap.set(line, { scaleX: 0, transformOrigin: 'left center' });
  if (bottom) gsap.set(bottom, { autoAlpha: 0, y: 24 });

  // Máscaras del título: se liberan cuando el titular ya asentó (para no
  // recortar el imán del cursor) y vuelven a ocultarse al revertir la escena.
  // Al ocultarlas se restaura el `clip` original, así el layout no se mueve.
  const setMasks = (released) => {
    titleMasks.forEach((m) => {
      m.style.overflow = released ? 'visible' : maskRest;
    });
    // El título ya asentó: el imán recalcula sus bases (ya sin el yPercent del
    // reveal ni las máscaras intermedias).
    if (released) window.dispatchEvent(new Event('footerRevealSettled'));
  };

  // La CTA y la meta se splitean acá: sus máscaras entran a la misma escena
  let btnChars = [];
  if (btn) {
    const btnSplit = SplitText.create(btn, { type: 'chars', mask: 'chars' });
    // letter-spacing -4px: la tinta de cada glifo desborda su caja de avance
    // y la máscara (overflow:hidden) corta los bordes. Holgura con margen
    // negativo: mismo layout, sin recortes (mismo truco que .contact-title)
    btnSplit.masks.forEach((m) => {
      m.style.padding = '0.1em 0.07em';
      m.style.margin = '-0.1em -0.07em';
    });
    btnChars = btnSplit.chars;
  }
  const locationChars = locationEl
    ? SplitText.create(locationEl, { type: 'chars', mask: 'chars', aria: 'none' }).chars
    : [];

  // Cada elemento tiene su propia entrada, de duración fija: arranca cuando el agujero
  // del aro lo alcanza y se revierte si el aro retrocede. Sin scrub: cada entrada
  // termina con su ease completo
  const groups = [];
  const addGroup = (el, build) => {
    const tl = gsap.timeline({ paused: true });
    build(tl);
    groups.push({ el, tl, cx: 0, cy: 0, on: false });
  };
  if (line) addGroup(line, (tl) => tl.to(line, { scaleX: 1, duration: 1.1, ease: 'power3.out' }));
  if (btnChars.length) addGroup(btn, (tl) => tl.from(btnChars, { ...burstDNA }));
  if (locationChars.length) addGroup(locationEl, (tl) => tl.from(locationChars, { ...burstDNA }));
  if (bottom) addGroup(bottom, (tl) => tl.to(bottom, { autoAlpha: 1, y: 0, duration: 0.3 }));
  if (timeUnits.length) addGroup(timeUnits[0], (tl) => tl.from(timeUnits, { ...burstDNA }));
  if (nav) addGroup(nav, (tl) => tl.to(nav, { autoAlpha: 1, y: 0, duration: 0.25 }));
  addGroup(titleEl, (tl) => tl.to(titleWords, { yPercent: 0, duration: 0.3, stagger: 0.05, ease: 'power1.out' }));

  const measure = () => {
    measurePage();
    groups.forEach((g) => {
      const rc = g.el.getBoundingClientRect();
      g.cx = rc.left + rc.width / 2;
      g.cy = rc.top + rc.height / 2;
    });
  };
  measure();
  window.addEventListener('resize', measure);

  let lastReveal = -1;
  let settled = false;

  // Si el usuario aterriza de golpe al final (End, scrollbar, #contact), el aro
  // puede no haber recorrido el pie y quedaría un footer vacío. Al tocar el
  // fondo forzamos el estado final; al salir, el ticker retoma el control.
  let forced = false;

  // El footer vive fijo detrás de todas las capas (z1). Desde que empieza el
  // reveal, hero-pin, header, Skills y Progress siguen cubriendo el viewport
  // aunque el velo se abra: se les quitan los clicks para que el footer reciba
  // hover y clicks en el mismo momento en que aparece. No se condiciona a la
  // ventana de scroll: el reveal puede quedar fijo en 1 mientras el ticker no
  // vuelve a correr, y ahí se perdía el desbloqueo hasta el forceSettle.
  const syncInteractive = () => {
    document.body.classList.toggle(
      'footer-interactive',
      forced || progressState.reveal > 0.01,
    );
  };

  // Durante el preloader el body está fijo y el documento colapsado: un scrollY
  // de 0 podría parecer "fondo". Exigimos scroll real para forzar el estado.
  const nearBottom = () =>
    window.scrollY > 0 &&
    window.scrollY + viewH >= docH - 24;
  // El finale es scroll-linked: aro y pie valen lo que marca el scroll. El
  // estado forzado sólo existe para aterrizajes de golpe (End, scrollbar,
  // #contact). Se libera al salir del fondo o cuando la escena sale de
  // pantalla; desde ahí manda paint() sin timers ni replay.
  const progressOnScreen = () => {
    const r = progress.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };

  // Salir del fondo por más de 24px ya es intención de subir. No esperamos a
  // que el aro baje: con el finale scroll-linked, paint() cierra el pie en el
  // mismo frame en que el scroll se mueve.
  const awayFromBottom = () =>
    window.scrollY > 0 &&
    window.scrollY < docH - viewH - 24;

  const releaseForced = () => {
    if (!forced) return;
    forced = false;
    lastReveal = -1;
    window.dispatchEvent(new Event('footer-release-reveal'));
    syncInteractive();
  };

  const forceSettle = () => {
    forced = true;
    syncInteractive();
    // progressCards3D cierra el ojo/aro a mano: sin esto el velo seguiría
    // tapando el pie aunque los textos ya estén visibles.
    window.dispatchEvent(new Event('footer-force-reveal'));
    groups.forEach((g) => {
      g.on = true;
      // pause + reversed(false): si el grupo venía revirtiéndose, un simple
      // progress(1) lo dejaba en modo reverse y se volvía a cerrar solo.
      g.tl.pause();
      g.tl.reversed(false);
      g.tl.progress(1);
    });
    setMasks(true);
  };

  const syncBottom = () => {
    if (nearBottom()) {
      if (!forced) forceSettle();
      return;
    }
    if (forced && (!progressOnScreen() || awayFromBottom())) {
      releaseForced();
    }
  };

  const onScroll = () => {
    syncBottom();
    syncInteractive();
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // El radio del agujero (r · revealMax) decide cuándo cada elemento arranca o se
  // revierte. Al completarse el aro, las máscaras se liberan.
  gsap.ticker.add(() => {
    // El estado se recalcula aunque esté forzado: el scroll puede moverse
    // varios viewports en un frame y no siempre hay un evento posterior que
    // vuelva a llamar a syncBottom().
    if (forced) {
      // En el fondo exacto la sección de progreso ya salió del viewport, pero
      // el pie debe seguir forzado: es la ventana de 100vh del runway.
      if (nearBottom()) return;
      if (!progressOnScreen() || awayFromBottom()) releaseForced();
      return;
    }
    const r = progressState.reveal;
    if (r === lastReveal) return;
    lastReveal = r;
    syncInteractive();
    const ox = progressState.revealX;
    const oy = progressState.revealY;
    const radius = r * (progressState.revealMax || 1);
    groups.forEach((g) => {
      const dist = Math.hypot(g.cx - ox, g.cy - oy);
      // Histéresis: entra con anticipación (dist - lead), pero sale recién
      // cuando el aro vuelve a pasar por el centro del bloque, así al subir no
      // se desarma antes de que el velo lo tape de nuevo.
      const threshold = g.on ? dist : Math.max(0, dist - REVEAL_LEAD);
      const on = radius >= threshold;
      if (on === g.on) return;
      g.on = on;
      if (on) {
        g.tl.reversed(false);
        g.tl.play();
      } else {
        g.tl.reverse();
      }
    });
    if ((r >= 1) !== settled) {
      settled = r >= 1;
      setMasks(settled);
    }
  });
};
