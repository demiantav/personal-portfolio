import gsap from 'gsap';

// Hover de las cards del proceso: la carta se inclina hacia el cursor como
// girando su cara hacia quien la lee, y levita levemente hacia el espectador.
// El tilt vive en un wrapper interno (.progress__card-inner) para no pelear
// con las transforms de scroll que progressCards3D.js aplica al <article> en
// cada frame; preserve-3d conserva el giro al dorso. Los ojos del acecho ya
// miran la carta bajo el puntero (processEyes.js): la carta responde a esa
// mirada. El filtro es el pointerType real del evento (mouse/pen sí, touch
// no), no la media query (hover: none): algunos entornos con mouse se reportan
// como táctiles y el efecto moriría sin motivo. Con reduced-motion no se
// instancia.
//
// El hit-test nativo de las cards NO sirve acá: viven con translateZ negativo
// (detrás del plano del .progress-section_wrapper, que es preserve-3d), y
// Chromium no entrega pointerenter/move/leave a elementos que quedan detrás
// del plano de su contexto 3D: el evento se queda en el wrapper. Por eso el
// hover se resuelve geométricamente con elementsFromPoint (que sí devuelve la
// card, en orden de profundidad) y un único listener de puntero.
const REDUCE = '(prefers-reduced-motion: reduce)';
const TILT_YAW = 7; // deg: giro hacia el cursor (eje Y)
const TILT_PITCH = 6; // deg: cabeceo vertical (eje X)
const LIFT_Z = 26; // px: levitación hacia el espectador
const LIFT_SCALE = 0.015;
const FOLLOW_S = 0.5; // s: seguimiento del cursor (fluido, con algo de peso)

const clamp1 = (v) => Math.max(-1, Math.min(1, v));
// Puntero con hover real: mouse y lápiz; el dedo (touch) no inclina cartas
const hasHover = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen';

export const progressCardHover = () => {
  if (window.matchMedia(REDUCE).matches) return;
  // En táctil no hay hover: no registramos pointermove ni capas de tilt. Usar
  // any-* contempla híbridos con mouse real, que el comentario de arriba cubre.
  const finePointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
  const cards = gsap.utils.toArray('.progress__card');
  if (!cards.length) return;

  const items = [];
  const byCard = new Map();

  for (const card of cards) {
    const faces = card.querySelectorAll(':scope > .progress__card-face');
    if (!faces.length) continue;

    // Wrapper interno: las caras conservan su relación 3D y el radio del padre
    let inner = card.querySelector(':scope > .progress__card-inner');
    if (!inner) {
      inner = document.createElement('div');
      inner.className = 'progress__card-inner';
      faces.forEach((face) => inner.appendChild(face));
      card.appendChild(inner);
    }

    // Capa de hover sólo donde el efecto existe (desktop con puntero fino).
    if (finePointer) inner.style.willChange = 'transform';

    const item = {
      card,
      rotX: gsap.quickTo(inner, 'rotationX', { duration: FOLLOW_S, ease: 'power3.out' }),
      rotY: gsap.quickTo(inner, 'rotationY', { duration: FOLLOW_S, ease: 'power3.out' }),
      z: gsap.quickTo(inner, 'z', { duration: FOLLOW_S, ease: 'power3.out' }),
      scale: gsap.quickTo(inner, 'scale', { duration: FOLLOW_S, ease: 'power3.out' }),
    };
    items.push(item);
    byCard.set(card, item);
  }
  if (!items.length) return;

  const rest = (item) => {
    item.rotX(0);
    item.rotY(0);
    item.z(0);
    item.scale(1);
  };

  // La card bajo el puntero, en orden de profundidad real. elementsFromPoint
  // respeta el orden 3D y sí incluye las cards con z negativo (a diferencia de
  // elementFromPoint y del hit-test de pointer events).
  const pick = (x, y) => {
    const stack = document.elementsFromPoint(x, y);
    for (const el of stack) {
      const card = el.closest?.('.progress__card');
      if (!card) continue;
      const item = byCard.get(card);
      // Sólo la primera card de la pila decide: si está en vuelo (materializándose
      // con blur) la carta no tiembla, aunque haya otra sentada detrás.
      return item && card.__hoverSeated !== false ? item : null;
    }
    return null;
  };

  const apply = (item, e) => {
    const r = item.card.getBoundingClientRect();
    const nx = clamp1(((e.clientX - r.left) / r.width) * 2 - 1);
    const ny = clamp1(((e.clientY - r.top) / r.height) * 2 - 1);
    item.rotY(nx * TILT_YAW); // el canto bajo el cursor se acerca al lector
    item.rotX(-ny * TILT_PITCH);
    item.z(LIFT_Z);
    item.scale(1 + LIFT_SCALE);
  };

  let active = null;
  const reset = () => {
    if (!active) return;
    rest(active);
    active = null;
  };

  if (finePointer) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!hasHover(e)) return;
        const next = pick(e.clientX, e.clientY);
        if (next !== active) {
          if (active) rest(active);
          active = next;
        }
        if (active) apply(active, e);
      },
      { passive: true },
    );

    // Salir de la ventana o perder el foco devuelve la card a su pose
    document.documentElement.addEventListener('pointerleave', reset);
    window.addEventListener('blur', reset);
  }
};
