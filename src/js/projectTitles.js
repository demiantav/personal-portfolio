// Divide el título visible de cada card en palabras con máscara propia para
// que la entrada en hover/focus sea palabra por palabra (ver style.css).
// Sin JS el h3 queda como texto normal y visible: no depende de esto.
export const initProjectTitles = () => {
  document.querySelectorAll('.main__project-title').forEach((title) => {
    const words = title.textContent.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return;
    title.textContent = '';
    title.style.setProperty('--word-count', words.length);
    title.closest('.main__project-heading')?.style.setProperty('--word-count', words.length);
    words.forEach((word, index) => {
      const mask = document.createElement('span');
      mask.className = 'main__project-title__mask';
      const inner = document.createElement('span');
      inner.className = 'main__project-title__word';
      inner.style.setProperty('--i', index);
      inner.textContent = word;
      mask.append(inner);
      title.append(mask);
      // Espacio real entre palabras para que el textContent no quede pegado
      // ("RutaArcor"): en flex los nodos de solo-espacio no generan ítems.
      if (index < words.length - 1) title.append(document.createTextNode(' '));
    });
    title.classList.add('is-split');
  });
};
