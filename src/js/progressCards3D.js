import { gsap } from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import { progressState } from './progressState.js';

gsap.registerPlugin(ScrollTrigger);

// Relevo de cards bajo los ojos: la saliente dibuja un arco de descenso, apertura
// lateral y acercamiento mientras la siguiente presenta su dorso. Cuando casi
// terminó de salir, la nueva revela el frente con un único giro editorial de 180°.
// Finale (f 0→1): los ojos se centran, el anillo abre y el scroll absorbe el humo.
const REDUCE = '(prefers-reduced-motion: reduce)';
const COMPACT = '(max-width: 48rem)';
const ABSORB_VH = 3;
const CENTER_END = 0.15;
const ABSORB_END = 0.9;
const RING_S = 1.6;
// Ventana del finale scroll-linked: los párpados empiezan a cerrarse en
// f = FINALE_FROM y el pie termina de aparecer al llegar al fondo. Sin timers:
// subir revierte exactamente igual que bajar.
const FINALE_FROM = 0.6;
const FOOTER_REVEAL_FROM = 0.55;
const ENTER_END = 0.16;
const BACK_END = 0.53;
const REVEAL_END = 0.76;
const READ_END = 0.86;

const DESKTOP = {
  stepVh: 1.1,
  birthZ: -1250,
  enterZ: -850,
  backZ: -520,
  readZ: -200,
  driftZ: -90,
  maxZ: 220,
  flightSlots: 2.16,
  gapZ: 3750,
  approachEnd: BACK_END,
  exitFrom: READ_END,
  startY: 0.14,
  exitY: 1.05,
  exitX: 0.14,
  offX: [0.05, -0.05, 0.04, -0.04],
  tiltIn: [16, -14, 13, -12],
  tiltOut: [-14, 12, 12, -12],
  rotOut: [16, -14, 14, -16],
  rzIn: [14, -13, -11, 10],
  tilt: [-5, 5, -4, 4],
  rzOut: [9, -8, 8, -9],
};

const COMPACT_PROFILE = {
  ...DESKTOP,
  stepVh: 0.9,
  birthZ: -950,
  enterZ: -650,
  backZ: -400,
  readZ: -150,
  driftZ: -65,
  maxZ: 120,
  gapZ: 2800,
  startY: 0.1,
  exitY: 1.1,
  exitX: 0,
  offX: [0.035, -0.035, 0.03, -0.03],
  tiltIn: [12, -11, 10, -9],
  tiltOut: [-10, 9, 9, -9],
  rotOut: [12, -11, 11, -12],
  rzOut: [7, -6, 6, -7],
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
// Bézier cuadrática normalizada: control define cuánto se adelanta o retrasa
// cada componente de la trayectoria sin alterar su destino.
const arc = (t, control) => 2 * (1 - t) * t * control + t * t;

const flightSlots = (c) => c.flightSlots;

// Entrada, dorso, revelación y lectura comparten un avance monótono en Z.
// La salida acelera sin anular la velocidad que la card ya traía.
const stageZ = (u, c) => {
  if (u < ENTER_END) return lerp(c.birthZ, c.enterZ, easeOut(clamp01(u / ENTER_END)));
  if (u < BACK_END) {
    return lerp(c.enterZ, c.backZ, ease(clamp01((u - ENTER_END) / (BACK_END - ENTER_END))));
  }
  if (u < REVEAL_END) {
    return lerp(c.backZ, c.readZ, ease(clamp01((u - BACK_END) / (REVEAL_END - BACK_END))));
  }
  if (u < READ_END) {
    return lerp(c.readZ, c.driftZ, clamp01((u - REVEAL_END) / (READ_END - REVEAL_END)));
  }
  const t = clamp01((u - READ_END) / (1 - READ_END));
  // Z crece antes de que Y acelere hacia el borde: el acercamiento se aprecia
  // en pantalla y el pico de cercanía queda reservado para el tramo inferior.
  return lerp(c.driftZ, c.maxZ, arc(t, 0.55));
};

const yaw = (u, index) => {
  const direction = index % 2 === 0 ? 1 : -1;
  const back = direction * 180;
  if (u < BACK_END) {
    return lerp(back + direction * 24, back, easeOut(clamp01(u / BACK_END)));
  }
  if (u < REVEAL_END) {
    return lerp(back, 0, ease(clamp01((u - BACK_END) / (REVEAL_END - BACK_END))));
  }
  return 0;
};

const pose = (slot, c, index) => {
  const u = clamp01(slot / flightSlots(c));
  const z = slot < 0 ? c.birthZ + slot * c.gapZ : stageZ(u, c);
  const arrival = easeOut(clamp01(u / c.approachEnd));
  const departure = clamp01((u - c.exitFrom) / (1 - c.exitFrom));
  const exitYTravel = arc(departure, 0.15);
  const exitXTravel = arc(departure, 0.72);
  const focusIn = ease(clamp01((u - ENTER_END * 0.5) / (ENTER_END * 0.5)));
  const focusOut = ease(clamp01((u - (BACK_END - 0.06)) / 0.06));
  // La primera abre la escena; las siguientes esperan a que el dorso activo
  // esté libre para no formar una pila de contornos detrás del relevo.
  const materializeFrom = index === 0 ? 0 : 0.22;
  const materialize = easeOut(clamp01((u - materializeFrom) / 0.12));

  return {
    u,
    z,
    arrival,
    departure,
    exitXTravel,
    focus: index === 0 ? focusIn * (1 - focusOut) : 0,
    // El arco abre primero en X/Y; el acercamiento y el banking completan la
    // maniobra sin convertir la card en un plano que cubra toda la escena.
    y: (lerp(c.startY, 0, arrival) + c.exitY * exitYTravel) * window.innerHeight,
    ry: yaw(u, index) + c.rotOut[index] * exitXTravel,
    rx: lerp(c.tiltIn[index], 0, arrival) + c.tiltOut[index] * exitXTravel,
    rz: lerp(c.rzIn[index], c.tilt[index], arrival) + c.rzOut[index] * exitXTravel,
    alpha: slot >= 0 && u < 1 ? materialize : 0,
    // El desenfoque sólo existe durante la materialización, nunca en lectura.
    blur: (1 - materialize) * 10,
  };
};

export const progressCards3D = () => {
  const sec = document.querySelector('.main__progress-section');
  const cards = gsap.utils.toArray('.progress__card');
  if (!sec || !cards.length || window.matchMedia(REDUCE).matches) return;
  const cardFaces = cards.map((card) => card.querySelectorAll('.progress__card-face'));
  // En táctil no se anima `filter: blur()`: es paint puro sobre imágenes a
  // tamaño completo y era el mayor costo de la sección en mobile. La
  // materialización se mantiene con opacidad.
  const isCoarse = window.matchMedia('(pointer: coarse)').matches;
  const faceState = cards.map(() => ({ alpha: -1, blur: -1 }));

  const compact = window.matchMedia(COMPACT);
  const profile = () => (compact.matches ? COMPACT_PROFILE : DESKTOP);
  const N = cards.length;
  const total = () => (profile().stepVh * N + ABSORB_VH) * window.innerHeight;

  sec.classList.add('progress-section--3d');
  gsap.set(cards, {
    xPercent: -50,
    yPercent: -50,
    transformStyle: 'preserve-3d',
    force3D: true,
    autoAlpha: 0,
  });

  let base = 1;
  const measure = () => {
    base = Math.min(1.24, (window.innerHeight * 0.58) / cards[0].offsetHeight);
    sec.style.setProperty('--progress-perspective', compact.matches ? '700px' : '900px');
    sec.style.setProperty('--progress-perspective-origin', '50% 60%');
    sec.style.setProperty('--progress-card-y', '60%');
  };
  measure();
  window.addEventListener('resize', measure);

  const ringTween = gsap.to({}, { duration: RING_S, ease: 'none', paused: true });
  let ringWanted = null;
  let anchored = false;
  let absorbFrom = CENTER_END;
  let finaleForced = false;
  let movement = null;

  const paint = (v) => {
    if (finaleForced) ringTween.progress(1);
    const c = profile();
    const cardsVh = c.stepVh * N;
    const cardsFrac = cardsVh / (cardsVh + ABSORB_VH);
    const p = clamp01(v / cardsFrac);
    const f = clamp01((v - cardsFrac) / (1 - cardsFrac));
    const W = window.innerWidth;
    const slots = flightSlots(c);
    const g = p * ((N - 1) + slots);

    // El anillo de los ojos sigue siendo una apertura de tiempo; el pie no
    // depende de él. Forzado en fondo, se mantiene abierto.
    const wantRing = finaleForced || f >= CENTER_END;
    if (wantRing !== ringWanted) {
      ringWanted = wantRing;
      if (wantRing) ringTween.play();
      else ringTween.reverse();
    }
    const ringDone = ringTween.progress() >= 1;
    if (ringDone && !anchored) {
      anchored = true;
      absorbFrom = Math.min(ABSORB_END - 0.05, Math.max(CENTER_END, f));
    } else if (!ringDone) {
      anchored = false;
      absorbFrom = CENTER_END;
    }
    const absorb = ringDone ? clamp01((f - absorbFrom) / (ABSORB_END - absorbFrom)) : 0;
    // El finale es una función del scroll, no del tiempo. Para el cierre usamos
    // el menor entre el progreso scrubbeado y el real: al bajar manda el scrub
    // (apertura cinematográfica), al subir manda el scroll (cierre inmediato,
    // sin el lag de 0,65s que dejaba el pie visible sobre las cards).
    const rawV = movement?.scrollTrigger?.progress;
    const rawF =
      rawV === undefined ? f : clamp01((rawV - cardsFrac) / (1 - cardsFrac));
    const finaleF = Math.min(f, rawF);
    const finaleT = finaleForced
      ? 1
      : ease(clamp01((finaleF - FINALE_FROM) / (1 - FINALE_FROM)));
    const close = finaleT;
    const reveal = ease(
      clamp01((finaleT - FOOTER_REVEAL_FROM) / (1 - FOOTER_REVEAL_FROM)),
    );
    const ring = ringTween.progress();

    progressState.p = p;
    progressState.center = ease(clamp01(f / CENTER_END));
    progressState.ring = ring;
    progressState.absorb = absorb;
    progressState.close = close;
    progressState.reveal = reveal;
    // El footer se revela por detrás de las capas anteriores. Desde el inicio
    // del aro se desactivan sus pointer-events (CSS) para que el footer reciba
    // hover/clicks en el mismo momento en que aparece.
    document.body.classList.toggle('footer-interactive', reveal > 0.01);
    const inhaleUp = ease(clamp01(ring / 0.15));
    const inhaleDown = ease(clamp01((ring - 0.15) / 0.15));
    const drain = absorb * absorb;
    progressState.inhale = 0.03 * inhaleUp * (1 - inhaleDown) + 0.12 * drain - 0.12 * ease(close);
    progressState.active = Math.min(N - 1, Math.max(0, Math.round(g - slots * 0.7)));
    progressState.backFocus = 0;
    // Los ojos ceden espacio justo antes de la primera revelación y sostienen
    // esa altura durante el resto del recorrido (también al invertir el scroll).
    progressState.cardReveal = ease(clamp01((g / slots - (BACK_END - 0.08)) / 0.16));

    cards.forEach((card, i) => {
      const s = pose(g - i, c, i);
      if (i === 0) progressState.backFocus = s.focus;
      // Puerta del hover (progressCardHover.js): la carta sólo responde al
      // cursor cuando está sentada, materializada y sin desenfoque de lectura.
      card.__hoverSeated = s.alpha > 0.99 && s.blur <= 0.05;
      // La fila converge al centro; en desktop la saliente abre una diagonal
      // para descubrir el dorso de la siguiente. En mobile el relevo es vertical.
      const spread = c.offX[i] * W * (1 - s.arrival);
      const sway = c.offX[i] * W * 0.3 * Math.sin(Math.PI * clamp01(s.u / REVEAL_END));
      const exitX = c.exitX * W * s.exitXTravel * (i % 2 ? 1 : -1);
      gsap.set(card, {
        x: spread + sway + exitX,
        y: s.y,
        z: s.z,
        scale: base,
        rotationX: s.rx,
        rotationY: s.ry,
        rotationZ: s.rz,
        // Opacity/filter en el contenedor aplanan preserve-3d y delatan el frente
        // espejado. La atmósfera se aplica a las caras, que ya son planas.
        autoAlpha: s.alpha > 0.001 ? 1 : 0,
      });
      // Sólo escribimos cuando el valor cambia de verdad: opacity/filter en
      // cada frame invalidaban estilos de las dos caras por card.
      const fs = faceState[i];
      if (Math.abs(fs.alpha - s.alpha) > 0.005) {
        fs.alpha = s.alpha;
        gsap.set(cardFaces[i], { opacity: s.alpha });
      }
      const blur = isCoarse ? 0 : s.blur > 0.05 ? s.blur : 0;
      if (Math.abs(fs.blur - blur) > 0.05) {
        fs.blur = blur;
        gsap.set(cardFaces[i], { filter: blur ? `blur(${blur}px)` : 'none' });
      }
    });
  };

  const state = { v: 0 };
  movement = gsap.to(state, {
    v: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: sec,
      start: 'center center',
      end: () => `+=${total()}`,
      pin: true,
      scrub: 0.65,
      invalidateOnRefresh: true,
    },
  });

  // Aterrizar en el footer de golpe (End, scrollbar, #contact) saltea el tramo
  // de scroll que alimenta el finale: la sección queda fuera de pantalla y el
  // ticker deja de pintar antes de que el aro revele el pie. footer-reveal.js
  // avisa cuando toca el fondo y acá cerramos la secuencia a mano; al salir se
  // revierte y el scroll vuelve a mandar.
  const sceneOnScreen = () => {
    const r = sec.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };

  const settleFinale = (on) => {
    if (on) {
      if (finaleForced) return;
      finaleForced = true;
      state.v = 1;
      ringWanted = true;
      ringTween.progress(1);
      paint(1);
      window.dispatchEvent(new Event('eyesClosed'));
      return;
    }

    if (!finaleForced) return;
    finaleForced = false;

    // Si la escena sigue en pantalla, el estado lo recalcula paint() a partir
    // del scroll: al subir, párpados y pie se revierten con la misma curva.
    if (sceneOnScreen()) {
      paint(state.v);
      return;
    }

    // Salto lejos de la escena (Home, ancla, scrollbar): el reset es invisible.
    ringWanted = false;
    ringTween.progress(0);
    progressState.reveal = 0;
    progressState.close = 0;
    progressState.ring = 0;
    progressState.absorb = 0;
    progressState.inhale = 0;
    window.dispatchEvent(new Event('eyesOpened'));
  };

  window.addEventListener('footer-force-reveal', () => settleFinale(true));
  window.addEventListener('footer-release-reveal', () => settleFinale(false));

  // Pintado continuo sólo con la sección en pantalla: la respiración de cada
  // carta necesita frames aunque el scroll esté quieto.
  let inView = false;
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
  }).observe(sec);
  gsap.ticker.add(() => {
    if (inView && !document.hidden) paint(state.v);
  });
  paint(0);
  movement.scrollTrigger?.refresh();
};
