
const SUPABASE_URL = 'https://yseaujinbdwxpcelsywr.supabase.co';
const SUPABASE_KEY = 'sb_publishable_7uC727-tO92zxGsAwCqBnA_E9oX_Xw8';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  db: { schema: 'neuroplanning' }
});
_supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    showChangePassword();
  }
});

const ABS_TYPES = ['CA', 'CF', 'Ens', 'Rech', 'Autre'];

const COLUMNS = [
  { key: 'date',       label: 'Date',     group: 'meta'   },
  { key: 'heure',      label: 'Heure',    group: 'meta'   },
  { key: 'C_Periph',   label: 'C.Périph', group: 'neurog' },
  { key: 'C_Cogn',     label: 'C.Cogn',  group: 'neurog' },
  { key: 'C_sup',      label: 'C.Sup',   group: 'neurog' },
  { key: 'C_int1',     label: 'C.int1',   group: 'neurog' },
  { key: 'C_int2',     label: 'C.int2',   group: 'neurog' },
  { key: 'HDJ1',       label: 'HDJ 1',   group: 'hdj'    },
  { key: 'HDJ2',       label: 'HDJ 2',   group: 'hdj'    },
  { key: 'HDJ3',       label: 'HDJ 3',   group: 'hdj'    },
  { key: 'HDJ_int1',   label: 'HDJint1',   group: 'hdj'    },
  { key: 'HDJ_int2',   label: 'HDJint2',   group: 'hdj'    },
  { key: 'UNV1',       label: 'UNV 1',   group: 'unv'    },
  { key: 'UNV2',       label: 'UNV 2',   group: 'unv'    },
  { key: 'UNV_int1',    label: 'UNVint1',   group: 'unv'    },
  { key: 'UNV_int2',    label: 'UNVint2',   group: 'unv'    },
  { key: 'USI1',       label: 'USI 1',   group: 'usi'    },
  { key: 'USI2',       label: 'USI 2',   group: 'usi'    },
  { key: 'USI_int1',       label: 'USIint1',   group: 'usi'    },
  { key: 'USI_int2',       label: 'USIint2',   group: 'usi'    },
  { key: 'BIPv',       label: 'BIP v',   group: 'bip'    },
  { key: 'BIPng',      label: 'BIP ng',  group: 'bip'    },
  { key: 'BIP_int',      label: 'BIPint',  group: 'bip'    },
  { key: 'SAU',        label: 'SAU',  group: 'bip'    },
  { key: 'Garde',      label: 'Garde',   group: 'garde'  },
  { key: 'Garde_int',      label: 'GardeInt',   group: 'garde'  },
  { key: 'Astr',       label: 'Astr',    group: 'garde'  },
  { key: 'Astr_int',       label: 'AstrInt',    group: 'garde'  },
  { key: 'ReposGarde', label: 'R.Garde', group: 'repos'  },
  { key: 'BOX1',       label: 'BOX 1',   group: 'box'    },
  { key: 'BOX2',       label: 'BOX 2',   group: 'box'    },
  { key: 'BOX3',       label: 'BOX 3',   group: 'box'    },
  { key: 'BOX4',       label: 'BOX 4',   group: 'box'    },
  { key: 'BOX5',       label: 'BOX 5',   group: 'box'    },
  { key: 'BOX6',       label: 'BOX 6',   group: 'box'    },
  { key: 'BOX7',       label: 'BOX 7',   group: 'box'    },
  { key: 'BOX8',       label: 'BOX 8',   group: 'box'    },
  { key: 'BOX9',       label: 'BOX 9',   group: 'box'    },
];

const GROUP_LABELS = { neurog:'NeuroG', hdj:'HDJ', unv:'UNV', usi:'USI', bip:'BIP', garde:'Garde', repos:'R.Garde', box:'BOX' };
const GROUP_COLORS = { neurog:'#FFF396', hdj:'#C9F07A', unv:'#F0D37A', usi:'#F07AB5', bip:'#FFA89C', garde:'#E08924', repos:'#F0FBFF', box:'#94a3b8' };
const CONFLICT_IGNORE_COLS = ['Garde', 'SAU'];

const groupMap   = {};
COLUMNS.filter(c => c.group !== 'meta').forEach(col => {
  if (!groupMap[col.group]) groupMap[col.group] = [];
  groupMap[col.group].push(col.key);
});
const DOCTOR_COLS = COLUMNS.filter(c => c.group !== 'meta').map(c => c.key);
const visibleCols = {};
COLUMNS.forEach(col => { visibleCols[col.key] = true; });

let currentUser         = null;
let allData             = [];
let absencesData        = [];
let currentFilteredRows = [];
let currentFilteredAbs  = [];
let pendingEdits        = {};
let editModeSnapshot    = {};  //permet d'éviter que confirmPlanningSelection, en supprimant directement l'ancienne valeur, on ait plus la possibilité de comparer si la nouvelle valeur est bien entrée...
let   pendingEditsAbs             =  {};
let isEditMode          = false;
let realtimeSub         = null;
let realtimeAbsSub      = null;
let doctorFilter        = null;
let activeInput         = null;
let listeMedecins       = [];
let absenceColNames     = [];
let acceptedConflicts   = {};
let conflictAcceptances = [];
let currentTab          = 'planning';
let absVisibleTypes     = new Set(ABS_TYPES);
let editingAbsenceId    = null;
let showInternes = false;
let isBrushMode = false;
let allAnnonces = [];
let conflictHorizonDays = 30;

let currentSandboxMeta = null;
let sandboxData = [];
let sandboxBaseline = [];
let pendingEditsSandbox = {};
let isSandboxEditMode   = false;
let sandboxConflicts = {}; // { sandboxRowId: { colKey: { realValue, baselineValue } } }
let isSandboxBrushMode = false;
let pendingPushDiff = []; // [{ sandboxRow, realRow, colKey, sandboxVal, realVal, hasConflict, conflictInfo }]

let rotationsWindow = null; // Variable globale dans la sandbox pour stocker la fenêtre ou iframe de l'outil
let rotationsToolKind = '';


async function doLogin() {
  const input  = document.getElementById('auth-login').value.trim();
  const pass   = document.getElementById('auth-pass').value;
  const errEl  = document.getElementById('auth-error');
  errEl.style.display = 'none';

  let email = input;

  // Si ce n'est pas un email, on passe par la RPC de lookup
  if (!input.includes('@')) {
const { data: foundEmail, error: lookupError } = await _supabase
  .schema('commun')
  .rpc('get_email_from_hospital_id', { h_id: input });

    if (lookupError || !foundEmail) {
      errEl.textContent = 'Identifiant inconnu.';
      errEl.style.display = 'block';
      return;
    }
    email = foundEmail;
  }

  const { data, error } = await _supabase.auth.signInWithPassword({
    email, password: pass
  });

  if (error) {
    errEl.textContent = 'Mot de passe incorrect.';
    errEl.style.display = 'block';
    return;
  }

  await applySession(data.session);
}

async function loadConflictAcceptances() {
  const { data, error } = await _supabase
    .from('conflict_acceptances')
    .select('*');
  if (error) { 
    toast('Erreur chargement acceptances : ' + error.message, 'error'); 
    return; 
  }
  conflictAcceptances = data || [];
}

async function loadAnnonces() {
  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await _supabase
  .schema('commun')
  .from('annonces')
  .select('*')
  .gte('date_expiration', today)
  .order('priorite', { ascending: false })
  .order('date_creation', { ascending: false });
	
  if (error || !data) return;
  allAnnonces = data;
}

// ── Retourne les IDs d'annonces déjà lues pour cet utilisateur ──
function getReadAnnonces() {
  if (!currentUser?.login) return [];
  const key = `read_annonces_${currentUser.login}`;
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch { return []; }
}

// ── Marque une annonce comme lue ──
function markAnnonceRead(id) {
  if (!currentUser?.login) return;
  const key  = `read_annonces_${currentUser.login}`;
  const read = getReadAnnonces();
  if (!read.includes(id)) {
    read.push(id);
    localStorage.setItem(key, JSON.stringify(read));
  }
  updateBellBadge();
  renderAnnoncesTab(); // rafraîchit l'onglet si ouvert
}

// ── Marque toutes les annonces non urgentes comme lues ──
function markAllAnnoncesRead() {
  allAnnonces
    .filter(a => a.priorite !== 'urgent')
    .forEach(a => markAnnonceRead(a.id));
  updateBellBadge();
  renderAnnoncesTab();
}

// ── Compte les annonces non lues (hors urgentes déjà vues) ──
function countUnreadAnnonces() {
  const read = getReadAnnonces();
  return allAnnonces.filter(a => !read.includes(a.id)).length;
}

	
const CAMPAGNE_URL = 'https://lumenox.github.io/CongesPrevisionnels/';
async function checkCampagneOuverte() {
  try {
    // Interroge la table gardes.campagne_config sur le schéma "gardes"
    const { data, error } = await _supabase
      .schema('gardes')
      .from('campagne_config')
      .select('ouverte')
      .eq('ouverte', true)
      .limit(1);

    if (error) {
      console.error('Erreur lors de la vérification de la campagne :', error.message);
      return;
    }

    // Si au moins une ligne renvoie ouverte = TRUE
    if (data && data.length > 0) {
      const container = document.getElementById('campagne-btn-container');
      if (container) {
        container.innerHTML = `
          <a href="${CAMPAGNE_URL}" target="_blank" class="btn-campagne">
            📅 Campagne ouverte ↗
          </a>
        `;
      }
    }
  } catch (err) {
    console.error('Erreur réseau ou Supabase :', err);
  }
}
// ── Affiche la popup pour les annonces urgentes non lues ──
function showUrgentAnnonces() {
  const read = getReadAnnonces();
  const urgentes = allAnnonces.filter(a =>
    a.priorite === 'urgent' && !read.includes(a.id)
  );
  if (urgentes.length === 0) return;

  const list = document.getElementById('annonces-list');
  list.innerHTML = '';
  urgentes.forEach(a => {
    const item = document.createElement('div');
    item.className = 'annonce-item urgent';
    const dateExp = new Date(a.date_expiration + 'T00:00:00')
      .toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric' });
    item.innerHTML = `
      ${a.titre ? `<div class="annonce-titre">${a.titre}</div>` : ''}
      <div class="annonce-message">${a.message}</div>
      <div class="annonce-date">Jusqu'au ${dateExp}</div>
    `;
    list.appendChild(item);
  });

  document.getElementById('annonces-modal').classList.add('open');
}

// ── Fermer la popup urgente et marquer ces annonces comme lues ──
//function closeAnnoncesModal() {
//  const read = getReadAnnonces();
//allAnnonces
  //  .filter(a => a.priorite === 'urgent' && !read.includes(a.id))
    //.forEach(a => markAnnonceRead(a.id));
  //document.getElementById('annonces-modal').classList.remove('open');
  //updateBellBadge();
//}
function closeAnnoncesModal() {
  document.getElementById('annonces-modal').classList.remove('open');
}

async function applySession(session) {
const { data: profile, error } = await _supabase
  .schema('commun')
  .from('profiles')
  .select('*')
  .eq('id', session.user.id)
  .single();

  if (error || !profile) {
    toast('Profil introuvable. Contactez l\'administrateur.', 'error');
    await _supabase.auth.signOut();
    return;
  }

  currentUser = {
    login:       profile.hospital_id,
    email:       profile.email,
    initiales:            profile.initiales,
    role:        profile.role,
    permissions: profile.permissions
  }


if (profile.preferences) {
  window._userPrefs = profile.preferences;
} else {
  window._userPrefs = {};
};

 window.userPermissions = profile.permissions;
  document.getElementById('auth-overlay').style.display = 'none';
  document.getElementById('auth-error').style.display   = 'none';

  if (profile.role === 'admin') {
    document.getElementById('btn-toggle-edit').style.display = 'inline';
    document.body.classList.add('is-admin');
    document.getElementById('tab-btn-secretariat').style.display = 'inline-block';
    document.getElementById('tab-btn-sandbox').style.display = 'inline-block';
  } else {
          // Sécurité : on s'assure que la classe n'est pas là si ce n'est pas un admin
          document.body.classList.remove('is-admin');
          document.getElementById('btn-toggle-edit').style.display = 'none';
          document.getElementById('btn-save-all').style.display = 'none';
          document.getElementById('stats-panel').classList.add('hidden');
     }
	document.getElementById('btn-print').style.display = 'inline';
  const userBadge = document.getElementById('user-id-badge');
  if (userBadge) { userBadge.textContent = profile.hospital_id; userBadge.style.display = 'inline'; }
  window._userPrefs = profile.preferences || {};
  init();
}


document.getElementById('auth-pass').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });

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

const ICS_BASE_URL = SUPABASE_URL + '/storage/v1/object/public/ics/';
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


async function logout() {
  if (realtimeSub)    _supabase.removeChannel(realtimeSub);
  if (realtimeAbsSub) _supabase.removeChannel(realtimeAbsSub);
  closeDropdown(); closeAbsModal();
  await _supabase.auth.signOut();
  currentUser = null; isEditMode = false; pendingEdits = {}; pendingEditsAbs = {}; allData = []; absencesData = [];
  document.body.classList.remove('is-admin');
  document.getElementById('auth-overlay').style.display = 'flex';
  document.getElementById('auth-login').value = '';
  document.getElementById('auth-pass').value  = '';
  document.getElementById('status-dot').className = '';
  document.getElementById('realtime-badge').classList.remove('active');
  document.getElementById('stats-panel').classList.remove('hidden');
  const userBadge = document.getElementById('user-id-badge');
  if (userBadge) { userBadge.textContent = ''; userBadge.style.display = 'none'; }
  const btn = document.getElementById('btn-toggle-edit');
  btn.textContent = "✏️ Modifier";
  btn.classList.replace('btn-danger', 'btn-ghost');
  btn.style.display = 'none';
}

function showForgotPassword() {
  document.getElementById('auth-overlay').innerHTML = `
    <div class="auth-box">
      <h2>🔑 Réinitialiser le mot de passe</h2>
      <p style="font-size:13px;color:var(--text-muted)">
        Entrez votre identifiant hôpital. Vous recevrez un email pour choisir un nouveau mot de passe.
      </p>
      <input type="text" id="reset-hospital-id" placeholder="Identifiant hôpital (APH)" />
      <div id="reset-error"   style="color:var(--red);font-size:11px;display:none;"></div>
      <div id="reset-success" style="color:var(--green);font-size:12px;display:none;"></div>
      <button class="btn-primary" onclick="sendResetEmail()">Envoyer le lien</button>
      <p style="text-align:center;margin-top:8px;font-size:12px;">
        <a href="#" onclick="location.reload()" 
           style="color:var(--accent);text-decoration:none;">← Retour</a>
      </p>
    </div>`;
}

async function sendResetEmail() {
  const hospitalId = document.getElementById('reset-hospital-id').value.trim();
  const errEl = document.getElementById('reset-error');
  const okEl = document.getElementById('reset-success');
  
  if (!hospitalId) {
    errEl.textContent = 'Veuillez entrer un identifiant.';
    errEl.style.display = 'block';
    return;
  }

const { data: email, error: lookupError } = await _supabase
  .schema('commun')
  .rpc('get_email_from_hospital_id', { h_id: hospitalId });

  if (lookupError || !email) {
    errEl.textContent = 'Identifiant inconnu.';
    errEl.style.display = 'block';
    return;
  }

  const { error } = await _supabase.auth.resetPasswordForEmail(email, {redirectTo: window.location.href.split('#')[0]});
  if (error) {
    errEl.textContent = error.message;
    errEl.style.display = 'block';
  } else {
    okEl.textContent = 'Email envoyé !';
    okEl.style.display = 'block';
  }
}


function showChangePassword() {
  // Petit modal inline
  const modal = document.createElement('div');
  modal.id = 'change-pass-modal';
  modal.style.cssText = `
    position:fixed;inset:0;background:rgba(0,0,0,.5);
    display:flex;align-items:center;justify-content:center;z-index:9999`;
  modal.innerHTML = `
    <div class="auth-box" style="max-width:340px;width:100%">
      <h2>🔑 Changer mon mot de passe</h2>
      <input type="password" id="cp-new"     placeholder="Nouveau mot de passe (8 car. min.)" />
      <input type="password" id="cp-confirm" placeholder="Confirmer" style="margin-top:8px"/>
      <div id="cp-error" style="color:var(--red);font-size:11px;display:none;margin-top:6px;"></div>
      <div style="display:flex;gap:8px;margin-top:12px">
        <button class="btn-primary"  onclick="doChangePassword()">Enregistrer</button>
        <button class="btn-ghost"    onclick="document.getElementById('change-pass-modal').remove()">Annuler</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function doChangePassword() {
  const pass    = document.getElementById('cp-new').value;
  const confirm = document.getElementById('cp-confirm').value;
  const errEl   = document.getElementById('cp-error');

  if (pass.length < 8) {
    errEl.textContent = 'Minimum 8 caractères.'; errEl.style.display = 'block'; return;
  }
  if (pass !== confirm) {
    errEl.textContent = 'Les mots de passe ne correspondent pas.'; errEl.style.display = 'block'; return;
  }

  const { error } = await _supabase.auth.updateUser({ password: pass });
  if (error) {
    errEl.textContent = error.message; errEl.style.display = 'block'; return;
  }

  document.getElementById('change-pass-modal').remove();
  toast('✓ Mot de passe mis à jour');
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.tab-${tab}`).classList.add('active');
  document.getElementById('table-wrap').style.display = tab === 'planning' ? 'block' : 'none';
  document.getElementById('abs-wrap').style.display   = tab === 'absences' ? 'block' : 'none';
  document.getElementById('sandbox-wrap').style.display = tab === 'sandbox' ? 'flex' : 'none';
  document.getElementById('toolbar-planning-extras').style.display = (tab === 'planning' || tab === 'semainier') ? 'flex' : 'none';
  document.getElementById('toolbar-absences-extras').style.display = tab === 'absences' ? 'flex' : 'none';
  document.getElementById('abs-legend').style.display    = tab === 'absences' ? 'flex' : 'none';
  document.getElementById('btn-add-absence').style.display = (tab === 'absences' && currentUser?.role === 'admin') ? 'flex' : 'none';
  
  if (tab === 'sandbox') checkSandboxState();
  onFilterChange();
}

async function init() {
  const today = new Date();
	const future = new Date();
     future.setDate(today.getDate() + 100);
     const formatDateISO = (d) => d.toISOString().split('T')[0];  
 	 document.getElementById('filter-date-from').value = formatDateISO(today);
     document.getElementById('filter-date-to').value = formatDateISO(future);

  await loadEquipe();
  checkCampagneOuverte();
    // Remplissage dynamique des colonnes à ignorer pour les conflits
  COLUMNS.forEach(col => {
          if (col.key.endsWith('_int') || col.key.endsWith('_int1') || col.key.endsWith('_int2')) {
              if (!CONFLICT_IGNORE_COLS.includes(col.key)) {
                  CONFLICT_IGNORE_COLS.push(col.key);
               }
           }
       });
  document.getElementById('chk-show-internes').checked = showInternes;
  populateSemainierDocs();
  buildTableHeader();
  buildTableHeader('sandbox-table-head');
  buildColToggles();
  buildAbsTypeToggles();
  populateAbsModal();
  await loadData();
  await loadAbsences();
  await loadConflictAcceptances();
  await loadAnnonces();
checkUpcomingConflicts();
updateBellBadge();

// Ouvre automatiquement sur l'onglet annonces si des annonces non lues existent
if (countUnreadAnnonces() > 0) {
  openConflictManager(true, 'annonces');
}
  subscribeRealtime();
  subscribeRealtimeAbsences();
  toggleInternesVisibility();
  applyUserPreferences(window._userPrefs);
  attachColHover();
}

async function refreshAll() {
  showLoading(true);
  await loadData();      // Recharge le planning
  await loadAbsences();  // Recharge les absences
  toast('Données actualisées', 'info');
  showLoading(false);
}

async function loadEquipe() {
  const { data, error } = await _supabase.schema('commun').from('neurologues').select('*').order('initiales');
  if (!error && data) {
    listeMedecins = data;
    absenceColNames = listeMedecins.map(m => m.initiales).filter(init => init && init.trim());
  }
}

function attachColHover() {
  [
    { table: 'planning-table',  tbody: 'table-body'    },
    { table: 'abs-table', tbody: 'abs-body' }
  ].forEach(({ table: tableId, tbody: tbodyId }) => {
    const table = document.getElementById(tableId);
    if (!table) return;
    let lastColIdx = -1;

    table.addEventListener('mouseover', (e) => {
      const td = e.target.closest(`#${tbodyId} td`);
      if (!td) return;
      const idx = td.cellIndex;
      if (idx === lastColIdx) return;
      if (lastColIdx >= 0) {
        document.querySelectorAll(`#${tbodyId} td:nth-child(${lastColIdx + 1})`)
          .forEach(c => c.classList.remove('col-hover'));
      }
      lastColIdx = idx;
      document.querySelectorAll(`#${tbodyId} td:nth-child(${idx + 1})`)
        .forEach(c => c.classList.add('col-hover'));
    });

    table.addEventListener('mouseleave', () => {
      if (lastColIdx >= 0) {
        document.querySelectorAll(`#${tbodyId} td:nth-child(${lastColIdx + 1})`)
          .forEach(c => c.classList.remove('col-hover'));
        lastColIdx = -1;
      }
    });
  });
}

// ── Calcule les conflits à venir pour l'utilisateur connecté ──────────────
function computeMyConflicts() {
  if (!currentUser?.initiales) return { red: [], yellow: [] };
  const myInitiales = currentUser.initiales.trim().toUpperCase();

  const today = new Date(); today.setHours(0,0,0,0);
  const horizon = new Date(today); horizon.setDate(today.getDate() + conflictHorizonDays);

  const absIdx = buildAbsenceIndex();
  const red    = [];
  const yellow = [];

  allData.forEach(row => {
    const rowDate = new Date(row.date + 'T00:00:00');
    if (rowDate < today || rowDate > horizon) return;

    // — Conflits CLINIQUES —
    const conflictCols = [];
    DOCTOR_COLS.forEach(col => {
      if (CONFLICT_IGNORE_COLS.includes(col)) return;
      const val = (row[col] || '').trim().toUpperCase();
      if (val === myInitiales) conflictCols.push(col);
    });

    if (conflictCols.length > 1) {
      const labels = conflictCols.map(k => COLUMNS.find(c => c.key === k)?.label || k);

      // Vérifier si admin a accepté
      const adminAccepted = acceptedConflicts[row.id] === true;

      // Vérifier si moi j'ai accepté tous mes postes
      const myFullyAccepted = !adminAccepted && conflictCols.every(col =>
        conflictAcceptances.some(a =>
          a.planning_row_id === row.id &&
          a.doctor_initiales === myInitiales &&
          a.col_key === col &&
          a.accepted_value === (row[col] || '').trim().toUpperCase()
        )
      );

      const entry = {
        type: 'clinique',
        rowId: row.id,
        date: row.date,
        heure: row.heure,
        cols: conflictCols,
        detail: `Affecté simultanément sur : ${labels.join(' + ')}`,
        adminAccepted,
        myAccepted: adminAccepted || myFullyAccepted
      };

      if (adminAccepted || myFullyAccepted) yellow.push(entry);
      else red.push(entry);
    }

    // — Conflits NON-CLINIQUES (pas résolvables) —
    const dateAbsences = absIdx.get(`${row.date}_${row.heure}`) || new Map();
    if (dateAbsences.has(myInitiales)) {
      const postes = DOCTOR_COLS
        .filter(col => (row[col] || '').trim().toUpperCase() === myInitiales)
        .map(col => COLUMNS.find(c => c.key === col)?.label || col);
      if (postes.length > 0) {
        red.push({
          type: 'non-clinique',
          rowId: row.id,
          date: row.date,
          heure: row.heure,
          cols: [],
          detail: `Absent (${dateAbsences.get(myInitiales).type}) mais affecté sur : ${postes.join(', ')}`,
          adminAccepted: false,
          myAccepted: false
        });
      }
    }
  });

  return { red, yellow };
}

// ── Met à jour le badge de la cloche ─────────────────────────────────────
function updateBellBadge() {
  const bell  = document.getElementById('btn-conflicts-bell');
  const badge = document.getElementById('bell-badge');
  if (!bell) return;

  const { red } = computeMyConflicts();
  const redClinique = red.filter(c => c.type === 'clinique').length;
  const unread      = countUnreadAnnonces();
  const total       = redClinique + unread;

  bell.style.display = 'inline-flex';
  if (total > 0) {
    badge.style.display = 'flex';
    badge.textContent   = total;
  } else {
    badge.style.display = 'none';
  }
}

// ── Vérifie les conflits à l'ouverture de session ─────────────────────────
function checkUpcomingConflicts() {
  const { red } = computeMyConflicts();
  // N'affiche la popup que s'il y a des conflits cliniques rouges
  const redClinique = red.filter(c => c.type === 'clinique');
  if (redClinique.length > 0) openConflictManager(true);
  updateBellBadge();
}

// ── Ouvre la modale de gestion des conflits ───────────────────────────────
function openConflictManager(isStartup = false, startTab = 'conflicts') {
  const { red, yellow } = computeMyConflicts();
  const modal    = document.getElementById('conflict-manager-modal');
  const title    = document.getElementById('conflict-manager-title');
  const subtitle = document.getElementById('conflict-manager-subtitle');
  const list     = document.getElementById('conflict-manager-list');

  list.innerHTML = '';

  // Mise à jour des badges d'onglets
  const redClinique = red.filter(c => c.type === 'clinique').length;
  const unread      = countUnreadAnnonces();

  const conflictsBadge = document.getElementById('notif-tab-conflicts-badge');
  const annoncesBadge  = document.getElementById('notif-tab-annonces-badge');

  conflictsBadge.style.display = redClinique > 0 ? 'inline' : 'none';
  conflictsBadge.textContent   = redClinique;
  annoncesBadge.style.display  = unread > 0 ? 'inline' : 'none';
  annoncesBadge.textContent    = unread;

  // Activer le bon onglet
  switchNotifTab(startTab);

  const redCliniqueList     = red.filter(c => c.type === 'clinique');
  const redNonClinique = red.filter(c => c.type === 'non-clinique');

  // Titre et couleur de bordure selon état
  if (redCliniqueList .length === 0) {
    title.textContent = '✅ Aucun conflit clinique à résoudre';
    title.style.color = 'var(--teal)';
    modal.querySelector('div').style.borderColor = 'var(--teal)';
  } else {
    title.textContent = '⚠️ Mes conflits';
    title.style.color = 'var(--red)';
    modal.querySelector('div').style.borderColor = 'var(--red)';
  }

subtitle.innerHTML =
    `<span style="color:var(--red)">${redCliniqueList.length} conflit(s) clinique(s) à résoudre</span>` +
    (redNonClinique.length ? ` &nbsp;·&nbsp; <span style="color:var(--purple)">${redNonClinique.length} conflit(s) non-clinique(s)</span>` : '') +
    (yellow.length         ? ` &nbsp;·&nbsp; <span style="color:var(--amber)">${yellow.length} déjà accepté(s)</span>` : '');

  // ── Conflits rouges cliniques (résolvables) ──
  redCliniqueList.forEach(conf => list.appendChild(buildManagerItem(conf)));

  // ── Conflits rouges non-cliniques (info seulement) ──
  if (redNonClinique.length > 0) {
    const sep = document.createElement('div');
    sep.style.cssText = 'font-family:DM Mono,monospace; font-size:10px; color:var(--purple); padding:8px 0 4px; border-top:1px solid var(--border); margin-top:4px;';
    sep.textContent = '🌴 Conflits non-cliniques — à régler avec un admin';
    list.appendChild(sep);
    redNonClinique.forEach(conf => list.appendChild(buildManagerItem(conf)));
  }

  // ── Conflits jaunes (déjà acceptés) ──
  if (yellow.length > 0) {
    const details = document.createElement('details');
    details.style.cssText = 'border:1px solid var(--border); border-radius:6px; overflow:hidden; margin-top:4px;';
    const summary = document.createElement('summary');
    summary.style.cssText = 'padding:9px 12px; font-family:DM Mono,monospace; font-size:11px; color:var(--amber); cursor:pointer; background:var(--navy); list-style:none;';
    summary.textContent = `▶ ${yellow.length} conflit(s) déjà accepté(s)`;
    details.addEventListener('toggle', () => {
      summary.textContent = (details.open ? '▼' : '▶') + ` ${yellow.length} conflit(s) déjà accepté(s)`;
    });
    details.appendChild(summary);
    const content = document.createElement('div');
    content.style.cssText = 'padding:8px; display:flex; flex-direction:column; gap:4px; background:var(--navy-mid);';
    yellow.forEach(conf => content.appendChild(buildManagerItem(conf)));
    details.appendChild(content);
    list.appendChild(details);
  }

  modal.style.display = 'flex';
// Synchroniser le select avec la valeur actuelle
const horizonSelect = document.getElementById('conflict-horizon-select');
if (horizonSelect) horizonSelect.value = conflictHorizonDays;
  updateBellBadge();
}

function closeConflictManager() {
  document.getElementById('conflict-manager-modal').style.display = 'none';
}

// ── Switcher entre les onglets de la modale ───────────────────────────────
function switchNotifTab(tab) {
  const tabs   = ['conflicts', 'annonces'];
  tabs.forEach(t => {
    const btn   = document.getElementById(`notif-tab-${t}`);
    const panel = document.getElementById(`notif-panel-${t}`);
    const isActive = t === tab;
    btn.style.background  = isActive ? 'var(--navy-mid)' : 'var(--navy)';
    btn.style.color       = isActive ? 'var(--white)'    : 'var(--gray)';
    btn.style.borderBottom= isActive ? '1px solid var(--navy-mid)' : '';
    panel.style.display   = isActive ? 'flex' : 'none';
  });
  if (tab === 'annonces') renderAnnoncesTab();
}

// ── Rendu de l'onglet Annonces ────────────────────────────────────────────
function renderAnnoncesTab() {
  const list = document.getElementById('annonces-tab-list');
  if (!list) return;
  list.innerHTML = '';

  const read = getReadAnnonces();

  if (allAnnonces.length === 0) {
    list.innerHTML = `<p style="color:var(--gray); font-size:12px; text-align:center; padding:20px;">
      Aucune annonce active.</p>`;
    return;
  }

  allAnnonces.forEach(a => {
    const isRead = read.includes(a.id);
    const dateExp = new Date(a.date_expiration + 'T00:00:00')
      .toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric' });

    const borderColor = a.priorite === 'urgent'
      ? 'var(--red)' : a.priorite === 'warning'
      ? 'var(--amber)' : 'var(--teal)';

    const item = document.createElement('div');
    item.style.cssText = `
      border:1px solid var(--border);
      border-left:3px solid ${borderColor};
      border-radius:6px; overflow:hidden;
      opacity:${isRead ? '0.5' : '1'};
      transition: opacity .2s;
    `;

    item.innerHTML = `
      <div style="
        display:flex; align-items:center; gap:10px;
        padding:8px 12px; background:var(--navy);
        font-family:'DM Mono',monospace; font-size:11px;">
        <span style="flex:1; color:${borderColor}; font-weight:600;">
          ${a.titre || '📢 Annonce'}
        </span>
        <span style="font-size:10px; color:var(--gray);">
          Jusqu'au ${dateExp}
        </span>
        ${!isRead ? `
          <button onclick="markAnnonceRead(${a.id})" style="
            font-size:10px; background:var(--teal-dim); color:var(--teal);
            border:1px solid var(--teal); border-radius:4px;
            padding:2px 8px; cursor:pointer;
            font-family:'DM Mono',monospace;">
            ✓ Lu
          </button>` : `
          <span style="font-size:10px; color:var(--gray); 
            font-family:'DM Mono',monospace;">✓ Lu</span>
        `}
      </div>
      <div style="
        padding:10px 14px; font-size:12px; color:var(--white);
        background:var(--navy-mid); border-top:1px solid var(--border);
        line-height:1.6;">
        ${a.message}
      </div>
    `;
    list.appendChild(item);
  });
}

// ── Construit un item de conflit dans la modale ───────────────────────────
function buildManagerItem(conf) {
  const myInitiales = currentUser.initiales.trim().toUpperCase();
  const item = document.createElement('div');
  item.style.cssText = `
    border:1px solid var(--border); border-radius:6px; overflow:hidden;
    border-left:3px solid ${conf.type === 'non-clinique' ? 'var(--purple)' : conf.myAccepted ? 'var(--amber)' : 'var(--red)'};
  `;

  const dateStr = new Date(conf.date + 'T00:00:00')
    .toLocaleDateString('fr-FR', { weekday:'short', day:'2-digit', month:'2-digit', year:'numeric' });

  // Bouton d'action selon état
  let actionBtn = '';
  if (conf.type === 'non-clinique') {
    actionBtn = `<span style="font-size:10px; color:var(--purple); font-family:'DM Mono',monospace;">ℹ️ Non résolvable</span>`;
  } else if (conf.adminAccepted) {
    actionBtn = `<span style="font-size:10px; color:var(--amber); font-family:'DM Mono',monospace;">🔒 Accepté par admin</span>`;
  } else if (conf.myAccepted) {
    actionBtn = `<button onclick="revokeConflictAcceptance('${conf.rowId}', '${myInitiales}', this)" 
      style="font-size:11px; background:var(--amber-dim); color:var(--amber); 
             border:1px solid var(--amber); border-radius:4px; padding:3px 8px; cursor:pointer;">
      ✓ Accepté — annuler ?
    </button>`;
} else {
    // On échappe les guillemets doubles générés par JSON.stringify pour ne pas casser l'attribut HTML
    const colsJson = JSON.stringify(conf.cols).replace(/"/g, '&quot;');
    const initJson = JSON.stringify(conf.cols.map(c => myInitiales)).replace(/"/g, '&quot;');

    actionBtn = `<button onclick="acceptConflict(${conf.rowId}, '${myInitiales}', ${colsJson}, ${initJson}, this)" 
      style="font-size:11px; background:var(--teal-dim); color:var(--teal); 
             border:1px solid var(--teal); border-radius:4px; padding:3px 8px; cursor:pointer;">
      ✓ Accepter
    </button>`;
  }

  item.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; padding:8px 12px; 
                background:var(--navy); font-family:'DM Mono',monospace; font-size:11px;">
      <span style="color:var(--white); flex:1;">${dateStr} — ${conf.heure}</span>
      ${actionBtn}
    </div>
    <div style="padding:8px 14px; font-size:11px; color:var(--gray); 
                background:var(--navy-mid); border-top:1px solid var(--border);">
      ${conf.detail}
    </div>
  `;

  return item;
}

// ── Accepter un conflit ───────────────────────────────────────────────────
async function acceptConflict(rowId, doctor, cols, values, btnEl) {
  const inserts = cols.map((col, i) => ({
    planning_row_id  : rowId,
    doctor_initiales : doctor,
    col_key          : col,
    accepted_value   : values[i]
  }));

  const { error } = await _supabase
    .from('conflict_acceptances')
    .upsert(inserts, { onConflict: 'planning_row_id,doctor_initiales,col_key' });

  if (error) { toast('Erreur : ' + error.message, 'error'); return; }

  // Mettre à jour le cache local
  inserts.forEach(ins => {
const idx = conflictAcceptances.findIndex(a =>
    String(a.planning_row_id) === String(ins.planning_row_id) &&
    a.doctor_initiales === ins.doctor_initiales &&
    a.col_key === ins.col_key
  );
    if (idx >= 0) conflictAcceptances[idx] = ins;
    else conflictAcceptances.push(ins);
  });

  toast('Conflit accepté ✓');
  applyFilters();
  openConflictManager(); // Rafraîchit la modale
}

// ── Révoquer une acceptance ───────────────────────────────────────────────
async function revokeConflictAcceptance(rowId, doctor, btnEl) {
  const { error } = await _supabase
    .from('conflict_acceptances')
    .delete()
    .eq('planning_row_id', rowId)
    .eq('doctor_initiales', doctor);

  if (error) { toast('Erreur : ' + error.message, 'error'); return; }

  // Mettre à jour le cache local
conflictAcceptances = conflictAcceptances.filter(a =>
    !(String(a.planning_row_id) === String(rowId) && a.doctor_initiales === doctor)
  );

  toast('Acceptance annulée');
  applyFilters();
  openConflictManager(); // Rafraîchit la modale
}

function toggleBrushMode() {
  isBrushMode = !isBrushMode;
  const btn = document.getElementById('btn-brush');
  const picker = document.getElementById('brush-picker-wrapper');
  
  if (isBrushMode) {
    btn.style.background = 'var(--purple-dim)';
    btn.style.borderColor = 'var(--purple)';
    picker.style.display = 'flex';
    updateBrushSuggestions();
    toast('Mode Pinceau activé : cliquez sur les cellules pour remplir', 'purple');
  } else {
    btn.style.background = 'transparent';
    btn.style.borderColor = 'var(--border)';
    picker.style.display = 'none';
  }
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

function updateBrushSuggestions() {
  const datalist = document.getElementById('brush-suggestions');
  datalist.innerHTML = '';
  
  // Option vide explicite
  const emptyOpt = document.createElement('option');
  emptyOpt.value = "vide";
  emptyOpt.textContent = "(Effacer)";
  datalist.appendChild(emptyOpt);

  if (currentTab === 'planning') {
    // Liste des neurologues (non internes par défaut ou selon votre logique)
    listeMedecins.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.initiales.toUpperCase();
      datalist.appendChild(opt);
    });
  } else if (currentTab === 'absences') {
    // Types de congés
    ABS_TYPES.forEach(type => {
      const opt = document.createElement('option');
      opt.value = type;
      datalist.appendChild(opt);
    });
  }
}
// Colonnes membres de la clé primaire de planning : NOT NULL, une cellule vide s'écrit ''
const NOT_NULL_COLS = ['C_Periph','C_Cogn','C_sup','UNV1','UNV2','USI1','USI2','BIPv','BIPng','Garde','BOX1','BOX2'];
	
function applyBrushValue(row, colKey, td, isAbsence = false) {
  let val = document.getElementById('brush-value').value.trim();
  
  // Règle : si "vide", on injecte null
  const emptyVal = (!isAbsence && NOT_NULL_COLS.includes(colKey)) ? '' : null;
  const finalValue = (val.toLowerCase() === 'vide' || val === '') ? emptyVal : val.toUpperCase();

  if (isAbsence) {
    if (!pendingEditsAbs[row.id]) pendingEditsAbs[row.id] = {};
    pendingEditsAbs[row.id][colKey] = finalValue;
    td.textContent = finalValue || '';
    td.className = finalValue ? `abs-${finalValue}` : '';
  } else {
    if (!pendingEdits[row.id]) pendingEdits[row.id] = {};
    pendingEdits[row.id][colKey] = finalValue;
    td.textContent = finalValue || '';
    td.style.borderColor = 'var(--amber)';
  }
  buildStats(); // Mise à jour des compteurs en temps réel
}

function buildColToggles() {
  const container = document.getElementById('col-toggles');
  container.innerHTML = '';
  Object.keys(groupMap).forEach(group => {
    const label = document.createElement('label');
    label.className = 'group-toggle active';
    label.dataset.group = group; 
    label.style.color       = GROUP_COLORS[group] || 'var(--white)';
    label.style.borderColor = GROUP_COLORS[group] || 'var(--border)';
    
    const cb = document.createElement('input');
    cb.type = 'checkbox'; 
    cb.checked = true;
    
    cb.addEventListener('change', () => {
      groupMap[group].forEach(key => { visibleCols[key] = cb.checked; });
      label.classList.toggle('active', cb.checked);
      applyColVisibility();
    });
	  
    label.addEventListener('dblclick', (e) => {
      e.preventDefault();
      isolateColumnGroup(group);
    });
	  
    const dot = document.createElement('span'); 
    dot.className = 'dot';
    
    label.appendChild(cb); 
    label.appendChild(dot);
    label.appendChild(document.createTextNode(GROUP_LABELS[group] || group));
    container.appendChild(label);
  });
}

function applyColVisibility() {
  COLUMNS.forEach(col => {
    if (col.group === 'meta') return;
    
    const isInterneCol = col.key.endsWith('_int') || col.key.endsWith('_int1') || col.key.endsWith('_int2');
    const shouldShow = visibleCols[col.key] && (!isInterneCol || showInternes);
    
    const displayStyle = shouldShow ? '' : 'none';
    document.querySelectorAll(`[data-col="${col.key}"]`).forEach(cell => { 
      cell.style.display = displayStyle; 
    });
  });

  // Mise à jour des en-têtes de groupe ET de leur largeur (colspan)
  Object.keys(groupMap).forEach(group => {
    // On compte combien de colonnes de ce groupe sont actuellement visibles
    const visibleCount = groupMap[group].filter(key => {
      const isInterneCol = key.endsWith('_int') || key.endsWith('_int1') || key.endsWith('_int2');
      return visibleCols[key] && (!isInterneCol || showInternes);
    }).length;

    const th = document.querySelector(`.col-group[data-group="${group}"]`);
    if (th) {
      if (visibleCount > 0) {
        th.style.display = '';
        th.colSpan = visibleCount; // On ajuste le colspan au nombre réel de colonnes affichées
      } else {
        th.style.display = 'none';
      }
    }
  });
  if (currentTab === 'semainier') {
        renderSemainier();
     }
  buildStats();
}


const ABS_TYPE_COLORS = { CA:'#93c5fd', CF:'#c084fc', Ens:'#6ee7b7', Rech:'#fbbf24', Autre:'#f87171' };

function isolateColumnGroup(targetGroup) { //permet au double clic d'isoler un toggle
  Object.keys(groupMap).forEach(group => {
    const isVisible = group === targetGroup;
    groupMap[group].forEach(key => { visibleCols[key] = isVisible; });
  });

  document.querySelectorAll('#col-toggles .group-toggle').forEach(label => {
    const group = label.dataset.group;
    const isActive = group === targetGroup;
    label.classList.toggle('active', isActive);
    const cb = label.querySelector('input[type="checkbox"]');
    if (cb) cb.checked = isActive;
  });

  applyColVisibility();
}
	
function buildAbsTypeToggles() {
  const container = document.getElementById('abs-type-toggles');
  ABS_TYPES.forEach(type => {
    const label = document.createElement('label');
    label.className = 'group-toggle active';
    const col = ABS_TYPE_COLORS[type] || 'var(--white)';
    label.style.color = col; label.style.borderColor = col;
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = true;
    cb.addEventListener('change', () => {
      if (cb.checked) absVisibleTypes.add(type); else absVisibleTypes.delete(type);
      label.classList.toggle('active', cb.checked);
      applyAbsFilters();
    });
    const dot = document.createElement('span'); dot.className = 'dot';
    label.appendChild(cb); label.appendChild(dot);
    label.appendChild(document.createTextNode(type));
    container.appendChild(label);
  });
}

function toggleStatsPanel() {
  const panel = document.getElementById('stats-panel');
  const btn   = document.getElementById('stats-toggle-btn');
  panel.classList.toggle('collapsed');
  btn.textContent = panel.classList.contains('collapsed') ? '‹' : '›';
}

async function fetchAllRows(table, orderCols) {
  const pageSize = 1000;
  let allRows = [];
  let from = 0;

  while (true) {
    let query = _supabase.from(table).select('*').range(from, from + pageSize - 1);
    orderCols.forEach(([col, opts]) => { query = query.order(col, opts); });
    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) break;
    allRows = allRows.concat(data);
    if (data.length < pageSize) break; // dernière page atteinte
    from += pageSize;
  }
  return allRows;
}

	
async function loadData() {
  showLoading(true);
  let rows;
  try {
    rows = await fetchAllRows('planning', [
      ['date', { ascending: true }],
      ['heure', { ascending: true }]
    ]);
  } catch (error) {
    showLoading(false); setStatus('error'); toast('Erreur planning : ' + error.message, 'error'); return;
  }
	
  const planMap = {};
  rows.forEach(row => { row.ReposGarde = ''; planMap[`${row.date}_${row.heure}`] = row; });
  rows.forEach(row => {
    if (!row.Garde?.trim()) return;
    const [y, m, d] = row.date.split('-').map(Number);
    const dt = new Date(y, m - 1, d); dt.setDate(dt.getDate() + 1);
    const s = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
    const next = planMap[`${s}_${row.heure}`];
    if (next) next.ReposGarde = row.Garde;
  });
  acceptedConflicts = {};
  rows.forEach(row => { acceptedConflicts[row.id] = row.conflict_accepted === true; });

  allData = rows;
  setStatus('connected');
  showLoading(false);
  applyFilters();
}

async function loadAbsences() {
  try {
    absencesData = await fetchAllRows('absences', [
      ['date', {}],
      ['heure', {}]
    ]);
  } catch (error) {
    toast('Erreur absences : ' + error.message, 'error'); return;
  }
  applyAbsFilters();
  applyFilters(); 
}

function buildAbsenceIndex() {
  const idx = new Map();
  absencesData.forEach(absRow => {
    if (!absRow.date || !absRow.heure) return;
    const key = `${absRow.date}_${absRow.heure}`;
    if (!idx.has(key)) idx.set(key, new Map());
    absenceColNames.forEach(docCol => {
      const absType = absRow[docCol];
      if (absType && absType.trim()) {
        idx.get(key).set(docCol.toUpperCase(), { type: absType });
      }
    });
  });
  return idx;
}

function subscribeRealtime() {
  realtimeSub = _supabase.channel('planning-live')
    .on('postgres_changes', { event: '*', schema: 'neuroplanning', table: 'planning' }, payload => {
      if (payload.eventType === 'UPDATE') {
        const idx = allData.findIndex(r => r.id === payload.new.id);
        if (idx >= 0) allData[idx] = payload.new; else allData.push(payload.new); absencesData.sort((a, b) => a.date.localeCompare(b.date) || a.heure.localeCompare(b.heure));
      } else if (payload.eventType === 'INSERT') {
        allData.push(payload.new);
        allData.sort((a, b) => a.date.localeCompare(b.date) || a.heure.localeCompare(b.heure));
      } else if (payload.eventType === 'DELETE') {
        allData = allData.filter(r => r.id !== payload.old.id);
      }
      applyFilters();
      updateBellBadge();
      toast('Planning mis à jour');
    })
    .subscribe(s => { if (s === 'SUBSCRIBED') document.getElementById('realtime-badge').classList.add('active'); });
}

function subscribeRealtimeAbsences() {
  realtimeAbsSub = _supabase.channel('absences-live')
    .on('postgres_changes', { event: '*', schema: 'neuroplanning', table: 'absences' }, payload => {
      if (payload.eventType === 'UPDATE') {
        const idx = absencesData.findIndex(r => r.id === payload.new.id);
        if (idx >= 0) absencesData[idx] = payload.new; else absencesData.push(payload.new);
      } else if (payload.eventType === 'INSERT') {
        absencesData.push(payload.new);
        absencesData.sort((a, b) => a.date.localeCompare(b.date) || a.heure.localeCompare(b.heure));
      } else if (payload.eventType === 'DELETE') {
        absencesData = absencesData.filter(r => r.id !== payload.old.id);
      }
      applyAbsFilters();
      applyFilters();
      updateBellBadge();
      toast('Absences mises à jour', 'purple');
    })
    .subscribe();
}

function onFilterChange() {
  if (currentTab === 'planning') {
    applyFilters();
  } else if (currentTab === 'absences') {
    applyAbsFilters();
  } else if (currentTab === 'semainier') {
    applyFilters(); 
    renderSemainier();
  } else if (currentTab === 'secretariat') {
    applyFilters();
    renderSecretariat();
  }
  buildStats();
}

function clearFilters() {
  const today = new Date();
      const future = new Date();
     future.setDate(today.getDate() + 100);
     const dateFromStr = today.toISOString().split('T')[0];
     const dateToStr = future.toISOString().split('T')[0];

  document.getElementById('filter-date-from').value = dateFromStr;
  document.getElementById('filter-date-to').value   = dateToStr;
  document.getElementById('search-doctor').value    = '';
  doctorFilter = null;
  document.querySelectorAll('.stat-row').forEach(r => r.classList.remove('active-filter'));
     // RÉINITIALISER LES TOGGLES DE GROUPES
  const prefs = window._userPrefs || {};
  const preferredGroups = Array.isArray(prefs.visible_groups)
    ? prefs.visible_groups
    : Object.keys(groupMap); // si aucune préférence enregistrée, tout visible (comportement actuel)

  Object.keys(groupMap).forEach(group => {
    const isVisible = preferredGroups.includes(group);
    groupMap[group].forEach(key => { visibleCols[key] = isVisible; });
  });

  showInternes = typeof prefs.show_internes === 'boolean' ? prefs.show_internes : false;
     const chkInternes = document.getElementById('chk-show-internes');
     if (chkInternes) chkInternes.checked = showInternes;

  document.querySelectorAll('#col-toggles .group-toggle').forEach(label => {
        const group = label.dataset.group;
        const isActive = preferredGroups.includes(group);
        label.classList.toggle('active', isActive);
        const cb = label.querySelector('input[type="checkbox"]');
        if (cb) cb.checked = isActive;
     });
  applyFilters();
  applyColVisibility();
     toggleInternesVisibility();
}

function applyFilters() {
  const dateFrom  = document.getElementById('filter-date-from').value;
  const dateTo    = document.getElementById('filter-date-to').value;
  const docSearch = document.getElementById('search-doctor').value.trim().toLowerCase();

  currentFilteredRows = allData.filter(row => {
    if (dateFrom && row.date < dateFrom) return false;
    if (dateTo   && row.date > dateTo)   return false;
    if (docSearch && !DOCTOR_COLS.some(c => (row[c] || '').toLowerCase().includes(docSearch))) return false;
    if (doctorFilter && !DOCTOR_COLS.some(c => (row[c] || '').trim().toUpperCase() === doctorFilter.toUpperCase())) return false;
    return true;
  });
  // NE dessiner le tableau que si l'onglet est actif
  if (currentTab === 'planning') {
           renderTable(currentFilteredRows, docSearch || doctorFilter);
      }

  applyColVisibility();
  buildStats();
}

function applyAbsFilters() {
  const dateFrom  = document.getElementById('filter-date-from').value;
  const dateTo    = document.getElementById('filter-date-to').value;
  
  currentFilteredAbs = absencesData.filter(abs => {
    if (dateFrom && abs.date < dateFrom) return false;
    if (dateTo   && abs.date > dateTo)   return false;
    return true; // On affiche tout sur la période pour voir tous les médecins
  });

  renderAbsences(currentFilteredAbs);
  buildStats();
}

//  NOUVELLE FONCTION POUR GERER LA VISIBILITE DES INTERNES
function toggleInternesVisibility() {
  showInternes = document.getElementById('chk-show-internes').checked;
  const wrap = document.getElementById('toggle-internes-wrap');
  
  if (showInternes) {
    wrap.style.background = "var(--purple-dim)";
    wrap.classList.add('active');
  } else {
    wrap.style.background = "transparent";
    wrap.classList.remove('active');
  }

  // On met à jour l'affichage des colonnes
  applyColVisibility();
}
function buildTableHeader(theadId = 'table-head') {
  const thead = document.getElementById(theadId);
  thead.innerHTML = '';
  const groupRow = document.createElement('tr');
  let prevGroup = null, span = 0;
  const thList = [];
  COLUMNS.forEach(col => {
    if (col.group !== prevGroup) { if (prevGroup !== null) thList.push({ group: prevGroup, span }); prevGroup = col.group; span = 1; }
    else span++;
  });
  thList.push({ group: prevGroup, span });
  const gLbl = { meta:'', neurog:'NeuroG', hdj:'HDJ', unv:'UNV', usi:'USI', bip:'BIP', garde:'Gardes', repos:'R.Garde', box:'BOX' };
  thList.forEach(({ group, span }) => {
    const th = document.createElement('th');
    th.colSpan = span; th.className = 'col-group'; th.dataset.group = group; th.textContent = gLbl[group] || group;
    if (GROUP_COLORS[group]) { th.style.background = GROUP_COLORS[group]; th.style.color = '#0d1b2a'; }
    groupRow.appendChild(th);
  });
  const colRow = document.createElement('tr');
  COLUMNS.forEach(col => {
    const th = document.createElement('th');
    th.textContent = col.label; th.dataset.col = col.key;
    if (GROUP_COLORS[col.group]) th.style.color = GROUP_COLORS[col.group];
    colRow.appendChild(th);
  });
  thead.appendChild(groupRow); thead.appendChild(colRow);
}

async function toggleConflict(rowId) {
  const newVal = !acceptedConflicts[rowId];
  const { error } = await _supabase.from('planning').update({ conflict_accepted: newVal }).eq('id', rowId);
  if (error) { toast('Erreur sauvegarde conflit', 'error'); return; }
  acceptedConflicts[rowId] = newVal;
  toast(newVal ? 'Conflit accepté ✓' : 'Conflit à résoudre', 'warning');
  applyFilters();
}

function getConflictStatus(row, conflictingDoctors) {
  // Si admin a accepté toute la ligne → jaune immédiatement
  if (acceptedConflicts[row.id] === true) return 'accepted';
  if (conflictingDoctors.length === 0) return 'none';

  // Pour chaque médecin en conflit, on vérifie ses acceptances individuelles
  for (const doctor of conflictingDoctors) {
    // Trouver les postes en conflit pour ce médecin sur cette ligne
    const conflictCols = [];
    DOCTOR_COLS.forEach(col => {
      if (CONFLICT_IGNORE_COLS.includes(col)) return;
      const val = (row[col] || '').trim().toUpperCase();
      if (val === doctor) conflictCols.push(col);
    });

    // Vérifier que chaque poste a une acceptance valide
    const allAccepted = conflictCols.every(col => {
return conflictAcceptances.some(a =>
    String(a.planning_row_id) === String(row.id) &&
    a.doctor_initiales === doctor &&
    a.col_key === col &&
    a.accepted_value === (row[col] || '').trim().toUpperCase()
  );
    });

    // Si ce médecin n'a pas tout accepté → la ligne reste rouge
    if (!allAccepted) return 'conflict';
  }

  // Tous les médecins ont accepté → jaune
  return 'accepted';
}


function renderTable(rows, highlightDoctor) {
  const tbody = document.getElementById('table-body');
  const empty = document.getElementById('empty-state');
  tbody.innerHTML = '';

  if (rows.length === 0) {
    empty.style.display = 'block';
    document.getElementById('conflict-count').textContent = '0';
    document.getElementById('conflict-count-noncli').textContent = '0';
    return;
  }
  empty.style.display = 'none';

  const absIdx = buildAbsenceIndex();
  let conflictCount = 0, conflictNonCliCount = 0;

let lastDate = null;

rows.forEach(row => {
  const tr = document.createElement('tr');
  if (row.date !== lastDate) {
    tr.classList.add('new-day');
    lastDate = row.date;
  }

    const doctorPos = {};
    DOCTOR_COLS.forEach(col => {
      if (CONFLICT_IGNORE_COLS.includes(col)) return;
      const val = (row[col] || '').trim().toUpperCase();
      if (val && val.length <= 6) {
        if (!doctorPos[val]) doctorPos[val] = [];
        doctorPos[val].push(col);
      }
    });
    const conflicting = Object.entries(doctorPos).filter(([, cs]) => cs.length > 1).map(([d]) => d);
    const isAccepted  = acceptedConflicts[row.id] === true;

    const dateAbsences = absIdx.get(`${row.date}_${row.heure}`) || new Map();
    const nonCliConflicts = [];
    DOCTOR_COLS.forEach(col => {
      const val = (row[col] || '').trim().toUpperCase();
      if (val && val.length <= 6 && dateAbsences.has(val)) {
        nonCliConflicts.push({ doctor: val, col, type: dateAbsences.get(val).type });
      }
    });

const conflictStatus = getConflictStatus(row, conflicting);

if (conflicting.length && conflictStatus === 'conflict') {
  tr.classList.add('conflict'); conflictCount++;
  tr.title = '⚠️ Conflit clinique : ' + conflicting.join(', ');
} else if (conflicting.length && conflictStatus === 'accepted') {
  tr.classList.add('conflict-accepted');
  tr.title = '✓ Conflit accepté : ' + conflicting.join(', ');
} else if (nonCliConflicts.length) {
  tr.classList.add('conflict-noncli'); conflictNonCliCount++;
  tr.title = '🌴 Conflit non-clinique : ' + nonCliConflicts.map(c => `${c.doctor} (${c.type})`).join(', ');
}

    tr.classList.add(row.heure === '09:00:00' ? 'creno-matin' : 'creno-aprem');

    COLUMNS.forEach(col => {
      const td      = document.createElement('td');
      const val     = row[col.key] || '';
      const pending = pendingEdits[row.id]?.[col.key];
      td.dataset.col = col.key;

      if (col.key === 'date') {
        td.className = 'col-date'; td.textContent = (row.heure === '09:00:00') ? formatDate(val) : '';
        const myInitiales = currentUser?.initiales?.trim().toUpperCase();
const isSoleConflict = conflicting.length === 1 
                    && myInitiales 
                    && conflicting[0] === myInitiales
                    && !isAccepted;

if (currentUser?.role === 'admin' && isEditMode && conflicting.length) {
  td.style.cursor = 'pointer';
  td.title = isAccepted ? 'Conflit accepté — cliquer pour rouvrir' : 'Conflit — cliquer pour accepter';
  td.addEventListener('click', () => toggleConflict(row.id));
  td.addEventListener('click', (e) => {
    if (isEditMode && isBrushMode && canEditCol(col.key)) applyBrushValue(row, col.key, td);
  });
} else if (isSoleConflict) {
  // Viewer-médecin seul concerné : peut auto-valider
  td.style.cursor = 'pointer';
  td.style.textDecoration = 'underline dotted';
  td.title = '✅ Je suis seul en conflit — cliquer pour accepter ce conflit';
  td.addEventListener('click', () => toggleConflict(row.id));
}
      } else if (col.key === 'heure') {
        td.className = 'col-heure'; td.textContent = val;
      } else if (col.key === 'ReposGarde') {
        td.className = 'editable'; td.style.color = 'var(--gray)'; td.textContent = val;
      } else {
        td.className = 'editable';
        if (!isAccepted && conflicting.includes(val.trim().toUpperCase())) td.style.color = 'var(--red)';
        else if (nonCliConflicts.some(c => c.col === col.key)) td.style.color = 'var(--purple)';

        if (highlightDoctor && val.trim().toLowerCase().includes(highlightDoctor.toLowerCase())) td.classList.add('doctor-highlight');
        td.textContent = pending !== undefined ? pending : val;
        if (pending !== undefined) td.style.borderColor = 'var(--amber)';
        //if (currentUser?.role === 'admin' && isEditMode && canEditCol(col.key)) td.addEventListener('dblclick', () => startEdit(td, row, col.key));
if (currentUser?.role === 'admin' && isEditMode) {
  if (canEditCol(col.key)) {
    td.addEventListener('dblclick', () => startEdit(td, row, col.key));
  }
td.addEventListener('click', (e) => { 
  if (!canEditCol(col.key)) return;
  if (isBrushMode || e.altKey) applyBrushValue(row, col.key, td); 
});
} else {
  td.addEventListener('dblclick', () => openPlanningDropdownReadOnly(td, row, col.key));
};
      }

      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });

  document.getElementById('conflict-count').textContent        = conflictCount;
  document.getElementById('conflict-count-noncli').textContent = conflictNonCliCount;
}

function changeConflictHorizon(days) {
  conflictHorizonDays = parseInt(days);
  openConflictManager(false, 'conflicts');
}
	
function renderAbsences(absRows) {
  const thead = document.getElementById('abs-head');
  const tbody = document.getElementById('abs-body');
  thead.innerHTML = ''; tbody.innerHTML = '';

  if (absRows.length === 0) {
    document.getElementById('empty-state-abs').style.display = 'block';
    return;
  }
  document.getElementById('empty-state-abs').style.display = 'none';

  // Préparer un index rapide du planning clinique pour la détection de conflit [Nouveau]
  const clinicalIndex = new Map();
  allData.forEach(row => {
    const key = `${row.date}_${row.heure}`;
    if (!clinicalIndex.has(key)) clinicalIndex.set(key, new Set());
    DOCTOR_COLS.forEach(col => {
      const doc = (row[col] || '').trim().toUpperCase();
      if (doc) clinicalIndex.get(key).add(doc);
    });
  });

  const headerRow = document.createElement('tr');
headerRow.innerHTML = `
  <th class="col-date" style="position:sticky;left:0;z-index:12;background:var(--navy-light);min-width:100px;max-width:100px;">Date</th>
  <th style="position:sticky;left:100px;z-index:12;background:var(--navy-light);color:var(--teal);min-width:60px;max-width:60px;">Heure</th>
`;
  absenceColNames.forEach(doc => {
    headerRow.innerHTML += `<th style="color:var(--purple); text-align:center;">${doc}</th>`;
  });
  thead.appendChild(headerRow);

  absRows.forEach(row => {
    const tr = document.createElement('tr');
    tr.classList.add(row.heure === '09:00:00' ? 'creno-matin' : 'creno-aprem');
    
tr.innerHTML = `
  <td class="col-date" style="position:sticky;left:0;z-index:2;background:var(--navy-mid);min-width:100px;max-width:100px;">${row.heure === '09:00:00' ? formatDate(row.date) : ''}</td>
  <td class="col-heure" style="position:sticky;left:100px;z-index:2;background:var(--navy-mid);min-width:60px;max-width:60px;">${row.heure || ''}</td>
`;
    
    const key = `${row.date}_${row.heure}`;
    const clinicalStaff = clinicalIndex.get(key) || new Set();

    absenceColNames.forEach(doc => {
      const type = row[doc] || '';
      const docUpper = doc.toUpperCase();
      const td = document.createElement('td');
      td.style.textAlign = 'center';

      if (currentUser?.role === 'admin' && isEditMode && canEditAbsences()) {
        td.style.cursor = 'pointer';
        td.addEventListener('click', () => {
                            if (isEditMode && isBrushMode && canEditAbsences()) {
                                applyBrushValue(row, doc, td, true);
                             }
                      });
        td.addEventListener('dblclick', () => startEdit(td, row, doc));
      }

      if (type && absVisibleTypes.has(type)) {
        td.textContent = type;
        td.className = `abs-${type}`;
        
        // DETECTION DE CONFLIT : si le médecin a une absence ET est présent dans le planning [Nouveau]
        if (clinicalStaff.has(docUpper)) {
          td.classList.add('abs-conflict');
          td.title = `Conflit : ${docUpper} est aussi affecté au planning clinique sur ce créneau.`;
        }
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const dt = new Date(dateStr + 'T00:00:00');
  return dt.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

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

  // Durée : les erreurs restent affichées bien plus longtemps
  const duration = (type === 'error') ? null : (type === 'warning' ? 6000 : 3000);

  toastEl.addEventListener('click', () => toastEl.remove());
  container.appendChild(toastEl);

  if (duration !== null) {
    setTimeout(() => toastEl.remove(), duration);
  }
  // type === 'error' → pas de setTimeout, reste affiché jusqu'au clic
}

function populateAbsModal() {
  const select = document.getElementById('abs-medecin');
  select.innerHTML = '<option value="">-- Sélectionner --</option>';
  listeMedecins.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.initiales;
    opt.textContent = m.initiales;
    select.appendChild(opt);
  });
}

function openAbsModal(date = null, doctor = null) {
  editingAbsenceId = null;
  document.getElementById('abs-modal-title').textContent = 'Nouvelle absence';
  document.getElementById('abs-medecin').value = doctor || '';
  document.getElementById('abs-date-from').value = date || '';
  document.getElementById('abs-date-to').value = date || '';
  document.getElementById('abs-type').value = 'CA';
  document.getElementById('btn-delete-absence').style.display = 'none';
  document.getElementById('abs-modal').classList.add('open');
}


function closeAbsModal() {   
  document.getElementById('abs-modal').classList.remove('open');
  editingAbsenceId = null;
}

//fonction de l'onglet absence avec le petit + violet
async function saveAbsence() {
  const medecin = document.getElementById('abs-medecin').value;
  const dateFrom = document.getElementById('abs-date-from').value;
  const dateTo = document.getElementById('abs-date-to').value;
  const type = document.getElementById('abs-type').value;
  const heures = ['09:00:00', '13:30:00'];

  if (!medecin || !dateFrom || !dateTo || !type) { toast('Veuillez remplir tous les champs', 'warning'); return; }

  const dates = [];
  let current = new Date(dateFrom + 'T00:00:00');
  const end = new Date(dateTo + 'T00:00:00');
  while (current <= end) {
       const s = current.getFullYear() + '-' +     String(current.getMonth() + 1).padStart(2, '0') + '-' +      String(current.getDate()).padStart(2, '0');
    
      // On cherche les deux créneaux (matin/après-midi) pour cette date dans nos données locales
    const rowsToUpdate = absencesData.filter(a => a.date === s);

    rowsToUpdate.forEach(row => {
      if (!pendingEditsAbs[row.id]) pendingEditsAbs[row.id] = {};
      
       // On ajoute à la file d'attente de sauvegarde
       pendingEditsAbs[row.id][medecin] = type;
      
       // On met à jour la donnée locale pour l'affichage immédiat
       row[medecin] = type;
      });

       current.setDate(current.getDate() + 1);
    }

  toast('Modifications ajoutées (n\'oubliez pas de sauvegarder) ✓');
  closeAbsModal();
  renderAbsences(currentFilteredAbs);
  buildStats();
}

async function deleteAbsence() {
  if (!editingAbsenceId) return;
  const { error } = await _supabase.from('absences').delete().eq('id', editingAbsenceId);
  if (error) { toast('Erreur suppression', 'error'); return; }
  toast('Absence supprimée');
  closeAbsModal();
  await loadAbsences();
}

function toggleToolbarFilters() {
  const filters = document.getElementById('toolbar-filters');
  const btn     = document.getElementById('toolbar-toggle-btn');
  const isNowCollapsed = filters.classList.toggle('collapsed');
  btn.textContent = isNowCollapsed ? '▼' : '▲';
  btn.title = isNowCollapsed ? 'Afficher les filtres' : 'Masquer les filtres';
}

function toggleEditMode() {
  isEditMode = !isEditMode;
  const btn = document.getElementById('btn-toggle-edit');
  const save = document.getElementById('btn-save-all');
  const brushCont = document.getElementById('brush-container');

  if (isEditMode) {
    // Passage en mode édition
    btn.textContent = "✕ Annuler";
    editModeSnapshot = {};// Capture de l'état AVANT édition, pour l'historique
    allData.forEach(r => { editModeSnapshot[r.id] = { ...r }; });
    btn.classList.replace('btn-ghost', 'btn-danger');
    save.style.display = 'inline';
    brushCont.style.display = 'flex';
	document.getElementById('brush-picker-wrapper').style.display = 'flex';
    document.body.classList.add('edit-mode');  
  } else {
    // Sortie du mode édition (Annulation)
    btn.textContent = "✏️ Modifier";
    btn.classList.replace('btn-danger', 'btn-ghost');
    save.style.display = 'none';
    
    // Annulation des changements
    pendingEdits = {}; 
    pendingEditsAbs = {};
    toast('Modifications annulées', 'info');
    refreshAll(); // On recharge les données proprement depuis Supabase
    // brush mode
    brushCont.style.display = 'none';
    isBrushMode = false;
    document.getElementById('brush-picker-wrapper').style.display = 'none';
    document.body.classList.remove('edit-mode'); 
  }
  onFilterChange();
}

/**
 * REIMPLÉMENTATION DU MODE MODIFICATION ADMIN
 * Double-clic -> Dropdown trié par compteurs (excluant les doublons de ligne)
 */
// Vérifie si l'utilisateur a le droit de modifier une colonne donnée
function canEditCol(colKey) {
  const p = window.userPermissions;
  if (!p || !p.can_edit_planning) return false;
  
  // Si restrictions explicites existent, les appliquer
  if (p.editable_columns || p.editable_groups) {
    // Vérifier les colonnes individuelles d'abord
    if (Array.isArray(p.editable_columns) && p.editable_columns.includes(colKey)) return true;
    
    // Puis vérifier par groupe
    if (p.editable_groups?.includes('*')) return true;
    const col = COLUMNS.find(c => c.key === colKey);
    if (!col) return false;
    return p.editable_groups?.includes(col.group) || false;
  }
  
  // Pas de restriction → accès total (fallback ancien format)
  return true;
}

function canEditAbsences() {
  return window.userPermissions?.can_edit_absences === true;
}

function startEdit(td, row, colKey) {
  if (currentTab === 'planning') {
    openPlanningDropdown(td, row, colKey);
  } else if (currentTab === 'absences') {
    openAbsenceDropdown(td, row, colKey);
  }
}

// --- DROPDOWN POUR LE PLANNING CLINIQUE ---
function openPlanningDropdown(td, row, colKey) {
  const dropdown = document.getElementById('edit-dropdown');
  const rect = td.getBoundingClientRect();
  dropdown.innerHTML = '';

  // 1. CHAMP DE SAISIE LIBRE (En haut du menu)
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'dd-search-input';
  input.placeholder = 'Saisir ou choisir...';
  input.value = (td.textContent === '[ Effacer ]') ? '' : td.textContent;
  dropdown.appendChild(input);

  // 2. LOGIQUE DE VALIDATION (Touche Entrée ou Perte de focus)
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      confirmPlanningSelection(row, colKey, input.value.trim().toUpperCase(), td);
    }
  });

  // 3. CALCUL DES COMPTEURS POUR LES SUGGESTIONS
  const colGroup   = (COLUMNS.find(c => c.key === colKey) || {}).group;
  const groupCols  = groupMap[colGroup] || [colKey]; // sécurité si jamais le groupe n'est pas trouvé
  const groupColor = GROUP_COLORS[colGroup] || 'var(--white)';

  const compteurs = {};
  listeMedecins.forEach(m => compteurs[m.initiales.toUpperCase()] = 0);
  currentFilteredRows.forEach(r => {
    groupCols.forEach(c => {
      const val = (r[c] || '').trim().toUpperCase();
      if (compteurs.hasOwnProperty(val)) compteurs[val]++;
    });
  });

  const absIdx = buildAbsenceIndex();
  const dateAbsences = absIdx.get(`${row.date}_${row.heure}`) || new Map();

  // Option "Effacer"
  addDropdownItem(dropdown, '<span style="color:var(--red)">[ Effacer ]</span>', '', () => {
    confirmPlanningSelection(row, colKey, '', td);
  });
// 3 bis.  Médecins déjà présents sur la ligne → à exclure (conflit clinique)
const alreadyOnRow = new Set();
DOCTOR_COLS.forEach(col => {
  if (col === colKey) return;                       // colonne en cours : ignorer
  if (CONFLICT_IGNORE_COLS.includes(col)) return;  // colonnes exemptées : ignorer
  const val = (row[col] || '').trim().toUpperCase();
  if (val && val.length <= 6) alreadyOnRow.add(val);
});
  // 4. LISTE DES SUGGESTIONS (Filtrée dynamiquement)
const renderSuggestions = (filterText = "") => {
    // On nettoie les anciens items
    Array.from(dropdown.querySelectorAll('.dd-item:not(:first-of-type)')).forEach(el => el.remove());

    // Déterminer si on édite une colonne d'interne
    const isEditingInterneCol = colKey.endsWith('_int') || colKey.endsWith('_int1') || colKey.endsWith('_int2');

    // Filtrer les médecins selon la colonne
    const filteredMedecins = listeMedecins.filter(med => {
      const medIsInterne = (med.fonction === 'interne');
      
      // Si colonne interne -> n'afficher que les internes
      // Si colonne titulaire -> n'afficher que les médecins qui ne sont pas internes
      if (isEditingInterneCol) {
        return medIsInterne;
      } else {
        return !medIsInterne;
      }
    }).filter(med => !alreadyOnRow.has(med.initiales.toUpperCase()));;

    // Tri par compteur pour les médecins filtrés
    const sortedMedecins = filteredMedecins.sort((a, b) => 
      (compteurs[a.initiales.toUpperCase()] || 0) - (compteurs[b.initiales.toUpperCase()] || 0)
    );

    sortedMedecins.forEach(med => {
      const init = med.initiales.toUpperCase();
      if (filterText && !init.includes(filterText.toUpperCase())) return;

      const isAbsent = dateAbsences.has(init);
      const labelAbs = isAbsent ? ` <span style="color:var(--purple); font-size:9px;">(${dateAbsences.get(init).type})</span>` : '';
      
      // Couleur violette pour les internes dans le menu pour rappel visuel
      const colorStyle = med.fonction === 'interne' ? 'color:var(--purple);' : 'color:var(--white);';

      addDropdownItem(dropdown, 
        `<span style="${colorStyle}">${init}${labelAbs}</span><span class="dd-count" style="color:${groupColor}">${compteurs[init] || 0}</span>`, 
        init, 
        () => confirmPlanningSelection(row, colKey, init, td)
      );
    });
  };
  input.addEventListener('input', () => renderSuggestions(input.value));
  renderSuggestions(); // Premier rendu
  
  showDropdown(dropdown, rect);
  
  // Focus automatique sur l'input pour taper direct
  setTimeout(() => input.focus(), 50);
}

function openPlanningDropdownReadOnly(td, row, colKey) {
  const dropdown = document.getElementById('edit-dropdown');
  const rect = td.getBoundingClientRect();
  dropdown.innerHTML = '';

  // Compteurs par colonne (comme dans openPlanningDropdown)
  const colGroup   = (COLUMNS.find(c => c.key === colKey) || {}).group;
  const groupCols  = groupMap[colGroup] || [colKey]; // sécurité si jamais le groupe n'est pas trouvé
  const groupColor = GROUP_COLORS[colGroup] || 'var(--white)';

  const compteurs = {};
  listeMedecins.forEach(m => compteurs[m.initiales.toUpperCase()] = 0);
  currentFilteredRows.forEach(r => {
    groupCols.forEach(c => {
      const val = (r[c] || '').trim().toUpperCase();
      if (compteurs.hasOwnProperty(val)) compteurs[val]++;
    });
  });

  const absIdx = buildAbsenceIndex();
  const dateAbsences = absIdx.get(`${row.date}_${row.heure}`) || new Map();

  // Médecins déjà présents sur la ligne → à exclure
  const alreadyOnRow = new Set();
  DOCTOR_COLS.forEach(col => {
    if (col === colKey) return;
    if (CONFLICT_IGNORE_COLS.includes(col)) return;
    const val = (row[col] || '').trim().toUpperCase();
    if (val && val.length <= 6) alreadyOnRow.add(val);
  });

  const isEditingInterneCol = colKey.endsWith('_int') || colKey.endsWith('_int1') || colKey.endsWith('_int2');

  const filteredMedecins = listeMedecins
    .filter(med => {
      const medIsInterne = med.fonction === 'interne';
      if (isEditingInterneCol) return medIsInterne;
      else return !medIsInterne;
    })
    .filter(med => !alreadyOnRow.has(med.initiales.toUpperCase()))
    .sort((a, b) =>
      (compteurs[a.initiales.toUpperCase()] || 0) - (compteurs[b.initiales.toUpperCase()] || 0)
    );

  filteredMedecins.forEach(med => {
    const init = med.initiales.toUpperCase();
    const isAbsent = dateAbsences.has(init);
    const labelAbs = isAbsent
      ? ` <span style="color:var(--purple); font-size:9px;">(${dateAbsences.get(init).type})</span>`
      : '';
    const colorStyle = med.fonction === 'interne' ? 'color:var(--purple);' : 'color:var(--white);';

    const item = document.createElement('div');
    item.className = 'dd-item';
    item.style.cursor = 'default';
    item.innerHTML = `<span style="${colorStyle}">${init}${labelAbs}</span>
                      <span class="dd-count" style="color:${groupColor}">${compteurs[init] || 0}</span>`;
    dropdown.appendChild(item);
  });

  showDropdown(dropdown, rect);
}
	
// --- DROPDOWN POUR LES ABSENCES (CONGÉS) ---
function openAbsenceDropdown(td, row, colKey) {
  const dropdown = document.getElementById('edit-dropdown');
  const rect = td.getBoundingClientRect();
  dropdown.innerHTML = '';

  // Option pour effacer l'absence
  addDropdownItem(dropdown, '<span style="color:var(--gray)">[ Aucun ]</span>', '', () => {
    confirmAbsenceSelection(row, colKey, '', td);
  });

  // Liste des types définis dans ABS_TYPES : ['CA', 'CF', 'Ens', 'Rech', 'Autre']
  const labels = { CA: '🏖️ Vacances', CF: '📚 Formation', Ens: '🎓 Cours', Rech: '🔬 Recherche', Autre: '📌 Autre' };
  
  ABS_TYPES.forEach(type => {
    const label = labels[type] || type;
    addDropdownItem(dropdown, `<span>${label}</span>`, type, () => {
      confirmAbsenceSelection(row, colKey, type, td);
    });
  });

  showDropdown(dropdown, rect);
}


// --- FONCTIONS SEMAINIERS ---
// 1. Initialisation du menu déroulant (à appeler dans init())
function populateSemainierDocs() {
  const s1 = document.getElementById('select-semainier-doc-1');
  const s2 = document.getElementById('select-semainier-doc-2');

  
  [s1, s2].forEach((select, index) => {
    select.innerHTML = `<option value="">-- Aucun --</option>`;
    listeMedecins.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.initiales.toUpperCase();
      opt.textContent = m.initiales;
      // Sélection par défaut pour le test (premier et deuxième de la liste)
      if (index === 0 && listeMedecins.indexOf(m) === 0) opt.selected = true;
      select.appendChild(opt);
    });
  });
  if (s1 && currentUser?.initiales) {
    s1.value = currentUser.initiales.toUpperCase();
  }
  renderSemainier();
          
}

// 2. Mise à jour de switchTab pour gérer les onglets semainier + secrétariat
const originalSwitchTab = switchTab;
switchTab = function(tab) {
  originalSwitchTab(tab);
  document.getElementById('semainier-wrap').style.display     = (tab === 'semainier')    ? 'block' : 'none';
  document.getElementById('secretariat-wrap').style.display   = (tab === 'secretariat')  ? 'block' : 'none';
  if (tab === 'semainier') {
    if (document.getElementById('select-semainier-doc-1').options.length === 0) populateSemainierDocs();
    renderSemainier();
  }
  if (tab === 'secretariat') {
    if (document.getElementById('select-secr-doc').options.length === 0) populateSecretariatDoc();
    renderSecretariat();
  }
};

// 3. Fonction de rendu du Semainier
function renderSemainier() {
  const doc1 = document.getElementById('select-semainier-doc-1').value;
  const doc2 = document.getElementById('select-semainier-doc-2').value;
  const tbody = document.getElementById('semainier-body');
  
  // Gestion de l'affichage de la colonne Médecin 2
  const hasDoc2 = doc2 !== "";
  const doc2Elements = document.querySelectorAll('#header-doc-2, #header-doc-2-sub, .col-doc2-data');
  
  doc2Elements.forEach(el => {
    el.style.display = hasDoc2 ? '' : 'none';
  });

  document.getElementById('header-doc-1').textContent = doc1 || "Médecin 1";
  if (hasDoc2) document.getElementById('header-doc-2').textContent = doc2;

  tbody.innerHTML = '';
  if (!doc1 && !doc2) return;

  const absIdx = buildAbsenceIndex();

let lastDateSemainier = null;
currentFilteredRows.forEach(row => {
    const tr = document.createElement('tr');
    if (row.date !== lastDateSemainier) {
      tr.classList.add('new-day');
      lastDateSemainier = row.date;
    }
    tr.classList.add(row.heure === '09:00:00' ? 'creno-matin' : 'creno-aprem');
	
    const getDocSummary = (doctor) => {
      if (!doctor) return "";
      let parts = [];
      let isClinicalConflict = false;
      const isAccepted = acceptedConflicts[row.id] === true;

      let countOnLine = 0;
      COLUMNS.forEach(col => {
        if (DOCTOR_COLS.includes(col.key) && visibleCols[col.key]) {
          const val = (row[col.key] || '').trim().toUpperCase();
          if (val === doctor) {
            parts.push(col.label);
            if (!CONFLICT_IGNORE_COLS.includes(col.key)) countOnLine++;
          }
        }
      });
      
      if (countOnLine > 1) isClinicalConflict = true;

      const dateAbsences = absIdx.get(`${row.date}_${row.heure}`) || new Map();
      const absType = dateAbsences.get(doctor)?.type;

      let statusStyle = "";
      let cellTitle = "";

      if (isClinicalConflict) {
        statusStyle = isAccepted 
          ? "background: var(--amber-dim); border-left: 3px solid var(--amber); color: var(--amber);" 
          : "background: var(--red-dim); border-left: 3px solid var(--red); color: var(--red);";
      } else if (parts.length > 0 && absType) {
        statusStyle = "background: var(--purple-dim); border-left: 3px solid var(--purple); color: var(--purple);";
      }

      let html = `<div style="display:flex; flex-direction:column; gap:4px; padding: 4px; min-height: 32px; border-radius: 4px; ${statusStyle}">`;
      if (parts.length > 0) html += `<span style="font-weight: 600;">${parts.join(' + ')}</span>`;
      if (absType) html += `<span class="abs-${absType}" style="padding:1px 6px; border-radius:3px; font-size:10px; width:fit-content; margin: ${parts.length > 0 ? '0' : '0 auto'};">${absType}</span>`;
      html += `</div>`;
      
      return (parts.length === 0 && !absType) ? `<span style="color:var(--gray); opacity:0.3">-</span>` : html;
    };

    // On ajoute une classe spécifique 'col-doc2-data' pour pouvoir la masquer en JS
    tr.innerHTML = `
      <td class="col-date">${row.heure === '09:00:00' ? formatDate(row.date) : ''}</td>
      <td class="col-heure">${row.heure}</td>
      <td style="text-align:center; border-right: 1px solid var(--border); padding: 4px 8px;">${getDocSummary(doc1)}</td>
      <td class="col-doc2-data" style="text-align:center; padding: 4px 8px; ${hasDoc2 ? '' : 'display:none'}">${getDocSummary(doc2)}</td>
    `;
    tbody.appendChild(tr);
  });
}




// ══════════════════════════════════════════════════════════════════
// ONGLET SECRÉTARIAT
// ══════════════════════════════════════════════════════════════════

// Constantes du pattern de rotation — à ajuster selon le service
const SECR_ROTATION_EVERY_WEEKS  = 5;  // toutes les combien de semaines une période salle revient
const SECR_ROTATION_DURATION_WEEKS = 5; // durée d'une période salle

// Colonnes considérées comme "salle" (hors BOX et consultations externes)
const SALLE_COLS = ['C_Periph','C_Cogn', 'UNV1','UNV2','USI1','USI2','HDJ1','HDJ2','HDJ3'];

// Jours fériés français (à compléter chaque année)
const JOURS_FERIES = new Set([
  '2025-01-01','2025-04-21','2025-05-01','2025-05-08','2025-05-29',
  '2025-06-09','2025-07-14','2025-08-15','2025-11-01','2025-11-11','2025-12-25',
  '2026-01-01','2026-04-06','2026-05-01','2026-05-08','2026-05-14',
  '2026-05-25','2026-07-14','2026-08-15','2026-11-01','2026-11-11','2026-12-25',
]);

const BOX_COLS = ['BOX1','BOX2','BOX3','BOX4','BOX5','BOX6','BOX7','BOX8','BOX9'];

// Nom du fichier d'audit, dans le même dossier que ce fichier
const TOOL_BOX_URL = 'tools/index_tools.html';

function openToolBox() {
  window.open(TOOL_BOX_URL, '_blank', 'noopener');
}
	
function populateSecretariatDoc() {
  const sel = document.getElementById('select-secr-doc');
  sel.innerHTML = '<option value="">-- Choisir --</option>';
  listeMedecins
    .filter(m => m.fonction !== 'interne')
    .forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.initiales.toUpperCase();
      opt.textContent = m.initiales;
      sel.appendChild(opt);
    });
  if (currentUser?.initiales) {
    sel.value = currentUser.initiales.toUpperCase();
  }
  // Injecter les headers BOX une seule fois
  const hRow = document.getElementById('secr-box-headers');
  hRow.innerHTML = BOX_COLS.map(k => `
    <th data-col="${k}" style="
      position:sticky; top:97px; z-index:14;
      background:var(--navy-light); padding:6px 4px; text-align:center;
      font-size:9px; font-weight:500; color:#94a3b8;
      width:54px; min-width:54px;
      border-left:2px solid #94a3b830; letter-spacing:.04em;">${k}</th>
  `).join('');
}

function computeRiskWindow(doctor) {
  // Cherche la dernière date où ce médecin est en salle dans allData
  const init = doctor.trim().toUpperCase();
  let lastSalleDate = null;

  allData.forEach(row => {
    SALLE_COLS.forEach(col => {
      if ((row[col] || '').trim().toUpperCase() === init) {
        const d = new Date(row.date + 'T00:00:00');
        if (!lastSalleDate || d > lastSalleDate) lastSalleDate = d;
      }
    });
  });

  if (!lastSalleDate) return null;

  // La prochaine période attendue commence ~SECR_ROTATION_EVERY_WEEKS semaines après
  const start = new Date(lastSalleDate);
  start.setDate(start.getDate() + SECR_ROTATION_EVERY_WEEKS * 7 + 3);  //+3 car sinon ça tombe sur un vendredi...

  const end = new Date(start);
  end.setDate(end.getDate() + SECR_ROTATION_DURATION_WEEKS * 7 - 1);

  return { start, end, lastSalleDate };
}

function getDateStatus(dateStr, doctor, riskWindow) {
  const d = new Date(dateStr + 'T00:00:00');
  const dow = d.getDay(); // 0=dim, 6=sam

  if (dow === 0 || dow === 6) return 'weekend';
  if (JOURS_FERIES.has(dateStr))  return 'ferie';

  // Salle déjà confirmée dans le planning ?
  const init = doctor.trim().toUpperCase();
  const rows = allData.filter(r => r.date === dateStr);
  for (const row of rows) {
    for (const col of SALLE_COLS) {
      if ((row[col] || '').trim().toUpperCase() === init) return 'salle';
    }
  }

  // Dans la fenêtre de risque estimé ?
  if (riskWindow && d >= riskWindow.start && d <= riskWindow.end) return 'risque';

  return 'ok';
}

function renderSecretariat() {
  const doctor  = document.getElementById('select-secr-doc').value;
  const simOn   = document.getElementById('secr-sim-toggle').checked;
  const tbody   = document.getElementById('secretariat-body');
  const infoEl  = document.getElementById('secr-sim-info');
  const legendEl = document.getElementById('secr-legend');

  legendEl.style.display = simOn ? 'flex' : 'none';
  document.getElementById('secr-header-doc').textContent = doctor || 'Médecin';

  tbody.innerHTML = '';
  if (!doctor) { infoEl.textContent = ''; return; }

  const riskWindow = simOn ? computeRiskWindow(doctor) : null;

  if (simOn) {
    if (riskWindow) {
      const fmtOpts = { day:'2-digit', month:'2-digit', year:'numeric' };
      const s = riskWindow.start.toLocaleDateString('fr-FR', fmtOpts);
      const e = riskWindow.end.toLocaleDateString('fr-FR', fmtOpts);
      const last = riskWindow.lastSalleDate.toLocaleDateString('fr-FR', fmtOpts);
      infoEl.textContent = `Dernière salle : ${last} → fenêtre risque estimée : ${s} – ${e}`;
    } else {
      infoEl.textContent = 'Aucune salle trouvée dans le planning chargé — simulation impossible.';
    }
  } else {
    infoEl.textContent = '';
  }

  const absIdx = buildAbsenceIndex();
  const init   = doctor.trim().toUpperCase();
  let lastDate = null;

  currentFilteredRows.forEach(row => {
    const status = simOn ? getDateStatus(row.date, doctor, riskWindow) : 'ok';

    // ── Cellule "Activité médecin" (style semainier) ──────────────────
    let parts = [];
    COLUMNS.forEach(col => {
      if (!DOCTOR_COLS.includes(col.key)) return;
      if (!visibleCols[col.key]) return;
      const val = (row[col.key] || '').trim().toUpperCase();
      if (val === init) parts.push(col.label);
    });

    const dateAbsences = absIdx.get(`${row.date}_${row.heure}`) || new Map();
    const absType = dateAbsences.get(init)?.type;
    const isSalleConfirmed = parts.some(p => SALLE_COLS.map(k => {
      const c = COLUMNS.find(c => c.key === k); return c ? c.label : k;
    }).includes(p));
    const isConflict = parts.filter(p => {
      const key = COLUMNS.find(c => c.label === p)?.key;
      return key && !CONFLICT_IGNORE_COLS.includes(key);
    }).length > 1;
    const isAccepted = acceptedConflicts[row.id] === true;

    let cellStyle = '';
    if (isConflict)
      cellStyle = isAccepted
        ? 'background:var(--amber-dim);border-left:3px solid var(--amber);color:var(--amber);'
        : 'background:var(--red-dim);border-left:3px solid var(--red);color:var(--red);';
    else if (simOn && status === 'salle')
      cellStyle = 'background:var(--red-dim);border-left:3px solid var(--red);color:var(--red);';
    else if (simOn && status === 'risque')
      cellStyle = 'background:var(--amber-dim);border-left:3px solid var(--amber);color:var(--amber);';
    else if (simOn && status === 'weekend')
      cellStyle = 'opacity:.35;';
    else if (simOn && status === 'ferie')
      cellStyle = 'background:var(--purple-dim);border-left:3px solid var(--purple);color:var(--purple);';

    let actHtml = `<div style="display:flex;flex-direction:column;gap:3px;padding:3px 6px;border-radius:4px;min-height:28px;${cellStyle}">`;
    if (parts.length > 0) actHtml += `<span style="font-weight:600;font-size:10px;">${parts.join(' + ')}</span>`;
    if (absType)          actHtml += `<span class="abs-${absType}" style="padding:1px 5px;border-radius:3px;font-size:9px;width:fit-content;">${absType}</span>`;
    if (simOn && status === 'risque' && parts.length === 0 && !absType)
      actHtml += `<span style="font-size:9px;opacity:.7">⚠ risque salle</span>`;
    if (simOn && status === 'salle' && parts.length === 0)
      actHtml += `<span style="font-size:9px;">⛔ salle confirmée</span>`;
    if (simOn && status === 'ferie' && parts.length === 0)
      actHtml += `<span style="font-size:9px;">Jour férié</span>`;
    if (parts.length === 0 && !absType && !['risque','salle','ferie'].includes(status))
      actHtml += `<span style="color:var(--gray);opacity:.3;font-size:10px;">—</span>`;
    actHtml += `</div>`;

    // ── Cellules BOX (même logique que le planning) ───────────────────
const boxTds = BOX_COLS.map(colKey => {
      const val = (row[colKey] || '').trim();
      const pending = pendingEdits[row.id]?.[colKey];
      const displayVal = pending !== undefined ? pending : val;

      const td = document.createElement('td');
      td.dataset.col = colKey;
      td.style.cssText = 'text-align:center; border-left:2px solid #94a3b815; font-size:10px;';

      if (simOn) {
        if (status === 'salle')        td.style.background = 'var(--red-dim)';
        else if (status === 'risque')  td.style.background = 'var(--amber-dim)';
        else if (status === 'weekend') td.style.opacity    = '0.3';
        else if (status === 'ferie')   td.style.background = 'var(--purple-dim)';
      }

      if (pending !== undefined) td.style.borderColor = 'var(--amber)';

      if (displayVal) {
        if (displayVal.toUpperCase() === init) {
          td.innerHTML = `<span style="color:var(--teal);font-weight:600;">${displayVal}</span>`;
        } else {
          td.textContent = displayVal;
        }
      }

      // Édition : même logique que le planning principal
      if (currentUser?.role === 'admin' && isEditMode && canEditCol(colKey)) {
        td.classList.add('editable');
        td.addEventListener('dblclick', () => openPlanningDropdown(td, row, colKey));
        td.addEventListener('click', (e) => {
          if (isBrushMode || e.altKey) applyBrushValue(row, colKey, td);
        });
      } else if (canEditCol(colKey)) {
        td.classList.add('editable');
        td.addEventListener('dblclick', () => openPlanningDropdownReadOnly(td, row, colKey));
      }

      return td;
    });

    // ── Ligne ─────────────────────────────────────────────────────────
    const isNewDay = row.date !== lastDate;
    lastDate = row.date;
    const tr = document.createElement('tr');
    tr.className = (row.heure === '09:00:00' ? 'creno-matin' : 'creno-aprem') + (isNewDay ? ' new-day' : '');
    tr.innerHTML = `
      <td class="col-date">${isNewDay ? formatDate(row.date) : ''}</td>
      <td class="col-heure">${row.heure}</td>
      <td style="padding:3px 6px; border-right:2px solid var(--teal)20; min-width:130px; max-width:160px;">${actHtml}</td>
    `;
      boxTds.forEach(td => tr.appendChild(td));

    tbody.appendChild(tr);
  });
}


// --- Fonctions sandbox ---

async function checkSandboxState() {
  const { data, error } = await _supabase
    .from('sandbox_meta')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    toast('Erreur lecture sandbox : ' + error.message, 'error');
    return;
  }

  currentSandboxMeta = data || null;
  renderSandboxState();

  if (currentSandboxMeta) {
    await loadSandboxData();
  }
}


function renderSandboxState() {
  const emptyState  = document.getElementById('sandbox-empty-state');
  const activeState = document.getElementById('sandbox-active-state');

  if (!currentSandboxMeta) {
    emptyState.style.display  = 'block';
    activeState.style.display = 'none';
  } else {
    emptyState.style.display  = 'none';
    activeState.style.display = 'flex';

    const periodEl  = document.getElementById('sandbox-info-period');
    const creatorEl = document.getElementById('sandbox-info-creator');
    periodEl.textContent  = `${formatDate(currentSandboxMeta.date_from)} → ${formatDate(currentSandboxMeta.date_to)}`;
    creatorEl.textContent = `créée par ${currentSandboxMeta.created_by}`;
  }
}

async function createSandbox() {
  const dateFrom = document.getElementById('sandbox-create-from').value;
  const dateTo   = document.getElementById('sandbox-create-to').value;
  const note     = document.getElementById('sandbox-create-note').value.trim();

  if (!dateFrom || !dateTo) {
    toast('Sélectionne une période valide', 'warning');
    return;
  }
  if (dateFrom > dateTo) {
    toast('La date de début doit précéder la date de fin', 'warning');
    return;
  }

  // Sécurité : une sandbox existe déjà ?
  if (currentSandboxMeta) {
    toast('Une sandbox existe déjà — supprime-la avant d\'en créer une nouvelle', 'warning');
    return;
  }

  const btn = document.getElementById('btn-create-sandbox');
  btn.disabled = true;
  btn.textContent = '⏳ Copie en cours...';

  try {
    // 1. Récupérer les lignes du planning réel sur la période
    const { data: rows, error: fetchError } = await _supabase
      .from('planning')
      .select('*')
      .gte('date', dateFrom)
      .lte('date', dateTo)
      .order('date', { ascending: true })
      .order('heure', { ascending: true });

    if (fetchError) throw fetchError;

    if (!rows || rows.length === 0) {
      toast('Aucune ligne trouvée sur cette période', 'warning');
      btn.disabled = false;
      btn.textContent = '🧪 Créer la sandbox';
      return;
    }

    // 2. Préparer les lignes pour insertion dans planning_sandbox
    //    On retire l'id d'origine pour laisser la séquence sandbox générer
    //    ses propres ids, mais on garde une trace de l'id source.
    const sandboxRows = rows.map(row => {
      const { id, ...rest } = row;
      return { ...rest, source_id: id };
    });

    // 3. Insérer dans planning_sandbox
    const { error: insertError } = await _supabase
      .from('planning_sandbox')
      .insert(sandboxRows);

    if (insertError) throw insertError;

    // 3bis. Insérer la même photo dans planning_sandbox_baseline (jamais modifiée ensuite)
    const { error: baselineError } = await _supabase
      .from('planning_sandbox_baseline')
      .insert(sandboxRows);

    if (baselineError) throw baselineError;
    
    // 4. Créer la ligne sandbox_meta
    const { error: metaError } = await _supabase
      .from('sandbox_meta')
      .insert({
        id: 1,
        date_from: dateFrom,
        date_to: dateTo,
        created_by: currentUser.login,
        note: note || null
      });

    if (metaError) throw metaError;

    toast(`Sandbox créée ✓ (${rows.length} lignes copiées)`);
    await checkSandboxState();
    await loadSandboxData();

  } catch (err) {
    toast('Erreur création sandbox : ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '🧪 Créer la sandbox';
  }
}



async function loadSandboxData() {
  const { data, error } = await _supabase
    .from('planning_sandbox')
    .select('*')
    .order('date', { ascending: true })
    .order('heure', { ascending: true });

  if (error) {
    toast('Erreur chargement sandbox : ' + error.message, 'error');
    return;
  }

  sandboxData = data || [];

  const { data: baselineData, error: baselineError } = await _supabase
    .from('planning_sandbox_baseline')
    .select('*');

  if (baselineError) {
    toast('Erreur chargement baseline : ' + baselineError.message, 'error');
  } else {
    sandboxBaseline = baselineData || [];
  }

  renderSandboxTable();
}

function getBaselineRow(sandboxRow) {
  return sandboxBaseline.find(b => b.source_id === sandboxRow.source_id);
}

function toggleSandboxEditMode() {
  isSandboxEditMode = !isSandboxEditMode;
  const btn  = document.getElementById('btn-sandbox-edit');
  const save = document.getElementById('btn-sandbox-save');

  if (isSandboxEditMode) {
    btn.textContent = "✕ Annuler";
    btn.classList.replace('btn-ghost', 'btn-danger');
    save.style.display = 'inline';
  } else {
    btn.textContent = "✏️ Modifier";
    btn.classList.replace('btn-danger', 'btn-ghost');
    save.style.display = 'none';
    pendingEditsSandbox = {};
    toast('Modifications sandbox annulées', 'info');
    loadSandboxData();
  }
  renderSandboxTable();
}


function renderSandboxTable() {
  const tbody = document.getElementById('sandbox-table-body');
  const empty = document.getElementById('sandbox-empty-rows');
  tbody.innerHTML = '';

  if (sandboxData.length === 0) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  const absIdx = buildAbsenceIndex();
  let lastDate = null;

  sandboxData.forEach(row => {
    const tr = document.createElement('tr');
    if (row.date !== lastDate) {
      tr.classList.add('new-day');
      lastDate = row.date;
    }
    tr.classList.add(row.heure === '09:00:00' ? 'creno-matin' : 'creno-aprem');

    // Détection conflits cliniques (médecin sur plusieurs colonnes de la ligne)
    const doctorPos = {};
    DOCTOR_COLS.forEach(col => {
      if (CONFLICT_IGNORE_COLS.includes(col)) return;
      const val = (row[col] || '').trim().toUpperCase();
      if (val && val.length <= 6) {
        if (!doctorPos[val]) doctorPos[val] = [];
        doctorPos[val].push(col);
      }
    });
    const conflicting = Object.entries(doctorPos).filter(([, cs]) => cs.length > 1).map(([d]) => d);

    // Détection conflits non-cliniques (médecin posté alors qu'absent)
    const dateAbsences = absIdx.get(`${row.date}_${row.heure}`) || new Map();
    const nonCliConflicts = [];
    DOCTOR_COLS.forEach(col => {
      const val = (row[col] || '').trim().toUpperCase();
      if (val && val.length <= 6 && dateAbsences.has(val)) {
        nonCliConflicts.push({ doctor: val, col, type: dateAbsences.get(val).type });
      }
    });

    if (conflicting.length) {
      tr.classList.add('conflict');
      tr.title = '⚠️ Conflit clinique : ' + conflicting.join(', ');
    } else if (nonCliConflicts.length) {
      tr.classList.add('conflict-noncli');
      tr.title = '🌴 Conflit non-clinique : ' + nonCliConflicts.map(c => `${c.doctor} (${c.type})`).join(', ');
    }

COLUMNS.forEach(col => {
      const td      = document.createElement('td');
      const val     = row[col.key] || '';
      const pending = pendingEditsSandbox[row.id]?.[col.key];
      td.dataset.col = col.key;

      if (col.key === 'date') {
        td.className = 'col-date';
        td.textContent = formatDate(val);
      } else if (col.key === 'heure') {
        td.className = 'col-heure';
        td.textContent = val;
      } else if (col.key === 'ReposGarde') {
        td.className = 'editable';
        td.style.color = 'var(--gray)';
        td.textContent = val;
} else {
        td.className = 'editable';
        td.textContent = pending !== undefined ? pending : val;

        const baselineRow = getBaselineRow(row);
        const baselineVal = (baselineRow?.[col.key] || '').trim();
        const currentVal  = (pending !== undefined ? pending : val).trim();
        const isModifiedInSandbox = currentVal !== baselineVal;
        const hasRealConflict = sandboxConflicts[row.id]?.[col.key];

        // Couleur de texte : rouge/violet (conflits cliniques) priment, sinon bleu si modifié en sandbox
        if (conflicting.includes(val.trim().toUpperCase())) {
          td.style.color = 'var(--red)';
        } else if (nonCliConflicts.some(c => c.col === col.key)) {
          td.style.color = 'var(--purple)';
        } else if (isModifiedInSandbox) {
          td.style.color = '#60a5fa'; // bleu
        }

        // Encadré orange : conflit avec le planning réel, indépendant de la couleur du texte
        if (hasRealConflict) {
          const isDrift = hasRealConflict.status === 'drift';
          td.style.outline = `2px solid ${isDrift ? '#fb923c' : '#fb923c'}`; // même couleur, message différent
          td.style.outlineOffset = '-2px';
          td.title = isDrift
            ? `🔶 Le planning réel a changé depuis la création de la sandbox : "${hasRealConflict.realValue || '(vide)'}" (était "${hasRealConflict.baselineValue || '(vide)'}"). Cette case n'a pas été éditée dans la sandbox.`
            : `⚠️ Conflit : modifié à la fois dans la sandbox et sur le planning réel, avec des valeurs différentes ("${hasRealConflict.realValue || '(vide)'}" sur le réel, était "${hasRealConflict.baselineValue || '(vide)'}").`;
        }

        if (pending !== undefined) td.style.borderColor = 'var(--amber)';

if (canEditCol(col.key)) {
          td.addEventListener('dblclick', () => openSandboxDropdown(td, row, col.key));
          td.addEventListener('click', (e) => {
            if (isSandboxBrushMode || e.altKey) applySandboxBrushValue(row, col.key, td);
          });
        }
	  }
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });

  applySandboxColVisibility();
}



function openSandboxDropdown(td, row, colKey) {
  const dropdown = document.getElementById('edit-dropdown');
  const rect = td.getBoundingClientRect();
  dropdown.innerHTML = '';

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'dd-search-input';
  input.placeholder = 'Saisir ou choisir...';
  input.value = (td.textContent === '[ Effacer ]') ? '' : td.textContent;
  dropdown.appendChild(input);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      confirmSandboxSelection(row, colKey, input.value.trim().toUpperCase(), td);
    }
  });

  addDropdownItem(dropdown, '<span style="color:var(--red)">[ Effacer ]</span>', '', () => {
    confirmSandboxSelection(row, colKey, '', td);
  });

  // Médecins déjà présents sur la ligne (hors colonne en cours et colonnes exemptées)
  const alreadyOnRow = new Set();
  DOCTOR_COLS.forEach(col => {
    if (col === colKey) return;
    if (CONFLICT_IGNORE_COLS.includes(col)) return;
    const val = (row[col] || '').trim().toUpperCase();
    if (val && val.length <= 6) alreadyOnRow.add(val);
  });

  const absIdx = buildAbsenceIndex();
  const dateAbsences = absIdx.get(`${row.date}_${row.heure}`) || new Map();

  const isEditingInterneCol = colKey.endsWith('_int') || colKey.endsWith('_int1') || colKey.endsWith('_int2');
  const compteurs = {};
  listeMedecins.forEach(m => compteurs[m.initiales.toUpperCase()] = 0);
  sandboxData.forEach(r => {
    DOCTOR_COLS.forEach(c => {
      const val = (r[c] || '').trim().toUpperCase();
      if (compteurs.hasOwnProperty(val)) compteurs[val]++;
    });
  });

  const renderSuggestions = (filterText = "") => {
    Array.from(dropdown.querySelectorAll('.dd-item:not(:first-of-type)')).forEach(el => el.remove());

    const filteredMedecins = listeMedecins.filter(med => {
      const medIsInterne = (med.fonction === 'interne');
      return isEditingInterneCol ? medIsInterne : !medIsInterne;
    }).filter(med => !alreadyOnRow.has(med.initiales.toUpperCase()));

    const sortedMedecins = filteredMedecins.sort((a, b) =>
      (compteurs[a.initiales.toUpperCase()] || 0) - (compteurs[b.initiales.toUpperCase()] || 0)
    );

    sortedMedecins.forEach(med => {
      const init = med.initiales.toUpperCase();
      if (filterText && !init.includes(filterText.toUpperCase())) return;

      const isAbsent = dateAbsences.has(init);
      const labelAbs = isAbsent ? ` <span style="color:var(--purple); font-size:9px;">(${dateAbsences.get(init).type})</span>` : '';
      const colorStyle = med.fonction === 'interne' ? 'color:var(--purple);' : 'color:var(--white);';

      addDropdownItem(dropdown,
        `<span style="${colorStyle}">${init}${labelAbs}</span><span class="dd-count">${compteurs[init] || 0}</span>`,
        init,
        () => confirmSandboxSelection(row, colKey, init, td)
      );
    });
  };

  input.addEventListener('input', () => renderSuggestions(input.value));
  renderSuggestions();
  showDropdown(dropdown, rect);
  setTimeout(() => input.focus(), 50);
}


async function compareSandboxWithReal() {
  const btn = document.getElementById('btn-compare-sandbox');
  btn.disabled = true;
  btn.textContent = '⏳ Comparaison...';

  try {
    const sourceIds = sandboxData.map(r => r.source_id).filter(id => id != null);
    if (sourceIds.length === 0) {
      toast('Aucune ligne source à comparer', 'warning');
      return;
    }

    const { data: realRows, error } = await _supabase
      .from('planning')
      .select('*')
      .in('id', sourceIds);

    if (error) throw error;

    const realById = {};
    realRows.forEach(r => { realById[r.id] = r; });

    sandboxConflicts = {}; // garde les 'conflict' ET les 'drift', avec un champ status
    let conflictCount = 0;
    let driftCount = 0;

    sandboxData.forEach(sbRow => {
      const realRow = realById[sbRow.source_id];
      if (!realRow) return;

      const baselineRow = getBaselineRow(sbRow);
      if (!baselineRow) return;

      COLUMNS.forEach(col => {
        if (col.group === 'meta') return;

        const pending = pendingEditsSandbox[sbRow.id]?.[col.key];
        const sandboxVal  = ((pending !== undefined ? pending : sbRow[col.key]) || '').trim();
        const baselineVal = (baselineRow[col.key] || '').trim();
        const realVal     = (realRow[col.key] || '').trim();

        const realDrifted     = realVal !== baselineVal;
        const sandboxModified = sandboxVal !== baselineVal;

        if (realDrifted && sandboxModified && sandboxVal !== realVal) {
          if (!sandboxConflicts[sbRow.id]) sandboxConflicts[sbRow.id] = {};
          sandboxConflicts[sbRow.id][col.key] = {
            status: 'conflict',
            realValue: realVal,
            baselineValue: baselineVal
          };
          conflictCount++;
        } else if (realDrifted && !sandboxModified) {
          if (!sandboxConflicts[sbRow.id]) sandboxConflicts[sbRow.id] = {};
          sandboxConflicts[sbRow.id][col.key] = {
            status: 'drift',
            realValue: realVal,
            baselineValue: baselineVal
          };
          driftCount++;
        }
      });
    });

    renderSandboxTable();

    if (conflictCount > 0 || driftCount > 0) {
      toast(`⚠️ ${conflictCount} conflit(s), 🔶 ${driftCount} changement(s) tiers détecté(s)`, 'warning');
    } else {
      toast('✓ Aucun écart — la sandbox est synchronisée');
    }

  } catch (err) {
    toast('Erreur comparaison : ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '🔍 Comparer avec le planning réel';
  }
}

function confirmSandboxSelection(row, colKey, value, td) {
  if (!pendingEditsSandbox[row.id]) pendingEditsSandbox[row.id] = {};
  pendingEditsSandbox[row.id][colKey] = value;
  td.textContent = value;
  td.style.borderColor = 'var(--amber)';

  const idx = sandboxData.findIndex(r => r.id === row.id);
  if (idx !== -1) sandboxData[idx][colKey] = value;

  closeDropdown();
}

async function saveSandboxPending() {
  const btn = document.getElementById('btn-save-sandbox');
  btn.disabled = true;
  btn.textContent = '⏳ Sauvegarde...';

  try {
const sandboxResult = await applyPendingUpdates('planning_sandbox', pendingEditsSandbox);
    pendingEditsSandbox = {};

    if (sandboxResult.failedIds.length === 0) {
      toast(`✓ ${sandboxResult.successIds.length} modification(s) sandbox sauvegardée(s)`);
    } else {
      console.warn('Échecs sandbox :', sandboxResult.failedDetails);
      toast(`⚠️ ${sandboxResult.failedIds.length} modification(s) sandbox NON sauvegardée(s)`, 'error');
    }

    await loadSandboxData();
  } catch (err) {
    toast('Erreur sauvegarde sandbox : ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '💾 Sauvegarder';
  }
}


function applySandboxColVisibility() {
  COLUMNS.forEach(col => {
    if (col.group === 'meta') return;
    const isInterneCol = col.key.endsWith('_int') || col.key.endsWith('_int1') || col.key.endsWith('_int2');
    const shouldShow = visibleCols[col.key] && (!isInterneCol || showInternes);
    const displayStyle = shouldShow ? '' : 'none';
    document.querySelectorAll(`#sandbox-table [data-col="${col.key}"]`).forEach(cell => {
      cell.style.display = displayStyle;
    });
  });

  Object.keys(groupMap).forEach(group => {
    const visibleCount = groupMap[group].filter(key => {
      const isInterneCol = key.endsWith('_int') || key.endsWith('_int1') || key.endsWith('_int2');
      return visibleCols[key] && (!isInterneCol || showInternes);
    }).length;

    const th = document.querySelector(`#sandbox-table-head .col-group[data-group="${group}"]`);
    if (th) {
      th.style.display = visibleCount > 0 ? '' : 'none';
      if (visibleCount > 0) th.colSpan = visibleCount;
    }
  });
}



function applySandboxBrushValue(row, colKey, td) {
  let val = document.getElementById('brush-value').value.trim();
  const emptyVal = NOT_NULL_COLS.includes(colKey) ? '' : null;   //prend aussi en compte ici un pb avec supabase initial... des colonnes non nullable
  const finalValue = (val.toLowerCase() === 'vide' || val === '') ? emptyVal : val.toUpperCase();

  if (!pendingEditsSandbox[row.id]) pendingEditsSandbox[row.id] = {};
  pendingEditsSandbox[row.id][colKey] = finalValue;
  td.textContent = finalValue || '';
  td.style.borderColor = 'var(--amber)';

  const idx = sandboxData.findIndex(r => r.id === row.id);
  if (idx !== -1) sandboxData[idx][colKey] = finalValue;
}


function openPushModal() {
  if (!currentSandboxMeta) return;

  document.getElementById('push-date-from').value = currentSandboxMeta.date_from;
  document.getElementById('push-date-to').value   = currentSandboxMeta.date_to;

  const grid = document.getElementById('push-group-grid');
  grid.innerHTML = '';
  Object.keys(groupMap).forEach(group => {
    const chip = document.createElement('label');
    chip.className = 'settings-group-chip active';
    chip.style.color       = GROUP_COLORS[group] || 'var(--white)';
    chip.style.borderColor = GROUP_COLORS[group] || 'var(--border)';
    chip.dataset.group = group;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = true;
    cb.addEventListener('change', () => chip.classList.toggle('active', cb.checked));

    const dot = document.createElement('span');
    dot.className = 'dot';

    chip.appendChild(cb);
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(GROUP_LABELS[group] || group));
    grid.appendChild(chip);
  });

  document.getElementById('push-step-select').style.display  = 'block';
  document.getElementById('push-step-preview').style.display = 'none';
  document.getElementById('push-modal').style.display = 'flex';
}

function closePushModal() {
  document.getElementById('push-modal').style.display = 'none';
}

function backToPushSelect() {
  document.getElementById('push-step-select').style.display  = 'block';
  document.getElementById('push-step-preview').style.display = 'none';
}


async function prepareDiffPreview() {
  const dateFrom = document.getElementById('push-date-from').value;
  const dateTo   = document.getElementById('push-date-to').value;

  const selectedGroups = [];
  document.querySelectorAll('#push-group-grid .settings-group-chip input').forEach(cb => {
    const group = cb.closest('label').dataset.group;
    if (cb.checked && group) selectedGroups.push(group);
  });

  if (!dateFrom || !dateTo) {
    toast('Sélectionne une période valide', 'warning');
    return;
  }
  if (selectedGroups.length === 0) {
    toast('Sélectionne au moins un groupe de colonnes', 'warning');
    return;
  }

  // Comparaison fraîche (remplit sandboxConflicts à jour)
  await compareSandboxWithReal();

  const selectedCols = COLUMNS
    .filter(c => selectedGroups.includes(c.group))
    .map(c => c.key);

  const rowsInPeriod = sandboxData.filter(r => r.date >= dateFrom && r.date <= dateTo);
  const sourceIds = rowsInPeriod.map(r => r.source_id).filter(id => id != null);

  if (sourceIds.length === 0) {
    toast('Aucune ligne dans cette période', 'warning');
    return;
  }

  const { data: realRows, error } = await _supabase
    .from('planning')
    .select('*')
    .in('id', sourceIds);

  if (error) {
    toast('Erreur lecture planning réel : ' + error.message, 'error');
    return;
  }

  const realById = {};
  realRows.forEach(r => { realById[r.id] = r; });

  pendingPushDiff = [];

  rowsInPeriod.forEach(sbRow => {
    const realRow = realById[sbRow.source_id];
    if (!realRow) return;

    const baselineRow = getBaselineRow(sbRow);

    selectedCols.forEach(colKey => {
      const pending = pendingEditsSandbox[sbRow.id]?.[colKey];
      const sandboxVal  = ((pending !== undefined ? pending : sbRow[colKey]) || '').trim();
      const realVal     = (realRow[colKey] || '').trim();
      const baselineVal = (baselineRow?.[colKey] || '').trim();

      // Rien à publier si la valeur sandbox finale == valeur réelle actuelle
      if (sandboxVal === realVal) return;

      const conflictEntry = sandboxConflicts[sbRow.id]?.[colKey] || null;
      const status = conflictEntry ? conflictEntry.status : 'clean';

      pendingPushDiff.push({
        sandboxRowId: sbRow.id,
        sourceId: sbRow.source_id,
        date: sbRow.date,
        heure: sbRow.heure,
        colKey,
        colLabel: COLUMNS.find(c => c.key === colKey)?.label || colKey,
        sandboxVal,
        realVal,
        baselineVal,
        status,
        selected: status === 'clean'
      });
    });
  });

  renderDiffPreview();
}
function renderDiffPreview() {
  document.getElementById('push-step-select').style.display  = 'none';
  document.getElementById('push-step-preview').style.display = 'flex';

  const summary    = document.getElementById('push-summary');
  const warning     = document.getElementById('push-conflict-warning');
  const list        = document.getElementById('push-diff-list');
  const confirmBtn  = document.getElementById('btn-confirm-push');

  list.innerHTML = '';

  if (pendingPushDiff.length === 0) {
    summary.textContent = 'Aucune différence détectée — rien à publier sur cette sélection.';
    warning.style.display = 'none';
    confirmBtn.disabled = true;
    return;
  }

  const conflicts = pendingPushDiff.filter(d => d.status === 'conflict');
  const drifts    = pendingPushDiff.filter(d => d.status === 'drift');
  const clean     = pendingPushDiff.filter(d => d.status === 'clean');

  updatePushSummary();

  if (conflicts.length > 0 || drifts.length > 0) {
    warning.style.display = 'block';
    warning.innerHTML = `
      ${conflicts.length > 0 ? `⚠️ <b>${conflicts.length} conflit(s)</b> : modifiés à la fois dans la sandbox et sur le planning réel, avec des valeurs différentes.<br>` : ''}
      ${drifts.length > 0 ? `🔶 <b>${drifts.length} changement(s) tiers</b> : le planning réel a été modifié par quelqu'un d'autre depuis la création de la sandbox, sur une case que tu n'as pas éditée. Publier l'écraserait.<br>` : ''}
      Coche manuellement chaque cellule que tu souhaites réellement publier.
    `;
  } else {
    warning.style.display = 'none';
  }

  const statusOrder = { conflict: 0, drift: 1, clean: 2 };
  const sorted = [...pendingPushDiff].sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);

  const statusStyles = {
    conflict: { border: 'var(--red)',   bg: 'var(--red-dim)',    icon: '⚠️' },
    drift:    { border: '#fb923c',      bg: '#fb923c20',         icon: '🔶' },
    clean:    { border: 'var(--teal)',  bg: 'var(--navy)',       icon: '' }
  };

  sorted.forEach((d, idx) => {
    const style = statusStyles[d.status];
    const item = document.createElement('div');
    item.style.cssText = `
      display:flex; align-items:center; gap:10px; padding:8px 12px;
      border-radius:6px; border-left:3px solid ${style.border};
      background:${style.bg};
      font-family:'DM Mono',monospace; font-size:11px;
    `;

    const dateStr = new Date(d.date + 'T00:00:00').toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric' });

let valueHtml;
    if (d.status === 'clean') {
      valueHtml = `
        <span style="color:var(--gray)">${d.realVal || '(vide)'}</span>
        <span style="color:var(--gray)"> → </span>
        <span style="color:var(--teal)">${d.sandboxVal || '(vide)'}</span>
      `;
    } else {
      // baseline (barré) → réel actuel → valeur qui sera réellement écrite si coché
      valueHtml = `
        <span style="color:var(--gray); text-decoration:line-through;">${d.baselineVal || '(vide)'}</span>
        <span style="color:var(--gray)"> → </span>
        <span style="color:${d.status === 'conflict' ? 'var(--red)' : '#fb923c'}; font-weight:600;">${d.realVal || '(vide)'}</span>
        <span style="color:var(--gray)"> (réel) </span>
        <span style="color:var(--gray)"> → </span>
        <span style="color:var(--teal); font-weight:600;">${d.sandboxVal || '(vide)'}</span>
        <span style="color:var(--gray)"> (si publié)</span>
      `;
    }

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = d.selected;
    checkbox.style.cssText = 'width:16px; height:16px; cursor:pointer; flex-shrink:0;';
    checkbox.addEventListener('change', () => {
      d.selected = checkbox.checked;
      updatePushSummary();
    });

    item.appendChild(checkbox);

    const content = document.createElement('div');
    content.style.cssText = 'flex:1; display:flex; align-items:center; gap:10px;';
    content.innerHTML = `
      <span style="color:var(--white); min-width:140px;">${dateStr} ${d.heure}</span>
      <span style="color:var(--amber); min-width:70px;">${d.colLabel}</span>
      <span style="flex:1;">${valueHtml}</span>
      ${style.icon ? `<span>${style.icon}</span>` : ''}
    `;
    item.appendChild(content);

    list.appendChild(item);
  });
}

function updatePushSummary() {
  const summary   = document.getElementById('push-summary');
  const confirmBtn = document.getElementById('btn-confirm-push');
  const selectedCount = pendingPushDiff.filter(d => d.selected).length;
  summary.textContent = `${selectedCount} / ${pendingPushDiff.length} cellule(s) sélectionnée(s) pour publication.`;
  confirmBtn.disabled = selectedCount === 0;
}


async function confirmPush() {
  const toPush = pendingPushDiff.filter(d => d.selected);

  if (toPush.length === 0) {
    toast('Aucune cellule sélectionnée', 'warning');
    return;
  }

  const finalConfirm = confirm(
    `Publier ${toPush.length} modification(s) vers le planning réel ?\n\nCette action est irréversible.`
  );
  if (!finalConfirm) return;

  const btn = document.getElementById('btn-confirm-push');
  btn.disabled = true;
  btn.textContent = '⏳ Publication...';

  try {
const byRow = {};
    toPush.forEach(d => {
      if (!byRow[d.sourceId]) byRow[d.sourceId] = {};
      byRow[d.sourceId][d.colKey] = d.sandboxVal;
    });

    const pushResult = await applyPendingUpdates('planning', byRow);
    if (pushResult.failedIds.length > 0) {
      console.warn('Échecs publication :', pushResult.failedDetails);
      toast(`⚠️ ${pushResult.failedIds.length} ligne(s) NON publiée(s) — vérifiez vos droits`, 'error');
    }

    const historyEntries = toPush
      .filter(d => pushResult.successIds.includes(String(d.sourceId)))
      .map(d => ({
      modified_by : currentUser.login,
      row_date    : d.date,
      row_heure   : d.heure,
      col_key     : d.colKey,
      old_value   : d.realVal,
      new_value   : d.sandboxVal
    }));

    const { error: historyError } = await _supabase
      .from('planning_history')
      .insert(historyEntries);

    if (historyError) console.warn('Historique non enregistré :', historyError.message);

    const sandboxRowsById = {};
    sandboxData.forEach(r => { sandboxRowsById[r.id] = r; });

    for (const d of toPush) {
      const sbRow = sandboxRowsById[d.sandboxRowId];
      if (!sbRow) continue;
      const baselineRow = getBaselineRow(sbRow);
      if (!baselineRow) continue;

      await _supabase
        .from('planning_sandbox_baseline')
        .update({ [d.colKey]: d.sandboxVal })
        .eq('id', baselineRow.id);
    }

    toast(`✓ ${toPush.length} modification(s) publiée(s) avec succès`);
    closePushModal();
    pendingPushDiff = [];

    await loadData();
    await loadSandboxData();


  } catch (err) {
    toast('Erreur publication : ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '✅ Confirmer la publication';
  }
}
async function deleteSandbox() {
  if (!currentSandboxMeta) return;

  const confirmDelete = confirm(
    `Supprimer la sandbox active (${formatDate(currentSandboxMeta.date_from)} → ${formatDate(currentSandboxMeta.date_to)}) ?\n\nToutes les modifications non publiées seront perdues définitivement.`
  );
  if (!confirmDelete) return;

  try {
    // 1. Vider planning_sandbox
    const { error: errSandbox } = await _supabase
      .from('planning_sandbox')
      .delete()
      .gte('id', 0); // delete all rows (id is always >= 0)

    if (errSandbox) throw errSandbox;

    // 2. Vider planning_sandbox_baseline
    const { error: errBaseline } = await _supabase
      .from('planning_sandbox_baseline')
      .delete()
      .gte('id', 0);

    if (errBaseline) throw errBaseline;

    // 3. Supprimer la ligne sandbox_meta
    const { error: errMeta } = await _supabase
      .from('sandbox_meta')
      .delete()
      .eq('id', 1);

    if (errMeta) throw errMeta;

    // 4. Reset de l'état local
    currentSandboxMeta = null;
    sandboxData = [];
    sandboxBaseline = [];
    sandboxConflicts = {};
    pendingEditsSandbox = {};

    toast('Sandbox supprimée ✓');
    renderSandboxState();

  } catch (err) {
    toast('Erreur suppression sandbox : ' + err.message, 'error');
  }
}
	
//logique JavaScript pour ouvrir l'outil et gérer pe
function openRotationsTool() {
  if (!currentSandboxMeta) {
    toast('Veuillez activer une sandbox avant de lancer le générateur.', 'warning');
    return;
  }
  rotationsToolKind = 'rotations';
  // Ouverture dans un nouvel onglet/fenêtre
  rotationsWindow = window.open('tools/rotations_multi.html', 'rotations_tool');   //rotations_usi_unv
}
//logique JavaScript pour ouvrir l'outil et gérer pe
function openRotBipTool() {
  if (!currentSandboxMeta) {
    toast('Veuillez activer une sandbox avant de lancer le générateur.', 'warning');
    return;
  }
  rotationsToolKind = 'bips';
  // Ouverture dans un nouvel onglet/fenêtre
  rotationsWindow = window.open('tools/rotations_bips.html', 'rotations_bip_tool');   //rotations_usi_unv
}
//logique JavaScript pour ouvrir l'outil et gérer pe
function openRemplacementTool() {
  if (!currentSandboxMeta) {
    toast('Veuillez activer une sandbox avant de lancer le générateur.', 'warning');
    return;
  }
  rotationsToolKind = 'remplacement';
  // Ouverture dans un nouvel onglet/fenêtre
  rotationsWindow = window.open('tools/rotations_remplacement.html', 'remplacement_tool');   //rotations_usi_unv
}

async function chargerBips() {
  const q = t => _supabase.schema('rotation').from(t).select('*');
  const [med, mat, pf, exc, par] = await Promise.all([
    q('bips_medecins').order('ordre'),
    q('bips_matrice'),
    q('bips_postes_fixes'),
    q('bips_exceptions'),
    q('bips_parametres').eq('id', 'defaut').maybeSingle()
  ]);
  [med, mat, pf, exc, par].forEach(r => { if (r.error) console.warn('rotation.bips', r.error.message); });
  return {
    bipsMedecins: med.data || [], bipsMatrice: mat.data || [],
    bipsPostesFixes: pf.data || [], bipsExceptions: exc.data || [],
    bipsParametres: par.data || null
  };
}
	
// Écouteur de messages pe provenant de rotations_usi_unv.html
window.addEventListener('message', async (e) => {
  // Sécurité origine
  if (e.origin !== location.origin) return;

  const data = e.data;
  if (!data || !data.type) return;

  // 1. L'outil signale qu'il est prêt à recevoir les données
  if (data.type === 'rotations:ready') {
    if (!rotationsWindow && e.source) {
      rotationsWindow = e.source;
    }
    
    // Filtrer les données de la Sandbox et les absences sur la période
    const rows = sandboxData; // Lignes actuellement chargées dans la Sandbox
    const absences = absencesData;
    const medecins = listeMedecins.map(m => m.initiales);


    // Congés prévisionnels (schéma gardes) + conversion uid → initiales via commun.profiles
    let congesPrevisionnels = [];
    try {
      const [{ data: conges, error: e1 }, { data: profs, error: e2 }] = await Promise.all([
        _supabase.schema('gardes').from('conges_previsionnels')
          .select('medecin_uid, date_debut, date_fin'),
        _supabase.schema('commun').from('profiles').select('id, initiales')
      ]);
      if (e1) throw e1;
      if (e2) throw e2;

      const uid2init = {};
      (profs || []).forEach(p => { if (p.id && p.initiales) uid2init[p.id] = p.initiales.trim().toUpperCase(); });

      const inconnus = new Set();
      (conges || []).forEach(c => {
        const init = uid2init[c.medecin_uid];
        if (!init) { inconnus.add(c.medecin_uid); return; }
        congesPrevisionnels.push({ initiales: init, date_debut: c.date_debut, date_fin: c.date_fin });
      });
      if (inconnus.size) {
        toast(`Congés prévisionnels : ${inconnus.size} médecin(s) sans profil lisible, ignoré(s)`, 'warning');
      }
    } catch (err) {
      console.warn('Congés prévisionnels non chargés :', err.message);
      toast('Congés prévisionnels non chargés : ' + err.message, 'warning');
    }
    // Envoi des données vers rotations_usi_unv.html
	const extra = (rotationsToolKind === 'bips') ? await chargerBips() : {};
rotationsWindow.postMessage({
  type: 'rotations:init',
  rows: rows,
  absences: absences,
  medecins: medecins,
  neurologues: listeMedecins,
  congesPrevisionnels: congesPrevisionnels,
  ...extra
}, location.origin);

	}

  // 2. L'outil renvoie les modifications générées
  if (data.type === 'rotations:edits') {
    const edits = data.edits || [];
    if (!edits.length) return;

    let updatedCount = 0;

    edits.forEach(edit => {
      // Trouver la ligne correspondante dans sandboxData
      const row = sandboxData.find(r => r.id === edit.id || (r.date === edit.date && r.heure === edit.heure));
      if (row) {
        if (!pendingEditsSandbox[row.id]) pendingEditsSandbox[row.id] = {};
        pendingEditsSandbox[row.id][edit.col] = edit.value;
        row[edit.col] = edit.value;
        updatedCount++;
      }
    });

    // Rafraîchir le tableau de la Sandbox
    renderSandboxTable();
    toast(`✓ ${updatedCount} case(s) de rotation appliquées dans la Sandbox (pensez à sauvegarder).`, 'info');
  }
});

// ══════════════════════════════════════════════════════════════════



// --- FONCTIONS UTILITAIRES ---

function addDropdownItem(container, html, value, onClick) {
  const item = document.createElement('div');
  item.className = 'dd-item';
  item.innerHTML = html;
  item.onclick = (e) => { e.stopPropagation(); onClick(); };
  container.appendChild(item);
  return item;
}

function showDropdown(dropdown, rect) {
  dropdown.style.top = (rect.bottom + window.scrollY) + 'px';
  dropdown.style.left = (rect.left + window.scrollX) + 'px';
  dropdown.style.display = 'block';

  const closeHandler = (e) => {
    // Si on clique en dehors du dropdown ET que ce n'est pas le TD lui-même
    if (!dropdown.contains(e.target)) {
      closeDropdown();
      document.removeEventListener('mousedown', closeHandler);
    }
  };
  
  // Petit délai pour éviter que le clic d'ouverture ne ferme direct
  setTimeout(() => document.addEventListener('mousedown', closeHandler), 100);
}

function confirmPlanningSelection(row, colKey, value, td) {

  if (!pendingEdits[row.id]) pendingEdits[row.id] = {};
  pendingEdits[row.id][colKey] = value;
  td.textContent = value;
  td.style.borderColor = 'var(--amber)';
  const idx = allData.findIndex(r => r.id === row.id);
  if(idx !== -1) allData[idx][colKey] = value;
  closeDropdown();
  buildStats();

  // Charger silencieusement la valeur dans le pinceau
  const brushInput = document.getElementById('brush-value');
  if (brushInput && value) brushInput.value = value;
  if (currentTab === 'secretariat') renderSecretariat(); // à partir de toutes les colonnes (dont les BOX) : on la redessine pour qu'elle reflète immédiatement la modification.
}

async function confirmAbsenceSelection(row, colKey, value, td) {
  if (!row || !row.id) {
        console.error("Erreur : ID de ligne manquant", row);
        return;
       }

  if (!pendingEditsAbs[row.id]) pendingEditsAbs[row.id] = {};
  const finalValue = value === "" ? null : value;
  pendingEditsAbs[row.id][colKey] = finalValue;
  
  // Mise à jour visuelle immédiate
  td.textContent = value;
  td.className = value ? `abs-${value}` : '';
  if (value) td.style.outline = "2px solid var(--amber)"; // Indicateur de modif en cours
  
  // Mise à jour de la donnée locale pour les compteurs
  const idx = absencesData.findIndex(a => a.id === row.id);
  if (idx !== -1) absencesData[idx][colKey] = value;
  
  closeDropdown();
  buildStats();
}

function closeDropdown() {
  document.getElementById('edit-dropdown').style.display = 'none';
}

async function applyPendingUpdates(tableName, pendingEditsObj) {
  const result = { successIds: [], failedIds: [], failedDetails: [] };

  for (const rowId in pendingEditsObj) {
    const updates = pendingEditsObj[rowId];
    const { data, error } = await _supabase
      .from(tableName)
      .update(updates)
      .eq('id', rowId)
      .select();

    if (error) {
      result.failedIds.push(rowId);
      result.failedDetails.push({ rowId, reason: error.message });
    } else if (!data || data.length === 0) {
      result.failedIds.push(rowId);
      result.failedDetails.push({ rowId, reason: 'Aucune ligne modifiée (droits insuffisants ou ligne introuvable)' });
    } else {
      result.successIds.push(rowId);
    }
  }

  return result;
}
async function saveAllPending() {
  const saveBtn = document.getElementById('btn-save-all');
  saveBtn.disabled = true;
  saveBtn.textContent = "⏳ Sauvegarde...";

  try {
    // 1. Sauvegarde Planning Clinique (avec vérification)
    const planningResult = await applyPendingUpdates('planning', pendingEdits);

    // 2. Sauvegarde Absences (avec vérification)
    const absencesResult = await applyPendingUpdates('absences', pendingEditsAbs);

    // 3. Historisation — uniquement pour les lignes réellement sauvegardées
    const historyEntries = [];
    planningResult.successIds.forEach(rowId => {
      const updates  = pendingEdits[rowId];
      const original = editModeSnapshot[rowId] || {};
      for (const colKey in updates) {
        const newVal = (updates[colKey] || '').toString().trim();
        const oldVal = (original[colKey] || '').toString().trim();
        if (newVal !== oldVal) {
          historyEntries.push({
            modified_by : currentUser.login,
            row_date    : original.date,
            row_heure   : original.heure,
            col_key     : colKey,
            old_value   : oldVal,
            new_value   : newVal
          });
        }
      }
    });
    if (historyEntries.length > 0) {
      const { error: histError } = await _supabase.from('planning_history').insert(historyEntries);
      if (histError) console.warn('Historique non enregistré :', histError.message);
    }

    // 4. Toast honnête
    const totalOK     = planningResult.successIds.length + absencesResult.successIds.length;
    const totalFailed = planningResult.failedIds.length  + absencesResult.failedIds.length;

    if (totalFailed === 0) {
      toast(`✓ ${totalOK} modification(s) sauvegardée(s)`);
    } else {
      console.warn('Échecs de sauvegarde :', planningResult.failedDetails, absencesResult.failedDetails);
      toast(`⚠️ ${totalFailed} modification(s) NON sauvegardée(s) sur ${totalOK + totalFailed} — vos droits ont peut-être changé, reconnectez-vous`, 'error');
    }

    pendingEdits = {};
    pendingEditsAbs = {};

    // On quitte le mode édition proprement
    isEditMode = false;
    document.body.classList.remove('edit-mode');
    document.getElementById('btn-toggle-edit').textContent = "✏️ Modifier";
    document.getElementById('btn-toggle-edit').classList.replace('btn-danger', 'btn-ghost');
    saveBtn.style.display = 'none';

    isBrushMode = false;
    const btnBrush = document.getElementById('btn-brush');
    if (btnBrush) {
      btnBrush.style.background = 'transparent';
      btnBrush.style.borderColor = 'var(--border)';
    }
    document.getElementById('brush-container').style.display = 'none';
    document.getElementById('brush-picker-wrapper').style.display = 'none';

    // 5. Rechargement systématique depuis Supabase — révèle tout échec silencieux
    await loadData();
    await loadAbsences();

  } catch (err) {
    console.error(err);
    toast('Erreur sauvegarde : ' + err.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "💾 Sauvegarder";
  }
}
	
function buildStats() {
  const list = document.getElementById('stats-list');
  if (!list) return;
  list.innerHTML = '';

  const stats = {};

  if (currentTab === 'planning') {
    currentFilteredRows.forEach(row => {
      DOCTOR_COLS.forEach(col => {
        const doc = (row[col] || '').trim().toUpperCase();
        if (doc && doc.length <= 6 && visibleCols[col]) {
          if (!stats[doc]) stats[doc] = { total: 0, Garde: 0, Astr: 0, BIPng : 0, BIPv : 0 };
          stats[doc].total++;
          if (col === 'Garde') stats[doc].Garde++;
          if (col === 'Astr')  stats[doc].Astr++;
          if (col === 'BIPng')  stats[doc].BIPng++;
          if (col === 'BIPv')  stats[doc].BIPv++;
        }
      });
    });
  } else {
    currentFilteredAbs.forEach(abs => {
      absenceColNames.forEach(docCol => {
        const type = abs[docCol];
        if (type && absVisibleTypes.has(type)) {
          const name = docCol.toUpperCase();
          if (!stats[name]) stats[name] = { total: 0, types: {} };
          stats[name].total++;
          stats[name].types[type] = (stats[name].types[type] || 0) + 1;
        }
      });
    });
  }

  const sorted = Object.entries(stats).sort((a, b) => a[0].localeCompare(b[0]));

  sorted.forEach(([name, data]) => {
    const row = document.createElement('div');
    row.className = 'stat-row';
    if (doctorFilter === name) row.classList.add('active-filter');
    
    row.onclick = () => {
      doctorFilter = (doctorFilter === name) ? null : name;
      onFilterChange();
    };

    const nameSpan = document.createElement('span');
    nameSpan.className = 'stat-name';
    nameSpan.textContent = name;

    const badgeWrap = document.createElement('div');
    badgeWrap.className = 'stat-badges';

    if (currentTab === 'planning') {
      if (data.Garde > 0) badgeWrap.innerHTML += `<span class="stat-badge" style="color:var(--red)">G:${data.Garde}</span>`;
      if (data.Astr > 0)  badgeWrap.innerHTML += `<span class="stat-badge" style="color:var(--amber)">A:${data.Astr}</span>`;
      if (data.BIPv > 0)  badgeWrap.innerHTML += `<span class="stat-badge" style="color:var(--red)">Bv:${data.BIPv}</span>`;
      if (data.BIPng > 0)  badgeWrap.innerHTML += `<span class="stat-badge" style="color:var(--amber)">Bng:${data.BIPng}</span>`; 
    } else {
      Object.entries(data.types).forEach(([type, count]) => {
        const col = ABS_TYPE_COLORS[type] || 'var(--white)';
        badgeWrap.innerHTML += `<span class="stat-badge" style="color:${col}">${type}:${count}</span>`;
      });
    }

    const totalSpan = document.createElement('span');
    totalSpan.className = 'stat-total';
    totalSpan.textContent = data.total;

    row.appendChild(nameSpan);
    row.appendChild(badgeWrap);
    row.appendChild(totalSpan);
    list.appendChild(row);
  });
}

function closeDropdown() {
  document.getElementById('edit-dropdown').style.display = 'none';
}


// Restaure la session si l'utilisateur est déjà connecté
// et gère le lien d'invitation reçu par email
window.addEventListener('load', async () => {
  const hash = window.location.hash;

  // L'utilisateur arrive depuis un lien d'invitation
  if (hash.includes('type=invite') || hash.includes('type=recovery')) {
    const { data: { session } } = await _supabase.auth.getSession();
    if (session) { showPasswordSetup(session); return; }
  }

  // Session déjà active (page rechargée)
  const { data: { session } } = await _supabase.auth.getSession();
  if (session) await applySession(session);
});

function showPasswordSetup(session) {
  document.getElementById('auth-overlay').innerHTML = `
    <div class="auth-box">
      <h2>🔐 Choisir mon mot de passe</h2>
      <p>Bienvenue ! Définissez votre mot de passe pour accéder au planning.</p>
      <input type="password" id="new-pass"         placeholder="Nouveau mot de passe (8 car. min.)" />
      <input type="password" id="new-pass-confirm" placeholder="Confirmer le mot de passe" />
      <div id="setup-error" style="color:var(--red);font-size:11px;display:none;"></div>
      <button class="btn-primary" onclick="setNewPassword()">Enregistrer</button>
    </div>`;
  document.getElementById('auth-overlay').style.display = 'flex';
  window._pendingSession = session;
}

async function setNewPassword() {
  const pass    = document.getElementById('new-pass').value;
  const confirm = document.getElementById('new-pass-confirm').value;
  const errEl   = document.getElementById('setup-error');
  if (pass.length < 8) { errEl.textContent = 'Minimum 8 caractères.'; errEl.style.display = 'block'; return; }
  if (pass !== confirm) { errEl.textContent = 'Les mots de passe ne correspondent pas.'; errEl.style.display = 'block'; return; }
  const { error } = await _supabase.auth.updateUser({ password: pass });
  if (error) { errEl.textContent = error.message; errEl.style.display = 'block'; return; }
  window.history.replaceState({}, document.title, window.location.pathname);
  toast('Mot de passe enregistré ✓');
  await applySession(window._pendingSession);
}


function printPlanning() {
  const dateFrom = document.getElementById('filter-date-from').value;
  const dateTo   = document.getElementById('filter-date-to').value;

  // Récupère les colonnes actuellement visibles
  const visibleDataCols = COLUMNS.filter(col => {
    if (col.group === 'meta') return false;
    const isInterne = col.key.endsWith('_int') || col.key.endsWith('_int1') || col.key.endsWith('_int2');
    return visibleCols[col.key] && (!isInterne || showInternes);
  });

  // Groupe → couleur (réutilise les tiennes)
  const groupColors = {
    neurog:'#FFF396', hdj:'#C9F07A', unv:'#F0D37A',
    usi:'#F07AB5', bip:'#FFA89C', garde:'#E08924',
    repos:'#F0FBFF', box:'#94a3b8'
  };

  // Construire l'en-tête de groupes (colspan correct)
  const groupSpans = {};
  visibleDataCols.forEach(col => {
    groupSpans[col.group] = (groupSpans[col.group] || 0) + 1;
  });

  let groupHeaders = '';
  const seenGroups = new Set();
  visibleDataCols.forEach(col => {
    if (!seenGroups.has(col.group)) {
      seenGroups.add(col.group);
      const color = groupColors[col.group] || '#ccc';
      groupHeaders += `<th colspan="${groupSpans[col.group]}" 
        style="text-align:center;background:#0d1b2a;color:${color};
               border-bottom:1px solid ${color};font-size:8px;
               letter-spacing:.06em;padding:4px 6px;">
        ${GROUP_LABELS[col.group] || col.group}
      </th>`;
    }
  });

  let colHeaders = visibleDataCols.map(col => {
    const color = groupColors[col.group] || '#ccc';
    return `<th style="color:${color};background:#1a2d42;padding:5px 6px;
                        font-size:9px;white-space:nowrap;">${col.label}</th>`;
  }).join('');

  // Construire les lignes
  const absIdx = buildAbsenceIndex();
  let rowsHtml = '';
  let lastDate  = null;
  let conflictCount = 0;

  currentFilteredRows.forEach(row => {
    // Calcul des médecins en conflit sur cette ligne
    const doctorPos = {};
    DOCTOR_COLS.forEach(col => {
      if (CONFLICT_IGNORE_COLS.includes(col)) return;
      const val = (row[col] || '').trim().toUpperCase();
      if (val && val.length <= 6) {
        if (!doctorPos[val]) doctorPos[val] = [];
        doctorPos[val].push(col);
      }
    });
    const conflicting = Object.entries(doctorPos)
      .filter(([, cs]) => cs.length > 1).map(([d]) => d);
    const isConflict  = conflicting.length > 0 && !acceptedConflicts[row.id];
    const isAccepted  = conflicting.length > 0 &&  acceptedConflicts[row.id];
    if (isConflict) conflictCount++;

    const borderStyle = isConflict  ? 'border-left:2px solid #e24b4a;'
                      : isAccepted  ? 'border-left:2px solid #fbbf24;'
                      : '';
    const rowBg = isConflict  ? 'background:#fff5f5;'
                : isAccepted  ? 'background:#fffbeb;'
                : (row.heure === '09:00:00') ? 'background:#fff;' : 'background:#f9fafb;';

    const newDayBorder = row.date !== lastDate
      ? 'border-top:1.5px solid #8fa3b5;' : '';
    lastDate = row.date;

    const dateCell = row.date !== lastDate || rowsHtml === ''
      ? `<td style="color:#6b7f93;font-size:9px;${newDayBorder}">
           ${formatDate(row.date)}
         </td>`
      
      : `<td style="color:#6b7f93;font-size:9px;"></td>`;

    const cells = visibleDataCols.map(col => {
      const val = (row[col.key] || '').trim().toUpperCase();
      const isConflictCell = conflicting.includes(val) && !acceptedConflicts[row.id];
      const isNonCli = (() => {
        const dateAbs = absIdx.get(`${row.date}_${row.heure}`) || new Map();
        return dateAbs.has(val);
      })();
      const color = isConflictCell ? 'color:#e24b4a;font-weight:500;'
                  : isNonCli      ? 'color:#9333ea;'
                  : '';
      return `<td style="${color}padding:3px 6px;white-space:nowrap;">${val}</td>`;
    }).join('');

    rowsHtml += `<tr style="${rowBg}${borderStyle}">
      <td style="color:#6b7f93;font-size:9px;${newDayBorder}padding:3px 8px;">${formatDate(row.date)}</td>
      <td style="color:#0f6e56;font-weight:500;${newDayBorder}padding:3px 6px;">${row.heure}</td>
      ${cells}
    </tr>`;
  });

  // Mise en forme de la date pour l'en-tête
  const fmt = d => d ? new Date(d + 'T00:00:00')
    .toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric' }) : '…';

  const printWindow = window.open('', '_blank', 'width=1200,height=800');
  printWindow.document.write(`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Planning Neurologie · ${fmt(dateFrom)} – ${fmt(dateTo)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm 8mm 10mm 8mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'DM Mono', 'Courier New', monospace;
      font-size: 10px;
      color: #1a2d42;
      background: #fff;
    }
    .page-header {
      display: flex; justify-content: space-between; align-items: flex-end;
      margin-bottom: 8px;
      padding-bottom: 6px;
      border-bottom: 2px solid #2dd4bf;
    }
    .page-header h1 { font-size: 14px; font-weight: 600; color: #0d1b2a; }
    .page-header .meta { font-size: 10px; color: #6b7f93; }
    table { width: 100%; border-collapse: collapse; table-layout: auto; }
    thead th { padding: 4px 6px; font-size: 9px; letter-spacing:.04em; }
    tbody td { padding: 3px 6px; border-bottom: 0.5px solid #e2e8f0; }
    tbody tr:hover { background: #f0f4f8; }
    .legend {
      margin-top: 8px; display: flex; gap: 16px;
      font-size: 9px; color: #6b7f93;
    }
    .legend-item { display: flex; align-items: center; gap: 4px; }
    .legend-dot { width: 10px; height: 10px; border-radius: 2px; flex-shrink: 0; }
    .page-footer {
      position: fixed; bottom: 0; left: 0; right: 0;
      border-top: 0.5px solid #ccc;
      padding: 4px 8px;
      font-size: 8px; color: #aaa;
      display: flex; justify-content: space-between;
      background: #fff;
    }
    @media print {
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div style="padding:4mm;">
    <div class="page-header">
      <div>
        <h1>🧠 Planning Neurologie</h1>
        <div class="meta">
          Période : ${fmt(dateFrom)} → ${fmt(dateTo)} &nbsp;·&nbsp;
          ${currentFilteredRows.length} créneaux &nbsp;·&nbsp;
          ${visibleDataCols.length} colonnes affichées
          ${conflictCount ? `&nbsp;·&nbsp; <span style="color:#e24b4a">⚠️ ${conflictCount} conflit(s)</span>` : ''}
        </div>
      </div>
      <div class="meta" style="text-align:right;">
        Imprimé le ${new Date().toLocaleDateString('fr-FR', 
          { weekday:'long', day:'2-digit', month:'long', year:'numeric' })}<br>
        par ${currentUser?.login || '—'}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th rowspan="2" style="background:#0d1b2a;color:#8fa3b5;text-align:left;padding:4px 8px;min-width:75px">Date</th>
          <th rowspan="2" style="background:#0d1b2a;color:#2dd4bf;text-align:left;padding:4px 6px;min-width:42px">Heure</th>
          ${groupHeaders}
        </tr>
        <tr>${colHeaders}</tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div class="legend">
      <div class="legend-item">
        <div class="legend-dot" style="background:#fff5f5;border:1px solid #e24b4a;"></div>
        Conflit clinique non résolu
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background:#fffbeb;border:1px solid #fbbf24;"></div>
        Conflit accepté
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="border-left:3px solid #9333ea;background:#faf5ff;"></div>
        Conflit non-clinique (absence)
      </div>
    </div>
  </div>

  <div class="page-footer">
    <span>Planning Neurologie v1.22 · Impression automatique</span>
    <span>${fmt(dateFrom)} – ${fmt(dateTo)}</span>
  </div>

  <script>
    window.onload = () => {
      window.print();
      // Ferme la fenêtre après impression (optionnel)
      // window.onafterprint = () => window.close();
    };
  <\/script>
</body>
</html>`);
  printWindow.document.close();
}
