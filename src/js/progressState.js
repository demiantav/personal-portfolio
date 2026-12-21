// Estado compartido por el humo (progressFog.js), los ojos (processEyes.js) y el
// footer (footer-reveal.js).
// p: progreso de las cards 0→1. active: índice de la carta en foco.
// center: los ojos se desplazan al centro de la pantalla 0→1 (scroll).
// ring: anillo del finale 0→1 (tiempo fijo, disparado al quedar centrados).
// absorb: absorción del humo 0→1 (scroll, después del anillo).
// close: cierre de los ojos 0→1 (tiempo fijo, arranca al terminar la absorción).
// reveal: aro que revela el pie 0→1 (tiempo fijo, disparado al cerrarse los ojos).
// revealMax: radio en px con el que el aro cubre toda la pantalla (lo fija el humo).
// revealX/revealY: origen del aro, congelado mientras corre (los ojos siguen moviéndose).
// inhale: escala relativa del ojo durante el finale (anticipación de la succión).
// backFocus: presentación del primer dorso 0→1; sincroniza mirada, escala y humo.
// cardReveal: aproximación del primer frente 0→1; los ojos ceden espacio vertical.
// eyes: apertura de los ojos 0→1 (bloom); el humo del título arranca con ella.
// eyeX/eyeY: centro de los ojos en px de viewport.
export const progressState = {
  p: 0,
  active: 0,
  center: 0,
  ring: 0,
  absorb: 0,
  close: 0,
  reveal: 0,
  revealMax: 1,
  revealX: 0,
  revealY: 0,
  inhale: 0,
  backFocus: 0,
  cardReveal: 0,
  eyes: 0,
  eyeX: 0,
  eyeY: 0,
  // Rango de scroll (px de documento) en que la sección de cards está pineada;
  // lo publica progressCards3D para que los módulos de la escena puedan
  // derivar su recorte sin getBoundingClientRect por frame.
  pinStart: 0,
  pinEnd: 0,
};
