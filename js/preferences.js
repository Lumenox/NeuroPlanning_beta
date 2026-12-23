
// ─── PRÉFÉRENCES UTILISATEUR ────────────────────────────────────────────────

function applyUserPreferences(prefs) {
  if (!prefs || Object.keys(prefs).length === 0) return;

  // Onglet par défaut
  if (prefs.default_tab) {
    switchTab(prefs.default_tab);
  }

  // Groupes de colonnes visibles
  if (Array.isArray(prefs.visible_groups)) {
    Object.keys(groupMap).forEach(group => {
      const isVisible = prefs.visible_groups.includes(group);
      groupMap[group].forEach(key => { visibleCols[key] = isVisible; });
    });
    // Sync visuel des toggles dans la toolbar
    document.querySelectorAll('#col-toggles .group-toggle').forEach(label => {
      const group = label.dataset.group;
      if (!group) return;
      const cb = label.querySelector('input');
      const isActive = prefs.visible_groups.includes(group);
      cb.checked = isActive;
      label.classList.toggle('active', isActive);
    });
    applyColVisibility();
  }

  // Internes
  if (typeof prefs.show_internes === 'boolean') {
    showInternes = prefs.show_internes;
    const chk = document.getElementById('chk-show-internes');
    if (chk) chk.checked = showInternes;
    toggleInternesVisibility();
  }

  // Thème
  if (prefs.theme === 'light') {
    document.body.classList.add('light-mode');
  } else if (prefs.theme === 'dark') {
    document.body.classList.remove('light-mode');
  }
}

function openSettingsModal() {
  const prefs = window._userPrefs || {};

  // Onglet par défaut
  const tabSelect = document.getElementById('pref-default-tab');
  tabSelect.value = prefs.default_tab || currentTab;

  // Grille des groupes
  const grid = document.getElementById('pref-group-grid');
  grid.innerHTML = '';
  const activeGroups = Array.isArray(prefs.visible_groups)
    ? prefs.visible_groups
    : Object.keys(groupMap); // tout visible si pas encore de prefs

  Object.keys(groupMap).forEach(group => {
    const isActive = activeGroups.includes(group);
    const chip = document.createElement('label');
    chip.className = 'settings-group-chip' + (isActive ? ' active' : '');
    chip.style.color       = GROUP_COLORS[group] || 'var(--white)';
    chip.style.borderColor = GROUP_COLORS[group] || 'var(--border)';
    chip.dataset.group = group;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = isActive;
    cb.addEventListener('change', () => {
      chip.classList.toggle('active', cb.checked);
    });

    const dot = document.createElement('span');
    dot.className = 'dot';

    chip.appendChild(cb);
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(GROUP_LABELS[group] || group));
    grid.appendChild(chip);
  });

  // Toggle internes
  document.getElementById('pref-show-internes').checked =
    typeof prefs.show_internes === 'boolean' ? prefs.show_internes : showInternes;

  // Toggle thème
  document.getElementById('pref-theme-light').checked =
    prefs.theme === 'light' || document.body.classList.contains('light-mode');

  // Reset hint
  const hint = document.getElementById('settings-saved-hint');
  hint.classList.remove('show');

  document.getElementById('settings-modal').classList.add('open');
  document.getElementById('ics-url-wrap').style.display = 'none';
}

function closeSettingsModal() {
  document.getElementById('settings-modal').classList.remove('open');
}



async function saveUserPreferences() {
  // Lire les valeurs du modal
  const defaultTab = document.getElementById('pref-default-tab').value;

  const visibleGroups = [];
  document.querySelectorAll('#pref-group-grid .settings-group-chip input').forEach(cb => {
    const group = cb.closest('label').dataset.group;
    if (cb.checked && group) visibleGroups.push(group);
  });

  const showInts  = document.getElementById('pref-show-internes').checked;
  const themeLight = document.getElementById('pref-theme-light').checked;

  const prefs = {
    default_tab:    defaultTab,
    visible_groups: visibleGroups,
    show_internes:  showInts,
    theme:          themeLight ? 'light' : 'dark'
  };

  // Appliquer immédiatement
  applyUserPreferences(prefs);

  // Sauvegarder en base
  const { data: { user } } = await _supabase.auth.getUser();
const { error } = await _supabase
  .schema('commun')
  .from('profiles')
  .update({ preferences: prefs })
  .eq('id', user.id);

  if (error) {
    toast('Erreur sauvegarde préférences : ' + error.message, 'error');
    return;
  }

  window._userPrefs = prefs;

  // Feedback visuel dans le modal + fermeture auto
  const hint = document.getElementById('settings-saved-hint');
  hint.classList.add('show');
  setTimeout(() => closeSettingsModal(), 1200);
}




async function showMyCalendarUrl() {
  const { data, error } = await _supabase.rpc('get_my_ics_token');
  if (error || !data) { toast('Erreur : ' + (error?.message || 'lien indisponible'), 'error'); return; }
  document.getElementById('ics-url').value = ICS_BASE_URL + data + '.ics';
  document.getElementById('ics-url-wrap').style.display = 'flex';
}

async function copyMyCalendarUrl() {
  const input = document.getElementById('ics-url');
  try { await navigator.clipboard.writeText(input.value); toast('Lien copié ✓'); }
  catch { input.select(); toast('Faites Ctrl+C pour copier', 'warning'); }
}

async function rotateMyCalendarUrl() {
  if (!confirm("Régénérer le lien ? L'ancien cessera de fonctionner et vous devrez vous réabonner.")) return;
  const { data, error } = await _supabase.rpc('rotate_my_ics_token');
  if (error || !data) { toast('Erreur : ' + (error?.message || 'échec'), 'error'); return; }
  document.getElementById('ics-url').value = ICS_BASE_URL + data + '.ics';
  toast('Nouveau lien créé (actif dans moins de 5 min)', 'warning');
}
	




function toggleTheme() {
  document.body.classList.toggle('light-mode');
  
  // Optionnel : Sauvegarder le choix de l'utilisateur
  const isLight = document.body.classList.contains('light-mode');
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
}

// Au chargement de la page, appliquer le thème sauvegardé
if (localStorage.getItem('theme') === 'light') {
  document.body.classList.add('light-mode');
}

	
