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
})();
