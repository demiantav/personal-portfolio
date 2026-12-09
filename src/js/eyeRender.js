import { TILT } from './eyeEmotions.js';

// Dibujo compartido de la almendra del finale. El hero lo usa para el ojo
// sólido que enciende la transición de partículas; processEyes lo usa para sus
// ojos rojos. El cuerpo es fijo: sólo se dibujan las tapas encima, recortadas
// al ojo. Tapas transparentes: el párpado cerrado deja ver el humo de fondo.
// El color es opcional para que el hero pueda encender la almendra desde el
// coral sin tocar el rojo del finale. El ojo de Progress usa el mismo token
// que el título, las líneas y el CTA (--red-color), no un rojo aparte.
const FALLBACK_RED = '#ff0642';
let cachedRed = '';

const signalRed = () => {
  if (cachedRed) return cachedRed;
  cachedRed =
    getComputedStyle(document.documentElement).getPropertyValue('--red-color').trim() ||
    FALLBACK_RED;
  return cachedRed;
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ALMOND = {
  inner: [-0.95, 0.1],
  outer: [1, -0.28],
  up1: [-0.55, -1.3],
  up2: [0.3, -1.5],
  lo1: [0.45, 0.85],
  lo2: [-0.4, 1.05],
  top: 1.3,
  bottom: 1.3,
};

const almond = (ctx, rx, ry, shape) => {
  ctx.beginPath();
  ctx.moveTo(shape.inner[0] * rx, shape.inner[1] * ry);
  ctx.bezierCurveTo(
    shape.up1[0] * rx,
    shape.up1[1] * ry,
    shape.up2[0] * rx,
    shape.up2[1] * ry,
    shape.outer[0] * rx,
    shape.outer[1] * ry,
  );
  ctx.bezierCurveTo(
    shape.lo1[0] * rx,
    shape.lo1[1] * ry,
    shape.lo2[0] * rx,
    shape.lo2[1] * ry,
    shape.inner[0] * rx,
    shape.inner[1] * ry,
  );
  ctx.closePath();
};

// Las tapas recorren la altura propia de cada variante: pos 0 = retirada,
// 0.5 = centro, 1 = cubre todo. Rotación positiva = canto interno (x<0 local)
// sube. La inferior sube con pos y `bow` curva su borde hacia arriba.
export const drawEye = (ctx, eye, cx, cy, R, look = {}, color = signalRed()) => {
  const rx = R * 1.9;
  const ry = R * 0.82;
  const s = eye.s;
  const big = ry * 6;
  const shape = look.shape || ALMOND;

  ctx.save();
  ctx.translate(cx + (look.dx || 0), cy + (look.dy || 0));
  ctx.scale(eye.dir, 1); // el ojo izquierdo es espejo: canto externo hacia fuera
  ctx.rotate(-(shape.tilt ?? TILT)); // canto externo elevado, medido por variante

  // Cuerpo: almendra plana, sin glow. No escala nunca.
  ctx.fillStyle = color;
  almond(ctx, rx, ry, shape);
  ctx.fill();

  ctx.save();
  // El clip va un poco más grande que el cuerpo: con el mismo path, el
  // anti-aliasing del clip deja un anillo rojo tenue en el borde al borrar
  // con destination-out (se nota en ojos chicos de alta densidad).
  almond(ctx, rx * 1.06, ry * 1.06, shape);
  ctx.clip();
  // Tapas transparentes: borran el rojo y dejan ver el humo detrás.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';

  // Tapa superior
  const upRot = s.upRot + (look.upRotExtra || 0);
  const yu = -ry * shape.top + clamp(s.upPos, 0, 1) * ry * shape.top * 2;
  ctx.save();
  ctx.rotate(upRot);
  ctx.beginPath();
  ctx.moveTo(-big, -big);
  ctx.lineTo(big, -big);
  ctx.lineTo(big, yu);
  ctx.lineTo(-big, yu);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Tapa inferior (con curvatura de sonrisa)
  const yl = ry * shape.bottom - clamp(s.loPos, 0, 1) * ry * shape.bottom * 2;
  ctx.save();
  ctx.rotate(s.loRot + (look.loRotExtra || 0));
  ctx.beginPath();
  ctx.moveTo(-big, big);
  ctx.lineTo(big, big);
  ctx.lineTo(big, yl);
  ctx.quadraticCurveTo(0, yl - 2 * s.bow * ry, -big, yl);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
  ctx.restore();
};
