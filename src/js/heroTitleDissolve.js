import gsap from 'gsap';
import { NOISE, SMOKE_ROUGH, buildProgram, webglContext } from './gl.js';

// Titular del hero disuelto por humo: durante la intro el DOM del h1 se oculta
// y un canvas WebGL dibuja la misma tipografía rasterizada, revelándola con un
// frente lateral de ruido. En el borde del frente aparecen brasas coral, así la
// letra no aparece con un clip plano sino que se "deposita" desde el humo del
// hero. Al terminar, el canvas se funde y el h1 real (nítido y accesible) queda
// en su lugar; el zoom hacia la D sigue usando el DOM.
//
// La textura se arma con las posiciones reales de cada carácter medidas con
// Range, no con una aproximación de `letter-spacing`: así el crossfade final no
// duplica ni desplaza la línea.
const REDUCE = '(prefers-reduced-motion: reduce)';

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D u_tex;   // tipografía rasterizada (alpha)
uniform vec2 u_res;        // canvas en px de buffer
uniform float u_front;      // progreso del barrido 0 → 1
uniform float u_textL;      // borde izquierdo del texto en UV del canvas
uniform float u_textR;      // borde derecho del texto en UV del canvas
uniform float u_time;       // deriva del humo
uniform vec3 u_color;       // color real del titular
uniform float u_opacity;    // fade final del canvas
${NOISE}
${SMOKE_ROUGH}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / u_res.x, 1.0 - gl_FragCoord.y / u_res.y);
  // Tres relojes: masa lenta, hebras rápidas y chispas. El humo tiene vida
  // propia; el frente sólo decide dónde se concentra.
  float tBody = u_time * 0.55;
  float tFine = u_time * 1.15;
  float tSpark = u_time * 2.0;

  float a = texture2D(u_tex, uv).a;

  // Halo de la tipografía: las brasas se pegan a las letras y no forman una
  // barra vertical que cruza todo el canvas.
  vec2 px = 2.4 / u_res;
  float halo = a;
  halo = max(halo, texture2D(u_tex, uv + vec2(px.x, 0.0)).a);
  halo = max(halo, texture2D(u_tex, uv - vec2(px.x, 0.0)).a);
  halo = max(halo, texture2D(u_tex, uv + vec2(0.0, px.y)).a);
  halo = max(halo, texture2D(u_tex, uv - vec2(0.0, px.y)).a);
  halo = max(halo, texture2D(u_tex, uv + px).a);
  halo = max(halo, texture2D(u_tex, uv - px).a);
  halo = max(halo, texture2D(u_tex, uv + vec2(px.x, -px.y)).a);
  halo = max(halo, texture2D(u_tex, uv + vec2(-px.x, px.y)).a);

  // Cobertura de los glifos: el humo se ciñe a la tipografía y no deja niebla
  // suelta en los espacios vacíos. Los taps son más anchos que el halo de las
  // brasas para conservar una franja de humo alrededor de la letra.
  vec2 cx = 30.0 / u_res;
  float cover = a;
  cover = max(cover, texture2D(u_tex, uv + vec2(cx.x, 0.0)).a);
  cover = max(cover, texture2D(u_tex, uv - vec2(cx.x, 0.0)).a);
  cover = max(cover, texture2D(u_tex, uv + vec2(0.0, cx.y)).a);
  cover = max(cover, texture2D(u_tex, uv - vec2(0.0, cx.y)).a);
  cover = max(cover, texture2D(u_tex, uv + cx).a);
  cover = max(cover, texture2D(u_tex, uv - cx).a);
  cover = max(cover, texture2D(u_tex, uv + vec2(cx.x, -cx.y)).a);
  cover = max(cover, texture2D(u_tex, uv + vec2(-cx.x, cx.y)).a);
  cover = smoothstep(0.02, 0.4, cover);

  // Frente: ruido de dos escalas atado a la vertical del canvas. Las volutas
  // grandes inclinan el filo; las finas lo deshilachan sin cortar letra por letra.
  // El tween mueve u_front 0→1 y acá se mapea al ancho real del texto (no al
  // canvas con su margen), así el barrido empieza en la C y no en el aire.
  float wob = fbmRough(vec2(uv.y * 2.6 + tBody * 0.06, 3.1)) - 0.5;
  float wob2 = fbmRough(vec2(uv.y * 8.2 - tFine * 0.04, 7.4)) - 0.5;
  float front = mix(u_textL - 0.012, u_textR + 0.02, u_front)
              + wob * 0.075 + wob2 * 0.028;
  // El filo respira lateralmente apenas, como si el humo lo empujara.
  front += 0.006 * sin(tBody * 2.2 + uv.y * 3.0);

  // Ancho de banda variable: algunas zonas acumulan más humo que otras.
  float depthMass = smoothstep(0.24, 0.78,
    fbmRough(vec2(uv.y * 1.6 + tBody * 0.12, 2.6)));
  float bandW = (0.05 + 0.035 * depthMass)
              * (1.0 + 0.1 * sin(tBody * 2.7 + uv.y * 1.8));
  float soft = 0.012 + 0.012 * depthMass;

  float d = uv.x - front;
  float reveal = 1.0 - smoothstep(front - soft, front + soft, uv.x);
  float text = a * reveal;

  // Humo anclado al texto y advectado: asciende, deriva y se enrosca. El frente
  // sólo lo concentra; así no viaja como una calcomanía pegada al filo.
  vec2 tp = vec2(uv.x * 18.0, uv.y * 3.6);
  tp += vec2(-tBody * 0.75, -tBody * 1.6);
  tp.x += d * 2.2;
  vec2 warp = vec2(
    fbm3(tp * 0.55 + vec2(tBody * 0.3, 3.1)),
    fbm3(tp * 0.62 + vec2(5.2, -tBody * 0.24))
  ) - 0.5;
  tp += warp * 0.9;

  // Tres escalas: masa, crestas y hebras, como la cortina de Skills.
  float field = fbmRough(tp * vec2(0.85, 1.15) + vec2(tBody * 0.1, 1.7));
  float ridgeN = 1.0 - abs(2.0 * noise(
    tp * vec2(2.4, 3.6) + vec2(tFine * 0.18, 4.1)
  ) - 1.0);
  ridgeN *= ridgeN;
  float threadN = 1.0 - abs(2.0 * noise(
    tp * vec2(6.0, 9.0) + vec2(3.1 - tFine * 0.28, 2.2 + tFine * 0.12)
  ) - 1.0);
  threadN *= threadN;
  float grain = noise(tp * vec2(13.0, 20.0) + vec2(tSpark * 0.45, 8.0));

  float mass = field * 0.5 + ridgeN * 0.32 + threadN * 0.18;
  mass += (grain - 0.5) * 0.05;

  // Envolvente: cola detrás del filo para que el humo siga vivo sobre lo ya
  // revelado, humo apenas delante. Se apaga en los bordes del canvas.
  float env = exp(-pow(max(d, 0.0) / (bandW * 0.7), 2.0))
            * exp(-pow(max(-d, 0.0) / (bandW * 1.7), 2.0));
  float vm = smoothstep(0.04, 0.22, uv.y) * smoothstep(0.04, 0.22, 1.0 - uv.y);
  float hm = smoothstep(0.0, 0.03, uv.x) * smoothstep(0.0, 0.03, 1.0 - uv.x);
  // El humo vive sólo a lo ancho del texto: cuando el frente pasa la última
  // letra, no queda una nube flotando a la derecha.
  float span = smoothstep(u_textL - 0.02, u_textL + 0.02, uv.x)
             * (1.0 - smoothstep(u_textR - 0.02, u_textR + 0.005, uv.x));
  float smoke = smoothstep(0.42, 0.7, mass) * env * vm * hm * span;
  float wisp = threadN * exp(-pow(d / (bandW * 1.9), 2.0))
             * (0.35 + 0.65 * grain) * vm * hm * span;
  float plume = smoke * 0.28 + wisp * 0.12;
  // El humo que no toca la tipografía se atenúa, pero conserva una franja
  // visible alrededor de las letras y una neblina mínima entre palabras.
  plume *= mix(0.5, 1.0, cover);
  // Velo ambiental: una respiración sutil sobre la línea, más presente cerca
  // de los glifos que en los espacios vacíos.
  plume += smoothstep(0.5, 0.76, mass) * span * vm * (0.05 + 0.09 * cover);

  // Brasas: el ámbar entra por el filo y las hebras; el resto del humo queda
  // dentro de la familia coral del titular.
  float lightPatch = smoothstep(0.28, 0.75,
    noise(vec2(tp.x * 0.35 + 3.4, tp.y * 0.6 - tBody * 0.12 + 8.2)) * 0.7
    + noise(vec2(tp.x * 0.55 + 3.1, tp.y * 0.9 + 2.7 + tFine * 0.08)) * 0.3);
  float band = exp(-pow(d / (bandW * 0.65), 2.0));
  float ember = min(0.95,
    band * (halo * 1.1 + a * 0.3)
    * (0.25 + 1.6 * pow(grain, 4.0)) * (0.5 + 0.5 * lightPatch));
  // La brasa del filo pulsa apenas.
  ember *= 0.9 + 0.1 * sin(tFine * 4.2 + uv.y * 10.0);

  vec3 amber = vec3(1.0, 0.26, 0.09);
  vec3 emberCol = mix(amber, u_color, 0.5);
  vec3 smokeCol = mix(vec3(0.18, 0.02, 0.03), emberCol, 0.18 + 0.4 * lightPatch);

  vec3 col = u_color * text;
  col += smokeCol * plume;
  col += emberCol * ember;

  float alpha = clamp(text + plume + ember, 0.0, 1.0);
  gl_FragColor = vec4(col * u_opacity, alpha * u_opacity);
}
`;

export class HeroTitleDissolve {
  constructor(target) {
    this.target = target;
    this.reduce = window.matchMedia(REDUCE).matches;
    this.ready = false;
    this.cancelled = false;
    this.active = false;
    this.front = 0;
    this.textL = 0;
    this.textR = 1;
    this.time = 0;
    this.opacity = 1;
    this.raf = 0;
    this.last = 0;
    this.resizeTO = 0;
    this.texCanvas = null;
    this.loop = this.loop.bind(this);
    this.onResize = this.onResize.bind(this);
    this.onVisibility = () => {
      if (!document.hidden && this.active) this.startLoop();
    };
  }

  // Se llama cuando las fuentes ya están listas (y el hero todavía está detrás
  // del preloader). Oculta el DOM recién si el canvas GL quedó operativo.
  // Rasteriza la textura una vez, pero NO arranca el loop: renderizar el
  // dissolve detrás del preloader opaco era GPU/commit invisible durante toda
  // la intro. El loop lo enciende `start()` cuando el portal se abre.
  prepare() {
    if (this.reduce || this.cancelled || !this.target || this.ready) return this.ready;
    if (!this.setup()) return false;
    this.measure();
    this.ready = true;
    gsap.set(this.target, { opacity: 0 });
    return true;
  }

  start() {
    if (!this.ready || this.active) return;
    this.active = true;
    this.startLoop();
  }

  // Espera a que la tipografía real esté disponible antes de rasterizar: si se
  // mide con la fuente de respaldo, el crossfade final quedaría desalineado.
  async prepareWhenReady() {
    if (!this.target || this.reduce || this.ready) return;
    const cs = getComputedStyle(this.target);
    const spec = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    try {
      await document.fonts.load(spec, 'Creative Developer');
    } catch {
      /* sin Font Loading API: se mide con lo disponible */
    }
    try {
      await document.fonts.ready;
    } catch {
      /* idem */
    }
    if (this.ready || this.reduce) return;
    if (!this.prepare()) return;
    // Si una fuente termina de cargar después, se re-rasteriza antes del reveal.
    this.onFonts = () => {
      if (this.ready) this.measure();
    };
    document.fonts?.addEventListener?.('loadingdone', this.onFonts);
  }

  setup() {
    const host = this.target.parentElement;
    if (!host) return false;

    const canvas = document.createElement('canvas');
    canvas.className = 'hero-title-dissolve';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'absolute';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '2';
    host.appendChild(canvas);

    const gl = webglContext(canvas);
    if (!gl) {
      canvas.remove();
      return false;
    }
    const program = buildProgram(gl, FRAG);
    if (!program) {
      canvas.remove();
      return false;
    }

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.canvas = canvas;
    this.host = host;
    this.gl = gl;
    this.program = program;
    this.u = {
      tex: gl.getUniformLocation(program, 'u_tex'),
      res: gl.getUniformLocation(program, 'u_res'),
      front: gl.getUniformLocation(program, 'u_front'),
      textL: gl.getUniformLocation(program, 'u_textL'),
      textR: gl.getUniformLocation(program, 'u_textR'),
      time: gl.getUniformLocation(program, 'u_time'),
      color: gl.getUniformLocation(program, 'u_color'),
      opacity: gl.getUniformLocation(program, 'u_opacity'),
    };
    this.texture = gl.createTexture();

    // Si el contexto se pierde durante la intro, el DOM del titular vuelve de
    // inmediato: nunca dejamos la línea invisible por un canvas roto.
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.fail();
    });

    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    // Fase inicial distinta por carga: el humo no arranca siempre igual.
    this.time = Math.random() * 10;
    return true;
  }

  // Mide la tipografía, arma la textura con las posiciones reales de cada
  // carácter y dimensiona el canvas sólo alrededor del texto (con margen para
  // el humo). Así el barrido no recorre el aire a la izquierda del titular.
  measure() {
    const hostRect = this.host.getBoundingClientRect();
    const cs = getComputedStyle(this.target);
    const fontSize = parseFloat(cs.fontSize) || 32;

    // Primera pasada: posiciones reales de los caracteres y caja del texto.
    const range = document.createRange();
    const walker = document.createTreeWalker(this.target, NodeFilter.SHOW_TEXT, null);
    const chars = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.nodeValue || '';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '\n' || ch === '\r') continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        chars.push({ ch, left: r.left, top: r.top, width: r.width, height: r.height });
        minX = Math.min(minX, r.left);
        maxX = Math.max(maxX, r.left + r.width);
        minY = Math.min(minY, r.top);
        maxY = Math.max(maxY, r.top + r.height);
      }
    }
    range.detach?.();
    if (!chars.length || !Number.isFinite(minX)) return;

    const padX = Math.round(Math.min(140, Math.max(40, fontSize * 0.8)));
    const padY = Math.round(Math.min(80, Math.max(24, fontSize * 0.5)));

    const originX = minX - padX;
    const originY = minY - padY;
    const width = maxX - minX + padX * 2;
    const height = maxY - minY + padY * 2;

    Object.assign(this.canvas.style, {
      left: `${originX - hostRect.left}px`,
      top: `${originY - hostRect.top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.max(1, Math.round(width * dpr));
    const bh = Math.max(1, Math.round(height * dpr));
    this.canvas.width = bw;
    this.canvas.height = bh;
    this.gl.useProgram(this.program);
    this.gl.viewport(0, 0, bw, bh);
    this.gl.uniform2f(this.u.res, bw, bh);

    // Textura 2D con la misma tipografía, letra por letra en su posición real.
    if (!this.texCanvas) this.texCanvas = document.createElement('canvas');
    const tc = this.texCanvas;
    tc.width = bw;
    tc.height = bh;
    const ctx = tc.getContext('2d');
    ctx.clearRect(0, 0, bw, bh);
    ctx.setTransform(bw / width, 0, 0, bh / height, 0, 0);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    const metrics = ctx.measureText('AH');
    const asc = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent ?? fontSize * 0.8;
    const desc = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent ?? fontSize * 0.2;

    for (const c of chars) {
      const baseline = c.top - originY + (c.height - (asc + desc)) / 2 + asc;
      ctx.fillText(c.ch, c.left - originX, baseline);
    }

    // El frente se mapea a la caja real del texto con u_front 0→1.
    this.textL = padX / width;
    this.textR = (padX + (maxX - minX)) / width;
    this.gl.uniform1f(this.u.textL, this.textL);
    this.gl.uniform1f(this.u.textR, this.textR);

    // Color real del titular (resuelve variables/temas vía el navegador).
    this.color = this.readColor(cs.color);

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.render();
  }

  readColor(color) {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const ctx = c.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255];
  }

  onResize() {
    if (!this.ready) return;
    clearTimeout(this.resizeTO);
    this.resizeTO = setTimeout(() => {
      if (!this.ready) return;
      this.measure();
    }, 160);
  }

  startLoop() {
    if (this.raf || !this.gl) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  loop(now) {
    this.raf = 0;
    if (!this.active || document.hidden) return;
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.time += dt;
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  }

  render() {
    const gl = this.gl;
    if (!gl || !this.texture) return;
    gl.useProgram(this.program);
    gl.uniform2f(this.u.res, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.u.front, this.front);
    gl.uniform1f(this.u.time, this.time);
    gl.uniform3f(this.u.color, this.color[0], this.color[1], this.color[2]);
    gl.uniform1f(this.u.opacity, this.opacity);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(this.u.tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Entrega el h1 real y funde el canvas. La tipografía ya está completa, así
  // que el cruce es imperceptible.
  finish() {
    if (!this.ready) return;
    gsap.set(this.target, { opacity: 1 });
    gsap.to(this, {
      opacity: 0,
      duration: 0.3,
      ease: 'power1.out',
      onComplete: () => this.destroy(),
    });
  }

  fail() {
    if (!this.ready) return;
    gsap.set(this.target, { opacity: 1 });
    this.destroy();
  }

  destroy() {
    this.ready = false;
    this.active = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    clearTimeout(this.resizeTO);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    if (this.onFonts) document.fonts?.removeEventListener?.('loadingdone', this.onFonts);
    this.canvas?.remove();
    this.canvas = null;
  }
}
