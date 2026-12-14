// En mobile, mostrar/ocultar la barra de direcciones de Chrome cambia
// `innerHeight` y dispara una ráfaga de `resize`. Reasignar un canvas WebGL o
// remedir una escena en cada paso es caro y produce tirones al empezar a
// scrollear. Acá agrupamos la ráfaga y corremos una sola vez al asentarse.
export const onViewportResize = (cb, { delay = 150 } = {}) => {
  let timer = 0;

  const handler = () => {
    clearTimeout(timer);
    timer = setTimeout(cb, delay);
  };

  window.addEventListener('resize', handler, { passive: true });

  return () => {
    clearTimeout(timer);
    window.removeEventListener('resize', handler);
  };
};
