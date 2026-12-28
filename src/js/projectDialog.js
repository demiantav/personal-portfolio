import gsap from 'gsap';
import SplitText from 'gsap/SplitText';
import { projects } from '../data/projects.js';
import { startSmoothScroll, stopSmoothScroll } from './smoothScroll.js';

gsap.registerPlugin(SplitText);

// Modal de proyecto. Overlay custom (no <dialog>) para quedar por debajo del
// cursor custom (z 100000). Apertura/cierre con View Transitions (morph de la
// imagen) + reveal enmascarado por elemento (GSAP) coordinado con la VT. El
// párrafo se divide en palabras y cada una emerge de su propia máscara.
// Fallback sin VT y reduced-motion. El botón atrás cierra (history).
const REDUCE = '(prefers-reduced-motion: reduce)';

export const initProjectDialog = () => {
  const modal = document.querySelector('.project-modal');
  if (!modal) return;
  if (!modal.hasAttribute('tabindex')) modal.setAttribute('tabindex', '-1');

  const panel = modal.querySelector('.project-modal__panel');
  const media = modal.querySelector('.project-modal__media');
  const factsMask = modal.querySelector('.project-modal__mask--facts');
  const facts = modal.querySelector('.project-modal__facts');
  const factRole = modal.querySelector('[data-fact="role"]');
  const factYear = modal.querySelector('[data-fact="year"]');
  const factStatus = modal.querySelector('[data-fact="status"]');
  const factStack = modal.querySelector('[data-fact="stack"]');
  const linksMask = modal.querySelector('.project-modal__mask--links');
  const linksWrap = modal.querySelector('.project-modal__links');
  const img = modal.querySelector('.project-modal__img');
  const indexCurrent = modal.querySelector('.project-modal__index-current');
  const indexTotal = modal.querySelector('.project-modal__index-total');
  const title = modal.querySelector('.project-modal__title');
  const year = modal.querySelector('.project-modal__year');
  const role = modal.querySelector('.project-modal__role');
  const sep = modal.querySelector('.project-modal__sep');
  const divider = modal.querySelector('.project-modal__divider');
  const tags = modal.querySelector('.project-modal__tags');
  const desc = modal.querySelector('.project-modal__desc');
  const link = modal.querySelector('.project-modal__link');
  const linkMask = link.closest('.project-modal__mask');
  const closeBtn = modal.querySelector('.project-modal__close');
  const meta = modal.querySelector('.project-modal__meta');
  const metaMask = meta.closest('.project-modal__mask');
  const main = document.querySelector('main');
  const triggers = document.querySelectorAll('[data-project]');

  const reduceMotion = window.matchMedia(REDUCE);
  const supportsVT = typeof document.startViewTransition === 'function';

  let isOpen = false;
  let sourceButton = null;
  let sourceImg = null;
  let descSplit = null;
  let descWords = [];

  // Elementos con máscara a animar (se consultan frescos: los chips, links y
  // las palabras del párrafo se recrean en cada render). El divisor va aparte.
  const chipInners = () => Array.from(tags.querySelectorAll('.project-modal__tag'));
  const linksInners = () => Array.from(linksWrap.querySelectorAll('.project-modal__link'));
  const factInners = () => Array.from(facts.querySelectorAll('.project-modal__fact'));
  const textInners = () => [
    ...(metaMask.hidden ? [] : [meta]),
    title,
    ...(factsMask.hidden ? [] : factInners()),
    ...(linksMask.hidden ? [] : linksInners()),
    ...(link.hidden ? [] : [link]),
  ];
  const allInners = () => [...textInners(), ...descWords, ...chipInners()];

  // Reveal de cada captura al entrar en el scroller activo (riel en desktop,
  // panel en mobile). La portada queda afuera: llega desde la View Transition.
  let shotObserver = null;
  const clearShotReveal = () => {
    shotObserver?.disconnect();
    shotObserver = null;
  };
  const setupShotReveal = () => {
    clearShotReveal();
    const shots = Array.from(media.querySelectorAll('.project-modal__shot.is-pending'));
    if (shots.length === 0 || reduceMotion.matches || !('IntersectionObserver' in window)) {
      shots.forEach((el) => el.classList.remove('is-pending'));
      return;
    }
    const isMobile = window.matchMedia('(max-width: 860px)').matches;
    shotObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          shotObserver?.unobserve(entry.target);
          entry.target.classList.remove('is-pending');
        });
      },
      {
        root: isMobile ? panel : media,
        // Dispara apenas la pieza asoma (1 %), con un margen chico: la
        // animación arranca antes de que quede a la vista y no se percibe salto.
        rootMargin: '0px 0px -4% 0px',
        threshold: 0.01,
      },
    );
    shots.forEach((el) => shotObserver.observe(el));
  };

  const render = (project, mediaSrc, mediaAlt) => {
    clearShotReveal();
    // Revertir el split anterior antes de reescribir el texto del párrafo.
    if (descSplit) {
      descSplit.revert();
      descSplit = null;
      descWords = [];
    }
    const idx = projects.findIndex((p) => p.id === project.id) + 1;
    indexCurrent.textContent = String(Math.max(1, idx)).padStart(2, '0');
    indexTotal.textContent = String(projects.length).padStart(2, '0');
    title.textContent = project.title;
    year.textContent = project.year || '';
    role.textContent = project.role || '';
    sep.hidden = !(project.year && project.role);
    desc.textContent = project.summary || project.description || '';
    descSplit = SplitText.create(desc, { type: 'words', mask: 'words', aria: 'none' });
    descWords = descSplit.words;

    // Caso ampliado (proyectos con `media`) vs. modal simple.
    const isCase = Array.isArray(project.media) && project.media.length > 0;
    modal.classList.toggle('project-modal--case', isCase);
    panel.classList.toggle('project-modal__panel--case', isCase);
    media.classList.toggle('project-modal__media--rail', isCase);
    metaMask.hidden = isCase;
    factsMask.hidden = !isCase;
    tags.hidden = isCase;

    // Limpiar las capturas generadas del caso anterior.
    media.querySelectorAll('.project-modal__shot').forEach((el) => el.remove());

    if (isCase) {
      const [cover, ...shots] = project.media;
      img.src = cover.src || '';
      img.alt = cover.alt || project.title;
      if (cover.width && cover.height) {
        img.width = cover.width;
        img.height = cover.height;
        // Fija la proporción del box a la de la imagen: el morph de la View
        // Transition es un escalado puro, sin recorte ni deformación.
        img.style.aspectRatio = `${cover.width} / ${cover.height}`;
      }
      shots.forEach((shot) => {
        const fig = document.createElement('figure');
        const variant = ['half', 'wide', 'narrow'].includes(shot.span) ? shot.span : 'full';
        fig.className = `project-modal__shot project-modal__shot--${variant}`;
        // Estado inicial oculto solo si hay JS y motion permitido; el observer
        // lo libera al entrar en viewport dentro del scroller.
        if (!reduceMotion.matches) fig.classList.add('is-pending');
        const shotImg = document.createElement('img');
        shotImg.src = shot.src || '';
        shotImg.alt = shot.alt || '';
        if (shot.width && shot.height) {
          shotImg.width = shot.width;
          shotImg.height = shot.height;
        }
        // Todo el riel pesa poco (~220 kB): carga y decodificación eager para
        // que el reveal nunca agarre una imagen a medio decodificar.
        shotImg.loading = 'eager';
        shotImg.decoding = 'async';
        fig.append(shotImg);
        media.append(fig);
      });
      // El riel es una región scrolleable: enfocable por teclado.
      media.setAttribute('tabindex', '0');
      media.setAttribute('aria-label', 'Project images — scroll to explore');
      media.scrollTop = 0;
      panel.scrollTop = 0;

      factRole.textContent = project.role || '';
      factYear.textContent = project.year || '';
      factStatus.textContent = project.status || '';
      // El separador queda pegado al ítem anterior: si la línea corta, nunca
      // empieza con "·".
      factStack.textContent = (project.stack || []).join('\u00a0· ');

      link.removeAttribute('href');
      link.hidden = true;
      linkMask.hidden = true;
      linksWrap.replaceChildren(
        ...(project.links || []).map((l) => {
          const a = document.createElement('a');
          a.className = 'project-modal__link';
          a.href = l.href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          const label = document.createElement('span');
          label.textContent = l.label;
          const arrow = document.createElement('span');
          arrow.className = 'project-modal__arrow';
          arrow.setAttribute('aria-hidden', 'true');
          arrow.textContent = '↗';
          a.append(label, arrow);
          return a;
        }),
      );
      linksMask.hidden = linksWrap.childElementCount === 0;
    } else {
      img.src = mediaSrc || '';
      img.alt = mediaAlt || project.title;
      img.removeAttribute('width');
      img.removeAttribute('height');
      img.style.aspectRatio = '';
      media.removeAttribute('tabindex');
      media.removeAttribute('aria-label');

      factRole.textContent = '';
      factYear.textContent = '';
      factStatus.textContent = '';
      factStack.textContent = '';
      linksWrap.replaceChildren();
      linksMask.hidden = true;

      if (project.link) {
        link.href = project.link;
        link.hidden = false;
        linkMask.hidden = false;
      } else {
        link.removeAttribute('href');
        link.hidden = true;
        linkMask.hidden = true;
      }
    }

    tags.replaceChildren(
      ...(isCase ? [] : project.tags || []).map((t) => {
        const mask = document.createElement('li');
        mask.className = 'project-modal__tag-mask';
        const chip = document.createElement('span');
        chip.className = 'project-modal__tag';
        chip.textContent = t;
        mask.append(chip);
        return mask;
      }),
    );
  };

  const setHidden = () => {
    gsap.set(allInners(), { yPercent: 110 });
    gsap.set(descWords, { autoAlpha: 0, filter: 'blur(5px)' });
    gsap.set(factInners(), { autoAlpha: 0 });
    gsap.set(divider, { scaleX: 0 });
  };

  const setVisible = () => {
    gsap.set([...allInners(), divider], {
      yPercent: 0,
      scaleX: 1,
      clearProps: 'transform,opacity,visibility',
    });
    gsap.set(descWords, {
      autoAlpha: 1,
      filter: 'blur(0px)',
      clearProps: 'opacity,visibility,filter',
    });
  };

  // Entrada: cada bloque (y cada chip) emerge desde su máscara, en cascada.
  // Delay corto: deja que el morph de la imagen lidere y el contenido entre
  // un instante después (sin el bache largo de esperar toda la VT).
  const INTRO_DELAY = 0.18;

  const playIntro = () => {
    const tl = gsap.timeline({
      delay: INTRO_DELAY,
      defaults: { ease: 'expo.out', duration: 0.8 },
    });
    tl.to(divider, { scaleX: 1, duration: 0.9 }, 0.04).to(title, { yPercent: 0 }, 0.08);
    // Palabra por palabra: sube desde la máscara, aparece y se enfoca.
    tl.to(
      descWords,
      {
        yPercent: 0,
        autoAlpha: 1,
        filter: 'blur(0px)',
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.03,
        clearProps: 'filter',
      },
      0.18,
    );
    if (!metaMask.hidden) tl.to(meta, { yPercent: 0 }, 0);
    if (!factsMask.hidden) {
      // Facts fila por fila: Role → Year → Status → Stack, mismo lenguaje de
      // máscara + expo.out que el resto de los bloques.
      tl.to(
        factInners(),
        { yPercent: 0, autoAlpha: 1, duration: 0.8, ease: 'expo.out', stagger: 0.08 },
        0.68,
      );
      if (!linksMask.hidden) {
        tl.to(linksInners(), { yPercent: 0, duration: 0.7, stagger: 0.05 }, 1.18);
      }
    } else {
      tl.to(chipInners(), { yPercent: 0, stagger: 0.06 }, 0.3);
      if (!link.hidden) tl.to(link, { yPercent: 0 }, 0.4);
    }
    return tl;
  };

  // Salida: al revés (salen hacia arriba por la máscara), antes del morph.
  const playOutro = (onComplete) => {
    const blocks = [
      ...(metaMask.hidden ? [] : [meta]),
      title,
      ...(factsMask.hidden ? [] : factInners()),
      ...(link.hidden ? [] : [link]),
      ...(linksMask.hidden ? [] : linksInners()),
      ...chipInners(),
    ];
    gsap
      .timeline({ onComplete })
      .to(
        descWords,
        { yPercent: -110, autoAlpha: 0, duration: 0.35, ease: 'expo.in', stagger: 0.008 },
        0,
      )
      .to(blocks, { yPercent: -110, duration: 0.4, ease: 'expo.in', stagger: 0.025 }, 0.02)
      .to(divider, { scaleX: 0, duration: 0.3, ease: 'expo.in' }, 0);
  };

  const lockScroll = (on) => {
    document.documentElement.classList.toggle('project-modal-open', on);
    if (on) stopSmoothScroll();
    else startSmoothScroll();
  };
  const setInert = (on) => main && main.toggleAttribute('inert', on);

  const focusables = () =>
    Array.from(modal.querySelectorAll('a[href], button:not([disabled])')).filter(
      (el) => !el.hidden && el.offsetParent !== null,
    );

  const onKeydown = (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const list = focusables();
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    // El foco inicial vive en el diálogo. Tab entra por el primer control y
    // Shift+Tab por el último, sin escapar al documento de fondo.
    if (document.activeElement === modal) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
      return;
    }

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const show = () => {
    modal.classList.add('is-open');
    modal.removeAttribute('aria-hidden');
    lockScroll(true);
    setInert(true);
    // Foco al contenedor con aria-labelledby: el lector anuncia el diálogo y
    // no aparece el aro azul sobre el botón de cerrar al abrir con mouse.
    modal.focus({ preventScroll: true });
  };

  const hide = () => {
    clearShotReveal();
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    lockScroll(false);
    setInert(false);
  };

  const open = async (project, button, pushHistory = true) => {
    if (isOpen) return;
    isOpen = true;
    sourceButton = button;
    sourceImg = button ? button.querySelector('img') : null;

    render(
      project,
      sourceImg ? sourceImg.currentSrc || sourceImg.src : '',
      sourceImg ? sourceImg.alt : '',
    );

    const animate = !reduceMotion.matches;
    if (animate) setHidden();
    else setVisible();

    if (pushHistory) {
      history.pushState({ projectModal: project.id }, '', `#project-${project.id}`);
    }

    if (reduceMotion.matches || !supportsVT) {
      show();
      setupShotReveal();
      if (animate) playIntro();
      return;
    }

    // Esperar a que la imagen del modal esté decodificada ANTES de capturar el
    // snapshot nuevo: si no, el frame capturado puede salir en blanco (parpadeo).
    try {
      await img.decode();
    } catch {
      /* si falla el decode, seguimos igual */
    }

    if (sourceImg) sourceImg.style.viewTransitionName = '--project-media';
    modal.classList.add('project-modal--vt');
    document.documentElement.classList.add('vt-active');

    const vt = document.startViewTransition(() => {
      show();
      setupShotReveal();
      if (sourceImg) sourceImg.style.viewTransitionName = '';
      img.style.viewTransitionName = '--project-media';
    });

    // El contenido arranca apenas se muestra el nuevo estado (en paralelo con
    // el morph), no al terminar toda la VT: así no hay delay tras la imagen.
    if (animate) vt.updateCallbackDone.finally(playIntro);

    vt.finished.finally(() => {
      modal.classList.remove('project-modal--vt');
      document.documentElement.classList.remove('vt-active');
      window.dispatchEvent(new Event('vt-done'));
      img.style.viewTransitionName = '';
      if (sourceImg) sourceImg.style.viewTransitionName = '';
    });
  };

  const close = (updateHistory = true) => {
    if (!isOpen) return;
    clearShotReveal();
    // Cierre por Esc/botón/backdrop: si estamos en nuestro estado de historial,
    // volvemos atrás y el popstate hace el cierre visual.
    if (updateHistory && history.state && history.state.projectModal) {
      history.back();
      return;
    }

    // El morph de cierre usa la portada: si el riel quedó scrolleado,
    // volvemos arriba para que la imagen del morph esté en su lugar.
    if (modal.classList.contains('project-modal--case')) media.scrollTop = 0;

    const restoreFocus = () => {
      if (sourceButton) sourceButton.focus({ preventScroll: true });
    };
    const finish = () => {
      hide();
      isOpen = false;
      restoreFocus();
    };

    if (reduceMotion.matches) {
      finish();
      return;
    }

    const afterOutro = () => {
      if (!supportsVT) {
        finish();
        return;
      }
      img.style.viewTransitionName = '--project-media';
      modal.classList.add('project-modal--vt');
      document.documentElement.classList.add('vt-active');
      const vt = document.startViewTransition(() => {
        hide();
        img.style.viewTransitionName = '';
        if (sourceImg) sourceImg.style.viewTransitionName = '--project-media';
      });
      vt.finished.finally(() => {
        modal.classList.remove('project-modal--vt');
        document.documentElement.classList.remove('vt-active');
        window.dispatchEvent(new Event('vt-done'));
        img.style.viewTransitionName = '';
        if (sourceImg) sourceImg.style.viewTransitionName = '';
        isOpen = false;
        restoreFocus();
      });
    };

    playOutro(afterOutro);
  };

  triggers.forEach((button) => {
    button.addEventListener('click', () => {
      const project = projects.find((p) => p.id === button.dataset.project);
      if (project) open(project, button);
    });
  });

  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close();
  });

  document.addEventListener('keydown', onKeydown);

  // Historial: atrás cierra; adelante reabre el proyecto correspondiente.
  window.addEventListener('popstate', (e) => {
    const id = e.state && e.state.projectModal;
    if (id && !isOpen) {
      const project = projects.find((p) => p.id === id);
      const button = document.querySelector(`[data-project="${id}"]`);
      if (project && button) open(project, button, false);
    } else if (!id && isOpen) {
      close(false);
    }
  });
};
