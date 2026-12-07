import gsap from 'gsap';
import SplitText from 'gsap/SplitText';
import { startSmoothScroll, stopSmoothScroll } from './smoothScroll.js';

gsap.registerPlugin(SplitText);

// Contacto en un <dialog> compacto. Los triggers son links reales (el ítem
// Contact del nav apunta a #contact y sin JS scrollea al footer); este módulo
// intercepta el click y abre el panel con email, copiar, LinkedIn y GitHub.
// La entrada/salida sigue el mismo lenguaje que el modal de proyectos:
// palabras con máscara + bloques que emergen en cascada.
const EMAIL = 'tavolarodemian06@gmail.com';
const COPY_LABEL = 'Copy';
const COPY_OK = 'Copied';
const COPY_FAIL = 'Retry';
const RESET_DELAY = 2400;
const REDUCE = '(prefers-reduced-motion: reduce)';

const copyToClipboard = async (text) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Sin permiso o contexto no seguro: cae al fallback de execCommand.
  }

  try {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;top:-9999px;opacity:0;';
    document.body.append(field);
    field.select();
    const ok = document.execCommand('copy');
    field.remove();
    return ok;
  } catch {
    return false;
  }
};

export const initContactDialog = () => {
  const dialog = document.querySelector('.contact-dialog');
  if (!dialog) return;

  const triggers = Array.from(document.querySelectorAll('[data-contact]'));
  if (!triggers.length) return;

  const root = document.documentElement;
  const top = dialog.querySelector('.contact-dialog__top');
  const title = dialog.querySelector('.contact-dialog__title');
  const rule = dialog.querySelector('.contact-dialog__rule');
  const gridCols = Array.from(
    dialog.querySelectorAll('.contact-dialog__grid > .contact-dialog__col'),
  );
  const footer = dialog.querySelector('.contact-dialog__footer');
  const footerRule = dialog.querySelector('.contact-dialog__footer-rule');
  const copyBtn = dialog.querySelector('[data-contact-copy]');
  const status = dialog.querySelector('[data-contact-status]');
  const closeBtn = dialog.querySelector('[data-contact-close]');
  const mail = dialog.querySelector('.contact-dialog__mail');

  // Sin soporte de <dialog> dejamos el mailto/#contact nativo de cada trigger.
  if (typeof dialog.showModal !== 'function') return;

  const reduceMotion = window.matchMedia(REDUCE);
  const panelBlocks = [top, ...gridCols, footer];

  let lastTrigger = null;
  let resetTimer = 0;
  let restoreFocus = true;
  let isOpen = false;
  let isClosing = false;
  let titleSplit = null;
  let introTl = null;
  let outroTl = null;

  const isPlainClick = (e) =>
    e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

  const setCopyState = (label, message) => {
    if (copyBtn) copyBtn.textContent = label;
    if (status) status.textContent = message;
  };

  const resetCopy = () => {
    clearTimeout(resetTimer);
    setCopyState(COPY_LABEL, '');
  };

  const syncOpenState = (open) => {
    root.classList.toggle('contact-open', open);
    if (open) stopSmoothScroll();
    // Durante el preloader el scroll lo libera la intro; no lo adelantamos.
    else if (!document.body.classList.contains('no-scroll')) startSmoothScroll();
  };

  // El dialog tiene que estar abierto para medir el título; por eso el split se
  // crea en cada apertura y se revierte al cerrar (así también se recalcula si
  // cambió el ancho).
  const splitTitle = () => {
    if (titleSplit) {
      titleSplit.revert();
      titleSplit = null;
    }
    if (!title) return [];
    titleSplit = SplitText.create(title, { type: 'words', mask: 'words' });
    return titleSplit.words;
  };

  const setIntroStart = () => {
    const words = splitTitle();
    gsap.set(dialog, { opacity: 0, y: 16, scale: 0.985 });
    gsap.set(top, { autoAlpha: 0, y: 8 });
    gsap.set(words, { yPercent: 110 });
    gsap.set(rule, { autoAlpha: 0, scaleX: 0, transformOrigin: 'left center' });
    gsap.set(gridCols, { autoAlpha: 0, y: 8 });
    gsap.set(footer, { autoAlpha: 0, y: 8 });
    gsap.set(footerRule, { autoAlpha: 0, scaleX: 0 });
    return words;
  };

  const playIntro = (words) => {
    introTl?.kill();
    introTl = gsap
      .timeline()
      .to(dialog, { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out' }, 0)
      .to(top, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power2.out' }, 0.04)
      .to(words, { yPercent: 0, duration: 0.55, stagger: 0.016, ease: 'expo.out' }, 0.06)
      .to(rule, { autoAlpha: 1, scaleX: 1, duration: 0.6, ease: 'power3.inOut' }, 0.12)
      .to(gridCols, { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.07, ease: 'power2.out' }, 0.16)
      .to(footer, { autoAlpha: 1, y: 0, duration: 0.38, ease: 'power2.out' }, 0.24)
      .to(footerRule, { autoAlpha: 1, scaleX: 1, duration: 0.6, ease: 'power3.inOut' }, 0.24);
  };

  const playOutro = (onComplete) => {
    introTl?.kill();
    const words = titleSplit?.words ?? [];
    outroTl?.kill();
    outroTl = gsap
      .timeline({ onComplete })
      .to(words, { yPercent: -110, duration: 0.22, stagger: 0.006, ease: 'power2.in' }, 0)
      .to(panelBlocks, { autoAlpha: 0, y: -6, duration: 0.24, stagger: 0.015, ease: 'power2.in' }, 0.02)
      .to([rule, footerRule], { autoAlpha: 0, scaleX: 0, duration: 0.2, ease: 'power2.in' }, 0)
      .to(dialog, { opacity: 0, y: 12, scale: 0.99, duration: 0.24, ease: 'power2.in' }, 0.05);
  };

  const handleClosed = () => {
    if (!isOpen) return;
    isOpen = false;
    isClosing = false;
    dialog.classList.remove('is-closing');
    introTl?.kill();
    introTl = null;
    outroTl?.kill();
    outroTl = null;
    if (titleSplit) {
      titleSplit.revert();
      titleSplit = null;
    }
    gsap.set([dialog, top, rule, ...gridCols, footer, footerRule], {
      clearProps: 'opacity,visibility,transform',
    });
    syncOpenState(false);
    resetCopy();
    if (restoreFocus) lastTrigger?.focus({ preventScroll: true });
    restoreFocus = true;
  };

  const closeDialog = ({ restore = true } = {}) => {
    if (!dialog.open || isClosing) return;
    restoreFocus = restore;

    if (reduceMotion.matches) {
      dialog.close();
      return;
    }

    isClosing = true;
    dialog.classList.add('is-closing');
    playOutro(() => {
      isClosing = false;
      dialog.close();
    });
  };

  // El menú overlay también contiene un trigger: lo cerramos antes de abrir
  // para no dejar dos overlays apilados. menuAnimation respeta `contact-open`
  // y no reactiva el scroll al terminar su outro.
  const closeMenuIfOpen = () => {
    if (!root.classList.contains('menu-open')) return;
    document.querySelector('.header__hamb[aria-label="Close menu"]')?.click();
  };

  const openDialog = (trigger) => {
    if (isClosing) return;

    // En el menú overlay el trigger queda oculto al cerrar: devolvemos el foco
    // al hamburger. En desktop el menú es inline y el trigger sigue visible.
    const openBtn = document.querySelector('.header__hamb[aria-label="Open menu"]');
    const inOverlayMenu = trigger.closest('.header__nav-menu') && openBtn?.offsetWidth > 0;
    lastTrigger = inOverlayMenu ? openBtn : trigger;

    closeMenuIfOpen();
    resetCopy();
    dialog.classList.remove('is-closing');
    dialog.showModal();
    // Foco al contenedor, no a un control: el aro de foco aparece recién
    // cuando el usuario tabula. El dialog anuncia su label.
    dialog.focus({ preventScroll: true });
    isOpen = true;
    syncOpenState(true);

    if (reduceMotion.matches) return;

    const words = setIntroStart();
    playIntro(words);
  };

  triggers.forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      if (!isPlainClick(e) || e.defaultPrevented) return;
      e.preventDefault();
      openDialog(trigger);
    });
  });

  closeBtn?.addEventListener('click', () => closeDialog());

  // Click en el backdrop: el target es el propio <dialog>.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) closeDialog();
  });

  // Esc: cerramos con nuestra salida animada en vez de dejar que el nativo
  // cierre de golpe.
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeDialog();
  });

  dialog.addEventListener('close', handleClosed);

  // Fallback: si el navegador cierra sin `close`, `toggle` hace la limpieza.
  dialog.addEventListener('toggle', (e) => {
    if (e.newState === 'closed') handleClosed();
  });

  copyBtn?.addEventListener('click', async () => {
    const ok = await copyToClipboard(EMAIL);
    if (ok) setCopyState(COPY_OK, 'Email copied to clipboard');
    else setCopyState(COPY_FAIL, `Copy failed. The email is ${EMAIL}`);
    clearTimeout(resetTimer);
    resetTimer = setTimeout(resetCopy, RESET_DELAY);
  });

  // Al saltar al cliente de mail cerramos con la salida corta; el foco no se
  // restaura para no robárselo a la app externa.
  mail?.addEventListener('click', () => closeDialog({ restore: false }));
};
