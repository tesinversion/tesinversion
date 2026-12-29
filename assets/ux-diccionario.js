/* Alturas reales de las barras y ejemplo de búsqueda según el ancho disponible. */
(() => {
  const header = document.querySelector('#app .header');
  const filters = document.getElementById('mobileCatNav');
  if (!header || !filters) return;
  const search = document.getElementById('searchInput');
  const fullHint = search?.placeholder;
  const sync = () => {
    const toolsHeight = header.offsetHeight;
    const filtersHeight = filters.offsetHeight;
    // Con 360 px hay espacio para el ejemplo completo, la lupa y los márgenes.
    if (search?.dataset.compactPlaceholder) {
      const hint = search.clientWidth < 360 ? search.dataset.compactPlaceholder : fullHint;
      if (search.placeholder !== hint) search.placeholder = hint;
    }
    const style = document.documentElement.style;
    style.setProperty('--dictionary-tools-height', toolsHeight + 'px');
    style.setProperty('--dictionary-filter-height', filtersHeight + 'px');
  };
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(sync);
    observer.observe(header);
    observer.observe(filters);
    if (search) observer.observe(search);
  }
  window.addEventListener('resize', sync, {passive:true});
  sync();

  // El teclado puede reducir la zona visible sin cambiar la altura del documento.
  const list = document.getElementById('autocomplete');
  const viewport = window.visualViewport;
  if (!search || !list || !viewport) return;
  let frame = 0;
  const fitSuggestions = () => {
    frame = 0;
    if (search.getAttribute('aria-expanded') !== 'true') return;
    const bottom = viewport.offsetTop + viewport.height;
    let room = bottom - list.getBoundingClientRect().top - 10;
    // En horizontal, aprovechar el espacio de la cabecera si apenas cabe una fila.
    if (room < 90 && viewport.height < window.innerHeight - 70 &&
        viewport.scale === 1 && document.activeElement === search &&
        header.getBoundingClientRect().top > 1) {
      header.scrollIntoView({block:'start', behavior:'instant'});
      room = viewport.offsetTop + viewport.height - list.getBoundingClientRect().top - 10;
    }
    list.style.setProperty('--suggestions-room', Math.max(0, Math.floor(room)) + 'px');
  };
  const scheduleFit = () => {
    if (!frame && search.getAttribute('aria-expanded') === 'true') {
      frame = requestAnimationFrame(fitSuggestions);
    }
  };
  new MutationObserver(() => {
    // Al reabrir, la altura reservada para el teclado anterior ya no es válida.
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (search.getAttribute('aria-expanded') === 'true') fitSuggestions();
    else list.style.removeProperty('--suggestions-room');
  }).observe(search, {attributes:true, attributeFilter:['aria-expanded']});
  viewport.addEventListener('resize', scheduleFit, {passive:true});
  viewport.addEventListener('scroll', scheduleFit, {passive:true});
  window.addEventListener('scroll', scheduleFit, {passive:true});
})();
