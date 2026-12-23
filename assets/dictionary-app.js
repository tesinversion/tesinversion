
// Seguimiento de enlaces hacia Substack (sin recopilar datos personales).
// El iframe de Substack funciona en otro dominio: sus envíos no se observan aquí.
function trackNewsletterOutbound(placement, destination) {
  if (typeof window.gtag !== 'function') return;
  window.gtag('event', 'newsletter_outbound_click', {
    placement: placement,
    destination: destination
  });
}
document.addEventListener('click', function (event) {
  const target = event.target && event.target.nodeType === 1
    ? event.target : event.target && event.target.parentElement;
  const link = target && typeof target.closest === 'function'
    ? target.closest('a[href*="tesinversion.substack.com"]') : null;
  if (!link) return;
  const url = link.getAttribute('href') || '';
  const destination = url.includes('/subscribe') ? 'subscribe'
    : url.includes('/archive') ? 'archive' : 'home';
  const placement = link.closest('#cover') ? 'cover'
    : link.closest('#welcome') ? 'welcome'
    : link.closest('#app') ? 'dictionary' : 'other';
  trackNewsletterOutbound(placement, destination);
});
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
// Catálogo compartido: generado desde data/terminos.json.
const TERMS = window.DICTIONARY_TERMS;


// Fórmulas unificadas en data/terminos.json; no duplicar actualizaciones aquí.

const CATS = {"mercado":{"label":"Conceptos del Mercado","color":"#B2C8EB","bg":"#213454","icon":"📈"},"estados":{"label":"Estados Financieros","color":"#F4C76A","bg":"#342E27","icon":"📊"},"resultados":{"label":"Resultados y Márgenes","color":"#B4D4C8","bg":"#233B37","icon":"💹"},"rentabilidad":{"label":"Métricas de Rentabilidad","color":"#D1C9E3","bg":"#32334A","icon":"🎯"},"capital":{"label":"Estructura de Capital","color":"#B2C8EB","bg":"#213454","icon":"🏦"},"valoracion":{"label":"Valoración","color":"#F4C76A","bg":"#342E27","icon":"⚖️"},"corporativas":{"label":"Acciones Corporativas","color":"#D7C5A6","bg":"#352F29","icon":"🏢"},"ventaja":{"label":"Ventaja Competitiva","color":"#B4D4C8","bg":"#233B37","icon":"🏰"},"macro":{"label":"Macro y Mercados","color":"#B2C8EB","bg":"#213454","icon":"🌎"},"instrumentos":{"label":"Instrumentos Financieros","color":"#D1C9E3","bg":"#32334A","icon":"🔧"},"vehiculos":{"label":"Vehículos de Inversión","color":"#B4D4C8","bg":"#233B37","icon":"🏛️"}};
let currentView = 'index';
let currentCat = null;
let acIdx = -1;
let dictionaryValidated = false;
let favoriteTermIds = new Set();

// D06: preserve the two existing local storage keys; no account or network dependency.
const localDictionaryIssues=new Set();
const localDictionaryPending=new Set();
const FAVORITES_STORAGE_KEY='dictionaryFavorites';
function validDictionaryIds(values){
 if(!Array.isArray(values))return [];
 const known=new Set(TERMS.map(t=>t.id));
 return [...new Set(values.filter(id=>typeof id==='string'&&known.has(id)))];
}
function readDictionaryIds(key){
 try{
  const raw=localStorage.getItem(key);
  const values=raw===null?[]:JSON.parse(raw);
  localDictionaryIssues.delete(key);
  return validDictionaryIds(values);
 }catch{localDictionaryIssues.add(key);return null;}
}
function writeDictionaryIds(key,ids){
 try{localStorage.setItem(key,JSON.stringify(validDictionaryIds([...ids])));localDictionaryIssues.delete(key);localDictionaryPending.delete(key);return true;}
 catch{localDictionaryIssues.add(key);localDictionaryPending.add(key);return false;}
}
function loadFavorites(){
 if(localDictionaryPending.has(FAVORITES_STORAGE_KEY))return;
 const values=readDictionaryIds(FAVORITES_STORAGE_KEY);
 if(values!==null)favoriteTermIds=new Set(values);
 else if(!localDictionaryPending.has(FAVORITES_STORAGE_KEY))favoriteTermIds=new Set();
}
function saveFavorites(){return writeDictionaryIds(FAVORITES_STORAGE_KEY,favoriteTermIds);}
function isFavoriteTerm(id) {
  return favoriteTermIds.has(id);
}

function updateFavoriteButton(button, id) {
  const isFavorite = isFavoriteTerm(id);

  button.classList.toggle('is-favorite', isFavorite);
  button.setAttribute('aria-pressed', isFavorite ? 'true' : 'false');
  button.setAttribute('title', isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos');
  button.setAttribute('aria-label', isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos');
  button.textContent = isFavorite ? '♥' : '♡';
}

function refreshFavoriteButtons() {
  document.querySelectorAll('.tc-fav-btn').forEach(button => {
    const id = button.getAttribute('data-fav-id');

    if (!id) return;

    updateFavoriteButton(button, id);
  });

  updateFavoriteNavLabel();
}

function updateFavoriteNavLabel() {
  const button = document.getElementById('btnFavorites');
  const count = favoriteTermIds.size;

  if (!button) return;

  button.textContent = count ? 'Favoritos (' + count + ')' : 'Favoritos';
}

function toggleFavorite(id, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  if(!TERMS.some(t=>t.id===id))return;
  loadFavorites();
  if (favoriteTermIds.has(id)) {
    favoriteTermIds.delete(id);
  } else {
    favoriteTermIds.add(id);
  }

  saveFavorites();
  refreshFavoriteButtons();
refreshLearnedUI();

  if (currentView === 'favorites') refreshSavedList(true);
  refreshDictionaryLocalStatus();
}
let termCardFocusRaf = null;
let termCardFocusInitialized = false;

function updateFocusedTermCard() {
  const cards = Array.from(document.querySelectorAll('.term-card, .formula-card, .profile-question-card'));

  if (!cards.length) return;

  const header = document.querySelector('.header');
  const headerHeight = header ? header.offsetHeight : 0;
  const targetLine = headerHeight + ((window.innerHeight - headerHeight) * 0.42);

  let closestCard = null;
  let closestDistance = Infinity;

  cards.forEach(card => {
    const rect = card.getBoundingClientRect();

    if (rect.bottom < headerHeight + 20 || rect.top > window.innerHeight - 20) {
      return;
    }

    const cardCenter = rect.top + (rect.height / 2);
    const distance = Math.abs(cardCenter - targetLine);

    if (distance < closestDistance) {
      closestDistance = distance;
      closestCard = card;
    }
  });

  cards.forEach(card => {
    card.classList.toggle('term-card-in-focus', card === closestCard);
  });
}

function scheduleFocusedTermCardUpdate() {
  if (termCardFocusRaf) {
    cancelAnimationFrame(termCardFocusRaf);
  }

  termCardFocusRaf = requestAnimationFrame(updateFocusedTermCard);
}

function initTermCardFocusEffect() {
  if (termCardFocusInitialized) return;

  termCardFocusInitialized = true;

  window.addEventListener('scroll', scheduleFocusedTermCardUpdate, { passive: true });
  window.addEventListener('resize', scheduleFocusedTermCardUpdate);

  const main = document.getElementById('mainContent');

  if (main && window.MutationObserver) {
    const observer = new MutationObserver(() => {
      scheduleFocusedTermCardUpdate();
    });

    observer.observe(main, {
      childList: true,
      subtree: true
    });
  }

  scheduleFocusedTermCardUpdate();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTermCardFocusEffect);
} else {
  initTermCardFocusEffect();
}

// ── DICTIONARY VALIDATION ──
function validateDictionary() {
  if (dictionaryValidated) return true;

  dictionaryValidated = true;

  const errors = [];
  const warnings = [];
  const ids = new Set();
  const spanishNames = new Set();
  const englishNames = new Set();
  const validCategoryKeys = Object.keys(CATS);

  Object.entries(CATS).forEach(([key, cat]) => {
    if (!cat.label) {
      errors.push({
        tipo: 'Categoría incompleta',
        detalle: 'La categoría "' + key + '" no tiene label.'
      });
    }

    if (!cat.color) {
      errors.push({
        tipo: 'Categoría incompleta',
        detalle: 'La categoría "' + key + '" no tiene color.'
      });
    }

    if (!cat.bg) {
      errors.push({
        tipo: 'Categoría incompleta',
        detalle: 'La categoría "' + key + '" no tiene bg.'
      });
    }

    if (!cat.icon) {
      warnings.push({
        tipo: 'Categoría sin icono',
        detalle: 'La categoría "' + key + '" no tiene icono.'
      });
    }
  });

  TERMS.forEach((term, index) => {
    const position = index + 1;
    const label = term.es || term.en || term.id || 'Término #' + position;

    if (!term.id) {
      errors.push({
        tipo: 'ID faltante',
        termino: label,
        detalle: 'El término en la posición ' + position + ' no tiene id.'
      });
    } else {
      if (ids.has(term.id)) {
        errors.push({
          tipo: 'ID duplicado',
          termino: label,
          detalle: 'El id "' + term.id + '" está repetido.'
        });
      }

      ids.add(term.id);

      if (!/^[a-z0-9-]+$/.test(term.id)) {
        warnings.push({
          tipo: 'ID no recomendado',
          termino: label,
          detalle: 'El id "' + term.id + '" debería estar en minúsculas, sin espacios, sin tildes y con guiones.'
        });
      }
    }

    if (!term.es) {
      errors.push({
        tipo: 'Nombre en español faltante',
        termino: label,
        detalle: 'El campo "es" está vacío.'
      });
    }

    if (!term.en) {
      warnings.push({
        tipo: 'Nombre en inglés faltante',
        termino: label,
        detalle: 'El campo "en" está vacío.'
      });
    }

    if (!term.cat) {
      errors.push({
        tipo: 'Categoría faltante',
        termino: label,
        detalle: 'El campo "cat" está vacío.'
      });
    } else if (!validCategoryKeys.includes(term.cat)) {
      errors.push({
        tipo: 'Categoría inexistente',
        termino: label,
        detalle: 'La categoría "' + term.cat + '" no existe en CATS.'
      });
    }

    if (!term.definition || !term.definition.trim()) {
      errors.push({
        tipo: 'Definición faltante',
        termino: label,
        detalle: 'El término no tiene definición.'
      });
    }

    if (!term.example || !term.example.trim()) {
      warnings.push({
        tipo: 'Ejemplo faltante',
        termino: label,
        detalle: 'El término no tiene ejemplo.'
      });
    }

    if (term.aliases && !Array.isArray(term.aliases)) {
      errors.push({
        tipo: 'Aliases mal formateados',
        termino: label,
        detalle: 'El campo aliases debe ser un array. Ejemplo: ["Alias 1", "Alias 2"].'
      });
    }

    if (term.formula === '') {
      warnings.push({
        tipo: 'Fórmula vacía',
        termino: label,
        detalle: 'Si no hay fórmula, usa null en vez de dejar un string vacío.'
      });
    }

    const normalizedSpanish = normalizeForSearch(term.es);
    const normalizedEnglish = normalizeForSearch(term.en);

    if (normalizedSpanish) {
      if (spanishNames.has(normalizedSpanish)) {
        warnings.push({
          tipo: 'Nombre en español repetido',
          termino: label,
          detalle: 'Puede existir otro término con el mismo nombre en español.'
        });
      }
      spanishNames.add(normalizedSpanish);
    }

    if (normalizedEnglish) {
      if (englishNames.has(normalizedEnglish)) {
        warnings.push({
          tipo: 'Nombre en inglés repetido',
          termino: label,
          detalle: 'Puede existir otro término con el mismo nombre en inglés.'
        });
      }
      englishNames.add(normalizedEnglish);
    }
  });

  if (errors.length || warnings.length) {
    console.group('Validación del Diccionario del Inversor');

    if (errors.length) {
      console.error('Errores encontrados: ' + errors.length);
      console.table(errors);
    }

    if (warnings.length) {
      console.warn('Advertencias encontradas: ' + warnings.length);
      console.table(warnings);
    }

    console.groupEnd();
  } else {
    console.info('✅ Diccionario validado correctamente: ' + TERMS.length + ' términos y ' + Object.keys(CATS).length + ' categorías.');
  }

  return errors.length === 0;
}

// ── DYNAMIC COPY ──
function getDictionaryStats() {
  const termsCount = TERMS.length;
  const categoriesCount = Object.keys(CATS).length;
  const formulasCount = TERMS.filter(t => t.formula && String(t.formula).trim()).length;

  return {
    termsCount,
    categoriesCount,
    formulasCount
  };
}

function setTextById(id, text) {
  const element = document.getElementById(id);

  if (!element) return;

  element.textContent = text;
}

function updateDynamicCopy() {
  const stats = getDictionaryStats();

  setTextById('coverTermsCount', stats.termsCount);
  setTextById('coverCategoriesCount', stats.categoriesCount);
  setTextById(
    'coverFormulaCount',
    stats.formulasCount + ' fórmulas incluidas'
  );

  setTextById(
    'welcomeCategoriesCount',
    stats.categoriesCount + ' categorías'
  );

  setTextById(
    'welcomeTermsCount',
    stats.termsCount + ' términos'
  );
}

// El pie es estático y único, fuera de las pantallas dinámicas.
function getFooterHTML() { return ''; }
// ── BACK TO TOP BUTTON ──
function createBackToTopButton() {
  if (document.getElementById('backToTop')) return;

  const button = document.createElement('button');

  button.id = 'backToTop';
  button.className = 'back-to-top';
  button.type = 'button';
  button.innerHTML = '↑';
  button.setAttribute('aria-label', 'Volver arriba');
  button.title = 'Volver arriba';

  button.onclick = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  document.body.appendChild(button);
}

function updateBackToTopVisibility() {
  const button = document.getElementById('backToTop');

  if (!button) return;

  const appIsVisible = document.getElementById('app').style.display === 'block';

  if (appIsVisible && window.scrollY > 420) {
    button.classList.add('show');
  } else {
    button.classList.remove('show');
  }
}

// ── TERM DIRECT LINKS ──
function getTermHash(id) {
  return '#term=' + encodeURIComponent(id);
}

function getTermUrl(id) {
  return window.location.origin + window.location.pathname + getTermHash(id);
}

function getTermIdFromHash() {
  const hash = window.location.hash || '';

  if (!hash) return '';

  try {
    const decodedHash = decodeURIComponent(hash);

    if (decodedHash.startsWith('#term=')) {
      return decodedHash.replace('#term=', '').trim();
    }

    return '';
  } catch (error) {
    return '';
  }
}

// ── APP SECTION DIRECT LINKS ──
const APP_ROUTES = {
  diccionario: '#diccionario',
  formulas: '#formulas',
  test: '#test-conocimiento',
  testBasico: '#test-basico',
  testIntermedio: '#test-intermedio',
  testAvanzado: '#test-avanzado',
  perfil: '#perfil-inversor',
  guardados: '#guardados'
};

function getAppRouteFromHash() {
  const hash = window.location.hash || '';

  if (!hash) return '';

  try {
    const decodedHash = decodeURIComponent(hash).trim().toLowerCase();

    if (decodedHash === APP_ROUTES.diccionario) return 'diccionario';
    if (decodedHash === APP_ROUTES.formulas) return 'formulas';
    if (decodedHash === APP_ROUTES.test) return 'test';
    if (decodedHash === APP_ROUTES.testBasico) return 'testBasico';
    if (decodedHash === APP_ROUTES.testIntermedio) return 'testIntermedio';
    if (decodedHash === APP_ROUTES.testAvanzado) return 'testAvanzado';
    if (decodedHash === APP_ROUTES.perfil) return 'perfil';
    if (decodedHash === APP_ROUTES.guardados) return 'guardados';

if (decodedHash === '#todos') return 'categoria:all';

if (decodedHash.startsWith('#categoria-')) {
  const catKey = decodedHash.replace('#categoria-', '').trim();

  if (Object.prototype.hasOwnProperty.call(CATS,catKey)) {
    return 'categoria:' + catKey;
  }
}

return '';

    return '';
  } catch (error) {
    return '';
  }
}

function shouldOpenAppRouteDirectly() {
  return Boolean(getAppRouteFromHash());
}

function clearSearchQuery(){const url=new URL(location.href);if(url.searchParams.has('q')){url.searchParams.delete('q');history.replaceState(null,'',url.href);}}

function updateAppRouteHash(route) {
  clearSearchQuery();
  const newHash = APP_ROUTES[route];

  if (!newHash) return;

  if (window.location.hash !== newHash) {
    history.replaceState(null, '', newHash);
  }
}

function updateCategoryHash(catKey) {
  clearSearchQuery();
  if (!catKey) return;

  const newHash = catKey === 'all'
    ? '#todos'
    : '#categoria-' + encodeURIComponent(catKey);

  if (window.location.hash !== newHash) {
    history.replaceState(null, '', newHash);
  }
}

function clearAppRouteHash() {
  const route = getAppRouteFromHash();

  if (!route) return;

  const cleanUrl = window.location.href.split('#')[0];

  history.replaceState(null, '', cleanUrl);
}

function openAppRouteFromHash() {
  const route = getAppRouteFromHash();

  if (!route) return false;

  const appIsVisible = document.getElementById('app').style.display === 'block';

  if (!appIsVisible) {
    showApp();
    return true;
  }

  if (route === 'diccionario') {
    showIndex({ updateHash: false });
    return true;
  }

  if (route === 'formulas') {
    showFormulas({ updateHash: false });
    return true;
  }

  if (route === 'test') {
    showQuiz({ updateHash: false });
    return true;
  }

  if (route === 'testBasico') {
    startQuizLevel('basico', { updateHash: false });
    return true;
  }

  if (route === 'testIntermedio') {
    startQuizLevel('intermedio', { updateHash: false });
    return true;
  }

  if (route === 'testAvanzado') {
    startQuizLevel('avanzado', { updateHash: false });
    return true;
  }

  if (route === 'perfil') {
    startInvestorProfileTest({ updateHash: false });
    return true;
  }

if (route === 'guardados') {
  showFavorites({ updateHash: false });
  return true;
}

if (route.startsWith('categoria:')) {
  const catKey = route.replace('categoria:', '');

  showAllCat(catKey, { updateHash: false });

  return true;
}

return false;
}

function updateUrlForTerm(id) {
  clearSearchQuery();

  if (!id) return;

  const newHash = getTermHash(id);

  if (window.location.hash !== newHash) {
    history.replaceState(null, '', newHash);
  }
}
function clearTermHash() {
  if (!window.location.hash.startsWith('#term=')) return;

  const cleanUrl = window.location.href.split('#')[0];

  history.replaceState(null, '', cleanUrl);
}

function highlightTermCard(id) {
  const el = document.getElementById('term-' + id);

  if (!el) return;

  document.querySelectorAll('.term-card').forEach(card => {
    card.classList.remove('term-highlight');
  });

  el.classList.add('term-highlight');

  setTimeout(() => {
    el.classList.remove('term-highlight');
  }, 1800);
}

function fallbackCopyText(text, button, onCopied=showCopiedState) {
  const textarea = document.createElement('textarea');

  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';

  document.body.appendChild(textarea);
  textarea.select();

  try {
    if(document.execCommand('copy'))onCopied(button);
    else window.prompt('Copia este enlace:',text);
  } catch (error) {
    window.prompt('Copia este enlace:',text);
  }

  document.body.removeChild(textarea);
}

function showCopiedState(button) {
  if (!button) return;

  const originalText = button.textContent;

  button.textContent = '✓';
  button.classList.add('copied');

  setTimeout(() => {
    button.textContent = originalText;
    button.classList.remove('copied');
  }, 1200);
}

function copyTermLink(id, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  const button = event ? event.currentTarget : null;
  const url = getTermUrl(id);

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url)
      .then(() => showCopiedState(button))
      .catch(() => fallbackCopyText(url, button));
  } else {
    fallbackCopyText(url, button);
  }
}

function openTermFromHash() {
  const termId = getTermIdFromHash();

  if (!termId) return false;

  const termExists = TERMS.some(t => t.id === termId);

  if (!termExists) return false;

  goToTerm(termId, { updateHash: false, instant: true });

  return true;
}
function shouldOpenTermDirectly() {
  const termId = getTermIdFromHash();

  if (!termId) return false;

  return TERMS.some(t => t.id === termId);
}

const LAST_SCREEN_KEY = 'adi_last_screen_v1';

const LAST_APP_VIEW_KEY = 'adi_last_app_view_v1';

function saveLastAppView(view, cat) {
  try {
    sessionStorage.setItem(LAST_APP_VIEW_KEY, JSON.stringify({
      view: view,
      cat: cat || null
    }));
  } catch (error) {
    // sessionStorage may be unavailable.
  }
}

function getLastAppView() {
  try {
    const raw = sessionStorage.getItem(LAST_APP_VIEW_KEY);

    if (!raw) return null;

    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function restoreLastAppView(savedView) {
  const state = savedView || getLastAppView();

  if (!state || !state.view) {
    showIndex();
    return;
  }

  if (state.view === 'formulas') {
    showFormulas();
    return;
  }

  if (state.view === 'quiz') {
    showQuiz();
    return;
  }

  if (state.view === 'favorites') {
    showFavorites();
    return;
  }

  if (state.view === 'cat') {
    showAllCat(state.cat || 'all');
    return;
  }

  showIndex();
}

function saveLastScreen(screen) {
  try {
    sessionStorage.setItem(LAST_SCREEN_KEY, screen);
  } catch (error) {
    // sessionStorage may be unavailable in some browsers or private windows.
  }
}

function getLastScreen() {
  try {
    return sessionStorage.getItem(LAST_SCREEN_KEY) || '';
  } catch (error) {
    return '';
  }
}

function resetScrollTopSoon() {
  requestAnimationFrame(() => {
    window.scrollTo(0, 0);
  });

  setTimeout(() => {
    window.scrollTo(0, 0);
  }, 80);
}

// ── NAVIGATION ──
function showCover() {
  saveLastScreen('cover');

  document.getElementById('cover').style.display = 'flex';
  document.getElementById('welcome').style.display = 'none';
  document.getElementById('app').style.display = 'none';

  // La newsletter ya está disponible en el encabezado y el pie de página.

  window.scrollTo(0, 0);
  updateBackToTopVisibility();
}

function renderSubstackSubscribeBox(context = 'welcome') {
  const isProfile = context === 'profile';

  const title = isProfile
    ? 'Sigue aprendiendo según tu perfil inversor'
    : 'Sobre inversión';

  const text = isProfile
    ? 'Suscríbete para recibir ideas, guías y conceptos para seguir desarrollando tu criterio como inversor.'
    : 'Únete gratis y recibe contenido sobre conceptos financieros, analizar empresas y aprender a invertir con más criterio.';

  return '' +
    '<section class="substack-subscribe-box">' +
      '<div class="substack-subscribe-inner">' +
        '<div>' +
          '<div class="substack-kicker">Newsletter gratuita</div>' +
          '<h3>' + escapeHTML(title) + '</h3>' +
          '<p>' + escapeHTML(text) + '</p>' +
        '</div>' +
        '<div class="substack-form-wrap substack-direct-wrap">' +
          '<a class="substack-direct-link" href="https://tesinversion.substack.com/subscribe" target="_blank" rel="noopener noreferrer">Suscríbete gratis →</a>' +
          '<p class="substack-direct-note">La suscripción se realiza directamente en Substack.</p>' +
        '</div>' +
      '</div>' +
    '</section>';
}

function injectCoverSubscribeBox() {
  const cover = document.getElementById('cover');

  if (!cover) return;

  const existingBox = document.getElementById('coverSubscribeBox');

  if (existingBox) return;

  const wrapper = document.createElement('div');
  wrapper.id = 'coverSubscribeBox';
  wrapper.innerHTML = '' +
  '<div class="substack-subscribe-box cover-subscribe-box">' +
    '<div class="substack-subscribe-inner">' +
      '<div>' +
        '<div class="substack-kicker">Newsletter</div>' +
        '<h3>Todo lo que necesitas para empezar a invertir</h3>' +
        '<p>Únete gratis y aprende sobre inversiones, cómo analizar empresas y dar tus primeros pasos en bolsa.</p>' +
      '</div>' +
      '<div class="substack-form-wrap cover-subscribe-action">' +
        '<a href="https://tesinversion.substack.com/subscribe" target="_blank" rel="noopener noreferrer">Suscribirme</a>' +
        '<span>Recibe artículos y guías para invertir a tu correo.</span>' +
      '</div>' +
    '</div>' +
  '</div>';

 const coverButton = cover.querySelector('.cover-btn');

if (coverButton) {
  coverButton.insertAdjacentElement('beforebegin', wrapper);
} else {
  cover.appendChild(wrapper);
}
}

function injectWelcomeBackButton() {
  const welcome = document.getElementById('welcome');

  if (!welcome) return;

  const existingButton = document.getElementById('welcomeBackToCover');

  if (existingButton) {
    existingButton.remove();
  }

  const button = document.createElement('button');
  button.id = 'welcomeBackToCover';
  button.className = 'welcome-back-cover-btn';
  button.type = 'button';
  button.innerHTML = '← Volver al índice';

  button.addEventListener('click', function () {
    showApp();
    document.querySelector('.dictionary-intro-button')?.focus({preventScroll:true});
  });

  const welcomeInner = welcome.querySelector('.welcome-inner') || welcome;

  welcomeInner.insertAdjacentElement('afterbegin', button);
}

function openDictionaryIntro() {
  clearTermHash();clearAppRouteHash();
  showWelcome();
  document.querySelector('#welcome .welcome-title')?.setAttribute('tabindex','-1');
  document.querySelector('#welcome .welcome-title')?.focus({preventScroll:true});
}

function showWelcome() {
  saveLastScreen('welcome');

  document.getElementById('cover').style.display = 'none';
  document.getElementById('welcome').style.display = 'block';
  document.getElementById('app').style.display = 'none';

updateDynamicCopy();
buildWelcome();
injectWelcomeBackButton();

window.scrollTo(0,0);
  updateBackToTopVisibility();
}
function showApp() {
  saveLastScreen('app');

  document.getElementById('cover').style.display = 'none';
  document.getElementById('welcome').style.display = 'none';
  document.getElementById('app').style.display = 'block';

  updateDynamicCopy();
  validateDictionary();

  buildSidebar();
  buildMobileCategoryNav();
  createBackToTopButton();

  const openedFromHash = openTermFromHash();
const openedRouteFromHash = !openedFromHash && openAppRouteFromHash();

if (!openedFromHash && !openedRouteFromHash) {
  showIndex();
  window.scrollTo(0,0);
}

  updateBackToTopVisibility();
}

// ── BUILD COVER CATS ──
function buildCoverCats() {
  const el = document.getElementById('coverCats');

  if (!el || el.children.length > 0) return;

  Object.values(CATS).forEach(c => {
    const span = document.createElement('span');

    span.className = 'cover-cat';
    span.textContent = c.icon + ' ' + c.label;

    el.appendChild(span);
  });
}

// ── BUILD WELCOME CATS ──
function buildWelcome() {
  const el = document.getElementById('welcomeCats');

  if (!el || el.children.length > 0) return;

  Object.entries(CATS).forEach(([key, c]) => {
    const count = TERMS.filter(t => t.cat === key).length;

    const div = document.createElement('div');
    const text = document.createElement('span');
    const strong = document.createElement('strong');

    div.className = 'welcome-cat-tag';

    strong.style.color = 'var(--navy)';
    strong.textContent = ' (' + count + ')';

    text.textContent = c.icon + ' ' + c.label;
    text.appendChild(strong);

    div.appendChild(text);
    el.appendChild(div);
  });
}

// ── BUILD SIDEBAR ──
function buildSidebar() {
  const sb = document.getElementById('sidebarCats');
  if (sb.children.length > 0) return;
  const allBtn = document.createElement('button');
  allBtn.className = 'cat-btn active';
  allBtn.id = 'cb-all';
  allBtn.innerHTML = '<span class="cb-icon">⬇️</span><span class="cb-label">Todos los términos</span><span class="cb-count">' + TERMS.length + '</span>';
  allBtn.onclick = () => showAllCat('all');
  sb.appendChild(allBtn);
  Object.entries(CATS).forEach(([key, c]) => {
    const count = TERMS.filter(t => t.cat === key).length;
    const btn = document.createElement('button');
    btn.className = 'cat-btn';
    btn.id = 'cb-' + key;
    btn.innerHTML = '<span class="cb-icon">' + c.icon + '</span><span class="cb-label">' + c.label + '</span><span class="cb-count">' + count + '</span>';
    btn.onclick = () => showAllCat(key);
    sb.appendChild(btn);
  });
}
// ── BUILD MOBILE CATEGORY NAV ──
function buildMobileCategoryNav() {
  const select = document.getElementById('mobileCatSelect');

  if (!select || select.children.length > 0) return;

  const menuOption = document.createElement('option');
  menuOption.value = 'menu';
  menuOption.textContent = 'Selecciona una sección';
  menuOption.disabled = true;
  select.appendChild(menuOption);

  const indexOption = document.createElement('option');
  indexOption.value = 'index';
  indexOption.textContent = 'Índice';
  select.appendChild(indexOption);

  const allOption = document.createElement('option');
  allOption.value = 'all';
  allOption.textContent = 'Todos los términos';
  select.appendChild(allOption);

  const formulasOption = document.createElement('option');
  formulasOption.value = 'formulas';
  formulasOption.textContent = 'ƒ Fórmulas';
  select.appendChild(formulasOption);

  const quizOption = document.createElement('option');
  quizOption.value = 'quiz';
  quizOption.textContent = '✓ Test';
  select.appendChild(quizOption);

  const favoritesOption = document.createElement('option');
  favoritesOption.value = 'favorites';
  favoritesOption.textContent = '♡ Favoritos';
  select.appendChild(favoritesOption);

  const newsletterOption = document.createElement('option');
  newsletterOption.value = 'newsletter';
  newsletterOption.textContent = '✉ Newsletter ↗';
  select.appendChild(newsletterOption);

  Object.entries(CATS).forEach(([key, c]) => {
    const option = document.createElement('option');

    option.value = key;
    option.textContent = c.icon + ' ' + c.label;

    select.appendChild(option);
  });

  // Opción informativa para indicar que se están viendo resultados de búsqueda.
  const searchOption = document.createElement('option');
  searchOption.value = 'search';
  searchOption.textContent = 'Resultados de búsqueda';
  searchOption.disabled = true;
  select.appendChild(searchOption);

  select.value = 'index';
  select.onchange = () => handleMobileCategoryChange(select.value);
}

function handleMobileCategoryChange(value) {
  if (value === 'menu' || value === 'search') return;

  if (value === 'index') return showIndex();
  if (value === 'favorites') return showFavorites();
  if (value === 'formulas') return showFormulas();
  if (value === 'quiz') return showQuiz();

  if (value === 'newsletter') {
    window.open('https://tesinversion.substack.com/archive', '_blank', 'noopener');
    syncMobileCategorySelect();
    return;
  }

  if (value === 'all' || Object.prototype.hasOwnProperty.call(CATS, value)) {
    showAllCat(value);
  } else {
    syncMobileCategorySelect();
  }
}

function getCurrentMobileSection() {
  if (currentView === 'cat') return currentCat || 'all';
  if (currentView === 'search') return 'search';
  if (currentView === 'favorites') return 'favorites';
  if (currentView === 'quiz') return 'quiz';
  if (currentView === 'formulas') return 'formulas';
  return 'index';
}

function syncMobileCategorySelect(value) {
  const select = document.getElementById('mobileCatSelect');
  if (!select) return;

  const requested = value && value !== 'menu' ? value : getCurrentMobileSection();
  const valid = Array.from(select.options).some(option => option.value === requested);
  select.value = valid ? requested : getCurrentMobileSection();
  if (select.selectedIndex < 0) select.value = 'index';
}

function setActiveBtn(catKey) {
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));

  const btn = document.getElementById('cb-' + catKey);

  if (btn) {
    btn.classList.add('active');
  }

  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  if (catKey !== 'index') {
    const allNavBtn = document.getElementById('btnAll');

    if (allNavBtn) {
      allNavBtn.classList.add('active');
    }
  } else {
    const idxBtn = document.getElementById('btnIndex');

    if (idxBtn) {
      idxBtn.classList.add('active');
    }
  }

  syncMobileCategorySelect(catKey);
}


// ── SHOW INDEX ──
function getFormulaTerms() {
  return TERMS.filter(term => term.formula && String(term.formula).trim());
}

const FORMULA_NOTES = {"roic":"En nuestra calculadora: NOPAT = EBIT × (1 − tasa impositiva efectiva); capital invertido = patrimonio + deuda financiera CP + LP − valores negociables de corto plazo. El efectivo no se resta del capital invertido y se excluyen los arrendamientos de la deuda utilizada.","deudaneta":"La calculadora incluye en la caja total efectivo, equivalentes e inversiones líquidas a corto plazo. Aplica la metodología de posición financiera de la autora.","workingcapital":"Esta fórmula mide el capital de trabajo operativo comercial. El fondo de maniobra contable es activos corrientes menos pasivos corrientes. Usa ventas anuales para el porcentaje.","beneficio-neto":"Para el análisis utilizo el beneficio neto reportado disponible para los accionistas ordinarios, ajustado por dilución cuando está identificado. El beneficio contable no equivale a efectivo.","pyg":"Esquema simplificado: antes de impuestos también pueden existir otros ingresos y gastos no operativos; incorpora operaciones discontinuadas cuando corresponda.","cagr":"Usa un valor inicial positivo y los años transcurridos (no el número de observaciones). Multiplica por 100 para expresarlo en porcentaje.","fcf":"La calculadora aplica mi metodología de análisis. Utiliza el CAPEX de mantenimiento reportado o estimado y el Working Capital solo en negocios que dependen del inventario físico.","capex":"Las compras de PP&E pueden incluir mantenimiento y expansión. La depreciación y amortización no equivalen necesariamente al CAPEX de mantenimiento. Si no existe desglose, no se conoce la separación exacta.","goodwill":"Medición a la fecha de adquisición según NIIF 3. En una compra del 100% sin participación previa, se simplifica a precio menos activos netos identificables medidos a la fecha de adquisición.","eps":"Usa promedios ponderados del período, no las acciones al cierre. Ajusta el numerador diluido cuando corresponda y excluye efectos antidilutivos.","ffo":"Fórmula resumida: consulta la conciliación del REIT, incluidos los ajustes Nareit por participaciones no consolidadas y cambios de control aplicables.","affo":"No existe una definición única; consulta la conciliación de cada REIT y evita restar dos veces los mismos gastos.","peg-ratio":"Usa el crecimiento esperado expresado como número porcentual (30 para 30%), en un horizonte comparable. Si no es positivo, el indicador pierde utilidad.","cfo":"Método indirecto simplificado: un aumento de inventarios o cuentas por cobrar normalmente resta caja; un aumento de cuentas por pagar normalmente suma.","ev-fcf":"Para mantener coherencia, compara EV con flujo disponible para todos los proveedores de capital (FCFF). Si el flujo corresponde al accionista, utiliza un múltiplo de equity.","tasareinversion":"El crecimiento operativo estimado depende del retorno de nuevas inversiones y de una reinversión sostenible; el ROIC histórico no garantiza ese retorno.","fcfperaccion":"Usa acciones diluidas promedio del período y una definición consistente de FCF.","payoutratio":"Compara dividendos ordinarios y beneficio atribuible en períodos consistentes. Con beneficio nulo o negativo, la interpretación es limitada.","interest-coverage":"Un gasto de intereses nulo no permite calcular el cociente; un EBIT negativo requiere otra interpretación.","roe":"Usa beneficio y patrimonio atribuibles a los mismos titulares y un patrimonio promedio comparable.","roiic":"Un incremento del capital invertido igual a cero no permite calcular el cociente. Cambios negativos o extraordinarios requieren revisión.","arpu":"Utiliza ingresos y usuarios de la misma actividad y período; cuando sea posible, usa usuarios promedio.","amortizacion":"La fórmula corresponde al método lineal y supone valor residual cero; si existe valor residual, debe descontarse.","wacc":"Usa valores de mercado y tasas coherentes con el riesgo y la moneda de los flujos; el escudo fiscal depende de la deducibilidad de intereses.","sotp":"Resta deuda neta solo si los valores de las partes son valores empresariales; evita restarla nuevamente si son valores de equity."};
const FORMULA_TOOLS = {"pe":["per","Calcular valoración por PER"],"eps":["per","Calcular valoración por PER"],"fcf":["free-cash-flow","Calcular FCF"],"roic":["roic","Calcular ROIC"],"workingcapital":["working-capital","Calcular Working Capital"],"cagr":["cagr","Calcular CAGR"],"deudaneta":["posicion-financiera","Calcular posición financiera"],"ebitda":["ebitda","Calcular EBITDA y márgenes"],"ebit":["ebitda","Calcular EBITDA y márgenes"],"margenoperativo":["ebitda","Calcular EBITDA y márgenes"]};
function renderFormulaNote(term){const note=FORMULA_NOTES[term.id];return note?'<p class="formula-method-note">'+escapeHTML(note)+'</p>':'';}
function renderFormulaTool(term,cls){const tool=FORMULA_TOOLS[term.id];return tool?'<a class="'+cls+'" href="/calculadoras/'+tool[0]+'/">'+escapeHTML(tool[1])+' <span aria-hidden="true">→</span></a>':'';}
function filterFormulaTerms(query,category='all'){
 const q=normalizeForSearch(query);
 return getFormulaTerms().filter(t=>(category==='all'||t.cat===category)&&(!q||getSearchWords(q).every(w=>getIndexedTerm(t).primary.includes(w)||normalizeForSearch(t.formula).includes(w))));
}
function refreshFormulaList(){
 const rows=filterFormulaTerms(document.getElementById('formula-query').value,document.getElementById('formula-category').value);
 document.getElementById('formula-count').textContent=rows.length+' de '+getFormulaTerms().length+' fórmulas';
 document.getElementById('formula-results').innerHTML=rows.length?rows.map(renderFormulaCard).join(''):'<p class="formula-no-results">No encontramos fórmulas con esos filtros.</p>';
}
function copyFormula(id, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  const term = TERMS.find(item => item.id === id);

  if (!term || !term.formula) return;

  const button = event ? event.currentTarget : null;
  const formulaText = term.formula;

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(formulaText)
      .then(() => showFormulaCopiedState(button))
      .catch(() => fallbackCopyText(formulaText, button, showFormulaCopiedState));
  } else {
    fallbackCopyText(formulaText, button, showFormulaCopiedState);
  }
}

function showFormulaCopiedState(button) {
  if (!button) return;

  const originalText = button.textContent;

  button.textContent = 'Copiado';
  button.classList.add('copied');

  setTimeout(() => {
    button.textContent = originalText;
    button.classList.remove('copied');
  }, 1200);
}

function renderFormulaCard(term) {
  const category = CATS[term.cat] || {
    label: 'Sin categoría',
    bg: '#F3F4F6',
    color: '#374151',
    icon: '•'
  };

  let html = '<article class="formula-card" data-formula-id="' + escapeHTML(term.id) + '" aria-labelledby="formula-title-' + escapeHTML(term.id) + '">';
  html += '<div class="formula-card-head">';
  html += '<div>';
  html += '<h2 class="formula-card-title" id="formula-title-' + escapeHTML(term.id) + '">' + escapeHTML(term.es) + '</h2>';
  html += '<div class="formula-card-en">' + escapeHTML(term.en) + '</div>';
  html += '</div>';
  html += '<span class="formula-card-badge" style="background:' + escapeHTML(category.bg) + ';color:' + escapeHTML(category.color) + '">' + escapeHTML(category.icon) + ' ' + escapeHTML(category.label) + '</span>';
  html += '</div>';

  html += '<div class="formula-card-box">';
  html += '<div class="formula-card-label">Fórmula</div>';
  html += '<div class="formula-card-text">' + escapeHTML(term.formula) + '</div>';
  html += '</div>';

  html += renderFormulaNote(term);
  html += '<div class="formula-card-actions">';
  html += renderFormulaTool(term,'formula-action-btn');
  html += '<button class="formula-action-btn" type="button" onclick="goToTerm(\'' + escapeHTML(term.id) + '\')">Ver término</button>';
  html += '<button class="formula-action-btn" type="button" onclick="copyFormula(\'' + escapeHTML(term.id) + '\', event)">Copiar fórmula</button>';
  html += '</div>';

  html += '</article>';

  return html;
}

function showQuiz(options = {}) {
saveLastAppView('quiz');
  closeAc();

  currentView = 'quiz';
  currentCat = null;

  clearTermHash();
clearAppRouteHash();

if (options.updateHash !== false) {
  updateAppRouteHash('test');
}

syncMobileCategorySelect('quiz');

  document.querySelectorAll('.cat-btn').forEach(button => button.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(button => button.classList.remove('active'));

  const quizButton = document.getElementById('btnQuiz');

  if (quizButton) {
    quizButton.classList.add('active');
  }

  const content = document.getElementById('mainContent');

  content.innerHTML =
    '<div class="quiz-hero">' +
      '<div class="quiz-hero-eyebrow">Test del Inversor</div>' +
      '<h2>Prueba tus conocimientos</h2>' +
      '<p>Repasa conceptos clave del diccionario con preguntas cortas por nivel. La idea no es memorizar términos, sino comprobar si realmente entiendes cómo se usan en análisis de empresas, valoración y mercado financiero.</p>' +
    '</div>' +

    '<div class="quiz-section-title">' +
      '<h3>Elige tu nivel</h3>' +
      '<p>Estos tests están pensados para medir tu comprensión de conceptos financieros, desde lo más básico hasta análisis más avanzado.</p>' +
    '</div>' +

    '<div class="quiz-level-grid">' +

      '<div class="quiz-level-card">' +
        '<div class="quiz-level-icon">🌱</div>' +
        '<h3>Básico</h3>' +
        '<p>Para repasar los conceptos esenciales: acciones, bolsa, índices, dividendos, capitalización bursátil y términos iniciales.</p>' +
        '<div class="quiz-level-meta">Ideal si estás empezando · 5 preguntas</div>' +
        '<button class="quiz-level-btn" type="button" onclick="startQuizLevel(\'basico\')">Empezar nivel básico</button>' +
      '</div>' +

      '<div class="quiz-level-card">' +
        '<div class="quiz-level-icon">📊</div>' +
        '<h3>Intermedio</h3>' +
        '<p>Para practicar métricas financieras, márgenes, flujo de caja, deuda, rentabilidad y lectura de estados financieros.</p>' +
        '<div class="quiz-level-meta">Para conectar conceptos · 5 preguntas</div>' +
        '<button class="quiz-level-btn" type="button" onclick="startQuizLevel(\'intermedio\')">Empezar nivel intermedio</button>' +
      '</div>' +

      '<div class="quiz-level-card">' +
        '<div class="quiz-level-icon">🏛️</div>' +
        '<h3>Avanzado</h3>' +
        '<p>Para probar conceptos más exigentes: valoración, WACC, DCF, SOTP, ROIC, reinversión y análisis más profundo.</p>' +
        '<div class="quiz-level-meta">Para afinar criterio inversor · 5 preguntas</div>' +
        '<button class="quiz-level-btn" type="button" onclick="startQuizLevel(\'avanzado\')">Empezar nivel avanzado</button>' +
      '</div>' +

    '</div>' +

    '<div class="quiz-profile-feature">' +
      '<div>' +
        '<div class="quiz-profile-kicker">Descubre tu perfil</div>' +
        '<h3>¿Qué tipo de inversor eres?</h3>' +
        '<p>Responde preguntas sobre cómo piensas al invertir y descubre qué estilo se parece más a tu forma de analizar empresas: calidad, crecimiento, valor, contrarian, indexado o dividendos.</p>' +
        '<div class="quiz-profile-actions">' +
          '<button class="quiz-level-btn" type="button" onclick="startInvestorProfileTest()">Descubrir mi perfil</button>' +
        '</div>' +
      '</div>' +
      '<div class="quiz-profile-icon">🧭</div>' +
    '</div>' +

    getFooterHTML();

  updateBackToTopVisibility();
}
const QUIZ_QUESTIONS_PER_TEST = 5;

const QUIZ_QUESTIONS = {
  basico: [
    {
      level: 'basico',
      question: '¿Qué representa una acción?',
      options: [
        'Una deuda que la empresa tiene con el inversor',
        'Una pequeña parte de la propiedad de una empresa',
        'Un préstamo que el inversor le hace al gobierno',
        'Una comisión que cobra el bróker'
      ],
      correct: 1,
      explanation: 'Una acción representa una participación en la propiedad de una empresa. Quien compra una acción se convierte en dueño de una pequeña parte del negocio.',
      termId: 'accion'
    },
    {
      level: 'basico',
      question: '¿Cuál es la función principal de una bolsa de valores?',
      options: [
        'Garantizar que todas las acciones suban de precio',
        'Prestar dinero directamente a las empresas',
        'Facilitar la compra y venta organizada de valores financieros',
        'Decidir cuánto dividendo debe pagar cada empresa'
      ],
      correct: 2,
      explanation: 'La bolsa de valores es un mercado organizado donde compradores y vendedores negocian activos financieros bajo ciertas reglas.',
      termId: 'bolsa'
    },
    {
      level: 'basico',
      question: '¿Qué mide la capitalización bursátil de una empresa?',
      options: [
        'El valor total de mercado de sus acciones',
        'La deuda total que tiene la empresa',
        'El efectivo disponible en caja',
        'Las ventas generadas durante el año'
      ],
      correct: 0,
      explanation: 'La capitalización bursátil se calcula multiplicando el precio de la acción por el número de acciones en circulación. Representa el valor que el mercado asigna al equity de la empresa.',
      termId: 'marketcap'
    },
    {
      level: 'basico',
      question: 'Si una empresa tiene 100 millones de acciones y cada acción cotiza a $50, ¿cuál es su capitalización bursátil?',
      options: [
        '$50 millones',
        '$500 millones',
        '$5.000 millones',
        '$100.000 millones'
      ],
      correct: 2,
      explanation: 'La capitalización bursátil se calcula multiplicando precio por acción × acciones en circulación. En este caso: $50 × 100 millones = $5.000 millones.',
      termId: 'marketcap'
    },
    {
      level: 'basico',
      question: '¿Qué es un índice bursátil?',
      options: [
        'Una acción individual de una empresa grande',
        'Un indicador que refleja el comportamiento de un grupo de acciones',
        'Una cuenta bancaria para invertir',
        'Una medida de la deuda de una empresa'
      ],
      correct: 1,
      explanation: 'Un índice bursátil agrupa varias acciones y permite observar cómo se comporta un mercado, sector o grupo de empresas.',
      termId: 'bursatil'
    },
    {
      level: 'basico',
      question: '¿Qué representa el S&P 500?',
      options: [
        'Las 500 empresas más pequeñas de Estados Unidos',
        'Un grupo de aproximadamente 500 grandes empresas que cotizan en Estados Unidos',
        'Solo empresas tecnológicas del Nasdaq',
        'Un fondo de inversión privado'
      ],
      correct: 1,
      explanation: 'El S&P 500 reúne aproximadamente 500 grandes empresas cotizadas en Estados Unidos y suele usarse como referencia del mercado estadounidense.',
      termId: 'sp500'
    },
    {
      level: 'basico',
      question: '¿Qué diferencia básica tiene el Nasdaq-100 frente al S&P 500?',
      options: [
        'El Nasdaq-100 incluye solo empresas europeas',
        'El Nasdaq-100 está más concentrado en empresas tecnológicas y de innovación',
        'El Nasdaq-100 no cotiza en bolsa',
        'El Nasdaq-100 solo incluye bancos y aseguradoras'
      ],
      correct: 1,
      explanation: 'El Nasdaq-100 reúne 100 grandes empresas no financieras del Nasdaq y suele tener una alta exposición a tecnología e innovación.',
      termId: 'nasdaq100'
    },
    {
      level: 'basico',
      question: '¿Qué hace un bróker?',
      options: [
        'Decide qué empresas deben subir o bajar en bolsa',
        'Intermedia para que el inversor pueda comprar y vender activos financieros',
        'Garantiza una rentabilidad mínima anual',
        'Emite las acciones de todas las empresas'
      ],
      correct: 1,
      explanation: 'Un bróker es el intermediario autorizado que permite comprar y vender acciones u otros valores en los mercados financieros.',
      termId: 'broker'
    },
    {
      level: 'basico',
      question: '¿Qué es una IPO?',
      options: [
        'La compra de una empresa por otra',
        'El pago de dividendos a los accionistas',
        'La primera vez que una empresa privada ofrece sus acciones al público',
        'Una caída fuerte del mercado bursátil'
      ],
      correct: 2,
      explanation: 'Una IPO es el proceso mediante el cual una empresa privada sale a bolsa y ofrece sus acciones al público por primera vez.',
      termId: 'ipo'
    },
    {
      level: 'basico',
      question: '¿Qué suele buscar una empresa al hacer una IPO?',
      options: [
        'Recaudar capital y permitir que sus acciones coticen públicamente',
        'Eliminar todas sus deudas automáticamente',
        'Evitar publicar información financiera',
        'Dejar de tener accionistas'
      ],
      correct: 0,
      explanation: 'Una IPO permite a una empresa recaudar capital y convertirse en una compañía pública cuyas acciones pueden comprarse y venderse en bolsa.',
      termId: 'ipo'
    },
    {
      level: 'basico',
      question: '¿Qué es una OPA?',
      options: [
        'Una oferta pública para comprar acciones de otra empresa',
        'Una fórmula para calcular dividendos',
        'Un tipo de índice bursátil',
        'Una comisión que cobra el mercado'
      ],
      correct: 0,
      explanation: 'Una OPA ocurre cuando una empresa o inversor hace una oferta pública para comprar acciones de otra compañía, normalmente buscando una participación significativa o el control.',
      termId: 'opa'
    },
    {
      level: 'basico',
      question: '¿Qué significa que una OPA incluya una prima?',
      options: [
        'Que el comprador ofrece un precio superior al precio de mercado',
        'Que la empresa deja de cotizar inmediatamente',
        'Que los accionistas reciben menos dinero por sus acciones',
        'Que la operación no necesita aprobación'
      ],
      correct: 0,
      explanation: 'La prima es el precio adicional que el comprador ofrece sobre la cotización actual para hacer más atractiva la venta para los accionistas.',
      termId: 'opa'
    },
    {
      level: 'basico',
      question: '¿Qué es un dividendo?',
      options: [
        'Una parte de las ganancias que una empresa puede repartir a sus accionistas',
        'Una deuda que el accionista tiene con la empresa',
        'Una comisión obligatoria del bróker',
        'Una pérdida contable de la empresa'
      ],
      correct: 0,
      explanation: 'Un dividendo es una distribución de beneficios que una empresa puede pagar a sus accionistas. No todas las empresas pagan dividendos.',
      termId: 'dividendos'
    },
    {
      level: 'basico',
      question: 'Si una empresa no paga dividendos, ¿significa necesariamente que es una mala inversión?',
      options: [
        'Sí, toda buena empresa debe pagar dividendos',
        'No necesariamente; puede estar reinvirtiendo sus beneficios para crecer',
        'Sí, porque no genera ingresos',
        'No, porque entonces no tiene acciones en circulación'
      ],
      correct: 1,
      explanation: 'Algunas empresas prefieren reinvertir sus beneficios en el negocio en lugar de repartir dividendos. Eso puede tener sentido si logran reinvertir con buena rentabilidad.',
      termId: 'dividendos'
    },
    {
      level: 'basico',
      question: '¿Qué es un ETF?',
      options: [
        'Un fondo que cotiza en bolsa y puede agrupar muchos activos',
        'Una acción que solo se puede comprar una vez al año',
        'Una deuda de corto plazo emitida por una empresa',
        'Un impuesto sobre las ganancias de capital'
      ],
      correct: 0,
      explanation: 'Un ETF es un fondo cotizado en bolsa que permite invertir en una canasta de activos, como acciones, bonos, sectores o índices.',
      termId: 'etf'
    },
    {
      level: 'basico',
      question: '¿Por qué muchos inversores usan ETFs?',
      options: [
        'Porque garantizan no perder dinero',
        'Porque permiten diversificar de forma simple y con costos generalmente bajos',
        'Porque eliminan todos los riesgos del mercado',
        'Porque solo invierten en una empresa específica'
      ],
      correct: 1,
      explanation: 'Los ETFs permiten acceder a muchos activos con una sola inversión, lo que facilita la diversificación. Aun así, siguen teniendo riesgo de mercado.',
      termId: 'etf'
    },
    {
      level: 'basico',
      question: '¿Qué significa diversificar una inversión?',
      options: [
        'Poner todo el dinero en una sola empresa',
        'Comprar y vender acciones todos los días',
        'Repartir la inversión entre distintos activos para no depender de uno solo',
        'Invertir únicamente en empresas grandes'
      ],
      correct: 2,
      explanation: 'Diversificar significa distribuir el capital entre diferentes activos, sectores o regiones para reducir la dependencia de una sola inversión.',
      termId: 'diversificacion'
    },
    {
      level: 'basico',
      question: '¿Cuál de estas frases describe mejor el riesgo en inversión?',
      options: [
        'El riesgo desaparece si una empresa es conocida',
        'El riesgo es la posibilidad de que el resultado sea diferente al esperado',
        'El riesgo solo existe cuando se invierte en empresas pequeñas',
        'El riesgo siempre significa perder todo el dinero'
      ],
      correct: 1,
      explanation: 'En inversión, el riesgo se relaciona con la incertidumbre sobre los resultados futuros. No siempre significa perderlo todo, pero sí que el resultado puede ser distinto al esperado.',
      termId: 'riesgo'
    },
    {
      level: 'basico',
      question: '¿Qué significa que una acción sea líquida?',
      options: [
        'Que la empresa vende productos líquidos',
        'Que se puede comprar o vender con relativa facilidad en el mercado',
        'Que no tiene deuda',
        'Que siempre paga dividendos'
      ],
      correct: 1,
      explanation: 'La liquidez se refiere a la facilidad con la que un activo puede comprarse o venderse sin afectar demasiado su precio.',
      termId: 'liquidez'
    },
    {
      level: 'basico',
      question: '¿Qué es el mercado alcista?',
      options: [
        'Un periodo en el que los precios suelen subir y predomina el optimismo',
        'Un mercado donde solo se negocian bonos',
        'Una caída fuerte y prolongada de los precios',
        'Una bolsa exclusiva para empresas tecnológicas'
      ],
      correct: 0,
      explanation: 'Un mercado alcista se caracteriza por subidas sostenidas de precios y un sentimiento generalmente positivo entre los inversores.',
      termId: 'mercado-alcista'
    }
  ],
  intermedio: [
  {
    level: 'intermedio',
    question: '¿Qué representan los ingresos de una empresa?',
    options: [
      'El dinero que queda después de pagar todos los gastos',
      'El total de ventas o facturación generada antes de descontar costos y gastos',
      'El efectivo disponible en la cuenta bancaria',
      'El valor total de la empresa en bolsa'
    ],
    correct: 1,
    explanation: 'Los ingresos representan lo que la empresa vende o factura antes de restar costos, gastos, impuestos o intereses. Son el punto de partida del estado de resultados.',
    termId: 'ingresos'
  },
  {
    level: 'intermedio',
    question: 'Si una empresa aumenta sus ingresos, ¿significa necesariamente que está ganando más dinero?',
    options: [
      'Sí, si vende más siempre gana más',
      'No necesariamente, porque sus costos y gastos también pueden estar aumentando',
      'Sí, porque los ingresos son iguales al beneficio neto',
      'No, porque los ingresos no aparecen en los estados financieros'
    ],
    correct: 1,
    explanation: 'Una empresa puede vender más, pero si sus costos crecen más rápido que sus ingresos, su rentabilidad puede empeorar. Por eso hay que mirar también márgenes y beneficios.',
    termId: 'ingresos'
  },
  {
    level: 'intermedio',
    question: '¿Qué mide el margen bruto?',
    options: [
      'Cuánta deuda tiene la empresa',
      'Qué porcentaje de los ingresos queda después de cubrir el costo directo de producir o vender',
      'Cuánto efectivo tiene la empresa en caja',
      'El precio de la acción dividido entre las ventas'
    ],
    correct: 1,
    explanation: 'El margen bruto muestra qué parte de las ventas queda después de restar los costos directos asociados al producto o servicio vendido.',
    termId: 'margenbruto'
  },
  {
    level: 'intermedio',
    question: 'Una empresa tiene ingresos de $1.000 millones y costo de ventas de $600 millones. ¿Cuál es su margen bruto?',
    options: [
      '20%',
      '30%',
      '40%',
      '60%'
    ],
    correct: 2,
    explanation: 'La utilidad bruta es $1.000 millones − $600 millones = $400 millones. El margen bruto es $400 millones / $1.000 millones = 40%.',
    termId: 'margenbruto'
  },
  {
    level: 'intermedio',
    question: '¿Qué mide el margen operativo?',
    options: [
      'La rentabilidad del negocio después de costos y gastos operativos, antes de intereses e impuestos',
      'El rendimiento total de una acción en bolsa',
      'El porcentaje de deuda sobre activos',
      'El efectivo que queda después de pagar dividendos'
    ],
    correct: 0,
    explanation: 'El margen operativo muestra qué parte de los ingresos queda como beneficio operativo después de cubrir los costos y gastos necesarios para operar el negocio.',
    termId: 'margenoperativo'
  },
  {
    level: 'intermedio',
    question: '¿Qué es el EBITDA?',
    options: [
      'El beneficio neto después de impuestos',
      'Una aproximación al resultado operativo antes de intereses, impuestos, depreciación y amortización',
      'El flujo de caja libre de la empresa',
      'El valor total de mercado de las acciones'
    ],
    correct: 1,
    explanation: 'El EBITDA intenta mostrar el resultado operativo antes de ciertos gastos contables y financieros. Es útil, pero no debe confundirse con flujo de caja.',
    termId: 'ebitda'
  },
  {
    level: 'intermedio',
    question: '¿Cuál es una limitación importante del EBITDA?',
    options: [
      'Que siempre es negativo',
      'Que incluye dividendos pagados',
      'Que puede ignorar necesidades reales de inversión como CAPEX',
      'Que solo se usa en empresas pequeñas'
    ],
    correct: 2,
    explanation: 'El EBITDA no descuenta inversiones de capital necesarias para mantener o hacer crecer el negocio. Por eso puede verse bien aunque la empresa requiera mucho efectivo para operar.',
    termId: 'ebitda'
  },
  {
    level: 'intermedio',
    question: '¿Cuál es la diferencia básica entre EBIT y EBITDA?',
    options: [
      'El EBIT excluye depreciación y amortización, el EBITDA no',
      'El EBITDA incluye deuda neta, el EBIT no',
      'El EBIT descuenta depreciación y amortización, mientras que el EBITDA las suma de vuelta',
      'No existe ninguna diferencia entre ambos'
    ],
    correct: 2,
    explanation: 'El EBIT representa el beneficio operativo después de depreciación y amortización. El EBITDA parte del resultado operativo y suma esos cargos de vuelta.',
    termId: 'ebit'
  },
  {
    level: 'intermedio',
    question: '¿Qué representa el beneficio neto?',
    options: [
      'El dinero que la empresa recibe por ventas antes de costos',
      'El resultado final después de descontar costos, gastos, intereses e impuestos',
      'El valor de mercado de la empresa',
      'La cantidad de efectivo que siempre queda disponible para repartir'
    ],
    correct: 1,
    explanation: 'El beneficio neto es la ganancia final contable de la empresa después de todos los costos, gastos, intereses e impuestos.',
    termId: 'beneficio-neto'
  },
  {
    level: 'intermedio',
    question: '¿Por qué el beneficio neto no siempre refleja el efectivo real generado por una empresa?',
    options: [
      'Porque puede incluir partidas contables que no implican entrada o salida inmediata de efectivo',
      'Porque nunca aparece en los estados financieros',
      'Porque siempre es igual al flujo de caja libre',
      'Porque solo se calcula en empresas con dividendos'
    ],
    correct: 0,
    explanation: 'El beneficio neto puede verse afectado por depreciación, amortización, provisiones, impuestos diferidos u otros elementos contables. Por eso también conviene revisar el flujo de caja.',
    termId: 'beneficio-neto'
  },
  {
    level: 'intermedio',
    question: '¿Qué mide el EPS o beneficio por acción?',
    options: [
      'La deuda total dividida entre los activos',
      'El beneficio neto correspondiente a cada acción en circulación',
      'El dividendo pagado por cada dólar invertido',
      'El precio de la acción dividido entre las ventas'
    ],
    correct: 1,
    explanation: 'El EPS muestra cuánto beneficio neto corresponde a cada acción. Se calcula dividiendo el beneficio neto entre el número de acciones en circulación.',
    termId: 'eps'
  },
  {
    level: 'intermedio',
    question: 'Si una empresa recompra acciones y mantiene el mismo beneficio neto, ¿qué puede pasar con su EPS?',
    options: [
      'Puede subir, porque hay menos acciones entre las que repartir el mismo beneficio',
      'Siempre baja, porque la recompra destruye beneficios',
      'No cambia nunca',
      'Se convierte automáticamente en dividendo'
    ],
    correct: 0,
    explanation: 'Si el beneficio neto se mantiene igual pero hay menos acciones en circulación, el beneficio por acción puede aumentar.',
    termId: 'eps'
  },
  {
    level: 'intermedio',
    question: '¿Qué es el CAPEX?',
    options: [
      'El gasto en intereses de la deuda',
      'La inversión en activos de largo plazo, como fábricas, maquinaria, tiendas o infraestructura',
      'El beneficio neto ajustado por inflación',
      'El efectivo que se reparte como dividendo'
    ],
    correct: 1,
    explanation: 'El CAPEX representa inversiones de capital en activos que la empresa espera usar durante varios años. Puede ser de mantenimiento o de crecimiento.',
    termId: 'capex'
  },
  {
    level: 'intermedio',
    question: '¿Qué mide el Free Cash Flow o flujo de caja libre?',
    options: [
      'El efectivo que queda después de operar el negocio y realizar las inversiones necesarias',
      'Las ventas totales de la empresa',
      'El beneficio antes de intereses e impuestos',
      'El valor contable de los activos'
    ],
    correct: 0,
    explanation: 'El flujo de caja libre intenta medir el efectivo que queda disponible después de cubrir las operaciones y el CAPEX necesario. Es clave para valorar la capacidad real de generar caja.',
    termId: 'fcf'
  },
  {
    level: 'intermedio',
    question: 'Una empresa reporta mucho beneficio neto, pero poco flujo de caja libre. ¿Qué deberías revisar?',
    options: [
      'Si el precio de la acción subió ese día',
      'Si hay mucho CAPEX, cambios en capital de trabajo o partidas contables afectando la caja',
      'Si la empresa tiene un logo conocido',
      'Si el dividendo es alto, porque eso siempre resuelve el problema'
    ],
    correct: 1,
    explanation: 'Una diferencia grande entre beneficio neto y flujo de caja libre puede deberse a inversiones elevadas, cuentas por cobrar, inventarios, pagos pendientes u otros elementos que afectan la caja.',
    termId: 'fcf'
  },
  {
    level: 'intermedio',
    question: '¿Qué es la deuda neta?',
    options: [
      'La deuda total menos el efectivo y equivalentes de efectivo',
      'El beneficio neto menos dividendos',
      'Los ingresos menos el costo de ventas',
      'El valor de mercado de las acciones menos los activos'
    ],
    correct: 0,
    explanation: 'La deuda neta muestra la deuda financiera de la empresa después de considerar el efectivo disponible. Ayuda a entender mejor su nivel real de apalancamiento.',
    termId: 'deudaneta'
  },
  {
    level: 'intermedio',
    question: '¿Qué representa el working capital o capital de trabajo?',
    options: [
      'La diferencia entre activos corrientes y pasivos corrientes',
      'El valor total de las acciones en bolsa',
      'El beneficio operativo antes de impuestos',
      'La deuda total de largo plazo'
    ],
    correct: 0,
    explanation: 'El capital de trabajo mide recursos de corto plazo del negocio. Ayuda a entender si la empresa necesita financiar inventarios, cuentas por cobrar u otras operaciones del día a día.',
    termId: 'workingcapital'
  },
  {
    level: 'intermedio',
    question: '¿Qué mide el ROE?',
    options: [
      'La rentabilidad generada sobre el patrimonio de los accionistas',
      'La deuda sobre ventas',
      'El margen bruto de la empresa',
      'La rotación de inventarios'
    ],
    correct: 0,
    explanation: 'El ROE mide qué tan rentable es una empresa en relación con el capital aportado y acumulado por los accionistas.',
    termId: 'roe'
  },
  {
    level: 'intermedio',
    question: '¿Por qué un ROE muy alto no siempre significa que una empresa sea excelente?',
    options: [
      'Porque puede estar inflado por un alto nivel de deuda o por una base de patrimonio muy pequeña',
      'Porque el ROE solo se usa para bancos',
      'Porque un ROE alto siempre significa pérdidas futuras',
      'Porque el ROE no tiene relación con la rentabilidad'
    ],
    correct: 0,
    explanation: 'Un ROE elevado puede ser positivo, pero también puede deberse a mucho apalancamiento o a un patrimonio reducido. Por eso conviene analizarlo junto con deuda, ROA y ROIC.',
    termId: 'roe'
  },
  {
    level: 'intermedio',
    question: '¿Qué diferencia básica hay entre el estado de resultados y el flujo de caja?',
    options: [
      'El estado de resultados muestra ingresos y gastos contables; el flujo de caja muestra entradas y salidas de efectivo',
      'Ambos muestran exactamente lo mismo',
      'El flujo de caja solo muestra el precio de la acción',
      'El estado de resultados solo se usa para empresas que pagan dividendos'
    ],
    correct: 0,
    explanation: 'El estado de resultados muestra rentabilidad contable, mientras que el flujo de caja permite ver cómo entra y sale el efectivo real del negocio.',
    termId: 'cfo'
  }
],
  avanzado: [
  {
    level: 'avanzado',
    question: '¿Qué mide mejor el ROIC?',
    options: [
      'Qué tan rápido sube el precio de la acción',
      'Qué rentabilidad genera la empresa sobre el capital que necesita para operar',
      'Cuánto dividendo paga la empresa sobre su precio de mercado',
      'Cuántas acciones tiene la empresa en circulación'
    ],
    correct: 1,
    explanation: 'El ROIC mide la rentabilidad que una empresa obtiene sobre el capital invertido en el negocio. Es una métrica clave para evaluar la calidad económica de una empresa.',
    termId: 'roic'
  },
  {
    level: 'avanzado',
    question: '¿Por qué un ROIC alto puede ser una señal positiva?',
    options: [
      'Porque garantiza que la acción subirá',
      'Porque indica que la empresa puede generar buenos retornos sobre el capital que utiliza',
      'Porque significa que la empresa no tiene competencia',
      'Porque siempre implica que la empresa está barata'
    ],
    correct: 1,
    explanation: 'Un ROIC alto puede indicar que el negocio convierte bien el capital en beneficios. Sin embargo, también hay que analizar si ese retorno es sostenible y si la empresa puede reinvertir a tasas atractivas.',
    termId: 'roic'
  },
  {
    level: 'avanzado',
    question: '¿Qué mide el ROIIC?',
    options: [
      'La rentabilidad generada sobre el capital adicional reinvertido en el negocio',
      'El dividendo pagado durante el último año',
      'El margen operativo antes de impuestos',
      'El valor contable por acción'
    ],
    correct: 0,
    explanation: 'El ROIIC ayuda a evaluar si el capital nuevo que la empresa reinvierte está generando retornos atractivos. Es útil para analizar si el crecimiento realmente crea valor.',
    termId: 'roiic'
  },
  {
    level: 'avanzado',
    question: 'Una empresa tiene ROIC alto, pero ya no encuentra oportunidades para reinvertir con buenos retornos. ¿Qué podría pasar?',
    options: [
      'Su crecimiento futuro podría ser limitado, aunque el negocio siga siendo rentable',
      'Su valoración siempre debería duplicarse',
      'Su deuda desaparece automáticamente',
      'Su margen bruto deja de importar'
    ],
    correct: 0,
    explanation: 'Una empresa puede ser excelente, pero si no tiene dónde reinvertir capital a buenos retornos, su crecimiento puede desacelerarse. En esos casos, puede devolver capital vía dividendos o recompras.',
    termId: 'tasareinversion'
  },
  {
    level: 'avanzado',
    question: '¿Por qué el crecimiento no siempre crea valor para los accionistas?',
    options: [
      'Porque crecer siempre destruye valor',
      'Porque si la empresa reinvierte capital a retornos bajos, puede crecer pero destruir valor económico',
      'Porque solo importan los dividendos',
      'Porque el crecimiento no aparece en ningún estado financiero'
    ],
    correct: 1,
    explanation: 'El crecimiento crea valor cuando la empresa reinvierte capital a retornos superiores a su costo de capital. Si crece con retornos pobres, puede vender más pero generar menos valor económico.',
    termId: 'roic'
  },
  {
    level: 'avanzado',
    question: '¿Qué representa el WACC en una valoración?',
    options: [
      'El costo promedio ponderado del capital que financia la empresa',
      'El margen bruto promedio de la industria',
      'El dividendo esperado por acción',
      'La deuda neta dividida entre ventas'
    ],
    correct: 0,
    explanation: 'El WACC representa el costo promedio ponderado entre capital propio y deuda. En una valoración, se usa como tasa de descuento para traer flujos futuros a valor presente.',
    termId: 'wacc'
  },
  {
    level: 'avanzado',
    question: 'En un modelo DCF, si sube la tasa de descuento, ¿qué suele pasar con el valor presente de los flujos futuros?',
    options: [
      'Sube automáticamente',
      'Baja, porque los flujos futuros valen menos en el presente',
      'No cambia',
      'Se convierte en Enterprise Value'
    ],
    correct: 1,
    explanation: 'Una tasa de descuento más alta reduce el valor presente de los flujos futuros. Por eso el WACC tiene un impacto tan fuerte en los modelos DCF.',
    termId: 'dcf'
  },
  {
    level: 'avanzado',
    question: '¿Cuál es una de las mayores debilidades de un DCF?',
    options: [
      'Que no permite proyectar flujos de caja',
      'Que depende mucho de supuestos como crecimiento, márgenes, reinversión y tasa de descuento',
      'Que solo sirve para empresas sin ingresos',
      'Que ignora completamente el flujo de caja libre'
    ],
    correct: 1,
    explanation: 'El DCF puede ser muy útil, pero es sensible a los supuestos. Pequeños cambios en crecimiento, margen terminal o tasa de descuento pueden cambiar mucho la valoración.',
    termId: 'dcf'
  },
  {
    level: 'avanzado',
    question: '¿Qué busca estimar el valor intrínseco?',
    options: [
      'El precio exacto de la acción mañana',
      'El valor económico razonable de un activo según sus fundamentos',
      'El precio máximo histórico de la acción',
      'La cantidad de acciones en circulación'
    ],
    correct: 1,
    explanation: 'El valor intrínseco intenta estimar cuánto vale realmente un activo según sus flujos de caja, calidad, riesgo, crecimiento y otros fundamentos.',
    termId: 'intrinseco'
  },
  {
    level: 'avanzado',
    question: '¿Qué es el margen de seguridad?',
    options: [
      'Comprar con una diferencia favorable entre precio y valor estimado',
      'Comprar solo empresas que pagan dividendos',
      'Evitar cualquier empresa con deuda',
      'Usar siempre el múltiplo P/E más bajo del mercado'
    ],
    correct: 0,
    explanation: 'El margen de seguridad consiste en comprar por debajo del valor estimado para reducir el riesgo de error en los supuestos o en el análisis.',
    termId: 'margenseguridad'
  },
  {
    level: 'avanzado',
    question: '¿Cuál es la diferencia clave entre precio y valor?',
    options: [
      'El precio es lo que se paga en el mercado; el valor es lo que se estima que vale el negocio según sus fundamentos',
      'Precio y valor siempre son exactamente lo mismo',
      'El valor solo existe en empresas que pagan dividendos',
      'El precio solo aplica a bonos, no a acciones'
    ],
    correct: 0,
    explanation: 'El precio es observable en el mercado. El valor requiere análisis. Una oportunidad puede aparecer cuando existe una diferencia significativa entre ambos.',
    termId: 'intrinseco'
  },
  {
    level: 'avanzado',
    question: '¿Para qué sirve una valoración SOTP?',
    options: [
      'Para valorar una empresa con varios negocios o participaciones por separado y luego sumar las partes',
      'Para calcular únicamente el dividendo por acción',
      'Para medir la volatilidad diaria de una acción',
      'Para comparar empresas solo por su precio por acción'
    ],
    correct: 0,
    explanation: 'El SOTP se usa cuando una empresa tiene divisiones, negocios o participaciones distintas que conviene valorar por separado para estimar mejor el valor total.',
    termId: 'sotp'
  },
  {
    level: 'avanzado',
    question: '¿Cuándo puede ser especialmente útil el SOTP?',
    options: [
      'Cuando una empresa es un holding o conglomerado con negocios muy diferentes',
      'Cuando la empresa solo vende un producto sencillo',
      'Cuando no existe deuda neta',
      'Cuando el precio de la acción no se mueve'
    ],
    correct: 0,
    explanation: 'El SOTP es útil en conglomerados, holdings o empresas con varias divisiones, porque un solo múltiplo puede ocultar el valor real de cada parte.',
    termId: 'sotp'
  },
  {
    level: 'avanzado',
    question: '¿Qué representa el Enterprise Value?',
    options: [
      'El valor total del negocio considerando equity, deuda y efectivo',
      'Únicamente el precio de la acción',
      'Solo el efectivo disponible en caja',
      'El beneficio neto acumulado de la empresa'
    ],
    correct: 0,
    explanation: 'El Enterprise Value intenta medir el valor total del negocio, no solo el valor de mercado del equity. Por eso incorpora deuda, efectivo y otros ajustes.',
    termId: 'ev'
  },
  {
    level: 'avanzado',
    question: '¿Por qué EV/EBITDA puede ser más útil que P/E al comparar empresas con deuda diferente?',
    options: [
      'Porque EV/EBITDA considera el valor total del negocio, incluyendo deuda neta',
      'Porque EV/EBITDA siempre da un número más bajo',
      'Porque el P/E solo se usa en empresas tecnológicas',
      'Porque EV/EBITDA ignora completamente la estructura de capital'
    ],
    correct: 0,
    explanation: 'EV/EBITDA compara el valor total de la empresa con una medida operativa antes de intereses. Por eso puede ayudar cuando las empresas tienen estructuras de deuda diferentes.',
    termId: 'evebitda'
  },
  {
    level: 'avanzado',
    question: '¿Por qué un P/E bajo no siempre significa que una acción está barata?',
    options: [
      'Porque puede reflejar caída esperada de beneficios, baja calidad o riesgos elevados',
      'Porque el P/E bajo siempre significa oportunidad',
      'Porque el P/E no usa beneficios',
      'Porque solo importa el precio por acción'
    ],
    correct: 0,
    explanation: 'Un múltiplo bajo puede indicar infravaloración, pero también puede reflejar problemas reales del negocio, deterioro de beneficios o riesgos que el mercado está descontando.',
    termId: 'pe'
  },
  {
    level: 'avanzado',
    question: '¿Qué es un moat o ventaja competitiva sostenible?',
    options: [
      'Una característica que permite a una empresa defender su rentabilidad frente a competidores',
      'Una caída temporal en el precio de la acción',
      'Una deuda de largo plazo',
      'Una fórmula para calcular CAPEX'
    ],
    correct: 0,
    explanation: 'Un moat es una ventaja competitiva que ayuda a una empresa a proteger sus márgenes, retornos y posición de mercado durante el tiempo.',
    termId: 'moat'
  },
  {
    level: 'avanzado',
    question: '¿Cuál de estas situaciones puede indicar una ventaja competitiva más fuerte?',
    options: [
      'ROIC alto y estable durante muchos años',
      'Margen neto negativo de forma recurrente',
      'Caída constante de ingresos sin explicación',
      'Aumento permanente de deuda para cubrir pérdidas'
    ],
    correct: 0,
    explanation: 'Un ROIC alto y sostenido puede ser una señal de ventaja competitiva, especialmente si se mantiene frente a competencia y ciclos económicos.',
    termId: 'moat'
  },
  {
    level: 'avanzado',
    question: '¿Por qué las recompras de acciones no siempre crean valor?',
    options: [
      'Porque solo crean valor si se hacen a precios razonables o por debajo del valor intrínseco',
      'Porque toda recompra destruye valor',
      'Porque las recompras eliminan el flujo de caja libre',
      'Porque las recompras solo existen en empresas sin beneficios'
    ],
    correct: 0,
    explanation: 'Una recompra puede ser positiva si la empresa compra sus acciones por debajo de su valor intrínseco. Si recompra caro, puede destruir valor para los accionistas.',
    termId: 'buyback'
  },
  {
    level: 'avanzado',
    question: '¿Cuál de estas ideas refleja mejor el análisis avanzado de una empresa?',
    options: [
      'Comprar siempre la acción con el múltiplo más bajo',
      'Combinar calidad del negocio, crecimiento, rentabilidad, reinversión, deuda, valoración y margen de seguridad',
      'Elegir solo empresas conocidas por su marca',
      'Comprar únicamente cuando la acción sube rápido'
    ],
    correct: 1,
    explanation: 'El análisis avanzado no depende de una sola métrica. Busca integrar calidad, retorno sobre capital, crecimiento, flujo de caja, estructura financiera, valoración y riesgo.',
    termId: 'roic'
  }
]
};

let activeQuiz = null;

function shuffleQuizItems(items) {
  const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;
}

function getQuizLevelName(level) {
  if (level === 'basico') return 'Básico';
  if (level === 'intermedio') return 'Intermedio';
  if (level === 'avanzado') return 'Avanzado';
  return 'Test';
}

function getQuizResultMessage(score, total) {
  const pct = total ? score / total : 0;

  if (pct === 1) {
    return 'Excelente. Acertaste las cinco preguntas de esta ronda.';
  }

  if (pct >= 0.8) {
    return 'Muy bien. Tienes una base sólida y solo hay pocos conceptos por reforzar.';
  }

  if (pct >= 0.6) {
    return 'Buen comienzo. Ya manejas varios conceptos, pero conviene repasar algunos términos clave.';
  }

  return 'Este nivel todavía necesita repaso. Lo bueno es que cada respuesta te muestra qué término revisar.';
}

function getQuizTerm(termId) {
  return TERMS.find(term => term.id === termId) || null;
}

function getQuizProgressHTML() {
  if (!activeQuiz) return '';

  const total = activeQuiz.questions.length;
  const answered = activeQuiz.answers.filter(answer => answer !== null).length;
  const pct = total ? Math.round((answered / total) * 100) : 0;

  const text = activeQuiz.submitted
    ? 'Test completado'
    : 'Has respondido ' + answered + ' de ' + total + ' preguntas';

  return '' +
    '<div class="quiz-progress">' +
      '<div class="quiz-progress-top">' +
        '<div class="quiz-progress-text">' + escapeHTML(text) + '</div>' +
        '<div class="quiz-progress-percent">' + pct + '%</div>' +
      '</div>' +
      '<div class="quiz-progress-track" role="progressbar" aria-label="Preguntas respondidas" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + answered + '">' +
        '<div class="quiz-progress-fill" style="width:' + pct + '%"></div>' +
      '</div>' +
    '</div>';
}

const INVESTOR_PROFILES = {
  calidad: {
    id: 'calidad',
    title: 'Inversor de Calidad',
    inspired: 'Warren Buffett / Charlie Munger',
    short: 'Prefieres negocios de calidad, paciencia y crecimiento compuesto.',
    description: 'Te atraen las empresas con ventajas competitivas, buenos retornos sobre capital, negocios entendibles y capacidad de crear valor durante muchos años. Tu enfoque no busca emoción constante, sino calidad, disciplina y tiempo.',
    strengths: ['Paciencia', 'Enfoque en calidad', 'Pensamiento de largo plazo'],
    watch: ['Pagar demasiado por una gran empresa', 'Subestimar cambios competitivos'],
    terms: ['roic', 'moat', 'fcf']
  },
  crecimiento: {
    id: 'crecimiento',
    title: 'Inversor de Crecimiento',
    inspired: 'Peter Lynch',
    short: 'Buscas crecimiento, pero no compras una historia sin mirar los números.',
    description: 'Te interesan empresas con potencial de expansión, modelos de negocio entendibles y una historia de crecimiento respaldada por datos. Buscas oportunidades antes de que sean demasiado evidentes para el mercado.',
    strengths: ['Curiosidad', 'Visión de negocio', 'Capacidad para detectar tendencias'],
    watch: ['Enamorarte demasiado de la narrativa', 'Pagar múltiplos excesivos por crecimiento'],
    terms: ['ingresos', 'eps', 'roiic']
  },
  contrarian: {
    id: 'contrarian',
    title: 'Inversor a Contracorriente',
    inspired: 'Michael Burry',
    short: 'Te atraen las oportunidades que otros prefieren evitar.',
    description: 'Te interesa mirar donde el mercado está incómodo, pesimista o distraído. No te asusta ir contra la mayoría si encuentras una tesis bien respaldada por análisis profundo.',
    strengths: ['Pensamiento independiente', 'Análisis profundo', 'Tolerancia a ir contra el consenso'],
    watch: ['Entrar demasiado pronto', 'Confundir una caída con una oportunidad real'],
    terms: ['margenseguridad', 'riesgo', 'intrinseco']
  },
  valor: {
    id: 'valor',
    title: 'Inversor de Valor',
    inspired: 'Benjamin Graham',
    short: 'Prefieres comprar con margen de seguridad antes que perseguir entusiasmo.',
    description: 'Tu estilo prioriza la disciplina, la valoración y la protección frente al error. Buscas pagar menos de lo que estimas que vale un activo, evitando depender demasiado del optimismo del mercado.',
    strengths: ['Disciplina', 'Prudencia', 'Enfoque en valoración'],
    watch: ['Caer en trampas de valor', 'Ignorar deterioros reales del negocio'],
    terms: ['intrinseco', 'margenseguridad', 'pe']
  },
  indexado: {
    id: 'indexado',
    title: 'Inversor Indexado',
    inspired: 'John Bogle',
    short: 'Prefieres la constancia y la diversificación sobre la complejidad.',
    description: 'Tu enfoque favorece la simplicidad, la diversificación, los costos bajos y la constancia. Prefieres construir patrimonio de forma ordenada sin depender de acertar cada acción individual.',
    strengths: ['Disciplina', 'Diversificación', 'Bajo costo'],
    watch: ['Descuidar educación financiera por exceso de piloto automático', 'No revisar si tu estrategia sigue alineada con tus objetivos'],
    terms: ['etf', 'diversificacion', 'riesgo']
  },
  dividendos: {
    id: 'dividendos',
    title: 'Inversor de Dividendos',
    inspired: 'Dividend Growth Investing',
    short: 'Te atraen los negocios que generan caja y premian la paciencia.',
    description: 'Te interesan empresas estables, rentables y capaces de devolver capital al accionista de forma sostenible. Valoras el flujo de caja, la consistencia y la disciplina financiera.',
    strengths: ['Enfoque en caja', 'Estabilidad', 'Disciplina de largo plazo'],
    watch: ['Perseguir dividendos altos sin revisar sostenibilidad', 'Ignorar deterioro del negocio por enfocarte solo en el pago'],
    terms: ['dividendos', 'fcf', 'payoutratio']
  }
};

const INVESTOR_PROFILE_IMAGES = {
  calidad: '/assets/optimized/warren-buffett.webp',
  crecimiento: '/assets/optimized/peter-lynch.webp',
  contrarian: '/assets/optimized/michael-burry.webp',
  valor: '/assets/optimized/benjamin-graham.webp',
  indexado: '/assets/optimized/john-bogle.webp',
  dividendos: '/assets/optimized/john-rockefeller.webp'
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src) {
      resolve(null);
      return;
    }

    const img = new Image();

    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);

    img.src = src;
  });
}

const PROFILE_QUESTIONS = [
  {
    question: 'Cuando analizas una empresa, ¿qué te llama más la atención primero?',
    options: [
      { text: 'Que sea un negocio sólido, rentable y difícil de reemplazar.', scores: { calidad: 2, valor: 1 } },
      { text: 'Que tenga mucho espacio para crecer en los próximos años.', scores: { crecimiento: 2, calidad: 1 } },
      { text: 'Que esté barata frente a lo que realmente vale.', scores: { valor: 2, contrarian: 1 } },
      { text: 'Que sea una forma simple de invertir sin complicarme demasiado.', scores: { indexado: 2, dividendos: 1 } }
    ]
  },
  {
    question: '¿Qué frase se parece más a tu forma de pensar?',
    options: [
      { text: 'Prefiero comprar negocios excelentes y mantenerlos por mucho tiempo.', scores: { calidad: 2, dividendos: 1 } },
      { text: 'Me gusta encontrar oportunidades antes de que sean obvias para todos.', scores: { crecimiento: 2, contrarian: 1 } },
      { text: 'Me atraen las empresas que generan caja y reparten beneficios.', scores: { dividendos: 2, calidad: 1 } },
      { text: 'Prefiero una estrategia sencilla, constante y diversificada.', scores: { indexado: 2, valor: 1 } }
    ]
  },
  {
    question: 'Si una acción cae fuerte, tu primera reacción sería:',
    options: [
      { text: 'Revisar si el negocio sigue siendo bueno o si algo cambió de verdad.', scores: { calidad: 2, valor: 1 } },
      { text: 'Investigar si el mercado está exagerando el castigo.', scores: { contrarian: 2, valor: 1 } },
      { text: 'No hacer mucho; seguir mi plan y evitar decisiones impulsivas.', scores: { indexado: 2, calidad: 1 } },
      { text: 'Ver si la caída abre una oportunidad en una empresa con crecimiento.', scores: { crecimiento: 2, contrarian: 1 } }
    ]
  },
  {
    question: '¿Qué tipo de empresa te resulta más atractiva?',
    options: [
      { text: 'Una empresa líder, rentable y con ventajas competitivas claras.', scores: { calidad: 2, dividendos: 1 } },
      { text: 'Una empresa que todavía puede multiplicar sus ventas y beneficios.', scores: { crecimiento: 2, calidad: 1 } },
      { text: 'Una empresa ignorada o castigada, pero con activos valiosos.', scores: { valor: 2, contrarian: 1 } },
      { text: 'Una empresa madura, estable y con pagos recurrentes al accionista.', scores: { dividendos: 2, valor: 1 } }
    ]
  },
  {
    question: '¿Qué riesgo te preocupa más?',
    options: [
      { text: 'Comprar una empresa mediocre aunque parezca barata.', scores: { calidad: 2, valor: 1 } },
      { text: 'Perderme empresas que pueden crecer mucho con el tiempo.', scores: { crecimiento: 2, indexado: 1 } },
      { text: 'Seguir a la mayoría sin pensar por mi cuenta.', scores: { contrarian: 2, valor: 1 } },
      { text: 'Tomar demasiadas decisiones y terminar complicando el proceso.', scores: { indexado: 2, dividendos: 1 } }
    ]
  },
  {
    question: '¿Qué dato te parece más importante al revisar una inversión?',
    options: [
      { text: 'Rentabilidad, márgenes y calidad del negocio.', scores: { calidad: 2, dividendos: 1 } },
      { text: 'Crecimiento de ingresos, beneficios y flujo de caja.', scores: { crecimiento: 2, calidad: 1 } },
      { text: 'Precio frente al valor real de la empresa.', scores: { valor: 2, contrarian: 1 } },
      { text: 'Costos bajos, diversificación y constancia en el tiempo.', scores: { indexado: 2, dividendos: 1 } }
    ]
  },
  {
    question: '¿Cuál sería tu horizonte ideal?',
    options: [
      { text: 'Muchos años, siempre que el negocio siga siendo excelente.', scores: { calidad: 2, dividendos: 1 } },
      { text: 'Mientras la empresa siga creciendo y ejecutando bien.', scores: { crecimiento: 2, calidad: 1 } },
      { text: 'Hasta que el mercado reconozca el valor que hoy está ignorando.', scores: { valor: 2, contrarian: 1 } },
      { text: 'Décadas, con aportes constantes y sin mirar tanto el ruido diario.', scores: { indexado: 2, dividendos: 1 } }
    ]
  },
  {
    question: '¿Qué situación te parece más interesante?',
    options: [
      { text: 'Una empresa excelente temporalmente castigada.', scores: { calidad: 2, valor: 1 } },
      { text: 'Una empresa pequeña o poco seguida con mucho potencial.', scores: { crecimiento: 2, contrarian: 1 } },
      { text: 'Un sector odiado por el mercado, pero con oportunidades reales.', scores: { contrarian: 2, valor: 1 } },
      { text: 'Una cartera que me genere ingresos y estabilidad.', scores: { dividendos: 2, indexado: 1 } }
    ]
  },
  {
    question: '¿Cómo prefieres construir una cartera?',
    options: [
      { text: 'Con pocas empresas muy buenas que entienda bien.', scores: { calidad: 2, crecimiento: 1 } },
      { text: 'Con empresas que tengan potencial de crecer más que el mercado.', scores: { crecimiento: 2, calidad: 1 } },
      { text: 'Con fondos o índices amplios y aportes constantes.', scores: { indexado: 2, valor: 1 } },
      { text: 'Con empresas estables que generen flujo de caja para el accionista.', scores: { dividendos: 2, calidad: 1 } }
    ]
  },
  {
    question: 'Si todos están pesimistas sobre una empresa o sector, tú:',
    options: [
      { text: 'Solo me interesa si el negocio sigue siendo de alta calidad.', scores: { calidad: 2, valor: 1 } },
      { text: 'Busco si todavía existe una historia de crecimiento real.', scores: { crecimiento: 2, contrarian: 1 } },
      { text: 'Me interesa más, porque puede haber una oportunidad escondida.', scores: { contrarian: 2, valor: 1 } },
      { text: 'Lo reviso solo si el precio ofrece margen de seguridad.', scores: { valor: 2, contrarian: 1 } }
    ]
  },
  {
    question: '¿Qué estilo te incomoda menos?',
    options: [
      { text: 'Pagar un precio razonable por una empresa excelente.', scores: { calidad: 2, crecimiento: 1 } },
      { text: 'Aceptar volatilidad si la empresa tiene una gran oportunidad por delante.', scores: { crecimiento: 2, contrarian: 1 } },
      { text: 'Ir contra la opinión general si mi análisis lo justifica.', scores: { contrarian: 2, valor: 1 } },
      { text: 'Seguir una estrategia simple aunque parezca aburrida.', scores: { indexado: 2, dividendos: 1 } }
    ]
  },
  {
    question: '¿Qué frase te representa mejor?',
    options: [
      { text: 'Quiero invertir en buenos negocios y darles tiempo.', scores: { calidad: 2, dividendos: 1 } },
      { text: 'Quiero participar en empresas con mucho camino por delante.', scores: { crecimiento: 2, calidad: 1 } },
      { text: 'Quiero comprar con descuento y margen de seguridad.', scores: { valor: 2, contrarian: 1 } },
      { text: 'Quiero una estrategia constante, diversificada y tranquila.', scores: { indexado: 2, dividendos: 1 } }
    ]
  }
];
let activeProfileTest = null;
let lastProfileResult = null;

function startInvestorProfileTest(options = {}) {
  closeAc();saveLastAppView('quiz');currentView='quiz';currentCat=null;syncMobileCategorySelect('quiz');
  document.querySelectorAll('.cat-btn,.nav-btn').forEach(b=>b.classList.remove('active'));document.getElementById('btnQuiz')?.classList.add('active');
  if(options.updateHash!==false){clearTermHash();clearAppRouteHash();}

  if (options.updateHash !== false) {
    updateAppRouteHash('perfil');
  }
  activeProfileTest = {
    questions: PROFILE_QUESTIONS.map(q=>({...q,options:shuffleQuizItems(q.options)})),
    answers: new Array(PROFILE_QUESTIONS.length).fill(null),
    submitted: false,
    warning: ''
  };

  lastProfileResult = null;
  renderInvestorProfileTest(true);
}

function selectInvestorProfileAnswer(questionIndex, optionIndex) {
  if (!activeProfileTest || activeProfileTest.submitted || !Number.isInteger(questionIndex) || !Number.isInteger(optionIndex) || !activeProfileTest.questions[questionIndex]?.options[optionIndex]) return;

  activeProfileTest.answers[questionIndex] = optionIndex;
  activeProfileTest.warning = '';

  renderInvestorProfileTest(false);
  document.querySelector('#profile-question-'+questionIndex+' .quiz-option.is-selected')?.focus({preventScroll:true});
}

function getInvestorProfileProgressHTML() {
  if (!activeProfileTest) return '';

  const total = activeProfileTest.questions.length;
  const answered = activeProfileTest.answers.filter(answer => answer !== null).length;
  const pct = total ? Math.round((answered / total) * 100) : 0;

  const text = activeProfileTest.submitted
    ? 'Perfil completado'
    : 'Has respondido ' + answered + ' de ' + total + ' preguntas';

  return '' +
    '<div class="quiz-progress">' +
      '<div class="quiz-progress-top">' +
        '<div class="quiz-progress-text">' + escapeHTML(text) + '</div>' +
        '<div class="quiz-progress-percent">' + pct + '%</div>' +
      '</div>' +
      '<div class="quiz-progress-track" role="progressbar" aria-label="Preguntas respondidas" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + answered + '">' +
        '<div class="quiz-progress-fill" style="width:' + pct + '%"></div>' +
      '</div>' +
    '</div>';
}

function submitInvestorProfileTest() {
  if (!activeProfileTest || activeProfileTest.submitted) return;

  const unanswered = activeProfileTest.answers.findIndex(answer => answer === null);

  if (unanswered !== -1) {
    activeProfileTest.warning = 'Te falta responder la pregunta ' + (unanswered + 1) + ' antes de ver tu perfil.';
    renderInvestorProfileTest(false);

    setTimeout(() => {
      const el = document.getElementById('profile-question-' + unanswered);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);

    return;
  }

  activeProfileTest.submitted = true;
  activeProfileTest.warning = '';
  lastProfileResult = calculateInvestorProfileResult();

  renderInvestorProfileTest(false);

  setTimeout(() => {
    const result = document.getElementById('profileResult');
    if (result) {
      result.focus({preventScroll:true});result.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth', block: 'start' });
    }
  }, 100);
}

function scoreInvestorProfile(questions,answers){
 const ids=Object.keys(INVESTOR_PROFILES);
 const scores=Object.fromEntries(ids.map(id=>[id,0])),maxima={...scores};
 questions.forEach((q,i)=>{
  const chosen=q.options[answers[i]];
  ids.forEach(id=>{
   maxima[id]+=Math.max(...q.options.map(o=>o.scores?.[id]||0));
   scores[id]+=chosen?.scores?.[id]||0;
  });
 });
 const affinity=Object.fromEntries(ids.map(id=>[id,maxima[id]?scores[id]/maxima[id]:0]));
 const sorted=ids.filter(id=>maxima[id]>0).sort((a,b)=>scores[b]*maxima[a]-scores[a]*maxima[b]);
 const first=sorted[0],leaders=sorted.filter(id=>scores[id]*maxima[first]===scores[first]*maxima[id]);
 const remaining=sorted.filter(id=>!leaders.includes(id)),second=remaining[0];
 const secondaryIds=second&&scores[second]>0?remaining.filter(id=>scores[id]*maxima[second]===scores[second]*maxima[id]):[];
 const primary=leaders.length===1?INVESTOR_PROFILES[first]:{id:'mixto',title:'Perfil mixto',inspired:'Combinación de estilos',short:'Tus respuestas reflejan varios enfoques.',description:'Tus respuestas muestran la misma afinidad relativa con '+leaders.map(id=>INVESTOR_PROFILES[id].title).join(', ')+'. No hay un estilo predominante.',strengths:['Flexibilidad','Perspectivas complementarias'],watch:['Mantener criterios consistentes','Revisar tus objetivos antes de tomar decisiones'],terms:[...new Set(leaders.flatMap(id=>INVESTOR_PROFILES[id].terms))].slice(0,6)};
 return {scores,maxima,affinity,leaders,secondaryIds,primary,primaryId:primary.id,primaryScore:affinity[first],secondary:secondaryIds.length===1?INVESTOR_PROFILES[second]:null,secondaryScore:second?affinity[second]:0};
}
function calculateInvestorProfileResult(){return scoreInvestorProfile(activeProfileTest.questions,activeProfileTest.answers);}

function renderInvestorProfileTest(shouldScrollTop) {
  if (!activeProfileTest) return;

  const content = document.getElementById('mainContent');

  let html = '';

  html += '<div class="quiz-runner">';

  html += '<div class="quiz-runner-header">';
  html += '<div class="quiz-runner-kicker">Perfil de inversor</div>';
  html += '<div class="quiz-runner-title">Descubre qué perfil de inversor eres</div>';
  html += '<div class="quiz-runner-desc">Responde estas preguntas según cómo sueles pensar al analizar inversiones. No hay respuestas correctas o incorrectas: el resultado muestra el estilo que más se parece a tu forma de invertir.</div>';
  html += getInvestorProfileProgressHTML();
  html += '</div>';

  activeProfileTest.questions.forEach((question, index) => {
    html += renderInvestorProfileQuestion(question, index);
  });

  if (activeProfileTest.submitted && lastProfileResult) {
  html += renderInvestorProfileResult(lastProfileResult);
  html += renderSubstackSubscribeBox('profile');
} else {
    html += '<div class="quiz-submit-box">';
    html += '<div class="quiz-warning" role="status">' + (activeProfileTest.warning ? escapeHTML(activeProfileTest.warning) : 'Selecciona una respuesta en cada pregunta para descubrir tu perfil.') + '</div>';
    html += '<div>';
    html += '<button class="quiz-secondary-btn" type="button" onclick="showQuiz()">Volver a Test</button> ';
    html += '<button class="quiz-primary-btn" type="button" onclick="submitInvestorProfileTest()">Ver mi perfil</button>';
    html += '</div>';
    html += '</div>';
  }

  html += '</div>';
  html += getFooterHTML();

  content.innerHTML = html;

  if (shouldScrollTop) {
    window.scrollTo(0, 0);
  }

  updateBackToTopVisibility();
}

function renderInvestorProfileQuestion(question, questionIndex) {
  const selectedAnswer = activeProfileTest.answers[questionIndex];

  let html = '';

  html += '<div class="quiz-question-card profile-question-card" id="profile-question-' + questionIndex + '">';
  html += '<div class="quiz-question-top">';
  html += '<div class="quiz-question-number">' + (questionIndex + 1) + '</div>';
  html += '<div class="quiz-question-text">' + escapeHTML(question.question) + '</div>';
  html += '</div>';

  html += '<div class="quiz-options">';

  question.options.forEach((option, optionIndex) => {
    let classes = 'quiz-option';

    if (selectedAnswer === optionIndex) {
      classes += ' is-selected';
    }

    html += '<button class="' + classes + '" type="button" aria-pressed="' + (selectedAnswer===optionIndex?'true':'false') + '"' + (activeProfileTest.submitted?' disabled':'') + ' onclick="selectInvestorProfileAnswer(' + questionIndex + ',' + optionIndex + ')">';
    html += '<strong>' + String.fromCharCode(65 + optionIndex) + '.</strong> ' + escapeHTML(option.text);
    html += '</button>';
  });

  html += '</div>';
  html += '</div>';

  return html;
}

function renderInvestorProfileResult(result) {
  const profile = result.primary;
  const secondary = result.secondary;

  let html = '';

  html += '<div class="profile-result-card" id="profileResult" tabindex="-1">';
  html += '<div class="profile-result-eyebrow">Afinidad de estilo · resultado educativo</div>';
  html += '<div class="profile-result-title">' + escapeHTML(profile.title) + '</div>';
  html += '<div class="profile-result-inspired">Tu enfoque se parece al estilo de: <strong>' + escapeHTML(profile.inspired) + '</strong></div>';
  html += '<div class="profile-result-desc">' + escapeHTML(profile.description) + '</div>';
  html += '<p class="profile-method-note">Este test explora preferencias de análisis. No evalúa tu tolerancia al riesgo, capacidad financiera ni idoneidad de inversiones. No constituye asesoramiento financiero.</p>';
  html += '<details class="profile-score-details"><summary>Ver cómo se calcula tu resultado</summary><p>Comparamos los puntos obtenidos con el máximo posible de cada estilo. Los porcentajes son afinidades independientes, no probabilidades ni una distribución de cartera. Si hay empate, mostramos un perfil mixto.</p>';
  Object.keys(INVESTOR_PROFILES).forEach(id=>{html+='<div class="profile-score-row"><span>'+escapeHTML(INVESTOR_PROFILES[id].title)+'</span><strong>'+result.scores[id]+'/'+result.maxima[id]+' · '+(result.affinity[id]*100).toFixed(1)+'%</strong></div>';});
  html += '</details>';

  html += '<div class="profile-result-grid">';
  html += '<div class="profile-result-box">';
  html += '<h4>Fortalezas</h4>';
  html += '<ul>';

  profile.strengths.forEach(item => {
    html += '<li>' + escapeHTML(item) + '</li>';
  });

  html += '</ul>';
  html += '</div>';

  html += '<div class="profile-result-box">';
  html += '<h4>Riesgo a vigilar</h4>';
  html += '<ul>';

  profile.watch.forEach(item => {
    html += '<li>' + escapeHTML(item) + '</li>';
  });

  html += '</ul>';
  html += '</div>';
  html += '</div>';

  if (result.leaders.length===1 && result.secondaryIds.length>1) {
    html += '<div class="profile-secondary">Afinidades secundarias empatadas: <strong>'+escapeHTML(result.secondaryIds.map(id=>INVESTOR_PROFILES[id].title).join(' · '))+'</strong>.</div>';
  }
  if (result.leaders.length===1 && secondary && result.secondaryScore > 0) {
    html += '<div class="profile-secondary">Perfil secundario: <strong>' + escapeHTML(secondary.title) + '</strong>. Esto sugiere que también tienes rasgos de ese enfoque.</div>';
  }



  html += '<div class="profile-term-list">';

  profile.terms.forEach(termId => {
    const term = getQuizTerm(termId);

    if (term) {
      html += '<button class="quiz-term-btn" type="button" onclick="goToTerm(\'' + escapeHTML(term.id) + '\')">Ver término: ' + escapeHTML(term.es) + '</button>';
    }
  });

  html += '</div>';

  html += '<div class="profile-actions">';
  html += '<button class="quiz-primary-btn" type="button" onclick="showInvestorProfileCardPreview()">Generar tarjeta para compartir</button>';
  html += '<button class="quiz-secondary-btn" type="button" onclick="shareInvestorProfileResult()">Compartir resultado</button>';
  html += '<button class="quiz-secondary-btn" type="button" onclick="copyInvestorProfileResult()">Copiar texto</button>';
  html += '<button class="quiz-secondary-btn" type="button" onclick="startInvestorProfileTest()">Repetir test</button>';
  html += '<button class="quiz-secondary-btn" type="button" onclick="showQuiz()">Volver a Test</button>';
  html += '</div>';

  html += '</div>';

  return html;
}

function getInvestorProfileShareText(profile) {
  const cardCopy = getInvestorProfileCardCopy(profile);

  return 'Mi afinidad de estilo (test educativo): ' + profile.title + '.\n\n' +
    'Referencia de estilo: ' + cardCopy.reference + '.\n\n' +
    cardCopy.quote + '\n\n' +
    'Mis fortalezas: ' + cardCopy.chips.join(' · ');
}

function shareInvestorProfileResult() {
  if (!lastProfileResult || !lastProfileResult.primary) return;

  const profile = lastProfileResult.primary;
  const text = getInvestorProfileShareText(profile);
  const url = 'https://tesinversion.substack.com/';

  if (navigator.share) {
    navigator.share({
      title: 'Mi perfil de inversor',
      text: text,
      url: url
    }).catch(() => {});
    return;
  }

  copyInvestorProfileResult();
}

function copyInvestorProfileResult() {
  if (!lastProfileResult || !lastProfileResult.primary) return;

  const profile = lastProfileResult.primary;
  const text = getInvestorProfileShareText(profile) + ' https://tesinversion.substack.com/';

  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => {
      alert('Resultado copiado al portapapeles.');
    }).catch(() => {
      alert(text);
    });
    return;
  }

  alert(text);
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text || '').split(' ');
  let line = '';
  let lines = [];

  words.forEach(word => {
    const testLine = line ? line + ' ' + word : word;
    const metrics = ctx.measureText(testLine);

    if (metrics.width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  });

  if (line) {
    lines.push(line);
  }

  if (maxLines && lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[lines.length - 1] = lines[lines.length - 1].replace(/[.,;:]*$/, '') + '...';
  }

  lines.forEach((lineText, index) => {
    ctx.fillText(lineText, x, y + (index * lineHeight));
  });

  return y + (lines.length * lineHeight);
}

function getInvestorProfileBadge(profileId) {
  const badges = {
    calidad: 'CALIDAD',
    crecimiento: 'CRECIMIENTO',
    contrarian: 'A CONTRACORRIENTE',
    valor: 'VALOR',
    indexado: 'INDEXADO',
    dividendos: 'DIVIDENDOS'
  };

  return badges[profileId] || 'PERFIL INVERSOR';
}

async function showInvestorProfileCardPreview() {
  if (!lastProfileResult || !lastProfileResult.primary) {
    alert('Primero debes completar el test de perfil.');
    return;
  }

  try {
    const profile = lastProfileResult.primary;
    const canvas = await createInvestorProfileCanvas(profile);
    if(!document.getElementById('profileResult')||lastProfileResult?.primary!==profile)return;

    let area = document.getElementById('profileCardPreviewArea');

    if (!area) {
      area = document.createElement('div');
      area.id = 'profileCardPreviewArea';
      area.className = 'profile-card-preview-area';

      const result = document.getElementById('profileResult');

      if (result) {
        result.appendChild(area);
      }
    }

    area.innerHTML = '';

    const box = document.createElement('div');
    box.className = 'profile-card-preview-box';

    const title = document.createElement('div');
    title.className = 'profile-card-preview-title';
    title.textContent = 'Vista previa de la tarjeta';

    canvas.className = 'profile-card-preview-img';
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.maxWidth = '420px';
    canvas.style.height = 'auto';

    const help = document.createElement('div');
    help.className = 'profile-card-preview-help';
    help.textContent = 'Resultado educativo de afinidad de estilo. Puedes guardar la tarjeta como PNG.';
    const download=document.createElement('button');download.type='button';download.className='quiz-primary-btn';download.textContent='Descargar tarjeta PNG';download.onclick=()=>saveInvestorProfilePNG(canvas,profile.id);

    box.appendChild(title);
    box.appendChild(canvas);
    box.appendChild(help);box.appendChild(download);

    area.appendChild(box);

    setTimeout(() => {
      area.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

  } catch (error) {
    console.error('Error al generar la vista previa:', error);
    alert('No se pudo generar la vista previa. Revisa que las imágenes estén dentro de la carpeta assets y que los nombres coincidan exactamente.');
  }
}

async function createInvestorProfileCanvas(profile) {
  const canvas = document.createElement('canvas');
  const width = 1080;
  const height = 1350;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');

  const imageSrc = INVESTOR_PROFILE_IMAGES[profile.id] || '';
  const profileImage = await loadImage(imageSrc);

  drawInvestorProfileCard(ctx, profile, width, height, profileImage);

  return canvas;
}

function getInvestorProfileCardCopy(profile){
 return {reference:profile.inspired,quote:profile.short,chips:profile.strengths.slice(0,3)};
}

function drawImageCoverZoom(ctx, img, x, y, size, zoom = 1.7, offsetY = 0) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;

  const baseSide = Math.min(imgW, imgH);
  const sourceSize = baseSide / zoom;

  const sx = (imgW - sourceSize) / 2;
  const sy = ((imgH - sourceSize) / 2) + offsetY;

  ctx.drawImage(
    img,
    sx,
    sy,
    sourceSize,
    sourceSize,
    x,
    y,
    size,
    size
  );
}

function drawInvestorProfileCard(ctx, profile, width, height, profileImage) {
  const cardCopy = getInvestorProfileCardCopy(profile);

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0B1738');
  bg.addColorStop(0.48, '#17285F');
  bg.addColorStop(1, '#253989');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glowTop = ctx.createRadialGradient(width * .72, height * .18, 40, width * .72, height * .18, 620);
  glowTop.addColorStop(0, 'rgba(244,199,106,.34)');
  glowTop.addColorStop(1, 'rgba(244,199,106,0)');
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, width, height);

  const glowBottom = ctx.createRadialGradient(width * .22, height * .86, 40, width * .22, height * .86, 560);
  glowBottom.addColorStop(0, 'rgba(255,255,255,.10)');
  glowBottom.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glowBottom;
  ctx.fillRect(0, 0, width, height);

  // Marco elegante
  ctx.strokeStyle = 'rgba(244,199,106,.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(58, 58, width - 116, height - 116);

  ctx.strokeStyle = 'rgba(244,199,106,.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(84, 84, width - 168, height - 168);

  // Mini logo sutil
  ctx.save();
  ctx.globalAlpha = .22;
  ctx.beginPath();
  ctx.arc(width - 128, 128, 36, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,199,106,.70)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFF8EA';
  ctx.font = '700 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('AI', width - 128, 140);
  ctx.restore();

  // Kicker principal
  ctx.fillStyle = 'rgba(244,199,106,.94)';
  ctx.font = '800 30px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MI AFINIDAD DE ESTILO', width / 2, 175);

  // Título del perfil
  ctx.fillStyle = '#FFF8EA';
  ctx.font = '700 62px Georgia, serif';
  ctx.textAlign = 'center';

  const titleEndY = wrapCanvasText(
    ctx,
    profile.title,
    width / 2,
    265,
    860,
    68,
    2
  );

  // Línea de referencia
  ctx.fillStyle = 'rgba(255,255,255,.78)';
  ctx.font = '600 34px Inter, Arial, sans-serif';

  const introEndY = wrapCanvasText(
    ctx,
    'Referencia de estilo:',
    width / 2,
    titleEndY + 32,
    760,
    38,
    2
  );

  ctx.fillStyle = '#F4C76A';
  ctx.font = '800 40px Inter, Arial, sans-serif';

  const referenceEndY = wrapCanvasText(
    ctx,
    cardCopy.reference,
    width / 2,
    introEndY + 18,
    820,
    46,
    2
  );

// Retrato del inversor de referencia
if (profileImage) {
  const imageSize = 350;
  const imageX = (width / 2) - (imageSize / 2);
  const imageY = referenceEndY + 5;

  ctx.save();

  ctx.beginPath();
  ctx.arc(width / 2, imageY + imageSize / 2, imageSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  drawImageCoverZoom(ctx, profileImage, imageX, imageY, imageSize, 1.32, 0);

  ctx.restore();

  ctx.beginPath();
  ctx.arc(width / 2, imageY + imageSize / 2, imageSize / 2 + 4, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(244,199,106,.78)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(width / 2, imageY + imageSize / 2, imageSize / 2 + 10, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(244,199,106,.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

  // Caja de frase
  const quoteBoxX = 110;
  const quoteBoxY = Math.min(referenceEndY + (profileImage?390:110), 870);
  const quoteBoxW = width - 220;
  const quoteBoxH = 210;

  ctx.beginPath();
  roundRect(ctx, quoteBoxX, quoteBoxY, quoteBoxW, quoteBoxH, 34);
  ctx.fillStyle = 'rgba(255,255,255,.075)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,199,106,.30)';
  ctx.lineWidth = 2;
  ctx.stroke();

// Comilla de apertura
ctx.fillStyle = 'rgba(244,199,106,.52)';
ctx.font = '700 86px Georgia, serif';
ctx.textAlign = 'left';
// Descripción editorial propia, no cita atribuida.

// Texto de la frase
ctx.fillStyle = '#FFFFFF';
ctx.font = '500 38px Inter, Arial, sans-serif';
ctx.textAlign = 'center';

wrapCanvasText(
  ctx,
  cardCopy.quote,
  width / 2,
  quoteBoxY + 95,
  quoteBoxW - 150,
  48,
  4
);

  // Comilla de cierre
  ctx.fillStyle = 'rgba(244,199,106,.52)';
  ctx.font = '700 86px Georgia, serif';
  ctx.textAlign = 'right';
  // Sin comillas de atribución.

  // Fortalezas
  ctx.fillStyle = 'rgba(255,255,255,.58)';
  ctx.font = '700 24px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RASGOS DEL ESTILO', width / 2, quoteBoxY + quoteBoxH + 62);

  const chips = cardCopy.chips.slice(0, 3);
  const chipGap = 16;
  const chipHeight = 54;

  ctx.font = '800 24px Inter, Arial, sans-serif';

  const chipWidths = chips.map(item => Math.min(ctx.measureText(item).width + 50, 330));
  const totalChipsWidth = chipWidths.reduce((sum, w) => sum + w, 0) + chipGap * (chips.length - 1);
  let chipX = (width - totalChipsWidth) / 2;
  const chipY = quoteBoxY + quoteBoxH + 94;

  chips.forEach((item, index) => {
    const chipW = chipWidths[index];

    ctx.beginPath();
    roundRect(ctx, chipX, chipY, chipW, chipHeight, 27);
    ctx.fillStyle = 'rgba(244,199,106,.13)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(244,199,106,.36)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#F4C76A';
    ctx.textAlign = 'center';
    ctx.fillText(item, chipX + chipW / 2, chipY + 35);

    chipX += chipW + chipGap;
  });
  ctx.font='500 22px Inter, Arial, sans-serif';ctx.fillStyle='#d0dcf2';ctx.textAlign='center';ctx.fillText('Test educativo · tesinversion.com',width/2,height-100);
}function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);

  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Mantengo esta función por compatibilidad si quedó algún botón viejo llamándola.
function saveInvestorProfilePNG(canvas,id){
 canvas.toBlob(blob=>{if(!blob){alert('No se pudo generar la imagen.');return;}const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='perfil-inversor-'+id+'.png';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');
}
function downloadInvestorProfileCard() {
  showInvestorProfileCardPreview();
}

function startQuizLevel(level, options = {}) {
  const bank = QUIZ_QUESTIONS[level] || [];

  closeAc();saveLastAppView('quiz');currentView='quiz';currentCat=null;syncMobileCategorySelect('quiz');
  document.querySelectorAll('.cat-btn,.nav-btn').forEach(b=>b.classList.remove('active'));document.getElementById('btnQuiz')?.classList.add('active');
  if(options.updateHash!==false){clearTermHash();clearAppRouteHash();}

  if (options.updateHash !== false) {
    if (level === 'basico') updateAppRouteHash('testBasico');
    if (level === 'intermedio') updateAppRouteHash('testIntermedio');
    if (level === 'avanzado') updateAppRouteHash('testAvanzado');
  }

  if (!bank.length) {
    activeQuiz = null;

    const content = document.getElementById('mainContent');

    content.innerHTML =
      '<div class="quiz-hero">' +
        '<div class="quiz-hero-eyebrow">Próximamente</div>' +
        '<h2>Test ' + escapeHTML(getQuizLevelName(level)) + '</h2>' +
        '<p>Este nivel todavía no tiene preguntas cargadas. Primero estamos dejando perfecto el nivel básico y luego agregamos los demás.</p>' +
      '</div>' +
      '<button class="quiz-secondary-btn" type="button" onclick="showQuiz()">Volver a niveles</button>' +
      getFooterHTML();

    window.scrollTo(0, 0);
    updateBackToTopVisibility();
    return;
  }

  const questions = shuffleQuizItems(bank).slice(0, QUIZ_QUESTIONS_PER_TEST).map(q=>{const order=shuffleQuizItems(q.options.map((text,index)=>({text,index})));return {...q,options:order.map(o=>o.text),correct:order.findIndex(o=>o.index===q.correct)};});

  activeQuiz = {
    level: level,
    questions: questions,
    answers: new Array(questions.length).fill(null),
    submitted: false,
    warning: ''
  };

  renderActiveQuiz(true);
}

function selectQuizAnswer(questionIndex, optionIndex) {
  if (!activeQuiz || activeQuiz.submitted || !Number.isInteger(questionIndex) || !Number.isInteger(optionIndex) || !activeQuiz.questions[questionIndex]?.options[optionIndex]) return;

  activeQuiz.answers[questionIndex] = optionIndex;
  activeQuiz.warning = '';

  renderActiveQuiz(false);
  document.querySelector('#quiz-question-'+questionIndex+' .quiz-option.is-selected')?.focus({preventScroll:true});
}

function submitQuiz() {
  if (!activeQuiz || activeQuiz.submitted) return;

  const unanswered = activeQuiz.answers.findIndex(answer => answer === null);

  if (unanswered !== -1) {
    activeQuiz.warning = 'Te falta responder la pregunta ' + (unanswered + 1) + ' antes de ver el resultado.';
    renderActiveQuiz();

    setTimeout(() => {
      const el = document.getElementById('quiz-question-' + unanswered);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);

    return;
  }

  activeQuiz.submitted = true;
  activeQuiz.warning = '';

  renderActiveQuiz();

  setTimeout(() => {
    const result = document.getElementById('quizResult');
    if (result) {
      result.focus({preventScroll:true});result.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth', block: 'start' });
    }
  }, 100);
}

function renderActiveQuiz(shouldScrollTop) {
  if (!activeQuiz) return;

  const content = document.getElementById('mainContent');
  const levelName = getQuizLevelName(activeQuiz.level);

  let html = '';

  html += '<div class="quiz-runner">';

  html += '<div class="quiz-runner-header">';
  html += '<div class="quiz-runner-kicker">Test del Inversor</div>';
  html += '<div class="quiz-runner-title">Nivel ' + escapeHTML(levelName) + '</div>';
  html += '<div class="quiz-runner-desc">Responde 5 preguntas de selección simple. Al final verás tu resultado, una explicación breve y los términos recomendados para repasar.</div>';
html += getQuizProgressHTML();
html += '</div>';

  activeQuiz.questions.forEach((question, index) => {
    html += renderQuizQuestion(question, index);
  });

  if (activeQuiz.submitted) {
    html += renderQuizResult();
  } else {
    html += '<div class="quiz-submit-box">';
    html += '<div class="quiz-warning" role="status">' + (activeQuiz.warning ? escapeHTML(activeQuiz.warning) : 'Selecciona una respuesta en cada pregunta para ver tu resultado.') + '</div>';
    html += '<div>';
    html += '<button class="quiz-secondary-btn" type="button" onclick="showQuiz()">Elegir otro nivel</button> ';
    html += '<button class="quiz-primary-btn" type="button" onclick="submitQuiz()">Ver resultado</button>';
    html += '</div>';
    html += '</div>';
  }

  html += '</div>';
  html += getFooterHTML();

  content.innerHTML = html;

  if (shouldScrollTop) {
  window.scrollTo(0, 0);
}

updateBackToTopVisibility();
}

function renderQuizQuestion(question, questionIndex) {
  const selectedAnswer = activeQuiz.answers[questionIndex];

  let html = '';

  html += '<div class="quiz-question-card" id="quiz-question-' + questionIndex + '">';
  html += '<div class="quiz-question-top">';
  html += '<div class="quiz-question-number">' + (questionIndex + 1) + '</div>';
  html += '<div class="quiz-question-text">' + escapeHTML(question.question) + '</div>';
  html += '</div>';

  html += '<div class="quiz-options">';

  question.options.forEach((option, optionIndex) => {
    let classes = 'quiz-option';

    if (selectedAnswer === optionIndex) {
      classes += ' is-selected';
    }

    if (activeQuiz.submitted && optionIndex === question.correct) {
      classes += ' is-correct';
    }

    if (activeQuiz.submitted && selectedAnswer === optionIndex && selectedAnswer !== question.correct) {
      classes += ' is-wrong';
    }

    html += '<button class="' + classes + '" type="button" aria-pressed="' + (selectedAnswer===optionIndex?'true':'false') + '"' + (activeQuiz.submitted?' disabled':'') + ' onclick="selectQuizAnswer(' + questionIndex + ',' + optionIndex + ')">';
    html += '<strong>' + String.fromCharCode(65 + optionIndex) + '.</strong> ' + escapeHTML(option);
    html += '</button>';
  });

  html += '</div>';
  html += '</div>';

  return html;
}

function scoreKnowledgeQuiz(questions,answers){return questions.reduce((n,q,i)=>n+(answers[i]===q.correct?1:0),0);}

function renderQuizResult() {
  const total = activeQuiz.questions.length;
  const score = scoreKnowledgeQuiz(activeQuiz.questions,activeQuiz.answers);

  let html = '';

  html += '<div class="quiz-result" id="quizResult" tabindex="-1">';
  html += '<div class="quiz-result-score">Resultado: ' + score + '/' + total + '</div>';
  html += '<div class="quiz-result-message">' + escapeHTML(getQuizResultMessage(score, total)) + '</div>';

  html += '<div class="quiz-review-list">';

  activeQuiz.questions.forEach((question, index) => {
    const selected = activeQuiz.answers[index];
    const isCorrect = selected === question.correct;
    const term = getQuizTerm(question.termId);

    html += '<div class="quiz-review-item ' + (isCorrect ? 'is-correct' : 'is-wrong') + '">';
    html += '<div class="quiz-review-status">' + (isCorrect ? 'Correcta' : 'Para repasar') + '</div>';
    html += '<div class="quiz-review-question">' + (index + 1) + '. ' + escapeHTML(question.question) + '</div>';

    if (!isCorrect) {
      html += '<div class="quiz-review-answer"><strong>Tu respuesta:</strong> ' + escapeHTML(question.options[selected]) + '</div>';
    }

    html += '<div class="quiz-review-answer"><strong>Respuesta correcta:</strong> ' + escapeHTML(question.options[question.correct]) + '</div>';
    html += '<div class="quiz-review-explanation">' + escapeHTML(question.explanation) + '</div>';

    if (term) {
      html += '<div class="quiz-review-actions">';
      html += '<button class="quiz-term-btn" type="button" onclick="goToTerm(\'' + escapeHTML(term.id) + '\')">Ver término: ' + escapeHTML(term.es) + '</button>';
      html += '</div>';
    }

    html += '</div>';
  });

  html += '</div>';

  html += '<div class="quiz-end-actions">';
  html += '<button class="quiz-primary-btn" type="button" onclick="startQuizLevel(\'' + escapeHTML(activeQuiz.level) + '\')">Repetir test</button>';
  html += '<button class="quiz-secondary-btn" type="button" onclick="showQuiz()">Elegir otro nivel</button>';
  html += '</div>';

  html += '</div>';

  return html;
}

function showFormulas(options = {}) {
saveLastAppView('formulas');
  closeAc();

  currentView = 'formulas';
  currentCat = null;

  clearTermHash();
clearAppRouteHash();

if (options.updateHash !== false) {
  updateAppRouteHash('formulas');
}

syncMobileCategorySelect('formulas');

  document.querySelectorAll('.cat-btn').forEach(button => button.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(button => button.classList.remove('active'));

  const formulasButton = document.getElementById('btnFormulas');

  if (formulasButton) {
    formulasButton.classList.add('active');
  }

  const formulaTerms = getFormulaTerms();
  const content = document.getElementById('mainContent');

  content.innerHTML =
    '<div class="view-header">' +
      '<h1>Fórmulas</h1>' +
      '<p>' + formulaTerms.length + ' fórmula' + (formulaTerms.length === 1 ? '' : 's') + ' disponible' + (formulaTerms.length === 1 ? '' : 's') + ' en el diccionario.</p>' +
    '</div>' +
    '<div class="formula-filters"><label>Buscar fórmula<input type="search" id="formula-query" maxlength="120" placeholder="Ej.: ROIC, margen, deuda" oninput="refreshFormulaList()"></label><label>Categoría<select id="formula-category" onchange="refreshFormulaList()"><option value="all">Todas las categorías</option>'+Object.entries(CATS).filter(([k])=>formulaTerms.some(t=>t.cat===k)).map(([k,c])=>'<option value="'+escapeHTML(k)+'">'+escapeHTML(c.label)+'</option>').join('')+'</select></label></div><p id="formula-count" role="status">'+formulaTerms.length+' de '+formulaTerms.length+' fórmulas</p>' +
    '<div class="formulas-list" id="formula-results">' +
      formulaTerms.map(renderFormulaCard).join('') +
    '</div>' +
    getFooterHTML();

  updateBackToTopVisibility();
}

let savedFilter='favorites';
function getSavedTerms(filter){return TERMS.filter(t=>filter==='learned'?isLearnedTerm(t.id):filter==='pending'?!isLearnedTerm(t.id):isFavoriteTerm(t.id));}
function refreshDictionaryLocalStatus(){
 const message=localDictionaryIssues.size?'No pudimos leer o guardar todos tus datos en este navegador. Los cambios podrían perderse al cerrar la página.':'Tus favoritos y avances se guardan en este navegador, no en una cuenta ni en otros dispositivos.';
 document.querySelectorAll('[data-dictionary-local-status]').forEach(el=>el.textContent=message);
}
function getDictionaryLocalStatusHTML(){return '<p class="dictionary-local-status" data-dictionary-local-status role="status">'+(localDictionaryIssues.size?'No pudimos leer o guardar todos tus datos. Los cambios podrían perderse al cerrar la página.':'Tus favoritos y avances se guardan en este navegador, no en una cuenta ni en otros dispositivos.')+'</p>';}
function refreshSavedList(restoreFocus=false){
 const list=document.getElementById('dictionary-saved-list');
 if(!list)return;
 const active=document.activeElement;
 const activeId=active?.getAttribute('data-fav-id')||active?.getAttribute('data-learned-id');
 const focusKind=active?.hasAttribute('data-fav-id')?'data-fav-id':'data-learned-id';
 const rows=getSavedTerms(savedFilter);
 const counts={favorites:favoriteTermIds.size,learned:getLearningStats().learned,pending:TERMS.length-getLearningStats().learned};
 document.querySelectorAll('[data-saved-filter]').forEach(b=>{const key=b.dataset.savedFilter;b.setAttribute('aria-pressed',String(key===savedFilter));b.querySelector('span').textContent=String(counts[key]);});
 document.getElementById('dictionary-saved-count').textContent=rows.length+' términos';
 const empty=savedFilter==='favorites'?'Todavía no tienes favoritos. Toca el corazón de una ficha para guardarla.':savedFilter==='learned'?'Todavía no has marcado términos como entendidos.':'Has marcado todos los términos como entendidos.';
 list.innerHTML=rows.length?'<div class="terms-list">'+rows.map(renderCard).join('')+'</div>':'<div class="favorites-empty"><h2>'+escapeHTML(empty)+'</h2><button type="button" onclick="showIndex()">Explorar diccionario</button></div>';
 refreshFavoriteButtons();refreshLearnedUI();refreshDictionaryLocalStatus();
 if(restoreFocus&&activeId){const next=[...list.querySelectorAll('['+focusKind+']')].find(b=>b.getAttribute(focusKind)===activeId);(next||document.querySelector('[data-saved-filter][aria-pressed="true"]'))?.focus({preventScroll:true});}
}
function setSavedFilter(filter){if(!['favorites','learned','pending'].includes(filter))return;savedFilter=filter;refreshSavedList();}
function showFavorites(options = {}) {
saveLastAppView('favorites');
  closeAc();

  currentView = 'favorites';
  currentCat = null;

  if(options.updateHash!==false){clearTermHash();clearAppRouteHash();}

if (options.updateHash !== false) {
  updateAppRouteHash('guardados');
}
  syncMobileCategorySelect('favorites');

  document.querySelectorAll('.cat-btn').forEach(button => button.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(button => button.classList.remove('active'));

  const favoritesButton = document.getElementById('btnFavorites');

  if (favoritesButton) {
    favoritesButton.classList.add('active');
  }

  savedFilter=['favorites','learned','pending'].includes(options.filter)?options.filter:'favorites';
  const content=document.getElementById('mainContent');
  content.innerHTML='<div class="view-header"><h1>Mis favoritos y aprendizaje</h1><p>Organiza los conceptos que quieres consultar y los que ya entendiste.</p></div>'+getLearningProgressHTML()+getDictionaryLocalStatusHTML()+
   '<div class="dictionary-saved-filters" role="group" aria-label="Filtrar conceptos guardados">'+[['favorites','Favoritos'],['learned','Entendidos'],['pending','Pendientes']].map(([id,label])=>'<button type="button" data-saved-filter="'+id+'" aria-pressed="false" onclick="setSavedFilter(\''+id+'\')">'+label+' <span></span></button>').join('')+'</div>'+
   '<p id="dictionary-saved-count" role="status"></p><div id="dictionary-saved-list"></div>'+getFooterHTML();
  refreshSavedList();updateBackToTopVisibility();
}
function showIndex(options = {}) {
saveLastAppView('index');
  currentView = 'index';
  currentCat = null;
  clearTermHash();
clearAppRouteHash();

if (options.updateHash !== false) {
  updateAppRouteHash('diccionario');
}

setActiveBtn('index');
  document.getElementById('btnIndex').classList.add('active');
  document.getElementById('btnAll').classList.remove('active');
  const content = document.getElementById('mainContent');
  const stats = getDictionaryStats();
  let html = '<div class="view-header dictionary-index-head"><div><h1>Diccionario del Inversor</h1><p>Encuentra el concepto que buscas. ' + stats.termsCount + ' términos organizados en ' + stats.categoriesCount + ' categorías, con ejemplos y fórmulas cuando corresponden.</p></div><button type="button" class="dictionary-intro-button" onclick="openDictionaryIntro()">Conoce el diccionario</button><div class="dictionary-index-stats" aria-label="Contenido disponible"><span><strong>' + stats.termsCount + '</strong> términos</span><span><strong>' + stats.categoriesCount + '</strong> categorías</span><span><strong>' + stats.formulasCount + '</strong> fórmulas</span></div></div>';
  html += getLearningProgressHTML()+getDictionaryLocalStatusHTML();
  const guideEntries=Object.entries(window.SEO_PAGES||{}).filter(([id,g])=>TERMS.some(t=>t.id===id)&&/^[a-z0-9-]+$/.test(g.slug));
  if(guideEntries.length)html+='<section class="dictionary-guides" aria-labelledby="dictionary-guides-title"><h2 id="dictionary-guides-title">Guías para profundizar</h2><div class="dictionary-guide-links">'+guideEntries.map(([id,g])=>'<a href="/'+escapeHTML(g.slug)+'/">'+escapeHTML(TERMS.find(t=>t.id===id).es)+' <span aria-hidden="true">→</span></a>').join('')+'</div></section>';
  html += "<section class=\"dictionary-guides\" aria-labelledby=\"dictionary-calculators-title\"><h2 id=\"dictionary-calculators-title\">Calculadoras financieras</h2><div class=\"dictionary-guide-links\"><a href=\"/calculadoras/per/\">Valoración por PER <span aria-hidden=\"true\">→</span></a><a href=\"/calculadoras/roic/\">ROIC <span aria-hidden=\"true\">→</span></a><a href=\"/calculadoras/ebitda/\">EBITDA y márgenes <span aria-hidden=\"true\">→</span></a><a href=\"/calculadoras/posicion-financiera/\">Posición financiera <span aria-hidden=\"true\">→</span></a><a href=\"/calculadoras/cagr/\">CAGR <span aria-hidden=\"true\">→</span></a><a href=\"/calculadoras/working-capital/\">Working Capital <span aria-hidden=\"true\">→</span></a><a href=\"/calculadoras/free-cash-flow/\">Free Cash Flow <span aria-hidden=\"true\">→</span></a></div></section>";
  html += '<div class="index-grid">';
  Object.entries(CATS).forEach(([key, c]) => {
    const catTerms = TERMS.filter(t => t.cat === key);
    html += '<section class="idx-section" aria-labelledby="idx-heading-' + escapeHTML(key) + '">';
    html += '<div class="idx-section-hd" style="border-color:' + c.color + '">';
    html += '<span class="idx-icon" aria-hidden="true">' + c.icon + '</span>';
    html += '<h2 class="idx-label" id="idx-heading-' + escapeHTML(key) + '" style="color:' + c.color + '">' + escapeHTML(c.label) + '</h2>';
    html += '<span class="idx-count" style="color:' + c.color + '">' + catTerms.length + '</span>';
    html += '</div>';
    catTerms.forEach(t => {
      html += '<button class="idx-link" onclick="goToTerm(\'' + escapeHTML(t.id) + '\')">' + escapeHTML(t.es) + '<span>' + escapeHTML(getShortEnglishName(t)) + '</span></button>';
    });
    html += '</section>';
  });
  html += '</div>';
  html += getFooterHTML();
  content.innerHTML = html;
  refreshLearningProgress();
}

// ── SHOW ALL / CAT ──
function showAllCat(catKey, options = {}) {
  if(catKey!=='all'&&!Object.prototype.hasOwnProperty.call(CATS,catKey)){showIndex();return;}
  closeAc();
  saveLastAppView('cat', catKey);

  currentView = 'cat';
  currentCat = catKey;

  if (options.clearHash !== false) {
  clearTermHash();
  clearAppRouteHash();
}

if (options.updateHash !== false) {
  updateCategoryHash(catKey);
}
  setActiveBtn(catKey === 'all' ? 'all' : catKey);
  document.getElementById('btnAll').classList.add('active');
  document.getElementById('btnIndex').classList.remove('active');
  const terms = catKey === 'all' ? TERMS : TERMS.filter(t => t.cat === catKey);
  const content = document.getElementById('mainContent');
  let header = '';
  if (catKey !== 'all') {
    const c = CATS[catKey];
    header = '<div class="cat-hd"><span class="cat-hd-icon" aria-hidden="true">' + c.icon + '</span><h1 class="cat-hd-label">' + escapeHTML(c.label) + '</h1><span class="cat-hd-count">(' + terms.length + ' términos)</span></div>';
  } else {
    header = '<div class="view-header"><h1>Todos los términos</h1><p>' + TERMS.length + ' términos</p></div>';
  }
  header = '<div class="dictionary-category-nav"><button type="button" class="dictionary-intro-button" onclick="showIndex();window.scrollTo(0,0)">← Volver al índice</button></div>' + header;
  content.innerHTML = header + getLearningProgressHTML() + getDictionaryLocalStatusHTML() + '<div class="terms-list" id="termsList">' + terms.map(t => renderCard(t)).join('') + '</div>' + getFooterHTML();
refreshLearnedUI();
  window.scrollTo(0, 0);
}

// ── GO TO TERM ──
function goToTerm(id, options = {}) {
  const term = TERMS.find(t => t.id === id);

  if (!term) return;

  showAllCat(term.cat, { clearHash: false, updateHash: false });

  if (options.updateHash !== false) {
    updateUrlForTerm(id);
  }

  requestAnimationFrame(() => {
    const el = document.getElementById('term-' + id);
    if (!el || getTermIdFromHash() !== id) return;
    el.focus({preventScroll:true});
    el.scrollIntoView({
      behavior: options.instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start'
    });
    highlightTermCard(id);
  });
}

// ── RELATED TERMS ──
// ── MANUAL RELATED TERMS ──
const RELATED_TERMS = {
  "operating-leases": ["finance-leases", "deudafinanciera", "deudaneta", "us-gaap-vs-ifrs"],
  "finance-leases": ["operating-leases", "deudafinanciera", "deudaneta", "us-gaap-vs-ifrs"],
  "impairment": ["us-gaap-vs-ifrs", "non-gaap", "beneficio-neto", "asset-light"],
  "us-gaap-vs-ifrs": ["non-gaap", "impairment", "sbc", "reporte-trimestral-10q"],
  "asset-light": ["fcf-yield", "unit-economics", "tam", "elasticidad-de-la-demanda"],
  "nopat": ["beneficio-neto", "interest-coverage", "ev-fcf", "cagr"],
  "deuda-revolvente": ["current-ratio", "quick-ratio", "interest-coverage", "margin-call"],
  "dollar-cost-averaging": ["cagr", "dividend-yield", "margin-call", "consenso-de-analistas"],
  "sinergias": ["impairment", "asset-light", "proxy-statement", "tam"],
  "estacionalidad": ["ingresos", "guidance", "consenso-de-analistas", "beneficio-neto"],
  "elasticidad-de-la-demanda": ["asset-light", "tam", "arpu", "churn"],
  "margin-call": ["deuda-revolvente", "interest-coverage", "current-ratio", "quick-ratio"],

  "ingresos": ["beneficio-bruto", "cogs", "sga", "beneficio-neto"],
  "beneficio-bruto": ["ingresos", "cogs", "sga", "beneficio-neto"],
  "beneficio-neto": ["ingresos", "beneficio-bruto", "nopat", "non-gaap"],
  "cogs": ["ingresos", "beneficio-bruto", "sga", "elasticidad-de-la-demanda"],
  "sga": ["cogs", "beneficio-bruto", "sbc", "non-gaap"],
  "guidance": ["consenso-de-analistas", "ingresos", "beneficio-neto", "cagr"],
  "consenso-de-analistas": ["guidance", "ingresos", "beneficio-neto", "cagr"],
  "cagr": ["dollar-cost-averaging", "tir-irr", "guidance", "dividend-yield"],
  "tir-irr": ["cagr", "fcf-yield", "ev-fcf", "dividend-yield"],
  "dividend-yield": ["fcf-yield", "ev-fcf", "cagr", "beneficio-neto"],

  "fcf-yield": ["ev-fcf", "dividend-yield", "ev-sales", "tir-irr"],
  "peg-ratio": ["cagr", "consenso-de-analistas", "guidance", "ev-sales"],
  "ev-sales": ["ev-fcf", "fcf-yield", "ingresos", "beneficio-bruto"],
  "ev-fcf": ["fcf-yield", "ev-sales", "tir-irr", "dividend-yield"],
  "current-ratio": ["quick-ratio", "deuda-revolvente", "interest-coverage", "beneficio-neto"],
  "quick-ratio": ["current-ratio", "deuda-revolvente", "interest-coverage", "cogs"],
  "interest-coverage": ["deuda-revolvente", "current-ratio", "quick-ratio", "nopat"],
  "shares-outstanding": ["diluted-shares", "treasury-stock", "sbc", "beneficio-neto"],
  "diluted-shares": ["shares-outstanding", "treasury-stock", "sbc", "non-gaap"],
  "treasury-stock": ["shares-outstanding", "diluted-shares", "sbc", "dividend-yield"],

  "sbc": ["diluted-shares", "treasury-stock", "non-gaap", "shares-outstanding"],
  "non-gaap": ["sbc", "us-gaap-vs-ifrs", "beneficio-neto", "impairment"],
  "reporte-trimestral-10q": ["guidance", "consenso-de-analistas", "us-gaap-vs-ifrs", "beneficio-neto"],
  "proxy-statement": ["sbc", "shares-outstanding", "diluted-shares", "treasury-stock"],
  "adr": ["otc", "consenso-de-analistas", "dividend-yield", "us-gaap-vs-ifrs"],
  "otc": ["adr", "margin-call", "consenso-de-analistas", "us-gaap-vs-ifrs"],
  "tam": ["asset-light", "churn", "arpu", "unit-economics"],
  "churn": ["arpu", "unit-economics", "tam", "elasticidad-de-la-demanda"],
  "arpu": ["churn", "unit-economics", "tam", "elasticidad-de-la-demanda"],
  "unit-economics": ["churn", "arpu", "tam", "asset-light"]
};

function getManualRelatedTerms(term, limit = 4) {
  const relatedIds = RELATED_TERMS[term.id] || [];

  if (!relatedIds.length) return [];

  const relatedTerms = relatedIds
    .map(id => TERMS.find(item => item.id === id))
    .filter(Boolean)
    .filter(item => item.id !== term.id);

  return [...new Map(relatedTerms.map(t=>[t.id,t])).values()].slice(0, limit);
}

function getAutomaticRelatedTerms(term, limit = 4) {
  const sameCategoryTerms = TERMS.filter(t => t.cat === term.cat && t.id !== term.id);

  if (!sameCategoryTerms.length) return [];

  const currentCategoryTerms = TERMS.filter(t => t.cat === term.cat);
  const currentIndex = currentCategoryTerms.findIndex(t => t.id === term.id);

  if (currentIndex === -1) return sameCategoryTerms.slice(0, limit);

  const related = [];

  for (let offset = 1; related.length < limit && offset < currentCategoryTerms.length; offset++) {
    const nextTerm = currentCategoryTerms[currentIndex + offset];
    const previousTerm = currentCategoryTerms[currentIndex - offset];

    if (nextTerm && nextTerm.id !== term.id) related.push(nextTerm);

    if (related.length >= limit) break;

    if (previousTerm && previousTerm.id !== term.id) related.push(previousTerm);
  }

  return related.slice(0, limit);
}

function getRelatedTerms(term, limit = 4) {
  const manualRelatedTerms = getManualRelatedTerms(term, limit);

  if (manualRelatedTerms.length) {
    return manualRelatedTerms;
  }

  return getAutomaticRelatedTerms(term, limit);
}

function renderRelatedTerms(term) {
  const relatedTerms = getRelatedTerms(term, 4);

  if (!relatedTerms.length) return '';

  let html = '<div class="tc-related">';
  html += '<div class="tc-related-label">También puedes revisar</div>';
  html += '<div class="tc-related-list">';

  relatedTerms.forEach(related => {
   html += '<button class="tc-related-btn" type="button" onclick="openSuggestedTerm(\'' + escapeHTML(related.id) + '\')">';
    html += escapeHTML(related.es);
    html += '</button>';
  });

  html += '</div>';
  html += '</div>';

  return html;
}


// ── FORMATO EDITORIAL SEGURO ──
function normalizeTextBlock(value) {
  return String(value || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function addSoftParagraphBreaks(text, kind) {
  let result = String(text || '');

  if (!result.trim()) return '';

  const cues = kind === 'example'
    ? [
        'Sin embargo',
        'Por eso',
        'Por esta razón',
        'Como resultado',
        'A primera vista',
        'En esos momentos',
        'Este caso muestra',
        'En resumen'
      ]
    : [
        'En términos sencillos',
        'En palabras sencillas',
        'En otras palabras',
        'En el contexto',
        'Para un inversor',
        'Para el inversor',
        'Para una empresa',
        'Para la empresa',
        'Es importante',
        'También es importante',
        'A diferencia',
        'Al igual que',
        'Sin embargo',
        'Además',
        'Por eso',
        'Por esta razón',
        'De hecho',
   'Por el contrario',
        'En general',
        'El objetivo',
        'Esto significa',
        'Esto permite',
        'Este indicador',
        'Muchas veces',
        'En resumen'
      ];

  cues.forEach(cue => {
    const safeCue = escapeRegExp(cue);
    const regex = new RegExp('([.!?])\\s+(' + safeCue + ')', 'g');
    result = result.replace(regex, '$1\n\n$2');
  });

  return result;
}

function formatRichText(value, kind) {
  const clean = normalizeTextBlock(value);

  if (!clean) return '';

  const prepared = addSoftParagraphBreaks(clean, kind || 'definition');

  return prepared
    .split(/\n\s*\n+/)
    .map(block => {
      return '<p>' + escapeHTML(block).replace(/\n/g, '<br>') + '</p>';
    })
    .join('');
}

// ── LEARNED TERMS ──
const LEARNED_STORAGE_KEY = 'adi_learned_terms_v1';

let learnedTermIds = new Set(loadLearnedTermIds());

function loadLearnedTermIds(){return readDictionaryIds(LEARNED_STORAGE_KEY)||[];}
function saveLearnedTermIds(){return writeDictionaryIds(LEARNED_STORAGE_KEY,learnedTermIds);}
function reloadLearnedTerms(){
 if(localDictionaryPending.has(LEARNED_STORAGE_KEY))return;
 const values=readDictionaryIds(LEARNED_STORAGE_KEY);
 if(values!==null)learnedTermIds=new Set(values);
}
function isLearnedTerm(id) {
  return learnedTermIds.has(String(id));
}

function getLearningStats() {
  const total = TERMS.length;
  const learned = TERMS.filter(term => learnedTermIds.has(term.id)).length;
  const percent = total ? Math.round((learned / total) * 100) : 0;

  return { total, learned, percent };
}

function getLearningProgressText() {
  const stats = getLearningStats();

  return stats.learned + ' de ' + stats.total + ' términos entendidos (' + stats.percent + '%)';
}

function getLearningProgressHTML() {
  const stats = getLearningStats();

  return (
    '<div class="learning-progress">' +
      '<div class="learning-progress-top">' +
        '<div class="learning-progress-text" id="learningProgressText" role="status">' + getLearningProgressText() + '</div>' +
        '<div class="dictionary-progress-actions"><button class="learning-progress-reset" type="button" onclick="showFavorites({filter:\'learned\'})">Ver entendidos</button><button class="learning-progress-reset" type="button" onclick="resetLearnedTerms(event)">Reiniciar progreso</button></div>' +
      '</div>' +
      '<div class="learning-progress-bar" role="progressbar" aria-label="Términos entendidos" aria-valuemin="0" aria-valuemax="' + stats.total + '" aria-valuenow="' + stats.learned + '">' +
        '<div class="learning-progress-fill" id="learningProgressFill" style="width:' + stats.percent + '%"></div>' +
      '</div>' +
    '</div>'
  );
}

function refreshLearningProgress() {
  const stats = getLearningStats();

  const text = document.getElementById('learningProgressText');
  const fill = document.getElementById('learningProgressFill');
  const progressBar = document.querySelector('.learning-progress-bar[role="progressbar"]');
  document.querySelectorAll('.learning-progress-reset[onclick^="resetLearnedTerms"]').forEach(b=>b.disabled=stats.learned===0);

  if (text) {
    text.textContent = getLearningProgressText();
  }

  if (fill) {
    fill.style.width = stats.percent + '%';
  }
  if (progressBar) {
    progressBar.setAttribute('aria-valuenow', String(stats.learned));
    progressBar.setAttribute('aria-valuemax', String(stats.total));
  }
}

function refreshLearnedUI() {
  document.querySelectorAll('[data-learned-id]').forEach(button => {
    const id = button.getAttribute('data-learned-id');
    const learned = isLearnedTerm(id);

    button.classList.toggle('is-learned', learned);
    button.setAttribute('aria-pressed', learned ? 'true' : 'false');
    button.setAttribute('title', learned ? 'Marcar como pendiente' : 'Marcar como entendido');
    button.setAttribute('aria-label', learned ? 'Marcar como pendiente' : 'Marcar como entendido');
    button.textContent = learned ? '✓ Entendido' : 'Lo entendí';
  });

  document.querySelectorAll('.term-card[id^="term-"]').forEach(card => {
    const id = card.id.replace('term-', '');
    card.classList.toggle('term-learned', isLearnedTerm(id));
  });

  refreshLearningProgress();
}

function toggleLearnedTerm(id, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  id = String(id);
  if(!TERMS.some(t=>t.id===id))return;
  reloadLearnedTerms();
  if (learnedTermIds.has(id)) {
    learnedTermIds.delete(id);
  } else {
    learnedTermIds.add(id);
  }

  saveLearnedTermIds();
  refreshLearnedUI();
  if(currentView==='favorites'&&savedFilter!=='favorites')refreshSavedList(true);
  refreshDictionaryLocalStatus();
}

function resetLearnedTerms(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  reloadLearnedTerms();
  if (!learnedTermIds.size) return;

  const confirmReset = confirm('¿Seguro que quieres reiniciar tu progreso de términos entendidos? Tus favoritos se conservarán.');

  if (!confirmReset) return;

  learnedTermIds.clear();
  saveLearnedTermIds();
  refreshLearnedUI();
  if(currentView==='favorites')refreshSavedList(false);
  refreshDictionaryLocalStatus();
}

// ── RENDER CARD ──
function renderCard(t) {
  const c = CATS[t.cat];

let html = '<article class="term-card' + (isLearnedTerm(t.id) ? ' term-learned' : '') + '" id="term-' + escapeHTML(t.id) + '" tabindex="-1" aria-labelledby="term-title-' + escapeHTML(t.id) + '" style="border-left-color:' + escapeHTML(c.color) + '">';

html += '<div class="tc-head">';

  html += '<div class="tc-titles"><h3 class="tc-es" id="term-title-' + escapeHTML(t.id) + '">' + escapeHTML(t.es) + '</h3>';

  if (t.en) {
    html += '<div class="tc-en">' + escapeHTML(t.en) + '</div>';
  }

html += '</div>';

html += '<div class="tc-actions">';
html += '<button class="tc-fav-btn' + (isFavoriteTerm(t.id) ? ' is-favorite' : '') + '" type="button" data-fav-id="' + escapeHTML(t.id) + '" onclick="toggleFavorite(\'' + escapeHTML(t.id) + '\', event)" aria-pressed="' + (isFavoriteTerm(t.id) ? 'true' : 'false') + '" title="' + (isFavoriteTerm(t.id) ? 'Quitar de favoritos' : 'Agregar a favoritos') + '" aria-label="' + (isFavoriteTerm(t.id) ? 'Quitar de favoritos' : 'Agregar a favoritos') + '">' + (isFavoriteTerm(t.id) ? '♥' : '♡') + '</button>';
html += '<button class="tc-link-btn" type="button" onclick="copyTermLink(\'' + escapeHTML(t.id) + '\', event)" title="Copiar enlace directo" aria-label="Copiar enlace directo">🔗</button>';
html += '<button class="tc-learned-btn' + (isLearnedTerm(t.id) ? ' is-learned' : '') + '" type="button" data-learned-id="' + escapeHTML(t.id) + '" onclick="toggleLearnedTerm(\'' + escapeHTML(t.id) + '\', event)" aria-pressed="' + (isLearnedTerm(t.id) ? 'true' : 'false') + '" title="' + (isLearnedTerm(t.id) ? 'Marcar como pendiente' : 'Marcar como entendido') + '" aria-label="' + (isLearnedTerm(t.id) ? 'Marcar como pendiente' : 'Marcar como entendido') + '">' + (isLearnedTerm(t.id) ? '✓ Entendido' : 'Lo entendí') + '</button>';
html += '</div><div class="tc-category-row"><span class="tc-badge" style="background:' + escapeHTML(c.bg) + ';color:' + escapeHTML(c.color) + '">' + escapeHTML(c.icon) + ' ' + escapeHTML(c.label) + '</span>';
html += '</div>';

html += '</div>';

  if (t.aliases && t.aliases.length) {
    html += '<div class="tc-aliases"><span class="tc-alias-label">También conocido como:</span>' + t.aliases.map(a => '<span class="tc-alias">' + escapeHTML(a) + '</span>').join('') + '</div>';
  }

  html += '<div class="tc-def-label">Definición</div><div class="tc-def tc-rich-text">' + formatRichText(t.definition, 'definition') + '</div>';

  if (t.formula) {
    html += '<div class="tc-formula"><div class="tc-formula-label">📐 Fórmula</div><div class="tc-formula-text">' + escapeHTML(t.formula) + '</div>' + renderFormulaNote(t) + '</div>';
  }

    if (t.example) {
    html += '<div class="tc-example"><div class="tc-example-label">💡 Ejemplo</div><div class="tc-example-text tc-rich-text">' + formatRichText(t.example, 'example') + '</div></div>';
  }

  html += renderFormulaTool(t,'ai-tool-link');
  const guide = window.SEO_PAGES && window.SEO_PAGES[t.id];
  if (guide) {
    html += '<a class="tc-guide-link" href="/' + escapeHTML(guide.slug) + '/">Leer la guía completa de ' + escapeHTML(t.es) + ' →</a>';
  }

  html += renderRelatedTerms(t);

html += '</article>';

return html;
}

// ── FUZZY SEARCH SUGGESTIONS ──
function damerauLevenshteinDistance(a, b) {
  a = normalizeForSearch(a);
  b = normalizeForSearch(b);

  const aLength = a.length;
  const bLength = b.length;

  if (!aLength) return bLength;
  if (!bLength) return aLength;

  const matrix = [];

  for (let i = 0; i <= aLength; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= bLength; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= aLength; i++) {
    for (let j = 1; j <= bLength; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );

      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        matrix[i][j] = Math.min(
          matrix[i][j],
          matrix[i - 2][j - 2] + 1
        );
      }
    }
  }

  return matrix[aLength][bLength];
}

function similarityScore(a, b) {
  a = normalizeForSearch(a);
  b = normalizeForSearch(b);

  if (!a || !b) return 0;

  if (a === b) return 1;

  const maxLength = Math.max(a.length, b.length);

  if (!maxLength) return 0;

  const distance = damerauLevenshteinDistance(a, b);

  return 1 - distance / maxLength;
}

function getFuzzyCandidateTexts(term) {
  return [
    term.es,
    term.en,
    ...(term.aliases || [])
  ]
    .map(value => normalizeForSearch(value))
    .filter(Boolean);
}

function getBestWordSimilarity(queryWord, candidateWords) {
  let bestScore = 0;

  candidateWords.forEach(candidateWord => {
    const score = similarityScore(queryWord, candidateWord);

    if (score > bestScore) {
      bestScore = score;
    }
  });

  return bestScore;
}

function scoreFuzzyTerm(term, query) {
  const normalizedQuery = normalizeForSearch(query);

  if (normalizedQuery.length < 3) return -1;

  const queryWords = normalizedQuery.split(' ').filter(word => word.length >= 3);
  const candidateTexts = getFuzzyCandidateTexts(term);

  if (!queryWords.length || !candidateTexts.length) return -1;

  let bestScore = 0;

  candidateTexts.forEach(candidateText => {
    const candidateWords = candidateText.split(' ').filter(word => word.length >= 2);

    const phraseScore = similarityScore(normalizedQuery, candidateText);

    const wordScores = queryWords.map(queryWord => {
      return getBestWordSimilarity(queryWord, candidateWords);
    });

    const averageWordScore = wordScores.reduce((sum, score) => sum + score, 0) / wordScores.length;

    let combinedScore = Math.max(phraseScore, averageWordScore);

    if (candidateText.startsWith(normalizedQuery) || normalizedQuery.startsWith(candidateText)) {
      combinedScore += 0.08;
    }

    if (candidateText.charAt(0) === normalizedQuery.charAt(0)) {
      combinedScore += 0.03;
    }

    if (combinedScore > bestScore) {
      bestScore = combinedScore;
    }
  });

  const threshold =
    normalizedQuery.length <= 4 ? 0.82 :
    normalizedQuery.length <= 7 ? 0.72 :
    0.66;

  return bestScore >= threshold ? bestScore : -1;
}

function getFuzzySuggestions(query, limit = 4) {
  return TERMS
    .map(term => ({
      term,
      score: scoreFuzzyTerm(term, query)
    }))
    .filter(result => result.score >= 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;

      return a.term.es.localeCompare(b.term.es, 'es');
    })
    .slice(0, limit)
    .map(result => result.term);
}

function renderNoResultsFuzzySuggestions(query) {
  const suggestions = getFuzzySuggestions(query, 4);

  if (!suggestions.length) return '';

  let html = '<div class="nr-fuzzy">';
  html += '<div class="nr-fuzzy-label">Quizás te referías a:</div>';
  html += '<div class="nr-fuzzy-list">';

  suggestions.forEach(term => {
 html += '<button class="nr-fuzzy-btn" type="button" onclick="openSuggestedTerm(\'' + escapeHTML(term.id) + '\')">';
    html += escapeHTML(term.es);
    html += '</button>';
  });

  html += '</div>';
  html += '</div>';

  return html;
}

function renderAutocompleteNoResults(query) {
  const suggestions = getFuzzySuggestions(query, 3);

  let html = '<div class="ac-item ac-item-empty">';
  html += '<div class="ac-empty-wrap">';
  html += '<span class="ac-es">Sin resultados. Presiona Enter para ver sugerencias.</span>';

  if (suggestions.length) {
    html += '<div class="ac-suggest">';
    html += '<span class="ac-suggest-label">Quizás te referías a:</span>';

    suggestions.forEach(term => {
      html += '<button class="ac-suggest-btn" type="button" onmousedown="selectTerm(\'' + escapeHTML(term.id) + '\')">';
      html += escapeHTML(term.es);
      html += '</button>';
    });

    html += '</div>';
  }

  html += '</div>';
  html += '</div>';

  return html;
}

// ── EMPTY SEARCH STATE ──
function renderNoResults(query) {
  return (
    '<div class="no-results">' +
      '<div class="nr-icon">🔍</div>' +
      '<h3>Término no disponible</h3>' +
      '<p>No encontramos "<strong>' + escapeHTML(query) + '</strong>" en el diccionario.</p>' +
	renderNoResultsFuzzySuggestions(query) +
      '<div class="nr-suggestions">' +
        '<strong>Prueba buscando de otra forma:</strong>' +
        '<ul>' +
          '<li>Escribe el término sin tildes.</li>' +
          '<li>Usa una palabra más corta, por ejemplo: “deuda”, “margen” o “flujo”.</li>' +
          '<li>Busca el término en inglés si lo viste en una plataforma financiera.</li>' +
        '</ul>' +
      '</div>' +
      '<div class="nr-actions">' +
        '<button class="nr-btn nr-btn-primary" type="button" onclick="clearSearch()">Volver al inicio</button>' +
        '<button class="nr-btn nr-btn-secondary" type="button" onclick="focusSearch()">Buscar otro término</button>' +
      '</div>' +
    '</div>'
  );
}

function focusSearch() {
  const input = document.getElementById('searchInput');

  if (!input) return;

  input.focus();
  input.select();
}

// ── SEARCH ──
const searchInput = document.getElementById('searchInput');
const autocomplete = document.getElementById('autocomplete');
const searchClear = document.getElementById('searchClear');
let searchTimeout;

function escapeHTML(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function normalizeForSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function getSearchWords(query) {
  return normalizeForSearch(query).split(' ').filter(Boolean);
}

function getCategoryLabel(catKey) {
  const category = CATS[catKey];

  return category ? category.label : '';
}

function getPrimarySearchableText(t) {
  return normalizeForSearch([
    t.es,
    t.en,
    ...(t.aliases || [])
  ].join(' '));
}

function getSecondarySearchableText(t) {
  return normalizeForSearch([
    t.definition,
    t.example,
    t.formula,
    getCategoryLabel(t.cat)
  ].join(' '));
}

function getSearchableText(t) {
  return [
    getPrimarySearchableText(t),
    getSecondarySearchableText(t)
  ].join(' ');
}

function searchMatches(t, query) {
  const words = getSearchWords(query);

  if (!words.length) return false;

  const searchableText = getSearchableText(t);

  return words.every(word => searchableText.includes(word));
}

// Normalize the immutable catalogue once, not on every keystroke.
const searchIndex = new Map();
function getIndexedTerm(t) {
  if (!searchIndex.has(t.id)) {
    const es=normalizeForSearch(t.es), en=normalizeForSearch(t.en);
    const aliases=(t.aliases||[]).map(normalizeForSearch);
    const englishWords=en.split(/[^a-z]+/).filter(Boolean);
    const acronym=englishWords.length>=3&&englishWords.length<=8?englishWords.map(w=>w[0]).join(''):'';
    const primary=[es,en,...aliases,acronym].join(' ');
    const secondary=getSecondarySearchableText(t);
    searchIndex.set(t.id,{es,en,aliases,acronym,primary,secondary,full:primary+' '+secondary});
  }
  return searchIndex.get(t.id);
}
function scoreTermSearch(t, query) {
  const q=normalizeForSearch(query), words=getSearchWords(q);
  if(!words.length)return -1;
  const x=getIndexedTerm(t);
  if(!words.every(w=>x.full.includes(w)))return -1;
  // Exact names outrank aliases, derived initials and mentions in other definitions.
  if(x.es===q)return 10000;
  if(x.en===q)return 9000;
  if(x.aliases.includes(q))return 8000;
  if(x.acronym&&x.acronym===q)return 7000;
  let score=0;
  for(const word of words){
    if(x.es.startsWith(word))score+=60;else if(x.es.includes(word))score+=45;
    if(x.en.startsWith(word))score+=45;else if(x.en.includes(word))score+=30;
    if(x.aliases.some(a=>a.includes(word)))score+=28;
    if(x.primary.includes(word))score+=18;
    if(x.secondary.includes(word))score+=8;
  }
  return score;
}

function getSearchResults(query) {
  return TERMS
    .map(term => ({
      term,
      score: scoreTermSearch(term, query)
    }))
    .filter(result => result.score >= 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;

      return a.term.es.localeCompare(b.term.es, 'es');
    })
    .map(result => result.term);
}
function getShortEnglishName(t) {
  return String(t.en || '').split('/')[0].trim();
}

function highlight(text, query) {
  if (!query) return escapeHTML(text);

  const originalText = String(text || '');
  const normalizedText = normalizeForSearch(originalText);
  const normalizedQuery = normalizeForSearch(query);

  if (!normalizedQuery) return escapeHTML(originalText);

  const index = normalizedText.indexOf(normalizedQuery);

  if (index === -1) return escapeHTML(originalText);

  return (
    escapeHTML(originalText.slice(0, index)) +
    '<mark>' +
    escapeHTML(originalText.slice(index, index + normalizedQuery.length)) +
    '</mark>' +
    escapeHTML(originalText.slice(index + normalizedQuery.length))
  );
}

const searchStatus=document.getElementById('dictionary-search-status');
function announceSearch(message){if(searchStatus)searchStatus.textContent=message;}
function renderSearchOptions(){
  const q=searchInput.value.trim().slice(0,120);
  searchClear.style.display=q?'flex':'none';
  acIdx=-1;searchInput.removeAttribute('aria-activedescendant');
  if(!q){closeAc();announceSearch('');return;}
  const matches=getSearchResults(q).slice(0,8);
  const fuzzy=matches.length===0;
  const options=fuzzy?getFuzzySuggestions(q,4):matches;
  autocomplete.innerHTML=options.length?options.map((t,i)=>{
    const c=CATS[t.cat];
    return '<div class="ac-item" role="option" aria-selected="false" id="dictionary-option-'+i+'" data-id="'+escapeHTML(t.id)+'"><span class="ac-name"><span class="ac-es">'+highlight(t.es,q)+'</span><span class="ac-en">'+escapeHTML(getShortEnglishName(t))+'</span>'+(fuzzy?'<span class="ac-correction">Quizás te referías a</span>':'')+'</span><span class="ac-badge" aria-hidden="true" style="background:'+escapeHTML(c.bg)+';color:'+escapeHTML(c.color)+'">'+escapeHTML(c.icon)+'</span></div>';
  }).join(''):'<div class="ac-item ac-item-empty" role="option" aria-disabled="true" aria-selected="false">No encontramos coincidencias. Pulsa Buscar para ver más opciones.</div>';
  autocomplete.style.display='block';
  searchInput.setAttribute('aria-expanded','true');
  announceSearch(options.length?(fuzzy?'Sugerencias de escritura: ':'Coincidencias: ')+options.length:'Sin coincidencias');
}
searchInput.addEventListener('input',()=>{
  closeAc();
  searchClear.style.display=searchInput.value.trim()?'flex':'none';
  searchTimeout=setTimeout(renderSearchOptions,90);
});
searchInput.addEventListener('focus',()=>{if(searchInput.value.trim())renderSearchOptions();});
searchInput.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    if(searchInput.getAttribute('aria-expanded')!=='true'&&searchInput.value.trim())renderSearchOptions();
    const items=autocomplete.querySelectorAll('.ac-item[data-id]');
    if(!items.length)return;
    acIdx=e.key==='ArrowDown'?Math.min(acIdx+1,items.length-1):Math.max(acIdx-1,-1);
    updateAc(items);e.preventDefault();
  }else if(e.key==='Enter'){
    const items=autocomplete.querySelectorAll('.ac-item[data-id]');
    if(searchInput.getAttribute('aria-expanded')==='true'&&acIdx>=0&&items[acIdx])selectTerm(items[acIdx].dataset.id);
    else doSearch(searchInput.value.trim());
    e.preventDefault();
  }else if(e.key==='Escape'||e.key==='Tab'){closeAc();}
});
autocomplete.addEventListener('mousedown',e=>{if(e.target.closest('[data-id]'))e.preventDefault();});
autocomplete.addEventListener('click',e=>{const option=e.target.closest('[data-id]');if(option&&autocomplete.contains(option))selectTerm(option.dataset.id);});
document.getElementById('dictionary-search-submit').addEventListener('click',()=>doSearch(searchInput.value.trim()));
function updateAc(items){
  items.forEach((el,i)=>{el.classList.toggle('hi',i===acIdx);el.setAttribute('aria-selected',String(i===acIdx));});
  if(acIdx>=0&&items[acIdx]){searchInput.setAttribute('aria-activedescendant',items[acIdx].id);items[acIdx].scrollIntoView({block:'nearest'});}
  else searchInput.removeAttribute('aria-activedescendant');
}
function closeAc(){
  clearTimeout(searchTimeout);autocomplete.style.display='none';autocomplete.innerHTML='';acIdx=-1;
  searchInput.setAttribute('aria-expanded','false');searchInput.removeAttribute('aria-activedescendant');
}
function clearSearch(){
  searchInput.value='';searchClear.style.display='none';closeAc();announceSearch('');showIndex();searchInput.focus();
}
function selectTerm(id){
  closeAc();searchInput.value='';searchClear.style.display='none';announceSearch('');goToTerm(id);
}

function openSuggestedTerm(id) {
  closeAc();

  if (searchInput) {
    searchInput.value = '';
  }

  if (searchClear) {
    searchClear.style.display = 'none';
  }

  goToTerm(id);
}

function doSearch(q) {
  closeAc();
  q=String(q||'').trim().slice(0,120);
  if (!q) { announceSearch('Escribe un concepto financiero.');searchInput.focus();return; }
  if (window.matchMedia('(pointer: coarse)').matches) {
    if (document.activeElement === searchInput) searchInput.blur();
    if (window.scrollY > 0) window.scrollTo({top:0,behavior:'instant'});
  }
  searchInput.value=q;searchClear.style.display='flex';

  currentView = 'search';
  currentCat = null;

  clearTermHash();clearAppRouteHash();
  const url=new URL(location.href);url.searchParams.set('q',q);url.hash='';history.replaceState(null,'',url.href);
  syncMobileCategorySelect('search');

  const matches = getSearchResults(q);
  announceSearch(matches.length+' términos encontrados');
  const content = document.getElementById('mainContent');

  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  if (!matches.length) {
  content.innerHTML = renderNoResults(q);
  return;
}

  content.innerHTML = '<div class="search-hd"><h2>Resultados para "' + escapeHTML(q) + '"</h2><p>' + matches.length + ' términos encontrados</p></div>' + getDictionaryLocalStatusHTML() + '<div class="terms-list">' + matches.map(t => renderCard(t)).join('') + '</div>' + getFooterHTML();
}

document.addEventListener('click', e => {
  if (!e.target.closest('.search-wrap')) closeAc();
});
window.addEventListener('scroll', updateBackToTopVisibility);
window.addEventListener('hashchange', () => {
  const termId = getTermIdFromHash();

  if (termId) {
    const appIsVisible = document.getElementById('app').style.display === 'block';

    if (appIsVisible) {
      goToTerm(termId, { updateHash: false });
    } else {
      showApp();
    }

    return;
  }

  openAppRouteFromHash();
});

// D06: update other open tabs on change, without overwriting unsaved in-memory changes.
window.addEventListener('storage',e=>{
 if(e.key!==null&&e.key!==FAVORITES_STORAGE_KEY&&e.key!==LEARNED_STORAGE_KEY)return;
 loadFavorites();reloadLearnedTerms();
 if(currentView==='favorites')refreshSavedList(true);
 else{refreshFavoriteButtons();refreshLearnedUI();refreshDictionaryLocalStatus();}
});
// ── INIT ──
buildCoverCats();
updateDynamicCopy();
loadFavorites();
updateFavoriteNavLabel();

const initialHomeSearch = new URLSearchParams(window.location.search).get('q') || '';
if (shouldOpenTermDirectly() || shouldOpenAppRouteDirectly()) {
  showApp();
} else if (initialHomeSearch.trim()) {
  showApp();
  searchInput.value = initialHomeSearch.trim();
  doSearch(initialHomeSearch.trim());
} else {
  const lastScreen = getLastScreen();

  if (lastScreen === 'app') {
    const savedAppView = getLastAppView();

    showApp();
    restoreLastAppView(savedAppView);
    resetScrollTopSoon();

  } else if (lastScreen === 'welcome') {
    showWelcome();
    resetScrollTopSoon();

 } else {
  showApp();
  resetScrollTopSoon();
}
}

