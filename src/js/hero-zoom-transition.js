import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitText from 'gsap/SplitText';
import { heroFx, whenIntroDone } from './textAnimate.js';
import { heroSporesFx } from './heroSpores.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

function getDeveloperDOrigin() {
  const heroEl = document.querySelector('.zoom-effect');
  const dEl = document.querySelector('.d-anchor');
  if (!heroEl || !dEl) return '50% 50%';

  const heroWidth = heroEl.offsetWidth;
  const heroHeight = heroEl.offsetHeight;

  // 0.15 caía justo en el borde del trazo: en mobile la mitad de la pantalla
  // quedaba fuera del glifo (negro). 0.19 entra en el trazo y la D cubre todo.
  const strokeX = dEl.offsetLeft + dEl.offsetWidth * 0.19;
  const strokeY = dEl.offsetTop + dEl.offsetHeight / 2;

  return `${(strokeX / heroWidth) * 100}% ${(strokeY / heroHeight) * 100}%`;
}

const MOBILE = '(max-width: 48rem)';
const isMobile = () => window.matchMedia(MOBILE).matches;
const COVER_MARGIN = 1.25;
const INTRO_MARGIN = 1.4;
// Si el navegador no expone las métricas de tinta, se usa la caja con un factor
// conservador: es preferible una pausa corta a una franja negra.
const BOX_FALLBACK = 3.2;

// Escala mínima para que el TRAZO de la D cubra el viewport. Se calcula con la
// tinta real del glifo (measureText), no con la caja: el bearing izquierdo es de
// 1-2 px y un factor fijo fallaba en algunos aspect ratios. Solo se puede medir
// con la D en scale 1; devuelve 0 si el zoom ya arrancó.
function getCoverScale(margin = COVER_MARGIN) {
  if (!isMobile()) return 500;
  const heroEl = document.querySelector('.zoom-effect');
  const dEl = document.querySelector('.d-anchor');
  if (!heroEl || !dEl) return 0;

  const S = Number(gsap.getProperty(heroEl, 'scale')) || 1;
  if (Math.abs(S - 1) > 0.01) return 0;

  const heroRect = heroEl.getBoundingClientRect();
  const dRect = dEl.getBoundingClientRect();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const [oxP, oyP] = getDeveloperDOrigin().split(' ').map(parseFloat);
  const originX = heroRect.left + heroEl.offsetWidth * (oxP / 100);
  const originY = heroRect.top + heroEl.offsetHeight * (oyP / 100);

  const cs = getComputedStyle(dEl);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = ctx.measureText('D');

  const boxNeed = Math.max(
    originX / Math.max(originX - dRect.left, 1),
    (W - originX) / Math.max(dRect.right - originX, 1),
    originY / Math.max(originY - dRect.top, 1),
    (H - originY) / Math.max(dRect.bottom - originY, 1),
  );

  let need = boxNeed * BOX_FALLBACK;
  if (
    Number.isFinite(m.actualBoundingBoxLeft) &&
    Number.isFinite(m.actualBoundingBoxRight) &&
    Number.isFinite(m.actualBoundingBoxAscent)
  ) {
    const inkL = dRect.left - m.actualBoundingBoxLeft;
    const inkR = dRect.left + m.actualBoundingBoxRight;
    const lineH = parseFloat(cs.lineHeight) || dRect.height;
    const fAsc = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.8;
    const fDesc = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.2;
    const baseline = dRect.top + (lineH - (fAsc + fDesc)) / 2 + fAsc;
    const inkT = baseline - m.actualBoundingBoxAscent;
    const inkB = baseline + m.actualBoundingBoxDescent;
    need = Math.max(
      originX / Math.max(originX - inkL, 0.5),
      (W - originX) / Math.max(inkR - originX, 0.5),
      originY / Math.max(originY - inkT, 0.5),
      (H - originY) / Math.max(inkB - originY, 0.5),
    );
  }

  return Math.min(500, Math.max(2, need * margin));
}

export function initHeroZoomTransition() {
  // Split por letra de los h4 para la salida cinematográfica
  const h4Chars = new SplitText('.main__container-titles .hero-subtitle__item', {
    type: 'chars',
    aria: 'none',
  }).chars;

  // Target del zoom en mobile: se calibra cuando termina la intro, con el layout
  // final y la D todavía en scale 1. Si algo falla, 500 cubre siempre (con una
  // pausa más larga, pero sin franja negra).
  let coverTarget = 500;
  let refined = false;
  let zoomTween = null;

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.hero-pin',
      // Menos lag: en mobile la sección siguiente entraba antes de que la D
      // terminara de llenar la pantalla y el zoom se veía incompleto.
      scrub: 0.5,
      pin: true,
      start: 'top top',
      // Mobile: el pin se acorta para que la D cubra cerca del final y el About
      // entre enseguida (antes quedaban ~1.2 pantallas de coral muertas).
      end: () => '+=' + (isMobile() ? 110 : 200) + '%',
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        // Red de seguridad: el layout definitivo se mide en el primer scroll,
        // antes de que arranque la fase de zoom (28%). Refina el target que dejó
        // la calibración de fin de intro.
        if (!refined && self.progress > 0 && self.progress < 0.25) calibrate(true);
      },
    },
  });

  // La calibración necesita el tween del zoom para invalidar el end cuando llega
  // el target medido.
  function calibrate(refine) {
    if (!isMobile()) return;
    if (!refine && refined) return;
    const next = getCoverScale(refine ? COVER_MARGIN : INTRO_MARGIN);
    if (next <= 1) return;
    coverTarget = next;
    if (refine) refined = true;
    zoomTween?.invalidate();
  }

  // Fase 1 (0% → 28%): el humo y las esporas se pliegan hacia la D y se tragan
  tl.to([heroFx, heroSporesFx], { exitProgress: 1, duration: 0.28 }, 0)
    // Cada letra sale en cascada: whip hacia la derecha con deriva y giro aleatorio
    .to(
      h4Chars,
      {
        xPercent: 'random(80, 180)',
        yPercent: 'random(-60, 60)',
        rotation: 'random(-30, 30)',
        autoAlpha: 0,
        force3D: true,
        stagger: { each: 0.0022, from: 'start' },
        duration: 0.16,
        ease: 'power3.in',
      },
      0.02,
    );

  // Fase 2 (28% → 100%): zoom cinematográfico sobre la "D". En mobile el target
  // es la escala calibrada que cubre la tinta; en desktop se mantiene el 500.
  zoomTween = gsap.to('.zoom-effect', {
    scale: () => (isMobile() ? coverTarget : 500),
    transformOrigin: getDeveloperDOrigin,
    force3D: true,
    ease: 'none',
    duration: 0.72,
  });
  tl.add(zoomTween, 0.28);

  // La calibración se hace al terminar la intro: el layout ya es definitivo y la
  // D está en scale 1. Es el punto exacto para medir la tinta y fijar el target.
  whenIntroDone(() => calibrate(false));

  // Se expone para poder excluirlo de los refreshes que corren con el hero ya
  // visible: refrescar el pin revierte el pin por un frame y se ve un flash.
  return tl.scrollTrigger;
}
