# Auditoría creativa y técnica del portfolio

**Autor del análisis:** revisión externa con criterio de agencia creativa / jurado Awwwards
**Fecha:** 5 de diciembre de 2026
**Alcance:** repositorio local (`index.html`, `src/style.css`, `src/js/*`, `src/data/projects.js`), capturas en `.impeccable/`, documentación en `docs/` y sitio en producción (`https://www.demiantavolaro.com/`).
**Estado del repo al momento de la revisión:** rama con cambios sin commitear en `index.html` y `docs/lotes-cambios-y-pendientes.md`; imágenes nuevas en stage. Producción está desactualizada respecto del código local.

---

## Veredicto en una línea

Tienes una de las direcciones de arte más personales y coherentes que se ven en portfolios junior/early-career. El problema no es el talento: es que hoy el sitio comunica **“obra de arte”** antes que **“puedo resolver tu problema”**. Eso te hace memorable, pero te frena para postular.

---

## Cómo se siente

Se siente como **un cine en penumbra con ojos que te miran**. Coral sangre, humo, un hilo que cae, cartas que se dan vuelta como tarot, un cursor que respira. Es seductor, confiado y un poco inquietante. Tiene *punto de vista*: no es una plantilla de Framer con gradientes.

Pero también se siente **más instalación que portfolio**. Después de 8–10 segundos de preloader, el visitante no sabe todavía qué haces, para quién, ni qué quieres que haga. La atmósfera te gana; la información te pierde. Esa es la tensión central del sitio.

Tres adjetivos: **cinematográfico, ritual, autorreferencial.**

---

## Scorecard (simulación de jurado, no es una nota objetiva)

| Criterio | Nota | Lectura |
|---|---:|---|
| **Design** | 8.0 | Dirección de arte fuerte y consistente. La tipografía y el coral plano empiezan a saturar. |
| **Creativity** | 9.0 | El lenguaje ojo/hilo/humo/cartas es propio. Muy por encima de la media. |
| **Usability** | 6.0 | Preloader largo, nav abajo, CTA escondido, trabajo real poco accesible. |
| **Content** | 5.0 | 3 proyectos, uno es el propio sitio. Sin outcomes, sin contexto de cliente. |
| **Development** | 8.5 | GSAP, SplitText, Lenis, View Transitions, WebGL, cursor con física. Nivel alto. |
| **Total** | **7.3** | **Honorable Mention hoy. SOTD a un sprint quirúrgico de distancia.** |

### Comentarios de jurado simulados

- **Diseño:** “Hay autoría, pero el campo coral es tan dominante que compite con el contenido. Necesita jerarquía y aire.”
- **Creatividad:** “El motivo del ojo y el hilo son memorables. El concepto es más fuerte que el contenido que lo habita.”
- **Usabilidad:** “Esperé demasiado. Luego no encontré el trabajo ni un CTA rápido.”
- **Contenido:** “Tres proyectos, y el primero es el sitio. No sé qué construyó, con quién ni qué resultado tuvo.”
- **Desarrollo:** “Impresionante. Pero rendimiento, reduced-motion y robustez sin JS todavía no están a nivel premio.”

---

## Identidad creativa: lo que ya es marca

Esto es lo más valioso que tienes y hay que protegerlo:

- **Paleta:** `#F3505F` coral + `#FF0642` señal + negro `#080707`. No es “un rojo”: es tu rojo.
- **Tipografía:** Baumans con tracking negativo agresivo. Tiene carácter, se reconoce a un metro de distancia.
- **Logo “demi.”** con el punto rojo que funciona como pupila. Ese detalle debería ser el centro de un sistema, no un accidente.
- **El ojo** aparece en el subtítulo del hero, en los card backs, en la sección de proceso, en el favicon. Ya es un símbolo; todavía no es un *sistema*.
- **El hilo del preloader** que cae y se corta es una metáfora de entrada muy buena. Es tu “intro de película”.
- **El humo WebGL** comparte lenguaje entre hero y finale. Eso es criterio de dirección, no solo de código.

### Dónde se rompe la identidad

1. **El posicionamiento no es uno.** El `<title>` dice “Frontend Developer & Designer”, el hero dice “Creative Developer”, el footer en producción dice “Frontend Developer”, el schema dice “Frontend Developer & Designer”. Elegir uno y que aparezca en todos lados. Recomendación: **“Creative Frontend Developer”**.
2. **Baumans está en todo, incluso en párrafos.** Para display es genial; para lectura de 3 párrafos cansa. Falta una tipografía de texto (grotesk neutra) que deje respirar la display.
3. **El coral es un muro.** About es una gran superficie plana; después de 3 pantallas el ojo se satura. El token `--secondary-color: #FFDBB7` (peach) ya existe y casi no se usa: es la válvula de escape.
4. **La fotografía B&N es lo más personal y está decorativa.** Ponerla al servicio de una idea: “mirada / composición / luz”, con captions y una composición editorial. Hoy son tres imágenes entre dos bloques de texto.
5. **La sección Skills es una lista de 39 tags.** Un jurado lee eso como “sé un poco de todo”, no como “soy muy bueno en esto”. Convertirla en 3 pilares con evidencia.

### Sistema de identidad sugerido

| Elemento | Hoy | Debería ser |
|---|---|---|
| Posicionamiento | “Frontend Developer & Designer” / “Creative Developer” | Un solo claim, repetido en title, hero, meta, LinkedIn, CV |
| Tipografía | Baumans para todo | Baumans display + grotesk de texto |
| Color | Coral + negro | Coral + negro + peach como acento funcional |
| Símbolo | Ojo en varias piezas | Ojo como sistema: logo, loader, cursor, section marker, hover, 404, favicon |
| Tono | Atmosférico | Atmosférico + concreto (qué haces, para quién, con qué resultado) |

---

## Motion: excelencia técnica, exceso narrativo

### Lo que está a nivel premio

- SplitText con máscaras por carácter y por palabra, bien usado.
- `--bounce` como easing de marca, consistente.
- Lenis + ScrollTrigger con refresh diferido y guards de fling. Eso es oficio.
- View Transitions para el morph de la card al modal.
- Cursor con resorte sub-amortiguado, snap al nav y estados (link, project, lens, scroll). Muy por encima de lo habitual.
- `scroll-state` en CSS para el header, con fallback en JS.
- El ojo del subtítulo que se despierta, mira y vuelve al texto. Es la firma del sitio.

### Lo que hoy juega en contra

- **Duración:** `COUNT_DURATION = 3.9` + entrada + salida da ≈8–10 s de preloader. Es el mayor asesino de conversión y de Lighthouse. Un reclutador no te da ese tiempo.
- **Repetición:** la “ráfaga caótica de letras” se usa en varios títulos. Cuando todos los títulos hacen el mismo truco, ninguno es especial. Hace falta un momento único por sección y silencio alrededor.
- **Densidad:** humo + esporas + ojos + fog + cartas 3D + cursor + View Transitions conviven. Cada uno es bueno; juntos fatigan. Falta ritmo: **fuerte → silencio → fuerte**.
- **Mobile:** el tracking fijo `-6px` hace que “Clarify” y “Discovery” se pisen; la galería de 280 px deja aire muerto; Skills mobile oculta la foto y deja un hueco. Está documentado en `docs/lotes-cambios-y-pendientes.md`, pero sigue pendiente.
- **Reduced motion:** hay ramas incompletas (hero zoom, `revealHero`, cards 3D). Para premios y accesibilidad es obligatorio terminarlas.
- **Cursor:** dejaste el cursor nativo visible a propósito. En desktop puede leerse como “no terminado” o como ruido. Ocultarlo solo en desktop con hover fino, con fallback inmediato.

### Sistema de motion propuesto

| Capa | Duración | Uso |
|---|---|---|
| Micro | 120–200 ms | hover, focus, chips, links |
| UI | 300–500 ms | menú, modal, acordeón |
| Narrativa | 800–1400 ms | entrada de sección, hero, preloader |
| Silencio | — | al menos una pantalla sin animación de entrada |

Regla: **un solo “wow” por viewport**. Lo demás acompaña.

### Recortes concretos

1. Unificar la entrada de títulos de sección en 2 variantes como máximo, no una por sección.
2. Eliminar uno de los sistemas de humo/esporas/fog que convivan en el mismo viewport.
3. Pausar canvases fuera de viewport y limitar DPR a 1.5 en mobile.
4. Reducir partículas un 30–40% en mobile.
5. Agregar un “beat” sin animación entre Skills y Progress para que el finale respire.

---

## Contenido y conversión: la verdad incómoda

Hoy el sitio pasa el test de “qué buen developer”, pero no el de “a quién contrato”.

- **Solo 3 proyectos y el primero es el propio portfolio.** Eso es autorreferencial. O sacarlo, o convertirlo en un “Making of” técnico (que para el Dev Award suma, pero no como caso de cliente).
- **Los proyectos no tienen resultado.** “Ayudé a merchandisers” no es un outcome. Falta: contexto, rol, restricción, qué hiciste, qué cambió, métrica o evidencia.
- **No hay CTA arriba del fold.** El “Get in touch” aparece recién al final, después de un viaje de 8 pantallas. Un header con “Let’s talk” persistente y un “View work” en el hero cambian la tasa de contacto.
- **El email es Gmail.** Hay dominio: usar `hello@demiantavolaro.com`. Subir un CV PDF descargable y un link a LinkedIn/GitHub con repos pinneados.
- **No hay prueba social:** clientes, testimonios, logos, empresas, educación, idiomas. “5+ years” sin contexto no es prueba.
- **El About es genérico y con emojis.** “I love when things look good” lo dice todo el mundo. Contar una historia concreta: de dónde venís, qué te obsesiona, cómo trabajás, qué no hacés.
- **El nav abajo es una decisión valiente pero costosa.** En mobile se esconde, en desktop compite con el contenido y el scrollspy está roto (About queda activo siempre). Si se mantiene, que sea obvio y que nunca tape un CTA.

### Estructura de caso de estudio recomendada

Cada proyecto debería responder, en este orden:

1. **Contexto:** qué era, para quién, en qué mercado.
2. **Rol:** qué hiciste vos y qué hizo el equipo.
3. **Restricción:** tiempo, tecnología, legado, accesibilidad, performance.
4. **Intervención:** la decisión de diseño/desarrollo clave, con 1–2 imágenes de proceso.
5. **Resultado:** métrica, aprendizaje o evidencia cualitativa.
6. **Stack y créditos:** tecnologías, duración, links.

Con 3 casos así el portfolio pesa más que con 10 cards sin historia.

---

## Técnico, performance y robustez

- **Producción está atrasada respecto al repo.** El sitio en vivo dice “Frontend Developer”, tiene el copy viejo y no tiene el preloader/nuevo Skills/modal que sí están en local. **Esto es el blocker #1: el jurado está viendo otra web.**
- **Preloader:** además de UX, castiga LCP. Lighthouse va a mostrar un LCP altísimo. Bajarlo a ≤3 s, saltearlo en visitas repetidas (`sessionStorage`) y agregar “Skip intro”.
- **Assets:** `sunglass-emoji.webp` pesa 500 KB y se muestra a 32 px; `thunder-emoji.webp` 196 KB; `black.webp` 220 KB. Pasarlos a SVG/AVIF. Es la mejora de performance más barata.
- **Fuentes:** Baumans se carga desde Google Fonts con el truco `media="print"`. Self-host, subset y `preload`; `font-display: swap`.
- **Canvas:** limitar DPR (hoy hasta 2), pausar canvases fuera de viewport, bajar partículas en mobile. Humo + fog + esporas + ojos pueden costar caro en un Android medio.
- **A11y:** `header` y `footer` están dentro de `main` (landmarks incorrectos); el modal es un `div role="dialog"` en vez de `<dialog>`; falta `noscript` (sin JS el preloader tapa todo); revisar foco, contraste y `forced-colors`. El detalle de que el cursor no oculte el nativo es bueno; el resto del foco está bien encaminado.
- **Cross-browser:** View Transitions no está en Safari/Firefox; `scroll-state` es Chromium. Hay fallbacks, pero hay que probarlos en Safari real, no solo en Chrome.
- **SEO:** el schema, canonical, sitemap y OG están bien. Corregir la jerarquía de headings (ya hay `h1` en local, verificar que sea el único) y el “©”.

### Checklist técnico mínimo antes de postular

- [ ] Producción igual al repo local.
- [ ] Preloader ≤3 s con skip y sessionStorage.
- [ ] Lighthouse mobile ≥90 en Performance, Accessibility y Best Practices.
- [ ] LCP <2.5 s / INP <200 ms / CLS <0.1.
- [ ] `noscript` funcional.
- [ ] Reduced motion completo en hero, cards y preloader.
- [ ] Safari + Firefox + Chrome probados.
- [ ] Teclado completo, foco visible, Esc cierra modal/menú.
- [ ] 360 / 390 / 430 / 768 / 1024 / 1440 px.
- [ ] Consola limpia de warnings de GSAP.

---

## ¿Ya puedo postular?

### A Awwwards / CSSDA / FWA

**Sí, se puede postular hoy. Realistamente: Honorable Mention.** El diseño y la creatividad dan para eso. Para SOTD o Developer Award falta:

1. Que producción sea el sitio nuevo.
2. Casos de estudio con contenido real.
3. Usabilidad y performance a nivel premio.
4. Reduced motion y robustez sin JS.
5. Un “making of” que muestre el criterio técnico (eso a los jurados de Dev les encanta).

**Consejo:** no quemar la nominación ahora. Primero postular a galerías curadas (Godly, Httpster, Land-book, CSSDA) para construir prueba social y tráfico; después Awwwards con la versión pulida.

### A trabajos / estudios

**Sí, ya hay material para aplicar a roles de creative frontend.** El sitio demuestra craft técnico y sensibilidad. Pero:

- Para **estudios creativos** (Active Theory, Resn, Locomotive, Hello Monday, Build in Amsterdam, Monks, Jam3, North Kingdom): este sitio es una carta de presentación fuerte. Hacen falta 2 casos reales con créditos y un “making of”.
- Para **producto/empresa** (React, TypeScript, testing): el sitio no prueba eso. Armar un CV separado y mostrar repos, tests y decisiones de arquitectura. No mandar solo el link al portfolio.
- Para **freelance**: falta claridad de servicios, disponibilidad, precios/paquetes y prueba social.

### El test de 8 segundos

Después del preloader, ¿puedo responder quién sos, qué hacés, cuál es tu mejor trabajo y cómo te contacto?

Hoy: nombre pequeño, “Creative Developer”, “5+ years”, “Available”, y nada de trabajo above the fold. Hay que corregir eso.

---

## Plan de 30 días (priorizado)

### P0 — Antes de postular (semana 1)

1. **Deployar el build actual** y verificar paridad repo → producción.
2. **Preloader ≤3 s**, skip y sessionStorage.
3. **Arreglar los pendientes documentados:** scrollspy, tracking mobile, reduced motion, `noscript`, emojis, `black.webp`, “©”, landmarks.
4. **CTA persistente** en header + “View work” en hero + `hello@` + CV.
5. **Lighthouse mobile ≥90**, LCP <2.5 s, INP <200 ms.

### P1 — Nivel premio (semanas 2–3)

6. **Reescribir los 3 proyectos** con estructura: contexto → rol → restricción → intervención → resultado → stack. 2–3 imágenes por proyecto (proceso, final, mobile).
7. **Sacar el portfolio como proyecto #1** o convertirlo en “Making of” técnico.
8. **About con historia y prueba:** retrato, 3 proof points, fotografía con propósito.
9. **Skills en 3 pilares** con evidencia, no 39 tags.
10. **Ritmo de motion:** un wow por sección, eliminar ráfagas repetidas, agregar silencio.
11. **Mobile art direction:** galería full-bleed o secuencia horizontal, Skills recompuesto, modal con affordance de scroll.
12. **Tipografía:** Baumans solo display; grotesk para body; tracking en `em`.

### P2 — Diferenciación (semana 4)

13. **Sistematizar el ojo:** logo, loader, cursor, marcadores de sección, hover de proyectos, 404, favicon. Que sea una firma reconocible.
14. **Una pieza interactiva con contenido**, no decorativa (el ojo que sigue, un visualizador de “señal”, un experimento del lab).
15. **Sección Lab / experiments** y **testimonios/clientes** si existen.
16. **QA completo:** 360/390/430/768/1024/1440, Safari/Firefox, teclado, reduced motion, `#contact` directo, `End`, atrás/adelante.
17. **Postular:** primero galerías, después Awwwards; y aplicar a 10 estudios con un mail corto + link + caso.

---

## Lo que haría que este portfolio sea inolvidable

No es más animación. Es **menos decoración y más autoría**. Hoy el sitio dice “mirá lo que sé hacer con GSAP”. El siguiente nivel dice “mirá cómo pienso”. El ojo, el hilo, el humo y el coral ya son un mundo; falta que ese mundo cuente quién sos y qué problema resolvés.

**La frase que debería quedar en la cabeza del jurado:** *“Este pibe no hizo una web: hizo una forma de mirar.”* Hoy la insinúa. Con los ajustes de contenido, ritmo y performance, la sostiene.

---

## Próximo paso sugerido

Bajar este documento a un plan de ejecución archivo por archivo:

- `index.html`: CTA, copy, orden de secciones, metadatos, `noscript`.
- `src/style.css`: tipografía, color, tracking, mobile, galería, Skills, footer.
- `src/js/textAnimate.js`: preloader, ritmo de entradas, reduced motion.
- `src/data/projects.js`: casos de estudio y narrativa.
- `src/js/*`: performance de canvases, cursor, modal, reduced motion.

Orden recomendado: **P0 completo → deploy → medir → P1 de contenido → motion pass → QA → postular.**
