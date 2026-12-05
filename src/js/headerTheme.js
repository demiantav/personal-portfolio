// El header es una barra fija abajo, transparente. Este módulo gobierna dos
// cosas que dependen de lo que hay detrás:
//
//  · TEMA: sobre About/Skills (fondos claros) el logo y los links pasan a
//    negro. Si la barra cae sobre una foto, el nav vuelve al tema oscuro y
//    suma una sombra para no perderse contra la imagen.
//  · VISIBILIDAD: en mobile la barra se esconde al scrollear hacia abajo y
//    vuelve al subir (así no tapa el texto). En todos los breakpoints se
//    esconde cuando el footer empieza a revelarse, para no chocar con su
//    contenido.
//
// Hit-test con elementsFromPoint: maneja bien el overlap apilado About → Skills
// sin sumar ScrollTriggers. La decisión se toma una vez por frame.
const LIGHT_SECTIONS = '.main__about-me-section, .main__skills-section';
const MEDIA = 'img, .main__project-trigger';
const MOBILE = '(width < 970px)';
const DESKTOP = '(width >= 970px)';
const DIRECTION_DELTA = 8; // px de scroll para considerar un cambio de dirección
const HIDE_AFTER = 120; // no escondemos la barra en el hero

export const headerTheme = () => {
  const header = document.querySelector('header');
  const footer = document.querySelector('#contact');
  if (!header) return;

  const root = document.documentElement;
  const mobile = window.matchMedia(MOBILE);
  const desktop = window.matchMedia(DESKTOP);
  const logo = header.querySelector('.header__container > .header__container-logo');
  const nav = header.querySelector('.header__nav-menu');
  const navList = nav?.querySelector('ul');

  let raf = 0;
  let settleTimer = 0;
  let lastY = window.scrollY;
  let direction = 0;
  let hidden = header.classList.contains('header--hidden');

  // Primer elemento detrás de la barra (ignorando todo lo que vive dentro
  // del header, incluido el overlay del menú mobile).
  const behindAt = (x, y) =>
    document.elementsFromPoint(x, y).find((node) => !header.contains(node));

  const isMedia = (el) => !!el?.closest(MEDIA);

  const atFooter = () => {
    if (!footer || window.scrollY <= 0) return false;
    const distance = root.scrollHeight - window.innerHeight - window.scrollY;
    // El footer se empieza a destapar cuando entra en los últimos `footerH`
    // píxeles del documento. Nos adelantamos un poco para no verlo chocar.
    return distance <= footer.offsetHeight + 24;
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

    if (!menuOpen && !focusInHeader && mobile.matches) {
      const delta = y - lastY;
      if (Math.abs(delta) > DIRECTION_DELTA) direction = delta > 0 ? 1 : -1;
      if (y <= HIDE_AFTER) direction = -1;
      if (direction > 0 && y > HIDE_AFTER) nextHidden = true;
    }

    if (nextHidden !== hidden) {
      hidden = nextHidden;
      header.classList.toggle('header--hidden', hidden);
    }
    lastY = y;

    // Durante una View Transition el overlay tapa el hit-test y durante el
    // menú mobile el overlay es lo único visible: congelamos el tema.
    if (root.classList.contains('vt-active') || menuOpen) return;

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
    if (surface) header.dataset.surface = surface;
    else delete header.dataset.surface;

    // ── Tema sobre imagen ───────────────────────────────────────────
    // El nav se evalúa en su propia caja: si cualquier link cae sobre una
    // foto, toda la fila pasa a tema oscuro con sombra. El logo se evalúa
    // por separado porque puede estar sobre coral mientras el nav está
    // sobre la foto (galería) o al revés (cards de proyectos).
    if (desktop.matches && navList) {
      const nr = navList.getBoundingClientRect();
      const ny = nr.top + nr.height / 2;
      const navOnMedia =
        darkSkills ||
        [nr.left + 8, nr.left + nr.width / 2, nr.right - 8].some((x) =>
          isMedia(behindAt(x, ny)),
        );
      header.classList.toggle('header--on-media', navOnMedia);
    } else {
      header.classList.remove('header--on-media');
    }

    if (logo) {
      const lr = logo.getBoundingClientRect();
      // En Skills el logo queda sobre el humo negro o sobre la foto negra de la
      // sala: se mantiene siempre en su estado blanco con el punto coral, incluso
      // cuando el nav ya pasó a negro sobre el coral.
      header.classList.toggle(
        'header--logo-on-media',
        onSkills || isMedia(behindAt(lr.left + lr.width / 2, cy)),
      );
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
  mobile.addEventListener('change', schedule);
  desktop.addEventListener('change', schedule);
  document.fonts?.ready.then(schedule);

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
