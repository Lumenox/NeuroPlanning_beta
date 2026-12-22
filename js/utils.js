// ══════════════════════════════════════════════════════════════════
// utils.js — fonctions génériques, sans logique métier
// Chargé après config.js et state.js, avant tous les autres fichiers.
// ══════════════════════════════════════════════════════════════════


// ── 1. RETOUR VISUEL ──────────────────────────────────────────────

function showLoading(show) {
  document.getElementById('loading').style.display = show ? 'flex' : 'none';
}

function setStatus(status) {
  const dot = document.getElementById('status-dot');
  dot.className = status === 'connected' ? 'connected' : (status === 'error' ? 'error' : '');
}

function toast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  const toastEl = document.createElement('div');
  toastEl.className = `toast ${type}`;
  toastEl.textContent = msg;
  toastEl.style.cursor = 'pointer';
  toastEl.title = 'Cliquer pour fermer';

  // Durée : les erreurs restent affichées jusqu'au clic
  const duration = (type === 'error') ? null : (type === 'warning' ? 6000 : 3000);

  toastEl.addEventListener('click', () => toastEl.remove());
  container.appendChild(toastEl);

  if (duration !== null) {
    setTimeout(() => toastEl.remove(), duration);
  }
}


// ── 2. FORMATAGE ──────────────────────────────────────────────────

function formatDate(dateStr) {
  if (!dateStr) return '';
  const dt = new Date(dateStr + 'T00:00:00');
  return dt.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
}


// ── 3. MENU DÉROULANT (le conteneur seulement, pas son contenu métier) ──

function addDropdownItem(container, html, value, onClick) {
  const item = document.createElement('div');
  item.className = 'dd-item';
  item.innerHTML = html;
  item.onclick = (e) => { e.stopPropagation(); onClick(); };
  container.appendChild(item);
  return item;
}

function showDropdown(dropdown, rect) {
  dropdown.style.top  = (rect.bottom + window.scrollY) + 'px';
  dropdown.style.left = (rect.left + window.scrollX) + 'px';
  dropdown.style.display = 'block';

  const closeHandler = (e) => {
    // Clic en dehors du dropdown → on ferme
    if (!dropdown.contains(e.target)) {
      closeDropdown();
      document.removeEventListener('mousedown', closeHandler);
    }
  };

  // Petit délai pour que le clic d'ouverture ne ferme pas le menu aussitôt
  setTimeout(() => document.addEventListener('mousedown', closeHandler), 100);
}

// Une seule définition (dans le code d'origine elle existait en double)
function closeDropdown() {
  document.getElementById('edit-dropdown').style.display = 'none';
}


// ══════════════════════════════════════════════════════════════════
// HELPERS AJOUTÉS PLUS TARD (inutilisés tant que tu n'as pas fait
// les étapes correspondantes — tu peux les laisser ici sans risque)
// ══════════════════════════════════════════════════════════════════

// Étape 4.8 : évite d'injecter du HTML brut venant de la base
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// Étape 5.1 : remplace les `endsWith('_int') || endsWith('_int1') || endsWith('_int2')`
function isInterneCol(key) {
  return /_int\d?$/.test(key);
}

// Étape 5.6 : crée un <tr> avec les classes « nouveau jour » et « matin/après-midi »
function createRowTr(row, prevDate) {
  const tr = document.createElement('tr');
  if (row.date !== prevDate) tr.classList.add('new-day');
  tr.classList.add(row.heure === '09:00:00' ? 'creno-matin' : 'creno-aprem');
  return tr;
}
