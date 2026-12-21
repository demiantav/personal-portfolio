// El header es una barra fija abajo, transparente. Este módulo gobierna dos
// cosas que dependen de lo que hay detrás:
//
//  · TEMA: sobre About/Skills (fondos claros) el logo y los links pasan a
//    negro. Si la barra cae sobre una foto, el nav vuelve al tema oscuro y
//    suma una sombra para no perderse contra la imagen.
//  · VISIBILIDAD: la barra se esconde al scrollear hacia abajo y vuelve al
//    subir, en todos los breakpoints. También se esconde cuando el footer
//    empieza a revelarse, para no chocar con su contenido. Con Lenis el scroll
//    es programático y el `scroll-state` nativo no actualiza la dirección, así
//    que la decisión vive acá.
//
// Hit-test con elementsFromPoint: maneja bien el overlap apilado About → Skills
// sin sumar ScrollTriggers. La decisión se toma una vez por frame.
const LIGHT_SECTIONS = '.main__about-me-section, .main__skills-section';
const MEDIA = 'img, .main__project-trigger';
const DESKTOP = '(width >= 970px)';
const DIRECTION_DELTA = 8; // px de scroll para considerar un cambio de dirección
const HIDE_AFTER = 120; // no escondemos la barra en el hero

export const headerTheme = () => {
  const header = document.querySelector('header');
  const footer = document.querySelector('#contact');
  if (!header) return;

  const root = document.documentElement;
  const desktop = window.matchMedia(DESKTOP);
  const logo = header.querySelector('.header__container > .header__container-logo');
  const nav = header.querySelector('.header__nav-menu');
  const navList = nav?.querySelector('ul');
  // Botón de menú de la barra (no el close del overlay): el primero está en
  // .header__container; el del menú mobile vive dentro de .header__nav-menu.
  const hamb = header.querySelector(':scope > .header__container > .header__hamb');

  let raf = 0;
  let settleTimer = 0;
  let lastY = window.scrollY;
  let direction = 0;
  let hidden = header.classList.contains('header--hidden');
  // El tema no necesita precisión de frame: con 80 ms alcanza y baja el
  // hit-testing (elementsFromPoint) de ~60 veces/s a ~12. La visibilidad
  // (esconder/mostrar) sí sigue corriendo en cada frame.
  let themeAt = 0;
  const THEME_EVERY = 80;
  let lastSurface = null;
  let footerH = 0;
  let docH = 0;

  // Primer elemento detrás de la barra (ignorando todo lo que vive dentro
  // del header, incluido el overlay del menú mobile).
  const behindAt = (x, y) =>
    document.elementsFromPoint(x, y).find((node) => !header.contains(node));

  const isMedia = (el) => !!el?.closest(MEDIA);

  // Cajas de logo/nav/hamb relativas a la barra. El header entero se traslada
  // al esconderse/mostrarse y su layout interno sólo cambia con resize/fuentes:
  // cachearlas evita 3 getBoundingClientRect por muestreo de tema en scroll.
  let logoBox = null;
  let navBox = null;
  let hambBox = null;
  const measureHeader = () => {
    const hb = header.getBoundingClientRect();
    const rel = (node) => {
      if (!node) return null;
      const r = node.getBoundingClientRect();
      return {
        left: r.left - hb.left,
        top: r.top - hb.top,
        width: r.width,
        height: r.height,
      };
    };
    logoBox = rel(logo);
    navBox = rel(navList);
    hambBox = rel(hamb);
  };

  // scrollHeight/offsetHeight fuerzan layout. El alto del documento y del
  // footer cambian con el setup de secciones, los pins y el resize: se miden
  // ahí, no en cada frame.
  const measurePage = () => {
    footerH = footer?.offsetHeight || 0;
    docH = root.scrollHeight;
    measureHeader();
  };
  measurePage();
  if ('ResizeObserver' in window) {
    new ResizeObserver(measurePage).observe(document.body);
  }
  window.addEventListener('resize', measurePage);

  const atFooter = () => {
    if (!footer || window.scrollY <= 0) return false;
    const distance = docH - window.innerHeight - window.scrollY;
    // El footer se empieza a destapar cuando entra en los últimos `footerH`
    // píxeles del documento. Nos adelantamos un poco para no verlo chocar.
    return distance <= footerH + 24;
  };

  const update = () => {
    raf = 0;

    const y = window.scrollY;
    const menuOpen = root.classList.contains('menu-open');
    const focusInHeader = header.contains(document.activeElement);

    // ── Visibilidad ─────────────────────────────────────────────────
    let nextHidden = atFooter();
    // Abrir el menú deja la barra visible y resetea la dirección: al cerrarlo
    // no queremos que se esconda inmediatamente por el último gesto de scroll.
    if (menuOpen) direction = -1;

    if (!menuOpen && !focusInHeader) {
      const delta = y - lastY;
      if (Math.abs(delta) > DIRECTION_DELTA) direction = delta > 0 ? 1 : -1;
      if (y <= HIDE_AFTER) direction = -1;
      if (direction > 0 && y > HIDE_AFTER) nextHidden = true;
    }

    if (nextHidden !== hidden) {
      hidden = nextHidden;
      header.classList.toggle('header--hidden', hidden);
      // Al reaparecer, el tema se resuelve en el primer frame visible.
      if (hidden) themeAt = 0;
    }
    lastY = y;

    // Durante una View Transition el overlay tapa el hit-test y durante el
    // menú mobile el overlay es lo único visible: congelamos el tema.
    if (root.classList.contains('vt-active') || menuOpen) return;
    // Con la barra oculta no hay tema que resolver; al reaparecer se recalcula
    // en el primer frame visible (themeAt quedó viejo).
    if (hidden) return;
    const now = performance.now();
    if (now - themeAt < THEME_EVERY) return;
    themeAt = now;

    // ── Tema de sección ─────────────────────────────────────────────
    const rect = header.getBoundingClientRect();
    const cy = rect.top + rect.height / 2;
    const xs = [rect.left + 48, (rect.left + rect.right) / 2, rect.right - 48];

    let lightEl = null;
    for (const x of xs) {
      lightEl = behindAt(x, cy)?.closest(LIGHT_SECTIONS) ?? null;
      if (lightEl) break;
    }

    // Mientras el humo oscuro de Skills cubre la sala, la sección sigue siendo
    // clara pero lo que se ve detrás de la barra es negro: ahí el nav tiene que
    // ir en blanco con sombra, no negro. La clase la pone skillsSmokeReveal.js.
    const onSkills = !!lightEl?.classList.contains('main__skills-section');
    const darkSkills = onSkills && lightEl.classList.contains('skills-intro-dark');

    const surface = lightEl && !darkSkills
      ? lightEl.classList.contains('main__skills-section')
        ? 'skills'
        : 'about'
      : '';

    header.classList.toggle('header--on-light', !!surface);
    // Escribir el atributo en cada frame invalidaba estilos del header aunque
    // el valor no cambiara (hay reglas [data-surface='about'|'skills']).
    if (surface !== lastSurface) {
      lastSurface = surface;
      if (surface) header.dataset.surface = surface;
      else delete header.dataset.surface;
    }

    // El hamburger sólo existe en mobile/tablet. Sobre coral pasa a negro,
    // salvo que caiga encima de una foto: ahí el coral es el que contrasta.
    // Se evalúa aparte del logo porque pueden estar sobre fondos distintos.
    if (hamb && !desktop.matches && hambBox) {
      const hb = {
        left: rect.left + hambBox.left,
        top: rect.top + hambBox.top,
        width: hambBox.width,
        height: hambBox.height,
      };
      const hcy = hb.top + hb.height / 2;
      const onMedia = [hb.left + 8, hb.left + hb.width / 2, hb.left + hb.width - 8].some((x) =>
        isMedia(behindAt(x, hcy)),
      );
      // Igual que el logo: el cambio de tema espera a que la cortina cubra el
      // borde superior del botón, no su centro.
      const hambSection =
        behindAt(hb.left + hb.width / 2, hb.top + 2)?.closest(LIGHT_SECTIONS) ?? null;
      const hambDark = !!hambSection?.classList.contains('skills-intro-dark');
      header.classList.toggle(
        'header--hamb-on-light',
        !!hambSection && !hambDark && !onMedia,
      );
    } else {
      header.classList.remove('header--hamb-on-light');
    }

    // ── Tema sobre imagen ───────────────────────────────────────────
    // El nav se evalúa en su propia caja: si cualquier link cae sobre una
    // foto, toda la fila pasa a tema oscuro con sombra. El logo se evalúa
    // por separado porque puede estar sobre coral mientras el nav está
    // sobre la foto (galería) o al revés (cards de proyectos).
    if (desktop.matches && navList && navBox) {
      const nrLeft = rect.left + navBox.left;
      const nrTop = rect.top + navBox.top;
      const ny = nrTop + navBox.height / 2;
      const navOnMedia =
        darkSkills ||
        [nrLeft + 8, nrLeft + navBox.width / 2, nrLeft + navBox.width - 8].some((x) =>
          isMedia(behindAt(x, ny)),
        );
      header.classList.toggle('header--on-media', navOnMedia);
    } else {
      header.classList.remove('header--on-media');
    }

    if (logo && logoBox) {
      const lx = rect.left + logoBox.left + logoBox.width / 2;
      const lTop = rect.top + logoBox.top;
      // Sólo una foto real detrás del logo justifica el blanco con sombra.
      // Antes se forzaba en toda la sección Skills y el drop-shadow, recortado
      // por el overflow del contenedor, se veía como una caja oscura sobre coral.
      header.classList.toggle(
        'header--logo-on-media',
        isMedia(behindAt(lx, cy)),
      );
      // El tema del logo se decide por su borde superior, no por el centro del
      // header: así pasa a blanco recién cuando la cortina de Skills lo cubre
      // entero, no cuando ya cubrió la mitad.
      const logoSection =
        behindAt(lx, lTop + 2)?.closest(LIGHT_SECTIONS) ?? null;
      // El pin sigue activo después de que el humo se fue. skills-smoke-faded
      // marca ese tramo para que el logo vuelva a negro sobre la sala coral.
      const smokeVisible =
        !!logoSection?.classList.contains('skills-smoke-active') &&
        !logoSection.classList.contains('skills-smoke-faded');
      const logoDark =
        !!logoSection?.classList.contains('skills-intro-dark') || smokeVisible;
      header.classList.toggle('header--logo-light', !!logoSection && !logoDark);
      // Sobre el humo de Skills el logo sigue blanco para no perderse, pero
      // sin drop-shadow (el recorte del contenedor lo volvía una caja).
      header.classList.toggle('header--logo-on-smoke', onSkills && smokeVisible);
    }
  };

  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };

  // El scrub sigue moviendo las capas después del último evento de scroll
  // (Skills cambia skills-intro-dark, Progress cambia is-revealed). Sin esta
  // segunda medición el tema queda congelado en el frame donde frenó el dedo:
  // al subir desde Progress, el nav podía quedar negro sobre el humo negro.
  const scheduleSettled = () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(schedule, 500);
  };
  const onScroll = () => {
    schedule();
    scheduleSettled();
  };

  schedule();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('scrollend', onScroll, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('vt-done', schedule);
  document.addEventListener('focusin', schedule);
  document.addEventListener('focusout', schedule);
  desktop.addEventListener('change', schedule);
  document.fonts?.ready.then(() => {
    measureHeader();
    schedule();
  });

  // El documento cambia de alto al desbloquear el scroll del preloader y al
  // cargar imágenes/fuentes. Sin esto una medición temprana podía dejar el
  // header escondido en el tope hasta el primer scroll.
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.body);

  // menu-open / vt-active viven en <html>: re-evaluamos cuando cambian.
  new MutationObserver(schedule).observe(root, {
    attributes: true,
    attributeFilter: ['class'],
  });

  // Scrub-driven surfaces: el tema no puede depender sólo de eventos de
  // scroll porque estas clases cambian mientras la escena se asienta.
  const skills = document.querySelector('.main__skills-section');
  const progressTitle = document.querySelector('.progress-title-section');
  const surfaceObserver = new MutationObserver(schedule);
  if (skills) {
    surfaceObserver.observe(skills, { attributes: true, attributeFilter: ['class'] });
  }
  if (progressTitle) {
    surfaceObserver.observe(progressTitle, { attributes: true, attributeFilter: ['class'] });
  }
};
