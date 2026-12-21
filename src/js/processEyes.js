import gsap from 'gsap';
import { createNoise2D } from 'simplex-noise';
import { progressState } from './progressState.js';
import { EMOTIONS, FLAT, GEST_KEYS, NEUTRAL } from './eyeEmotions.js';
import { drawEye } from './eyeRender.js';
import { onViewportResize } from './viewportResize.js';
import ScrollTrigger from 'gsap/ScrollTrigger';

// Dos ojos ROJOS durante la fase de proceso. Todo va atado al scroll real del
// holder (.progress-reveal, skillsProgressReveal.js), sin ScrollTrigger propio.
//  · PIN: el título queda fijo; los ojos entran por las tapas (cerrados al 50%,
//    se abren) en el mismo punto donde estaba el título. El cuerpo no escala;
//  · SUBIDA: tras el pin los ojos suben a la franja superior con inercia;
//  · EMOCIONES: el gesto vive en las TAPAS. Cada estado fija rotación (°) y
//    cobertura (%) del párpado superior e inferior, como un rig de párpados.
//    Los cambios son secos (resorte casi críticamente amortiguado, ~180 ms);
//  · disparadores reactivos (avance de cards) y un ciclo de emociones mientras
//    el título está fijo. El vocabulario del proceso es acecho y escaneo: la
//    pícara, el enojo y el sueño no participan;
//  · MIRADA: sacádicos secos entre objetivos (cartas) y persecución suave con
//    el scroll. Sin flotación: el globo no se mueve, sólo párpados.
// Forma: almendra asimétrica (cat-eye). Las tapas no se pintan: borran el rojo
// (destination-out), así el párpado cerrado deja ver el humo de fondo.
// Reduced-motion / sin JS: sin overlay.
const REDUCE = '(prefers-reduced-motion: reduce)';
const COARSE = '(hover: none)';
const EYE_TOP = 0.3; // reposo de los ojos tras el pin y durante el primer dorso
const EYE_READ_TOP = 0.2; // los ojos ceden espacio cuando el frente comienza a revelarse
const EXIT_FROM = 0.16; // progreso del pin donde arranca la salida del título
const EXIT_TO = 0.55; // y donde termina (antes de que abran los ojos)
const EXIT_LERP = 12; // suavizado del follower (mayor = más rápido)
const OPEN_FROM = 0.6; // progreso del pin en que empiezan a entrar (título ya salió)
const OPEN_TO = 1; // y en que terminan de abrir
const BLOOM_SEC = 1; // s: duración fija de la apertura (no scrubbeada al scroll)
const LAG_RIGHT = 0.04; // s: retardo mínimo del ojo derecho respecto al estado compartido
const MAX_A = 0.16; // rotación de tapas por mirada lateral (rad)
const SQUINT_MAX = 0.2; // cobertura extra por scroll rápido
const SAC_MIN = 40; // duración mínima de un sacádico (ms)
const SAC_MAX = 90; // duración máxima de un sacádico (ms)
const SAC_GAP = 200; // separación mínima entre dos sacádicos de objetivo (ms)
const MICRO_MS = 25; // duración de una microsacádica
const MICRO_AMP = 0.05; // amplitud base de una microsacádica (unidades de mirada)
const DRIFT_AMP = 0.02; // microderiva continua de la fijación
const HIT_EVERY = 6; // frames entre hit-tests del puntero/carta centrada
const REFOCUS_MS = 500; // cada cuánto se re-enfoca la misma carta mientras se desplaza
const LID_SETTLE = 0.18; // s: asentado de las tapas (seco, zeta 1)

// Disparadores reactivos: sólo el escaneo mientras las cards se desplazan
const SCAN_HOLD = 350; // ms sin avance de cards para dejar de escanear
const SCAN_FIX = [600, 1200]; // fijación entre saltos del escaneo (ms)

// Ciclo de emociones mientras el título está fijo
// Ciclo de emociones mientras el título está fijo (cortes entre acecho y
// entrecerrado; pícara, enojo y sueño quedaron fuera del vocabulario)
const CYCLE = ['scan', 'watch'];
const CYCLE_GAP = [3000, 5000];
// Mood por carta (Discovery, Clarify, Design, Create): alternancia de acecho y
// entrecerrado. La pícara y el enojo quedaron fuera del vocabulario del proceso.
const BEATS = ['watch', 'scan', 'watch', 'scan'];
// Umbral de cierre en que los ojos quedan cerrados (dispara eyesClosed). El cierre
// lo maneja el tween del finale (progressCards3D), por eso el umbral es el final del tween.
const CLOSE_AT = 0.999;

const ENTER_POS = 0.5; // tapas a mitad al entrar (ojos cerrados)
const WATCH_HOLD = 1250; // ms de fijación antes de entregar el ciclo emocional

// Progreso no reutiliza la almendra redonda del hero: un corte más ancho y bajo,
// con el borde inferior casi plano. Las tapas conservan su recorrido relativo,
// así que las emociones existentes no cambian de lógica.
const PROCESS_SHAPE = {
  inner: [-0.95, 0.08],
  outer: [1, -0.22],
  up1: [-0.56, -1.05],
  up2: [0.28, -1.12],
  lo1: [0.45, 0.5],
  lo2: [-0.4, 0.58],
  top: 1.05,
  bottom: 0.65,
  tilt: 0.06,
};

const noise = createNoise2D();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, t) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const easeOut3 = (t) => 1 - Math.pow(1 - t, 3);
// Resorte amortiguado: settle = tiempo de asentado (s), zeta < 1 da rebote leve.
const mkSpring = (settle, zeta) => {
  const w = (2 * Math.PI) / settle;
  return { k: w * w, c: 2 * zeta * w };
};
// Subpasos: a frames lentos (dt > 1/60) el resorte diverge con un solo paso
const integrate = (s, target, sp, dt) => {
  const n = Math.ceil(dt * 120);
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s.vel += ((target - s.v) * sp.k - s.vel * sp.c) * h;
    s.v += s.vel * h;
  }
  return s.v;
};
const rand = (a, b) => a + Math.random() * (b - a);

export const processEyes = () => {
  if (window.matchMedia(REDUCE).matches) return;
  const titleSection = document.querySelector('.progress-title-section');
  const holder = document.querySelector('.progress-reveal');
  const progressSection = document.querySelector('.main__progress-section');
  if (!titleSection || !holder) return;
  const titleEl = titleSection.querySelector('.section-title__progress');
  const lines = titleSection.querySelectorAll('.section-title__line');
  const hint = titleSection.querySelector('.progress-title__hint');
  const isCoarse = window.matchMedia(COARSE).matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'process-eyes';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // ─── Estado ─────────────────────────────────────────────────────────
  let W = 0;
  let H = 0;
  let alpha = 0;
  let lastOpacity = -1; // último opacity aplicado al canvas (evita writes por frame)
  let lastClip = ''; // último clip aplicado al canvas
  let lastScrollY = window.scrollY;
  let goingUp = false; // persiste hasta el próximo gesto, aunque el scroll frene
  let p = 0; // progreso horizontal de las cards (0→1)
  let lastP = 0;
  let lastPMoveAt = -Infinity; // último avance de cards: gobierna el escaneo
  let pinP = 0; // 0→1 mientras el título está fijo
  let riseP = 0; // 0→1 mientras la sección sale y las cards entran
  let exitP = 0; // salida suavizada del título: 0→1
  let lastExitP = 0;
  let entryReady = false; // la entrada terminó (o no hay entrada pendiente)
  let entryForced = false; // la salida apuró la entrada por scroll rápido
  let lastT = 0;
  let raf = 0;
  let running = false;
  let cyInit = false;
  let bloom = 0; // entrada temporal de párpados: 0 cerrado → 1 abierto
  const S_CY = mkSpring(0.9, 0.95);
  const S_GAZE = mkSpring(0.85, 0.9); // persecución con el scroll
  const S_MIX = mkSpring(0.16, 0.9); // transición scroll ↔ mirada a objetivo
  const S_LID = mkSpring(LID_SETTLE, 1); // tapas: secas, sin rebote
  const S_SQUINT = mkSpring(0.25, 0.9);
  const sCy = { v: 0, vel: 0 };
  const sGaze = { v: 0, vel: 0 };
  const sMix = { v: 0, vel: 0 };
  const sSquint = { v: 0, vel: 0 };
  // Gestos de tapa mezclados. Arrancan con tapas a mitad (ojos cerrados).
  const gest = Object.fromEntries(
    GEST_KEYS.map((k) => [
      k,
      { v: k === 'upPos' || k === 'loPos' ? ENTER_POS : 0, vel: 0 },
    ]),
  );

  // Estado emocional
  let curState = 'watch';
  let watchUntil = Infinity;
  let cycleState = null;
  let cycleAt = 0;
  let firstCycle = true;
  let wasClosed = false;
  let lastActive = -1; // carta activa previa: dispara el parpadeo de corte

  // El derecho llega después y cada ojo tiene un sesgo mínimo de tapa: el par
  // no se siente como dos calcomanías espejadas. `s` es el gesto dibujado.
  const eyes = [
    { dir: -1, lag: 0, upBias: 0.012, upRotBias: -0.012 },
    { dir: 1, lag: LAG_RIGHT, upBias: -0.006, upRotBias: 0.008 },
  ].map((e) => ({
    ...e,
    s: { upPos: ENTER_POS, upRot: 0, loPos: ENTER_POS, loRot: 0, bow: 0, tremor: 0 },
  }));

  // ─── Sacádicos (mirada a objetivo) ──────────────────────────────────
  let sacFrom = { x: 0, y: 0 };
  let sacTo = { x: 0, y: 0 };
  let sacT0 = 0;
  let sacDur = 1;
  let lastSacAt = -Infinity;
  let anchor = { x: 0, y: 0 };
  let nextMicro = performance.now() + rand(...NEUTRAL.microGap);
  const sacAt = (now) => {
    const e = easeOut3(clamp((now - sacT0) / sacDur, 0, 1));
    return {
      x: sacFrom.x + (sacTo.x - sacFrom.x) * e,
      y: sacFrom.y + (sacTo.y - sacFrom.y) * e,
    };
  };
  const startSaccade = (to, now, dur, gated = true) => {
    sacFrom = sacAt(now);
    sacTo = to;
    sacT0 = now;
    sacDur = dur;
    if (gated) lastSacAt = now;
  };

  // Objetivo de mirada a partir de una carta: x/y normalizados al viewport
  const gazeFor = (card) => {
    const r = card.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return {
      x: clamp((W / 2 - cx) / (W * 0.5), -1, 1) * 0.9, // positivo = mira a la izquierda
      y: clamp((cy - H / 2) / (H * 0.5), -1, 1) * 0.5, // positivo = mira abajo
    };
  };

  // Cartas con su centro dentro del viewport: candidatas del escaneo
  // Lista estable de cards: antes se hacía querySelectorAll en varios puntos
  // del render/hit-test (incluido un frame caliente de enfoque).
  const cards = [...document.querySelectorAll('.progress__card')];
  const firstCard = cards[0] ?? null;
  const cardItems = () => cards;
  const scanTargets = () => {
    const out = [];
    for (const c of cardItems()) {
      const r = c.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      if (cx > W * 0.08 && cx < W * 0.92) out.push(gazeFor(c));
    }
    return out;
  };
  let scanNext = 0;
  let scanLast = -1;

  // Carta bajo el puntero (mouse) o, en táctil, la más centrada del viewport
  const finePointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
  let mouse = false;
  let px = -1;
  let py = -1;
  let dirtyHit = true;
  let frameN = 0;
  let lastCard = null;
  let hintHidden = hint?.classList.contains('is-hidden') ?? false;
  const hitCard = () => {
    if (mouse && px >= 0) {
      // elementFromPoint descarta las cards (viven detrás del plano de su
      // contexto 3D); elementsFromPoint las incluye en orden de profundidad.
      for (const el of document.elementsFromPoint(px, py)) {
        const card = el.closest?.('.progress__card');
        if (card) return card;
      }
      return null;
    }
    if (isCoarse) return cardItems()[progressState.active] ?? null;
    return null;
  };

  // Parpadeo compartido: ambos párpados cierran a la vez, con la cadencia del
  // estado activo. La tapa superior cubre todo el ojo en el pico.
  let blinkStart = -1;
  let nextBlink = performance.now() + 2000 + Math.random() * 2000;
  const blinkLevel = (now) => {
    // La presentación es una fijación ininterrumpida: no hereda un parpadeo
    // vencido mientras los ojos estuvieron fuera de pantalla.
    if (bloom < 0.999 || now < watchUntil) {
      blinkStart = -1;
      return 0;
    }
    const cfg = EMOTIONS[curState];
    if (blinkStart < 0 && now >= nextBlink) blinkStart = now;
    if (blinkStart < 0) return 0;
    const ph = (now - blinkStart) / cfg.blinkMs;
    if (ph >= 1) {
      blinkStart = -1;
      nextBlink = now + rand(...cfg.blinkGap);
      return 0;
    }
    return Math.sin(ph * Math.PI); // 0 → 1 → 0 suave
  };

  // ─── Medición ───────────────────────────────────────────────────────
  // Alturas estables del holder y del título fijo: cambian con resize,
  // fuentes/layout (ResizeObserver) o el syncHolder de skillsProgressReveal.
  // Antes se leían con offsetHeight en cada frame del render. `holderTop` es el
  // offset del holder en el documento: alcanza para derivar pinP/riseP desde
  // scrollY sin getBoundingClientRect por frame.
  let titleH = 0;
  let holderH = 0;
  let holderTop = 0;
  const measureHeights = () => {
    titleH = titleSection.offsetHeight;
    holderH = holder.offsetHeight;
    holderTop = holder.getBoundingClientRect().top + window.scrollY;
  };
  measureHeights();
  ScrollTrigger.addEventListener('refresh', measureHeights);
  if ('ResizeObserver' in window) {
    const heightObserver = new ResizeObserver(measureHeights);
    heightObserver.observe(holder);
    heightObserver.observe(titleSection);
  }

  const measure = () => {
    // El ojo es una forma vectorial con glow: en táctil 1,15× DPR alcanza y
    // recorta casi la mitad de píxeles del canvas 2D (que en G84 hacía esperar
    // a la GPU en cada flush: CanvasRenderingContext2D::FinalizeFrame).
    const dpr = Math.min(window.devicePixelRatio || 1, isCoarse ? 1.15 : 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  measure();

  // ─── Estado emocional: disparadores reactivos ───────────────────────
  // Prioridad: escaneo > mood de carta > ciclo > acecho. La pícara, el enojo
  // y el sueño quedaron fuera del vocabulario del proceso.
  let beatState = null;
  const pickState = (now, scanning) => {
    if (scanning) return 'scan';
    if (beatState) return beatState;
    if (cycleState) return cycleState;
    return 'watch';
  };

  // ─── Render ─────────────────────────────────────────────────────────
  const render = (t) => {
    raf = 0;
    if (!running) return;
    const dt = clamp((t - lastT) / 1000, 0.001, 0.033);
    lastT = t;
    const now = performance.now();
    const tSec = now / 1000;
    const scrollYNow = window.scrollY;
    if (Math.abs(scrollYNow - lastScrollY) > 0.5) {
      goingUp = scrollYNow < lastScrollY;
      lastScrollY = scrollYNow;
    }

    p = progressState.p;
    const dp = Math.abs(p - lastP);
    const speed = dp / dt;
    lastP = p;
    if (dp > 1e-4) lastPMoveAt = now;
    const scanning = now - lastPMoveAt < SCAN_HOLD;

    // Recorrido real del holder: derivado de scrollY + offset cacheado, sin
    // forzar layout con un getBoundingClientRect por frame.
    const hold = Math.max(1, holderH - titleH);
    const holderViewTop = holderTop - scrollYNow;
    const holderViewBottom = holderViewTop + holderH;
    const d = -holderViewTop;
    pinP = clamp(d / hold, 0, 1);
    riseP = clamp((d - hold) / H, 0, 1);

    // Los ojos viven en la escena de Progress (título fijo + cards). El canvas
    // es fixed, así que lo recortamos a la banda visible de esa escena: al
    // subir rápido por Skills no puede quedar flotando por encima del resto.
    // Durante el pin la sección de cards cubre el viewport: no hace falta leer
    // su rect en cada frame (eso forzaba layout después de los writes de GSAP).
    // Sólo se mide cuando el título vuelve (cardsOnly) o cuando la escena ya
    // salió del pin y se está yendo de pantalla.
    const cardsOnly = goingUp && pinP < OPEN_FROM;
    const cardsRect =
      cardsOnly || scrollYNow > progressState.pinEnd
        ? progressSection?.getBoundingClientRect()
        : null;
    // Al subir, el título vuelve antes de que el canvas termine su fade. Ahí
    // los ojos ya no pertenecen a la escena: recortamos a las cards (o a nada
    // si todavía no entraron) en vez de dejarlos encima del titular.
    const stageTop = cardsOnly
      ? cardsRect
        ? cardsRect.top
        : holderViewTop
      : Math.min(holderViewTop, cardsRect ? cardsRect.top : holderViewTop);
    const stageBottom = cardsOnly
      ? cardsRect
        ? cardsRect.bottom
        : holderViewBottom
      : cardsRect
        ? Math.max(holderViewBottom, cardsRect.bottom)
        : Math.max(holderViewBottom, H);
    const visibleTop = clamp(stageTop, 0, H);
    const visibleBottom = clamp(stageBottom, 0, H);
    const stageVisible = visibleBottom - visibleTop > 2;

    // La entrada manda hasta terminar. Si el scroll llega a la salida antes de
    // que termine, se acelera (no se corta de golpe) y la salida espera: así el
    // título nunca "aparece solo" por un fling.
    if (!entryReady) {
      const entryTl = titleEl.__headerTween;
      if (!entryTl) {
        entryReady = true;
      } else if (entryTl.progress() >= 1) {
        entryTl.scrollTrigger?.kill();
        entryTl.kill();
        titleEl.__headerTween = null;
        entryReady = true;
      } else if (pinP > EXIT_FROM && !entryForced) {
        entryForced = true;
        entryTl.scrollTrigger?.kill();
        entryTl.timeScale(5);
        entryTl.play();
      }
    }

    const exitTarget = entryReady
      ? clamp((pinP - EXIT_FROM) / (EXIT_TO - EXIT_FROM), 0, 1)
      : 0;
    exitP += (exitTarget - exitP) * (1 - Math.exp(-dt * EXIT_LERP));

    // El timeline no se toca en 0 antes de que la entrada termine: recién se
    // renderiza cuando la salida arranca (o cuando vuelve a 0 desde >0).
    if (titleExit && (exitP > 0.0001 || lastExitP > 0.0001)) {
      titleExit.progress(exitP);
    }
    lastExitP = exitP;

    if (hint) {
      const hideHint = pinP > 0.04 || riseP > 0;
      if (hideHint !== hintHidden) {
        hintHidden = hideHint;
        hint.classList.toggle('is-hidden', hideHint);
      }
    }

    // Objetivo de mirada: carta bajo el puntero / centrada (táctil)
    if (!scanning && (dirtyHit || frameN % HIT_EVERY === 0)) {
      dirtyHit = false;
      const card = hitCard();
      if (card !== lastCard) {
        if (!card) {
          lastCard = null;
        } else if (now - lastSacAt >= SAC_GAP) {
          const to = gazeFor(card);
          anchor = to;
          startSaccade(to, now, rand(...EMOTIONS[curState].sac));
          lastCard = card;
        }
      } else if (card && now - lastSacAt >= REFOCUS_MS) {
        const to = gazeFor(card);
        if (Math.abs(to.x - sacTo.x) > 0.2) {
          anchor = to;
          startSaccade(to, now, rand(...EMOTIONS[curState].sac));
        }
      }
    }
    frameN++;

    // Escaneo: mientras las cards se desplazan, la mirada salta entre cards visibles
    if (scanning) {
      if (now >= scanNext) {
        const targets = scanTargets();
        let to;
        if (targets.length) {
          let i = Math.floor(Math.random() * targets.length);
          if (targets.length > 1 && i === scanLast) i = (i + 1) % targets.length;
          scanLast = i;
          to = targets[i];
        } else {
          to = { x: rand(-0.7, 0.7), y: 0 };
        }
        anchor = to;
        startSaccade(to, now, rand(...EMOTIONS.scan.sac));
        scanNext = now + rand(...SCAN_FIX);
      }
    } else {
      scanNext = 0;
    }

    const mixTarget = lastCard !== null || scanning ? 1 : 0;

    // La criatura primero sostiene la mirada. Ningún disparador ni ciclo puede
    // convertir la primera apertura en una mueca o en un gesto amable.
    const watching = bloom < 0.999 || now < watchUntil;

    // Ciclo de emociones: sólo con el título fijo y la presentación ya resuelta
    if (!watching && pinP > OPEN_FROM + 0.1 && riseP < 0.05) {
      if (now >= cycleAt) {
        // El primer corte emocional es intencional: entrecerrado tras la
        // presentación, nunca al azar.
        cycleState = firstCycle ? 'scan' : CYCLE[Math.floor(Math.random() * CYCLE.length)];
        firstCycle = false;
        cycleAt = now + rand(...CYCLE_GAP);
      }
    } else {
      cycleState = null;
      cycleAt = 0;
    }

    // Estado activo y gestos de tapa. Al entrar las tapas van de 50% a la pose
    // del estado; el cuerpo no cambia de tamaño.
    // Beat por carta: al cambiar la carta en foco, parpadeo corto como corte de
    // escena y mood del paso (acecho o entrecerrado, sin pícara ni enojo).
    if (progressState.p > 0.001) {
      const act = progressState.active;
      if (act !== lastActive) {
        lastActive = act;
        blinkStart = now;
      }
      beatState = BEATS[act];
    } else {
      beatState = null;
    }
    curState = watching ? 'watch' : pickState(now, scanning);
    const tgt = FLAT[curState];
    // Apertura temporal, no scrubbeada: bloom avanza en tiempo real hacia el
    // umbral del pin (una ráfaga de scroll no se come la rendija de entrada).
    const bloomTarget =
      smoothstep(OPEN_FROM, OPEN_TO, pinP) * smoothstep(0.98, 1, exitP);
    bloom += clamp((bloomTarget - bloom), -dt / BLOOM_SEC, dt / BLOOM_SEC);
    if (bloomTarget <= 0.001 && bloom <= 0.001) {
      watchUntil = Infinity;
      firstCycle = true;
    }
    if (bloom >= 0.999 && watchUntil === Infinity) {
      watchUntil = now + WATCH_HOLD;
      nextBlink = watchUntil + rand(...EMOTIONS.watch.blinkGap);
    }
    const e = smoothstep(0, 1, clamp(bloom, 0, 1));
    progressState.eyes = e;
    const targets = {
      upPos: ENTER_POS * (1 - e) + tgt.upPos * e,
      upRot: tgt.upRot * e,
      loPos: ENTER_POS * (1 - e) + tgt.loPos * e,
      loRot: tgt.loRot * e,
      bow: tgt.bow * e,
      tremor: tgt.tremor * e,
    };
    const g = {};
    for (const k of GEST_KEYS) g[k] = integrate(gest[k], targets[k], S_LID, dt);

    // Microsacádicas alrededor del punto de anclaje
    const cfg = EMOTIONS[curState];
    if (now >= sacT0 + sacDur && now >= nextMicro) {
      const amp = MICRO_AMP * cfg.micro;
      const to = {
        x: clamp(anchor.x + rand(-amp, amp), -1, 1),
        y: clamp(anchor.y + rand(-amp, amp), -1, 1),
      };
      startSaccade(to, now, MICRO_MS, false);
      nextMicro = now + rand(...cfg.microGap);
    }

    // La persecución sigue el flujo de las cards (izquierda→derecha). Cuando la
    // última carta se asienta, la mirada vuelve al frente: llegar a p≈1 con el
    // recorrido completo forzaba una rotación de tapas que leía como tristeza
    // (cantos internos arriba, externos caídos).
    const chaseFade = 1 - smoothstep(0.78, 0.9, p);
    const gazeTarget = (1 - 2 * p) * smoothstep(0, 1, riseP) * chaseFade;
    // Visible mientras haya apertura; con el finale completo (ojos cerrados)
    // deja de dibujarse, así el loop puede pausarse
    // Los ojos sólo existen con el título fuera de escena. Si el titular vuelve
    // (pinP < OPEN_FROM), el fade no espera al bloom: se apagan ya.
    const alphaTarget =
      stageVisible && pinP > OPEN_FROM + 0.01 && e > 0.001 && progressState.close < 0.999
        ? 1
        : 0;
    const anchorY = titleH / 2;
    // Tras el pin suben a EYE_TOP; al acercarse el primer frente hacen una
    // segunda subida hasta EYE_READ_TOP. El finale todavía puede centrarlos.
    const rise = smoothstep(0, 1, riseP);
    const readingTop = EYE_TOP + (EYE_READ_TOP - EYE_TOP) * progressState.cardReveal;
    const restY = anchorY + (H * readingTop - anchorY) * rise;
    const eyeCyTarget = restY + (H * 0.5 - restY) * progressState.center;
    if (!cyInit) {
      sCy.v = eyeCyTarget;
      cyInit = true;
    }

    const scrollGazeX = integrate(sGaze, gazeTarget, S_GAZE, dt);
    const eyeCy = integrate(sCy, eyeCyTarget, S_CY, dt);
    progressState.eyeX = W / 2;
    progressState.eyeY = eyeCy;
    const squint = integrate(sSquint, clamp(speed * 0.25, 0, SQUINT_MAX), S_SQUINT, dt);
    const mix = integrate(sMix, mixTarget, S_MIX, dt);
    alpha += (alphaTarget - alpha) * Math.min(1, dt * 8);

    // El fade se aplica al canvas YA COMPUESTO (opacity CSS), no con
    // globalAlpha: si las tapas se dibujaran con alpha < 1 dejarían traslucir
    // el rojo del cuerpo y el ojo "cerrado" se vería completo durante la
    // entrada. Así las tapas tapan siempre y el fade es del ojo entero.
    const opacity = alpha < 0.004 ? 0 : alpha;
    if (Math.abs(opacity - lastOpacity) > 0.002) {
      canvas.style.opacity = String(opacity);
      lastOpacity = opacity;
    }
    const clip = stageVisible
      ? `inset(${Math.round(visibleTop)}px 0 ${Math.round(H - visibleBottom)}px 0)`
      : 'inset(0 0 100% 0)';
    if (clip !== lastClip) {
      canvas.style.clipPath = clip;
      lastClip = clip;
    }

    // Tormenta: el temblor acompaña la succión desde el principio, pero los ojos
    // no se abren durante toda la tormenta. La apertura es un gesto tardío, justo
    // antes del cierre: primero resiste, después se abre del todo y se rinde.
    const storm =
      smoothstep(0.18, 0.7, progressState.absorb) *
      (1 - smoothstep(0.75, 1, progressState.close));
    const openStorm = smoothstep(0.5, 0.8, progressState.absorb);
    // Mirada: persecución (scroll) + sacádicos (objetivo) + microderiva.
    // Durante la presentación del primer dorso, ambos ojos convergen al sigilo
    // de la carta y abandonan temporalmente el escaneo aleatorio.
    const sac = sacAt(now);
    const driftX = noise(tSec * 1.3, 40) * DRIFT_AMP;
    const focus = progressState.backFocus;
    const focusCard = focus > 0.001 ? firstCard : null;
    const focusGaze = focusCard ? gazeFor(focusCard) : { x: 0, y: 0 };
    const baseGazeX = mix * sac.x + (1 - mix) * scrollGazeX + driftX;
    const baseGazeY = mix * sac.y;
    // Bajo tormenta la mirada se clava al frente: el temblor es de esfuerzo,
    // no de estar buscando algo.
    const gazeLock = 1 - 0.9 * storm;
    const gazeX = (baseGazeX + (focusGaze.x - baseGazeX) * focus) * gazeLock;
    const gazeY = (baseGazeY + (focusGaze.y - baseGazeY) * focus) * gazeLock;

    // Cobertura final: estado + cierre al final del recorrido + parpadeo + squint.
    const closedNow = progressState.close >= CLOSE_AT;
    if (closedNow !== wasClosed) {
      wasClosed = closedNow;
      window.dispatchEvent(new Event(closedNow ? 'eyesClosed' : 'eyesOpened'));
    }
    const blink = blinkLevel(now);
    // Cierre: se adelanta apenas respecto del gesto de apertura, así los ojos
    // abren cerca del final pero no se quedan grandes durante el resto.
    const lidClose = smoothstep(0.35, 1, progressState.close);
    // En mobile el ojo es más ancho pero el viewport es muy alto: se abre un
    // poco más el párpado para que no quede como una rendija.
    const upCap = W <= 768 ? 0.24 : 0.28;
    const loCap = W <= 768 ? 0.09 : 0.10;
    const openAmt = openStorm;
    const upStorm = g.upPos + (Math.min(g.upPos, upCap) - g.upPos) * openAmt;
    const loStorm = g.loPos + (Math.min(g.loPos, loCap) - g.loPos) * openAmt;
    const upCover = clamp(Math.max(upStorm + squint, lidClose, blink), 0, 1);
    const loCover = clamp(Math.max(loStorm, lidClose, blink * 0.6), 0, 1);
    // La sacudida sigue la tormenta y se apaga mientras los párpados se cierran.
    const shake = storm * (1 - smoothstep(0.6, 1, lidClose));

    // Tapas con mirada lateral: el lado externo se inclina algo más
    const lookUpRot = -gazeX * MAX_A;
    const lookLoRot = gazeX * MAX_A;

    // Ojo derecho sigue un poco después (LAG_RIGHT); el izquierdo es exacto
    for (const eye of eyes) {
      const f = eye.lag > 0 ? 1 - Math.exp(-dt / eye.lag) : 1;
      eye.s.upPos += (clamp(upCover + eye.upBias, 0, 1) - eye.s.upPos) * f;
      eye.s.loPos += (loCover - eye.s.loPos) * f;
      eye.s.upRot += (g.upRot + eye.upRotBias - eye.s.upRot) * f;
      eye.s.loRot += (g.loRot - eye.s.loRot) * f;
      eye.s.bow += (g.bow - eye.s.bow) * f;
      eye.s.tremor = g.tremor;
    }

    // Sin nada visible se pausa el loop. Mientras la apertura siga en curso
    // (objetivo de bloom > 0 y bloom sin llegar a 1) el loop se mantiene.
    const entering = bloomTarget > 0.001 && bloom < 0.999;
    // Mantener el loop hasta que la salida del título termine de asentarse o
    // mientras se está apurando la entrada.
    const exiting = Math.abs(exitTarget - exitP) > 0.001;
    const waitingEntry = !entryReady && !!titleEl.__headerTween && pinP > EXIT_FROM;
    const idle = !entering && !exiting && !waitingEntry && alpha < 0.004;
    if (idle) {
      running = false;
      return;
    }

    if (alpha > 0.004) {
      ctx.clearRect(0, 0, W, H);
      // Latido mientras absorbe: más rápido cuanto más humo traga; se apaga al cerrar
      const drainT = progressState.absorb;
      const beat = 0.014 * drainT * (1 - progressState.close) * Math.sin(tSec * Math.PI * 2 * (2 + 3 * drainT));
      // Strain de tormenta: un pulso corto de escala que acompaña el temblor.
      const strain = 1 + 0.015 * shake * noise(tSec * 18, 4.4);
      // 0.08·W para que el par tenga presencia en mobile/portrait; en desktop
      // manda H·0.085 y el tamaño queda idéntico. Es continuo: sin salto en 768.
      const R = Math.min(W * 0.08, H * 0.085) * (1 + progressState.inhale + 0.06 * focus + beat) * strain;
      const cx = W / 2;
      const gap = R * 4.4;
      // Sacudida: dos octavas de simplex con fase distinta por ojo. Es el
      // forcejeo de la criatura contra la corriente, no un temblor de cámara.
      const shakeAmp = shake * (isCoarse ? 2.0 : 3.2);
      for (const eye of eyes) {
        const seed = eye.dir > 0 ? 7.3 : 3.1;
        const sx = noise(tSec * 24 + seed, seed) * shakeAmp;
        const sy = noise(tSec * 20 + seed * 2, seed + 11) * shakeAmp * 0.6;
        drawEye(ctx, eye, (eye.dir < 0 ? cx - gap / 2 : cx + gap / 2) + sx, eyeCy + sy, R, {
          dx: -gazeX * R * 0.45, // ambos ojos se desplazan hacia el lado de la mirada
          shape: PROCESS_SHAPE,
          upRotExtra: lookUpRot + noise(tSec * 29, seed + 5) * 0.02 * shake,
          loRotExtra: lookLoRot + noise(tSec * 26, seed + 8) * 0.015 * shake,
        });
      }
    }

    raf = requestAnimationFrame(render);
  };

  const start = () => {
    if (running) return;
    running = true;
    lastT = performance.now();
    raf = requestAnimationFrame(render);
  };

  // ─── Salida del título (scroll, sin fade) ───────────────────────────
  // Misma ráfaga que la entrada, en reversa, mapeada al pin (EXIT_FROM→EXIT_TO)
  // y suavizada por el follower. Las líneas se retraen y el viaje de las letras
  // pasa el alto de la máscara para que no quede el filo de la "g".
  let titleExit = null;
  const buildTitleExit = (chars) => {
    if (!chars || !chars.length) return;
    titleExit?.kill();
    const offsets = chars.map(() => (Math.random() < 0.5 ? -130 : 130));
    titleExit = gsap.timeline({ paused: true, defaults: { ease: 'power2.in' } });
    titleExit.fromTo(
      chars,
      { yPercent: 0 },
      {
        yPercent: (i) => offsets[i],
        duration: 0.45,
        stagger: { from: 'random', amount: 0.35 },
        immediateRender: false,
      },
      0,
    );
    titleExit.fromTo(
      lines,
      { scaleX: 1 },
      { scaleX: 0, duration: 0.35, immediateRender: false },
      0,
    );
    // En un resize/re-split, el timeline nuevo arranca en el progreso actual.
    if (exitP > 0.0001) titleExit.progress(exitP);
  };
  buildTitleExit(titleEl?.__headerChars);
  window.addEventListener('sectionHeaderSplit', (e) => {
    if (e.detail.trigger === titleEl) buildTitleExit(e.detail.chars);
  });

  // Puntero: hit-test inmediato. En táctil no hay hover: cada pointermove del
  // dedo despertaba la escena y hacía hit-test sin necesidad. Ahí la mirada
  // sigue a la card activa (isCoarse).
  if (finePointer) {
    window.addEventListener(
      'pointermove',
      (e) => {
        mouse = e.pointerType === 'mouse';
        px = e.clientX;
        py = e.clientY;
        dirtyHit = true;
        start();
      },
      { passive: true },
    );
    document.documentElement.addEventListener('mouseleave', () => {
      mouse = false;
      dirtyHit = true;
    });
  }

  // Sólo despertar cuando el scroll está cerca de la escena de Progress: antes
  // cada frame de scroll de Hero/About/Skills ejecutaba este render (geometría
  // y clearRect de un canvas grande) aunque los ojos estuvieran apagados.
  const wake = () => {
    if (!running) {
      const y = window.scrollY;
      const margin = H * 1.5;
      if (y < holderTop - margin || y > holderTop + holderH + margin) return;
    }
    start();
  };
  window.addEventListener('scroll', wake, { passive: true });
  onViewportResize(() => {
    measure();
    measureHeights();
    dirtyHit = true;
    wake();
  });
  start();
};
