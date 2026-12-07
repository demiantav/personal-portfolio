# Ajustes — cambios y pendientes

Actualizado: 2026-12-05
Rama de trabajo: `fix/general-adjustments`

## Estado del repo

| Rama / ref | Commit | Estado |
|---|---|---|
| `main` | `22b69ea` | Sin tocar |
| `develop` | `b92be59` | Base actual (`fix: Lote A`) |
| `fix/general-adjustments` | `e2a264b` | develop + ajustes de navbar, Skills y título de Progress |
| tag `wip/lote-a` | `6f6dae1` | Backup histórico del WIP viejo |

El árbol de trabajo está limpio. El documento sigue ajustes puntuales de
interacción, revisados uno por uno en movimiento.

---

## Cambios aplicados

### Header / navbar sobre Skills

- Se eliminó la regla `body.skills-intro-active header` y el `ScrollTrigger` que
  la alimentaba. Durante el pin de Skills la barra ya no queda secuestrada:
  vuelve a esconderse al bajar y a aparecer al subir.
- El tema se decide con `smoke.reveal`: mientras el humo oscuro de la intro
  domina (`skills-intro-dark`, reveal < `0.65`), el nav va blanco con sombra y
  el logo blanco con su punto coral. Cuando el coral cubre la zona del nav, el
  nav vuelve a negro.
- Sobre Skills el logo queda siempre en su estado blanco con punto coral
  (`header--logo-on-media`), porque en la sala queda sobre la foto negra.
- El menú abierto sigue pisando todo (`html.menu-open header`).

### Título de Progress

- **Entrada:**
  - Las líneas laterales dejaron de estar en el scrub de revelado de Skills y
    ahora entran con el mismo trigger que las letras.
  - Crecen desde el texto (`scaleX: 0 → 1`, con origen hacia el centro).
  - Las letras arrancan en `yPercent ±130` para despejar la máscara por
    completo; se eliminaron los filos aleatorios que asomaban antes del trigger.
- **Salida:**
  - Mapeada al pin: `EXIT_FROM = 0.16`, `EXIT_TO = 0.55`, con follower
    suavizado (`EXIT_LERP = 12`). No hay `play()/reverse()`: el estado es
    función del scroll y se revierte solo.
  - Ráfaga inversa de letras a `±130%`, líneas a `scaleX: 0`, sin fade.
  - Los ojos no abren hasta que la salida terminó (`exitP` gatea el bloom).
  - Si el scroll llega a la salida antes de que termine la entrada, la entrada
    se acelera (`timeScale: 5`) y la salida espera. El título nunca aparece de
    golpe.
- Archivos: `src/js/textAnimate.js`, `src/js/processEyes.js`,
  `src/js/skillsProgressReveal.js`, `src/style.css`.

### Cursor / aviso de scroll

- `.progress-title-section` tiene `data-cursor="scroll"`: aro `SCROLL ↓`
  durante el título, con la flecha que se invierte según la dirección.
- En mobile/touch el aviso es el hint `Scroll` (`progress-title__hint`), que se
  apaga al primer gesto.
- No se bloquea el scroll: el scroll sigue siendo el driver de la escena.

### Header, footer y foco (base anterior)

- Fade nativo por dirección de scroll con `container-type: scroll-state` en
  `html` (`container-name: page`) y `@container page scroll-state(...)`.
- `headerTheme.js` mantiene la visibilidad: mobile por dirección, todos al
  empezar el footer, nunca en el hero ni con foco dentro de la barra.
- La ocultación usa `opacity` + `visibility` (no `transform`) para no romper el
  overlay `fixed` del menú mobile.
- Footer: `footer-reveal.js` fuerza el estado final al tocar el fondo y lo
  libera al salir; `progressCards3D.js` escucha `footer-force-reveal` /
  `footer-release-reveal`.
- Contraste sobre imágenes: `header--on-media` (nav blanco + sombra) y
  `header--logo-on-media` (logo blanco + sombra).
- Foco: `tabindex="-1"` en `#main-menu` y `.project-modal`; trap de Tab que
  contempla el contenedor; regla global `:focus-visible` con `currentColor` y
  sin azul nativo.

---

## Pendientes

### Desktop

- **Skills:** composición de la sala, aire debajo del acordeón, recorte de la
  foto y corte duro hacia Progress. Revisar si el título se corta en algún punto
  del scroll.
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

### Mobile

- Bajar el tracking fijo de `.card-title` (`-6px`) o pasarlo a `em`: en mobile
  “Clarify” y “Discovery” se pisan.
- Galería mobile: las imágenes de 280 px dejan mucho aire muerto; evaluar
  full-bleed o secuencia horizontal.
- Skills mobile: `skills-photo` está oculta y queda un hueco inferior grande;
  definir si se muestra recortada o se recompone la sección.
- Revisar los emojis inline del About (tamaño, interlineado y peso visual).
- Safe areas (`env(safe-area-inset-bottom)`) si se usa `viewport-fit=cover`.
- Revisar la altura del menú mobile en pantallas chicas (iPhone SE y similares).
- Revisar el modal de proyecto en mobile: título, descripción y tags pueden
  quedar muy altos; hoy el body scrollea sin affordance clara.

### Contenido y accesibilidad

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

### Reduced motion y resiliencia

- `hero-zoom-transition.js` sigue creando pin/zoom con reduced motion.
- `textAnimate.js` toma la rama reducida pero igual llama a `revealHero()`.
- `progressCards3D.js` sale temprano y deja el fallback de cards superpuestas y
  recortadas.
- Revisar animaciones CSS de scroll (`animation-timeline: view()`) y el
  parpadeo del reloj.
- Sin JS, el preloader queda tapando el sitio: agregar regla `noscript`.

### Performance

- `sunglass-emoji.webp` (508 KB) y `thunder-emoji.webp` (197 KB) se muestran a
  32 px: reemplazar por SVG/emoji nativo o assets de pocos KB.
- `black.jpg` pesa ~919 KB; convertir a AVIF/WebP y evaluar lazy loading.
- Agregar `width`/`height`, `loading="lazy"` y `decoding="async"` en imágenes
  de proyectos y galería.
- Eliminar las fuentes que no se usan (IBM Plex Mono y Amaranth) y precargar
  Baumans con `font-display: swap`.
- El preloader dura ~10 s: acortar y saltear en visitas repetidas
  (`sessionStorage`).

### QA

- 360 / 390 / 430 / 768 / 1024 / 1440 px.
- Chrome + Safari/Firefox (el fade nativo de `scroll-state` es Chrome/Edge).
- Teclado completo, foco visible y cierre con Esc.
- `prefers-reduced-motion`.
- `#contact` directo, `End`, atrás/adelante del navegador.
- Lighthouse + axe.
- Consola limpia.

---

## Verificación

- Los ajustes recientes están pendientes de revisión en movimiento por el
  usuario: navbar en Skills, contraste intro/sala, entrada y salida del título,
  scroll rápido y reversión.
- `npm run build` como cierre.
- Consola: quedan warnings preexistentes de GSAP y `.section-title__about`.

## Cómo probar

```bash
npm run dev
npm run build
```
