import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitText from 'gsap/SplitText';
import { heroFx } from './textAnimate.js';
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

export function initHeroZoomTransition() {
  // Split por letra de los h4 para la salida cinematográfica
  const h4Chars = new SplitText('.main__container-titles .hero-subtitle__item', {
    type: 'chars',
  }).chars;

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.hero-pin',
      // Menos lag: en mobile la sección siguiente entraba antes de que la D
      // terminara de llenar la pantalla y el zoom se veía incompleto.
      scrub: 0.5,
      pin: true,
      start: 'top top',
      end: '+=200%',
      invalidateOnRefresh: true,
    },
  });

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

  // Fase 2 (28% → 100%): zoom cinematográfico sobre la "D"
  tl.to(
    '.zoom-effect',
    {
      scale: 500,
      transformOrigin: getDeveloperDOrigin,
      force3D: true,
      duration: 0.72,
    },
    0.28,
  );

  // Se expone para poder excluirlo de los refreshes que corren con el hero ya
  // visible: refrescar el pin revierte el pin por un frame y se ve un flash.
  return tl.scrollTrigger;
}
