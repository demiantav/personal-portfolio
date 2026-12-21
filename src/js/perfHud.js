// Opt-in performance HUD and timeline marks (?perf).
// Loaded on demand from index.js: without the query flag this module is never
// fetched and the production page pays nothing.
//
// Shows: rolling FPS, frame p95/p99, frames over 33ms, long tasks, JS heap
// (when exposed) and the section under the viewport. Also publishes User Timing
// marks (`perf:*`) so the DevTools Performance timeline is readable per section.

import { progressState } from './progressState.js';

const SECTIONS = [
  ['hero', '.hero-pin'],
  ['about', '.main__about-me-section'],
  ['skills', '.main__skills-section'],
  ['progress', '.progress-reveal'],
];

const WINDOW = 240; // ~4 s at 60 Hz
const UPDATE_MS = 250;

const mark = (name) => {
  try {
    performance.mark(`perf:${name}`);
  } catch {
    /* User Timing unavailable */
  }
};

export const initPerfHud = () => {
  if (document.getElementById('perf-hud')) return;

  const hud = document.createElement('div');
  hud.id = 'perf-hud';
  hud.setAttribute('aria-hidden', 'true');
  Object.assign(hud.style, {
    position: 'fixed',
    left: '8px',
    bottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
    zIndex: '2147483647',
    pointerEvents: 'none',
    margin: '0',
    padding: '8px 10px',
    font: '11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace',
    color: '#d7ffd9',
    background: 'rgb(8 10 8 / 0.82)',
    border: '1px solid rgb(215 255 217 / 0.22)',
    borderRadius: '6px',
    whiteSpace: 'pre',
    contain: 'strict',
  });
  document.body.append(hud);

  const deltas = [];
  const state = {
    last: performance.now(),
    longTasks: 0,
    worstLong: 0,
    lastLong: 0,
    section: '',
    started: performance.now(),
  };

  const reset = () => {
    deltas.length = 0;
    state.longTasks = 0;
    state.worstLong = 0;
    state.lastLong = 0;
    state.started = performance.now();
    mark('reset');
  };

  // ── Timeline marks from existing lifecycle events ────────────────
  const EVENTS = [
    'intro-done',
    'sections-setup-done',
    'eyesOpened',
    'eyesClosed',
    'footer-force-reveal',
    'footer-release-reveal',
    'vt-done',
  ];
  EVENTS.forEach((name) => window.addEventListener(name, () => mark(name)));

  // ── Long tasks (>50 ms) ─────────────────────────────────────────
  if ('PerformanceObserver' in window) {
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          state.longTasks += 1;
          state.lastLong = entry.duration;
          if (entry.duration > state.worstLong) state.worstLong = entry.duration;
        }
      }).observe({ entryTypes: ['longtask'] });
    } catch {
      /* entry type unsupported */
    }
  }

  // ── Sección activa y marcas (sin lecturas de layout) ────────────
  // Antes currentSection() hacía getBoundingClientRect de 4 secciones cada
  // 250 ms, forzando layout en pleno scroll sólo por el HUD. Ahora se deriva
  // del IntersectionObserver que ya observa las secciones.
  const seen = new Set();
  const ratios = new Map();
  const pickActive = () => {
    let best = '';
    let max = 0;
    for (const [name, ratio] of ratios) {
      if (ratio > max) {
        max = ratio;
        best = name;
      }
    }
    return max > 0 ? best : '—';
  };
  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              const name = entry.target.__perfName;
              ratios.set(name, entry.isIntersecting ? entry.intersectionRatio : 0);
              if (!entry.isIntersecting) continue;
              if (!seen.has(name)) {
                seen.add(name);
                mark(`section:${name}`);
              }
            }
            const next = pickActive();
            if (next !== state.section) {
              state.section = next;
              mark(`active:${next}`);
            }
          },
          { threshold: [0, 0.05, 0.15, 0.3, 0.5, 0.75, 1] },
        )
      : null;
  if (io) {
    for (const [name, sel] of SECTIONS) {
      const node = document.querySelector(sel);
      if (!node) continue;
      node.__perfName = name;
      io.observe(node);
    }
  }
  const classObserver = new MutationObserver(() => {
    if (document.body.classList.contains('footer-interactive') && !seen.has('contact')) {
      seen.add('contact');
      mark('section:contact');
    }
  });
  classObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // Contacto/footer se revela por detrás sin cambiar el IO de las secciones.
  const snapshot = () => {
    const sorted = deltas.slice().sort((a, b) => a - b);
    const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] || 0;
    const mean = sorted.reduce((sum, v) => sum + v, 0) / Math.max(1, sorted.length);
    let over33 = 0;
    for (const v of sorted) if (v > 33.4) over33++;
    const heap = performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0;
    return {
      fps: mean > 0 ? 1000 / mean : 0,
      p50: q(0.5),
      p95: q(0.95),
      p99: q(0.99),
      max: sorted[sorted.length - 1] || 0,
      frames: sorted.length,
      over33,
      longTasks: state.longTasks,
      worstLong: state.worstLong,
      heap,
      section: state.shown || state.section || '—',
      elapsed: (performance.now() - state.started) / 1000,
    };
  };

  let lastPaint = 0;
  const paint = (now) => {
    if (now - lastPaint < UPDATE_MS) return;
    lastPaint = now;
    // El footer aparece en su capa fija sin entrar en el IO de secciones.
    const shown = progressState.reveal > 0.01 ? 'contact' : state.section || '—';
    if (shown !== state.shown) {
      state.shown = shown;
      mark(`active:${shown}`);
    }
    const st = snapshot();
    const heap = st.heap ? `${st.heap.toFixed(0)}MB` : '—';
    hud.textContent =
      `PERF  ${st.section}  ${st.elapsed.toFixed(0)}s\n` +
      `fps ${st.fps.toFixed(0)}  p50 ${st.p50.toFixed(1)}  p95 ${st.p95.toFixed(1)}  p99 ${st.p99.toFixed(1)} ms\n` +
      `frames ${st.frames}  >33ms ${st.over33}  max ${st.max.toFixed(1)} ms\n` +
      `longtasks ${st.longTasks}  worst ${st.worstLong.toFixed(0)} ms  heap ${heap}\n` +
      `[R] reset`;
  };

  const loop = (now) => {
    if (!document.hidden) {
      const dt = now - state.last;
      state.last = now;
      if (dt > 0 && dt < 2000) {
        deltas.push(dt);
        if (deltas.length > WINDOW) deltas.shift();
      }
      paint(now);
    } else {
      state.last = now;
    }
    requestAnimationFrame(loop);
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') reset();
  });
  window.__perf = snapshot;

  mark('hud-ready');
  requestAnimationFrame(loop);
};
