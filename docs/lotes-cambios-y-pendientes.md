# Lotes de mejoras — cambios y pendientes

Actualizado: 2026-12-04
Rama de trabajo: `fix/lote-a`

## Estado del repo

| Rama / ref | Commit | Estado |
|---|---|---|
| `main` | `22b69ea` | Sin tocar |
| `develop` | `3d3c9ae` | Sin tocar |
| `fix/lote-a` | `d25d001` | develop + Lote A (+ scroll-state sin commitear) |
| `feature/general-modifications` | — | Eliminada |
| tag `wip/lote-a` | `6f6dae1` | Backup del WIP sobre la base vieja |

El Lote A se portó sobre la base actual de `develop` en la rama `fix/lote-a`
(commit `d25d001`). El único conflicto fue en `src/js/progressCards3D.js`
(develop tiene la versión nueva con hover); se resolvió agregando la lógica del
footer sobre la versión actual.

> Último ajuste: se restauró el fade nativo de `scroll-state`. Los cambios en
> `index.html` y `src/style.css` están sin commitear.

---

## Lote A — hecho

### Header

- Se restauró el fade nativo por dirección de scroll con
  `container-type: scroll-state` en `html` (`container-name: page`) y
  `@container page scroll-state(...)` en el header: se esconde al bajar y vuelve
  al subir. Es una mejora progresiva; el JS sigue cubriendo el resto.
- La visibilidad la gobierna `src/js/headerTheme.js`:
  - mobile: se esconde al scrollear hacia abajo y vuelve al subir;
  - todos: se esconde cuando el footer empieza a revelarse;
  - no se esconde en el hero ni con el foco dentro de la barra.
- La ocultación usa `opacity` + `visibility` (no `transform`) para no romper el
  overlay `fixed` del menú mobile.
- El menú abierto mantiene la barra visible (`html.menu-open header`).

### Footer

- Al llegar de golpe al final (`End`, scrollbar, `#contact`) el footer ya no
  queda vacío.
- `footer-reveal.js` fuerza el estado final al tocar el fondo y lo libera al
  salir de la zona del pie.
- `progressCards3D.js` escucha `footer-force-reveal` / `footer-release-reveal`
  para cerrar el ojo/aro a mano cuando la sección de progress quedó fuera de
  pantalla.
- Al subir se resetean grupos, máscaras y estado del aro.

### Contraste sobre imágenes

- `header--on-media`: si el nav cae sobre una foto, vuelve a texto blanco con
  sombra y la bubble activa vuelve a coral.
- `header--logo-on-media`: el logo se mantiene blanco con sombra sobre fotos.
- En mobile el logo ahora es negro sobre secciones claras (coral) y blanco
  sobre fondo oscuro/foto.

### Foco

- `tabindex="-1"` en `#main-menu` y en `.project-modal`.
- Al abrir modal/menú el foco va al contenedor, no al botón de cerrar.
- El trap de Tab contempla el foco en el contenedor.
- Regla global `:focus-visible` con `outline: 2px solid currentColor` y
  `outline-offset: 4px`; se eliminó el azul nativo del navegador.

### Archivos tocados

- `index.html`
- `src/style.css`
- `src/js/headerTheme.js`
- `src/js/footer-reveal.js`
- `src/js/menuAnimation.js`
- `src/js/projectDialog.js`
- `src/js/progressCards3D.js`

### Verificación

- Desktop 1440×900: header visible en el tope, nav legible sobre la galería,
  modal sin anillo azul, footer directo completo y header oculto.
- Mobile 390×844: header se oculta al bajar y vuelve al subir, logo negro sobre
  coral, menú sin azul nativo, footer directo sin colisiones.
- Reduced motion: header visible en el tope, footer completo y header oculto al
  final.
- `npm run build` pasa.
- Consola: solo warnings preexistentes de GSAP y `.section-title__about`.

---

## Lotes pendientes

Orden sugerido: **B (desktop) → C (mobile) → D (contenido/a11y) → E (reduced
motion) → F (performance) → QA final**.

### Lote B — Desktop polish

- **Skills:** composición de la sala, aire debajo del acordeón, recorte de la
  foto y corte duro hacia progress. Revisar si el título queda cortado en algún
  punto de scroll.
- **Galería:** ritmo y tamaños; hoy una imagen grande y bastante coral vacío.
  Definir si es intencional o si conviene otra composición.
- **About:** retrato, tamaño del texto, emojis inline y relación entre “HELLO!”,
  el párrafo y la galería.
- **Progress:** cuánto se lee cada card, el paso por los dorsos y el finale de
  solo-ojos; ajustar pacing además de CSS.
- **Footer:** alineación entre “Nav menu”, links, back-to-top y CTA; hoy hay
  bastante aire y el CTA pesa mucho.
- **Tipografía:** tracking negativo fijo (`-8px`, `-6px`, `-5px`), uso de
  Baumans en párrafos y jerarquía entre títulos y cuerpo.
- **Header:** scrollspy del nav; hoy “About me” queda activo al scrollear todo
  el sitio.
- **Hero:** balance del titular, subtítulo y aire superior.

### Lote C — Mobile polish

- Bajar el tracking fijo de `.card-title` (`-6px`) o pasarlo a `em`: en mobile
  “Clarify” y “Discovery” se pisan.
- Galería mobile: las imágenes de 280px dejan mucho aire muerto; evaluar
  full-bleed o secuencia horizontal.
- Skills mobile: `skills-photo` está oculta y queda un hueco inferior grande;
  definir si se muestra recortada o se recompone la sección.
- Revisar los emojis inline del About (tamaño, interlineado y peso visual).
- Safe areas (`env(safe-area-inset-bottom)`) si se usa `viewport-fit=cover`.
- Revisar altura del menú mobile en pantallas chicas (iPhone SE y similares).
- Revisar el modal de proyecto en mobile: título, descripción y tags pueden
  quedar muy altos; hoy el body scrollea sin affordance clara.

### Lote D — Contenido y accesibilidad

- Quitar los placeholders `(Completar con el detalle del proyecto.)` de
  `src/data/projects.js`.
- Corregir “Accesibility” → “Accessibility”.
- Corregir “@ 2026” → “© 2026”.
- Agregar un `<h1>` real (hoy el título principal es `<h2>`) y ordenar la
  jerarquía de headings.
- Revisar landmarks (`header`/`footer` dentro de `main`), `inert` del fondo
  cuando el menú mobile está abierto y `alt` descriptivos.
- Limpiar warnings: `.section-title__about` no existe y hay dos
  `GSAP target not found`.

### Lote E — Reduced motion y resiliencia

- `hero-zoom-transition.js` sigue creando pin/zoom con reduced motion.
- `textAnimate.js` toma la rama reducida pero igual llama a `revealHero()`.
- `progressCards3D.js` sale temprano y deja el fallback de cards superpuestas y
  recortadas.
- Revisar animaciones CSS de scroll (`animation-timeline: view()`) y el
  parpadeo del reloj.
- Sin JS, el preloader queda tapando el sitio: agregar regla `noscript`.

### Lote F — Performance

- `sunglass-emoji.webp` (508 KB) y `thunder-emoji.webp` (197 KB) se muestran a
  32px: reemplazar por SVG/emoji nativo o assets de pocos KB.
- `black.jpg` pesa ~919 KB; convertir a AVIF/WebP y evaluar lazy loading.
- Agregar `width`/`height`, `loading="lazy"` y `decoding="async"` en imágenes
  de proyectos y galería.
- Eliminar las fuentes que no se usan (IBM Plex Mono y Amaranth) y precargar
  Baumans con `font-display: swap`.
- El preloader dura ~10 s: acortar y saltear en visitas repetidas
  (`sessionStorage`).

### QA final

- 360 / 390 / 430 / 768 / 1024 / 1440 px.
- Chrome + Safari/Firefox (el fade nativo de `scroll-state` es Chrome/Edge).
- Teclado completo, foco visible y cierre con Esc.
- `prefers-reduced-motion`.
- `#contact` directo, `End`, atrás/adelante del navegador.
- Lighthouse + axe.
- Consola limpia.

---

## Cómo probar

```bash
npm run dev
npm run build
```

El dev server de la última verificación quedó en `http://localhost:5173/`.
