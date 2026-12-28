import gsap from 'gsap';
import SplitText from 'gsap/SplitText';
import ScrollTrigger from 'gsap/ScrollTrigger';
import { HeroSmoke } from './heroSmoke.js';
import { heroSporesFx } from './heroSpores.js';
import { HeroTitleDissolve } from './heroTitleDissolve.js';
import { isRevealed, settleReveal } from './revealOnce.js';

gsap.registerPlugin(SplitText, ScrollTrigger);

// Misma política que reveal-animations: en un fling, las entradas de texto
// one-shot se completan al salir del trigger y no se pisan entre secciones.
const REVEAL_GUARD = { fastScrollEnd: true, preventOverlaps: 'portfolio-reveals' };

export const heroFx = new HeroSmoke({
  dom: document.getElementById('webgl'),
});

// La intro (preloader + entrada del hero) monopoliza el main thread. Cualquier
// refresh de ScrollTrigger agendado desde afuera (load, fonts, imágenes) se
// encola acá y corre recién al terminar, para no trabar el titular.
let introDone = false;
const introDoneCallbacks = [];
export const whenIntroDone = (fn) => {
  if (introDone) fn();
  else introDoneCallbacks.push(fn);
};
const markIntroDone = () => {
  introDone = true;
  window.dispatchEvent(new Event('intro-done'));
  while (introDoneCallbacks.length) introDoneCallbacks.shift()();
};

export const pageLoad = ({ onReady, onSections } = {}) => {
  // 🔒 Bloquear scroll al inicio
  document.body.classList.add('no-scroll');

  // Navbar: elementos visibles de la barra (el overlay mobile tiene su propia
  // entrada en menuAnimation, no se toca acá).
  const isDesktopHeader = window.matchMedia('(width >= 970px)').matches;
  const $headerLogo = document.querySelector(
    'header > .header__container > .header__container-logo .header__logo-img',
  );
  const $navList = document.querySelector(
    'header > .header__container .header__nav-menu > ul',
  );
  const $navLinks = gsap.utils.toArray(
    'header > .header__container .header__nav-menu .header__nav-link',
  );
  const $openHamb = document.querySelector('header > .header__container > .header__hamb');
  const $openHambInner = $openHamb?.querySelector('.header__container-hamb');
  const $containerblue = document.querySelector('.preloader');
  const $thread = document.querySelector('.item__name__line');
  const $rail = document.querySelector('.thread__rail');
  const $dot = document.querySelector('.thread__dot');
  const $pct = document.querySelector('.item__name__porcentage');
  const $burble = document.querySelector('.item__burble');
  const $burbleSpan = document.querySelector('.item__burble span');
  const $frameSvg = document.querySelector('.preloader__frame');
  const $frameSides = gsap.utils.toArray('.preloader__frame-side');
  const $phrases = gsap.utils.toArray('.thread-phrase');
  const $title = document.querySelector('.zoom-effect');
  // El titular se disuelve desde el humo en un canvas WebGL y termina en el DOM
  // nítido (ver heroTitleDissolve.js). Si WebGL falla, cae al wipe de clip.
  const titleDissolve = new HeroTitleDissolve($title);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Se prepara con las fuentes listas y el documento cargado, mientras el
  // preloader todavía cubre el hero: rasteriza el titular una sola vez y oculta
  // el DOM (el canvas lo reemplaza durante la intro).
  if (!reduceMotion) {
    const prepareTitle = () => titleDissolve.prepareWhenReady();
    if (document.readyState === 'complete') prepareTitle();
    else window.addEventListener('load', prepareTitle, { once: true });
  }
  const COUNT_DURATION = 3.7;
  // Longitud de hilo ya recorrida al 0% (respiro respecto del %)
  const THREAD_BASE = 0.25;
  const progress = { v: 0 };
  const $phrasesWrap = document.querySelector('.thread__phrases');

  // El hilo se mueve con transform, no con `top`: `top` recalculaba layout en
  // cada frame (punto + frases) y era el mayor costo del loading. `lineH` es la
  // altura real de la línea; se mide una vez y se recalcula en resize.
  let lineH = 0;
  let threadPct = 0;
  let threadCut = false;
  let shownPct = -1;

  const applyThread = (pct) => {
    threadPct = Math.max(0, Math.min(100, pct));
    if (threadCut) return;
    const y = (threadPct / 100) * lineH;
    if ($rail) $rail.style.transform = `scaleY(${threadPct / 100})`;
    if ($dot) $dot.style.transform = `translate3d(0, ${y}px, 0)`;
    if ($phrasesWrap) $phrasesWrap.style.transform = `translate3d(0, ${y}px, 0)`;
  };

  const measureThread = () => {
    lineH = $thread?.clientHeight || 0;
    applyThread(threadPct);
  };

  // El contador solo escribe cuando cambia el entero: textContent en cada frame
  // invalidaba style/layout/paint del número durante los 3.7 s.
  const applyPct = (v) => {
    const n = Math.round(v);
    if (n === shownPct) return;
    shownPct = n;
    if ($pct) $pct.textContent = n;
  };

  // El marco nace cuando el % ya aterrizó y frena largo antes del bubble.
  const FRAME_START = 0.35;
  const FRAME_DURATION = 1.0;

  // El marco son dos recorridos espejados que arrancan en el centro del borde
  // superior (debajo del número) y terminan sobre el borde inferior, a los
  // costados del bubble: el marco queda casi cerrado y el bubble encaja en el
  // hueco. Se genera en píxeles reales (viewBox = tamaño del SVG) para que los
  // radios y el gap no se deformen con el aspect ratio y respondan al bubble.
  const buildFrameGeometry = () => {
    const box = $frameSvg.getBoundingClientRect();
    const w = box.width;
    const h = box.height;
    if (!w || !h) return;

    $frameSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const r = Math.min(48, w * 0.1, h / 2);
    const edge = 0.5;
    const cx = w / 2;
    const bottom = h - edge;

    // La columna central no está transformada: sirve como referencia aunque el
    // bubble esté entrando con un translateY.
    const itemRect = $burble.parentElement.getBoundingClientRect();
    const bubbleCx = itemRect.left + itemRect.width / 2 - box.left;
    const bubbleHalf = $burble.offsetWidth / 2;
    // 16px mínimos de aire entre el tramo y la burbuja en mobile; escala hasta
    // 28px en desktop. El clamp acompaña el tamaño responsive de la burbuja.
    const pad = Math.max(16, Math.min(28, w * 0.03));
    const cornerPad = r + Math.max(16, w * 0.015);

    // en pantallas angostas el bubble puede comerse el borde inferior: el
    // trazo frena antes de la esquina en vez de cruzar el radio.
    let gapLeft = bubbleCx - bubbleHalf - pad;
    let gapRight = bubbleCx + bubbleHalf + pad;
    gapLeft = Math.min(Math.max(gapLeft, cornerPad), cx - 8);
    gapRight = Math.max(Math.min(gapRight, w - cornerPad), cx + 8);

    const [left, right] = $frameSides;
    left.setAttribute(
      'd',
      `M ${cx} ${edge} H ${r} A ${r} ${r} 0 0 0 ${edge} ${r} V ${h - r} A ${r} ${r} 0 0 0 ${r} ${bottom} H ${gapLeft}`,
    );
    right.setAttribute(
      'd',
      `M ${cx} ${edge} H ${w - r} A ${r} ${r} 0 0 1 ${w - edge} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${bottom} H ${gapRight}`,
    );
  };

  buildFrameGeometry();
  measureThread();
  // La intro dura unos segundos: si cambia el viewport (rotación, barra del
  // navegador) se recalcula la geometría conservando el progreso del dibujo.
  window.addEventListener('resize', buildFrameGeometry);
  window.addEventListener('resize', measureThread);

  // Cada palabra se divide en letras con máscara: los caracteres se recortan y
  // emergen desde el borde cercano al hilo ("desde adentro hacia afuera")
  const phrases = $phrases.map((root) => {
    const left = root.querySelector('.thread-phrase__left');
    const right = root.querySelector('.thread-phrase__right');
    const leftSplit = SplitText.create(left, { type: 'chars', mask: 'words', aria: 'none' });
    const rightSplit = SplitText.create(right, { type: 'chars', mask: 'words', aria: 'none' });
    gsap.set([left, right], { autoAlpha: 1 }); // la visibilidad la gobiernan las letras
    return { root, left: leftSplit.chars, right: rightSplit.chars };
  });

  // offset hacia el hilo: la izquierda entra desde la derecha y viceversa
  const OUT = { left: 120, right: -120 };

  const activate = (index, { instant = false, delay = 0 } = {}) => {
    const phrase = phrases[index];
    if (!phrase) return;
    if (instant) {
      gsap.set([...phrase.left, ...phrase.right], { xPercent: 0, autoAlpha: 1 });
      return;
    }
    gsap.fromTo(
      phrase.left,
      { xPercent: OUT.left, autoAlpha: 0 },
      {
        xPercent: 0,
        autoAlpha: 1,
        duration: 0.4,
        delay,
        ease: 'power3.out',
        stagger: { each: 0.03 },
      },
    );
    gsap.fromTo(
      phrase.right,
      { xPercent: OUT.right, autoAlpha: 0 },
      {
        xPercent: 0,
        autoAlpha: 1,
        duration: 0.4,
        delay,
        ease: 'power3.out',
        stagger: { each: 0.03 },
      },
    );
  };

  const deactivate = (index) => {
    const phrase = phrases[index];
    if (!phrase) return;
    gsap.to(phrase.left, {
      xPercent: OUT.left,
      autoAlpha: 0,
      duration: 0.24,
      ease: 'power3.in',
      stagger: { each: 0.02, from: 'end' },
    });
    gsap.to(phrase.right, {
      xPercent: OUT.right,
      autoAlpha: 0,
      duration: 0.24,
      ease: 'power3.in',
      stagger: { each: 0.02, from: 'end' },
    });
  };

  // todas las letras arrancan ocultas, corridas hacia el hilo
  phrases.forEach(({ left, right }) => {
    gsap.set(left, { xPercent: OUT.left, autoAlpha: 0 });
    gsap.set(right, { xPercent: OUT.right, autoAlpha: 0 });
  });

  // Setup del hero con el coral todavía opaco. onReady devuelve el trigger del
  // pin; se refresca solo ese (los triggers de secciones ya se midieron y
  // refrescaron troceados en onSections).
  const runHeavySetup = () => {
    window.scrollTo(0, 0);
    const trigger = onReady?.();
    trigger?.refresh?.();
  };

  const tl = gsap.timeline({
    onComplete: () => {
      // 🔓 Desbloquear scroll recién AL TERMINAR toda la secuencia
      document.body.classList.remove('no-scroll');
      window.removeEventListener('resize', buildFrameGeometry);
      window.removeEventListener('resize', measureThread);
      // El preloader queda oculto: liberamos las capas de composición del hilo.
      [$rail, $dot, $phrasesWrap].forEach((el) => {
        if (el) el.style.willChange = 'auto';
      });
      // El preloader quedó oculto: soltamos la máscara del portal.
      $containerblue.classList.remove('is-portal');
      markIntroDone(); // libera los refreshes globales encolados
    },
  });

  // etiquetas con máscara: la entrada es por bloque (blur + rise, como el
  // subtítulo del hero); la salida sigue siendo letra por letra arriba/abajo.
  const labels = gsap.utils.toArray('.item__name').map((el, i) => {
    const split = SplitText.create(el, { type: 'chars,lines', mask: 'lines', aria: 'none' });
    return { el, chars: split.chars, top: i % 2 === 0 };
  });

  // El ambiente tiene su propio arranque: `prime()` lo deja simulando detrás del
  // preloader y `start()` lo enciende con el fade, no al terminar el titular. Así
  // el disco no revela una pantalla vacía y el humo no aparece de golpe.
  const primeHeroEnvironment = () => {
    heroFx.prime();
    heroSporesFx.prime();
  };
  const startHeroEnvironment = () => {
    heroFx.start();
    heroSporesFx.start();
  };

  // revelado del hero (compartido por las dos ramas)
  const startTitleReveal = (at) => {
    if (titleDissolve.ready) {
      // El titular se condensa desde el humo: el frente lateral erosiona la
      // tipografía rasterizada y deposita las letras de izquierda a derecha. La
      // D queda última, lista para el zoom. Al terminar, el DOM nítido toma el
      // relevo con un fundido corto.
      titleDissolve.start();
      tl.to(titleDissolve, { front: 1, duration: 0.8, ease: 'power1.out' }, at + 0.38);
      tl.call(() => titleDissolve.finish(), [], at + 1.3);
    } else {
      // Respaldo sin WebGL: wipe lateral sobrio con el mismo sentido. Se marca
      // cancelado para que una preparación tardía no oculte el titular ya
      // revelado.
      titleDissolve.cancelled = true;
      gsap.set($title, { clipPath: 'inset(0% 100% 0% 0%)' });
      tl.to(
        $title,
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.inOut' },
        at + 0.35,
      );
    }
  };

  // La barra entra por máscara desde abajo, sin fade: el logo y cada link suben
  // desde el borde inferior de su caja. El activo se revela como uno más.
  const revealHeader = (at) => {
    if ($headerLogo) {
      gsap.set($headerLogo, { yPercent: 110 });
      tl.to(
        $headerLogo,
        { yPercent: 0, duration: 0.7, ease: 'power3.out' },
        at + 0.05,
      );
    }

    if (isDesktopHeader && $navLinks.length) {
      if ($navList) gsap.set($navList, { overflow: 'hidden' });
      gsap.set($navLinks, { yPercent: 110 });
      tl.to(
        $navLinks,
        {
          yPercent: 0,
          duration: 0.75,
          ease: 'power3.out',
          stagger: 0.08,
          onComplete: () => {
            // Una vez revelada, la lista deja de recortar: el foco de los links
            // y la burbuja del activo no deben quedar clipeados.
            if ($navList) $navList.style.overflow = '';
          },
        },
        at + 0.15,
      );
    }

    if (!isDesktopHeader && $openHamb && $openHambInner) {
      // El botón ya tiene overflow hidden: el anillo y las líneas suben enteros.
      gsap.set($openHambInner, { yPercent: 110 });
      tl.to(
        $openHambInner,
        { yPercent: 0, duration: 0.7, ease: 'power3.out' },
        at + 0.15,
      );
    }
  };

  const revealHero = (at) => {
    // Se evalúa al llegar al portal (no al construir la timeline): para entonces
    // la preparación del canvas ya terminó o falló.
    tl.call(() => startTitleReveal(at), [], at + 0.04);

    // El subtítulo emerge de la penumbra: foco suave, un pequeño ascenso y
    // opacidad. Sin wipe direccional, para que respete la jerarquía del título.
    const subtitles = '.main__container-titles .hero-subtitle__item';
    gsap.set(subtitles, { autoAlpha: 0, y: 8, filter: 'blur(4px)' });
    tl.to(
      subtitles,
      {
        autoAlpha: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: 0.7,
        ease: 'power2.out',
        stagger: 0.12,
      },
      at + 0.45,
    );

    revealHeader(at + 0.4);
  };

  if (reduceMotion) {
    // 🚫 Sin coreografía: estado final directo + fade corto
    applyThread(100);
    applyPct(100);
    activate(phrases.length - 1, { instant: true });
    gsap.set($frameSides, { attr: { 'stroke-dashoffset': 0 } });
    gsap.set([$rail, $dot], { autoAlpha: 1 });
    gsap.set($pct, { autoAlpha: 1 });
    gsap.set($burble, { autoAlpha: 1 });
    labels.forEach(({ el, chars }) => {
      gsap.set(chars, { yPercent: 0, autoAlpha: 1 });
      gsap.set(el, { autoAlpha: 1, y: 0, filter: 'none' });
    });

    tl.call(runHeavySetup, [], 0.2);
    tl.call(primeHeroEnvironment, [], 0.25);
    if (onSections) tl.call(onSections, [], 0.3);
    tl.to($containerblue, { autoAlpha: 0, duration: 0.4 }, 0.3);
    tl.call(startHeroEnvironment, [], 0.35);
    return;
  }

  // ── estado inicial de la entrada ──
  gsap.set($pct, { scale: 0.4, y: 8, autoAlpha: 0 });
  gsap.set($burble, { y: 260, autoAlpha: 0 });
  gsap.set([$rail, $dot], { autoAlpha: 0 });
  // Las letras de los labels esperan debajo de su máscara; las revela el tween
  // de entrada y la salida sigue moviéndolas letra por letra.
  labels.forEach(({ el, chars }) => {
    gsap.set(el, { autoAlpha: 1, y: 0, filter: 'none' });
    gsap.set(chars, { yPercent: 120, autoAlpha: 1 });
  });
  applyThread(0);

  const markers = $phrases.map((el) => Number(el.dataset.at));
  let nextSwap = 1;

  // ── ENTRADA (0 → 2.15s) ──
  // El % aparece primero: es el origen del marco. Cuando aterriza, los dos
  // recorridos salen del centro del borde superior, corren por cada lateral y
  // frenan largo antes de tocar el bubble (power3.out). Recién al completarse
  // las líneas entran los 4 subtítulos, con el blur+rise del subtítulo del hero.
  tl.to(
    $pct,
    { scale: 1, y: 0, autoAlpha: 1, duration: 0.55, ease: 'back.out(2)' },
    0.08,
  );
  tl.to($burble, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'back.out(1.2)' }, 0.1);
  tl.to(
    $frameSides,
    { attr: { 'stroke-dashoffset': 0 }, duration: FRAME_DURATION, ease: 'power3.out' },
    FRAME_START,
  );

  // Los 4 labels arrancan juntos apenas termina el marco y las letras suben
  // en cascada corta, con un ease más frontal para que el reveal no se demore.
  labels.forEach(({ chars }) => {
    tl.to(
      chars,
      {
        yPercent: 0,
        duration: 0.7,
        ease: 'power4.out',
        stagger: { each: 0.018, from: 'start' },
      },
      1.4,
    );
  });

  // el hilo ya arranca a bajar un instante antes de hacerse visible: cuando
  // aparece, ya está en movimiento y no queda un frame estático.
  tl.to([$rail, $dot], { autoAlpha: 1, duration: 0.15, ease: 'power1.out' }, 0.85);

  const countStart = 1.55;
  const drop = { v: 0 };
  // El descenso acompaña todo el tramo hasta que arranca el conteo: no frena
  // en el 25 % ni espera a los labels. El conteo lo releva sin salto y la
  // velocidad se mantiene constante.
  tl.to(
    drop,
    {
      v: THREAD_BASE * 100,
      duration: countStart - 0.78,
      ease: 'none',
      onUpdate: () => applyThread(drop.v),
    },
    0.78,
  );
  // la primera frase emerge ya con el hilo en movimiento y viaja con la punta.
  tl.call(() => activate(0), [], 0.95);

  const countEnd = countStart + COUNT_DURATION;

  // El pin del hero y el setup de secciones arrancan durante el contador, en
  // chunks de 12 ms: el trabajo se reparte sobre ~3 s de animación en vez de
  // congelar la pantalla en el 100%. La pausa final queda solo como red de
  // seguridad si el setup no llegó a terminar.
  let sectionsReady = false;
  let pausedAtEnd = false;
  let sectionsStarted = false;

  const onSectionsDone = () => {
    sectionsReady = true;
    if (pausedAtEnd) {
      pausedAtEnd = false;
      tl.play();
    }
  };

  const startSections = () => {
    if (sectionsStarted) return;
    sectionsStarted = true;
    // Primero el pin del hero (con el preloader todavía opaco), después las
    // secciones: los triggers de abajo se miden con el spacer ya creado.
    runHeavySetup();
    if (onSections) onSections(onSectionsDone);
    else onSectionsDone();
  };

  tl.call(startSections, [], countStart + 0.35);

  tl.addPause(countEnd, () => {
    if (sectionsReady) {
      // El setup ya terminó durante el contador: la pausa dura un frame.
      tl.play();
      return;
    }
    pausedAtEnd = true;
    // Fallback corto: si un init falla, la intro no queda clavada. El setup
    // sigue en segundo plano mientras corre el corte/portal.
    setTimeout(() => {
      if (!sectionsReady) {
        pausedAtEnd = false;
        tl.play();
      }
    }, 650);
  });

  // ── CONTADOR ──
  tl.to(
    progress,
    {
      v: 100,
      duration: COUNT_DURATION,
      ease: 'none',
      onUpdate: () => {
        const v = Math.min(100, progress.v);
        // geometría desacoplada del % mostrado: el hilo arranca con base
        const geometry = THREAD_BASE + (v / 100) * (1 - THREAD_BASE);
        applyThread(geometry * 100);
        applyPct(v);

        // swaps por cruce de porcentaje (data-at)
        while (nextSwap < markers.length && v >= markers[nextSwap]) {
          deactivate(nextSwap - 1);
          activate(nextSwap, { delay: 0.06 });
          nextSwap += 1;
        }
      },
    },
    countStart,
  );

  // ── SALIDA ──
  // ✂️ al detenerse el hilo, se recoge hacia el % y el punto cae en la burbuja
  tl.call(
    () => {
      // Asentamos el hilo en 100% y re-medimos la línea justo antes del corte:
      // bajo CPU lento el último frame del contador puede quedar corto o la
      // altura pudo cambiar. Sin esto, el punto caía desde una punta vieja.
      measureThread();
      applyThread(100);
      threadCut = true;
    },
    [],
    countEnd,
  );

  // El corte va por GSAP, no por una transición CSS: al quitar el transform
  // inline y agregar la clase en el mismo tick, un flush de estilos bajo
  // throttling podía saltear la transición y el hilo saltaba a 0.
  tl.to(
    $rail,
    {
      scaleY: 0,
      transformOrigin: 'top center',
      duration: 0.4,
      ease: 'power3.in',
    },
    countEnd,
  );
  tl.to($rail, { opacity: 0, duration: 0.12, ease: 'power1.out' }, countEnd + 0.3);

  // La máscara del portal se crea DESPUÉS del corte: su layerización es un
  // pico de paint que, si cae en el frame del corte, lo hacía saltar bajo
  // throttling. Acá tiene medio segundo antes de que arranque el portal.
  tl.call(() => $containerblue.classList.add('is-portal'), [], countEnd + 0.45);

  tl.to(
    $dot,
    {
      y: () => {
        const dotRect = $dot.getBoundingClientRect();
        const burbleRect = $burble.getBoundingClientRect();
        const currentY = (threadPct / 100) * lineH;
        const delta =
          burbleRect.top + burbleRect.height / 2 - (dotRect.top + dotRect.height / 2);
        // GSAP interpreta `y` como absoluto: sumamos la posición actual del
        // hilo (translateY) para que el punto baje desde la punta.
        return currentY + delta;
      },
      autoAlpha: 0,
      duration: 0.3,
      ease: 'power2.in',
    },
    countEnd + 0.02,
  );

  // impacto: la burbuja hace un pulso al recibir el punto
  tl.to($burble, { scale: 1.06, duration: 0.15, ease: 'power2.out' }, countEnd + 0.3).to(
    $burble,
    { scale: 1, duration: 0.4, ease: 'elastic.out(1, 0.4)' },
    countEnd + 0.45,
  );

  // El marco se cierra con la misma inercia que la apertura: sale rápido de
  // los costados del bubble y frena al llegar al número. Termina antes de que
  // el portal empiece a comerse el coral.
  tl.to(
    $frameSides,
    { attr: { 'stroke-dashoffset': 1 }, duration: 0.7, ease: 'power3.out' },
    countEnd + 0.1,
  );

  // los labels se retiran (arriba hacia arriba, abajo hacia abajo)
  labels.forEach(({ chars, top }, i) => {
    tl.to(
      chars,
      {
        yPercent: top ? -120 : 120,
        autoAlpha: 0,
        duration: 0.5,
        ease: 'power3.in',
        stagger: { each: 0.015 },
      },
      countEnd + 0.2 + i * 0.05,
    );
  });

  // El % espera a que las líneas hayan vuelto: recién ahí se suelta el número.
  tl.to($pct, { scale: 0.6, autoAlpha: 0, duration: 0.3, ease: 'power3.in' }, countEnd + 0.8);

  // las frases se retraen hacia el hilo
  tl.call(() => phrases.forEach((_, i) => deactivate(i)), [], countEnd + 0.5);

  // El bubble se abre como portal: el coral del loading se corre y deja ver
  // el hero que ya está vivo detrás (humo, esporas y titular preparados).
  const maxR = Math.hypot(window.innerWidth, window.innerHeight) * 1.08;
  const portalStart = countEnd + 0.9;
  const portalEnd = portalStart + 1.0;

  tl.to(
    $containerblue,
    { '--portal-r': `${maxR}px`, duration: 1.0, ease: 'power3.inOut' },
    portalStart,
  );
  tl.to($burbleSpan, { autoAlpha: 0, duration: 0.25 }, portalStart);

  // La máscara deja el preloader transparente; se oculta al final.
  tl.set($containerblue, { autoAlpha: 0 }, portalEnd);

  // Setup/layout antes de que el portal muestre el hero. Se corre con el
  // cierre ya terminado para que el hitch no pise la retracción del marco.
  // El pin del hero ya se creó al terminar el conteo (runHeavySetup), antes de
  // medir las secciones. Acá solo se prepara el ambiente para el portal.
  tl.call(primeHeroEnvironment, [], portalStart - 0.1);
  tl.call(startHeroEnvironment, [], portalStart + 0.05);

  revealHero(portalStart);

  // La intro corre más rápida que el tiempo real: misma coreografía, menos
  // espera. En móvil 1.5× (medido ~4,9 s) y en desktop 1.4× (~5,2 s).
  const MOBILE_TIME_SCALE = 1.5;
  const DESKTOP_TIME_SCALE = 1.4;
  const isMobile = window.matchMedia('(max-width: 48rem)').matches;
  tl.timeScale(isMobile ? MOBILE_TIME_SCALE : DESKTOP_TIME_SCALE);
};

// ADN compartido de títulos de sección: ráfaga caótica de letras con máscara.
// opts: { duration, stagger } para variantes de ritmo por sección
const animateSectionHeader = (trigger, opts = {}) => {
  SplitText.create(trigger, {
    type: 'chars',
    mask: 'chars',
    autoSplit: true,
    smartWrap: true,
    onSplit(self) {
      // Publica los chars: el consumidor (processEyes) exporta el título con
      // el mismo efecto en reversa. `autoSplit` re-emite en resize.
      // `trigger` puede venir como selector (string) → resolver el elemento.
      const el = typeof trigger === 'string' ? document.querySelector(trigger) : trigger;
      if (el) {
        el.__headerChars = self.chars;
        window.dispatchEvent(
          new CustomEvent('sectionHeaderSplit', { detail: { trigger: el, chars: self.chars } }),
        );
      }
      // Las líneas que flanquean el título (si existen) entran con las letras.
      const lines = el?.closest('.section-title')?.querySelectorAll('.section-title__line') ?? [];
      // Un re-split (resize, fuentes) no re-dispara la entrada: las letras
      // nuevas quedan en reposo y sin trigger nuevo.
      if (el && isRevealed(el)) {
        delete el.__headerTween;
        return;
      }
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger,
          start: 'top 80%',
          toggleActions: 'play none none none', // una sola vez
          ...REVEAL_GUARD,
        },
        onComplete: () => settleReveal(el, tl),
      });
      tl.from(
        self.chars,
        {
          duration: opts.duration ?? 0.48,
          // ±130: el glifo despeja la máscara por completo (con ±100 quedaban
          // filos de letras visibles antes de que arrancara la entrada).
          yPercent: 'random([-130, 130])',
          ease: 'back.out',
          stagger: {
            from: 'random',
            amount: opts.stagger ?? 0.8,
          },
        },
        0,
      );
      if (lines.length) {
        tl.fromTo(
          lines,
          { scaleX: 0 },
          { scaleX: 1, duration: 0.6, ease: 'power2.out' },
          0,
        );
      }
      // Expuesto para que processEyes pueda darlo por terminado si el pin
      // arranca antes de que la entrada complete (scroll muy rápido).
      if (el) el.__headerTween = tl;
      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
        if (el && el.__headerTween === tl) delete el.__headerTween;
      };
    },
  });
};

export const animateSectionText = () => {
  SplitText.create('.main__title', {
    type: 'chars',
    mask: 'chars',
    autoSplit: true,
    onSplit(self) {
      // La entrada lateral es puro movimiento: con reduced motion el titular
      // queda visible en reposo, sin máscaras animadas.
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const title = document.querySelector('.main__title');
      if (!title || isRevealed(title)) return;
      const chars = self.chars;

      // La línea entera se asienta unos px hacia la izquierda; las letras
      // entran desde la derecha, como tipos que se bloquean en la caja.
      gsap.set(title, { x: 10, scaleX: 1.012, transformOrigin: '0% 50%' });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: '.main__title',
          start: 'top 88%',
          toggleActions: 'play none none none',
          ...REVEAL_GUARD,
        },
        defaults: { ease: 'expo.out' },
        onComplete: () => settleReveal(title, tl),
      });

      tl.to(
        title,
        { x: 0, scaleX: 1, duration: 0.9, ease: 'power3.out' },
        0,
      ).from(
        chars,
        {
          xPercent: (i) => 105 + i * 6,
          rotation: (i) => (i % 2 === 0 ? -1.5 : 1.5),
          duration: 0.72,
          stagger: { each: 0.055, from: 'start' },
          force3D: true,
        },
        0,
      );

      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
      };
    },
  });

  SplitText.create('.main__about-text', {
    type: 'words',
    autoSplit: true,
    // <span> genérico no admite nombre accesible (aria-label): SplitText sin
    // ARIA propia deja el texto normal en el DOM y evita el fallo de accesibilidad.
    aria: 'none',
    onSplit(self) {
      // runs every time it splits
      const aboutText = document.querySelector('.main__about-text');
      if (!aboutText || isRevealed(aboutText)) return;
      const wordsTween = gsap.from(self.words, {
        duration: 0.8,
        yPercent: 'random([-80, 80])',
        rotation: 'random([-20, 30])',
        ease: 'back.out',
        autoAlpha: 0,
        stagger: {
          amount: 0.9,
          from: 'start',
        },
        scrollTrigger: {
          trigger: '.main__about-text',
          start: 'top 90%',
          toggleActions: 'play none none none',
          ...REVEAL_GUARD,
        },
        onComplete: () => settleReveal(aboutText, wordsTween),
      });

      const emojiTween = gsap.from('.main__emoji', {
        duration: 0.8,
        yPercent: 'random([-80, 80])',
        rotation: 'random([-20, 30])',
        ease: 'back.out',
        color: '#ef2e48',
        autoAlpha: 0,
        stagger: {
          amount: 0.9,
          from: 'start',
        },
        scrollTrigger: {
          trigger: '.main__emoji',
          start: 'top 90%',
          toggleActions: 'play none none none',
          ...REVEAL_GUARD,
        },
        onComplete: () => emojiTween.scrollTrigger?.kill(),
      });

      const killWithTrigger = (tween) => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
      return () => {
        killWithTrigger(wordsTween);
        killWithTrigger(emojiTween);
      };
    },
  });

  // títulos de sección comparten el mismo ADN; Projects y Skills con
  // variante ágil (progress conserva su dispersión teatral)
  animateSectionHeader('.section-title__progress');
  animateSectionHeader('#projects', { duration: 0.35, stagger: 0.45 });
  animateSectionHeader('.section-title__about', { duration: 0.35, stagger: 0.45 });

  SplitText.create('.main__about-me-secundary', {
    type: 'words',
    mask: 'words',
    autoSplit: true,
    smartWrap: true,
    // <p>: aria-label no está permitido en rol párrafo.
    aria: 'none',
    onSplit(self) {
      const el = document.querySelector('.main__about-me-secundary');
      if (!el || isRevealed(el)) return;
      const tween = gsap.from(self.words, {
        duration: 0.89,
        yPercent: '100, -100',
        ease: 'back.out',
        stagger: {
          amount: 0.9,
          from: 'start',
        },

        scrollTrigger: {
          trigger: '.main__about-me-secundary',
          start: 'top 90%',
          toggleActions: 'play none none none',
          ...REVEAL_GUARD,
        },
        onComplete: () => settleReveal(el, tween),
      });
      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    },
  });
};
