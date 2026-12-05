import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

// Scroll suave global. Lenis mueve el scroll NATIVO: ScrollTrigger, las
// mediciones de footer/header y los pins siguen leyendo window.scrollY igual
// que antes. No hay scroll-jacking ni un contenedor transformado.
const EASE_DURATION = 1.05;

let lenis = null;
let started = false;

const isPlainClick = (e) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

const scrollToAnchor = (link) => {
  const href = link.getAttribute('href');
  if (!href || href.charAt(0) !== '#') return false;
  const id = decodeURIComponent(href.slice(1));
  if (!id) return false;

  const force = lenis?.isStopped;
  if (id === 'contact') {
    lenis?.scrollTo('bottom', { duration: EASE_DURATION, force });
    return true;
  }

  const target = id === 'hero' ? null : document.getElementById(id);
  if (id !== 'hero' && !target) return false;

  lenis?.scrollTo(id === 'hero' ? 0 : target, { duration: EASE_DURATION, force });
  return true;
};

const onAnchorClick = (e) => {
  if (e.defaultPrevented || !isPlainClick(e) || !lenis) return;
  const link = e.target.closest('a[href]');
  if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
  if (!scrollToAnchor(link)) return;
  e.preventDefault();
};

export const initSmoothScroll = () => {
  if (lenis) return lenis;

  lenis = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: false,
    autoRaf: false,
    anchors: false,
    overscroll: true,
    stopInertiaOnNavigate: true,
  });

  // Lenis y GSAP comparten un solo reloj: el scroll suave se actualiza en el
  // ticker y ScrollTrigger se refresca después de cada movimiento.
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // El preloader bloquea el documento; Lenis arranca recién cuando termina.
  lenis.stop();
  document.addEventListener('click', onAnchorClick);

  return lenis;
};

export const startSmoothScroll = () => {
  if (!lenis || started) return;
  started = true;
  lenis.resize();
  lenis.start();
};

export const stopSmoothScroll = () => {
  if (!lenis) return;
  started = false;
  lenis.stop();
};

export const getLenis = () => lenis;
