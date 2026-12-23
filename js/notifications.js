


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

function changeConflictHorizon(days) {
  conflictHorizonDays = parseInt(days);
  openConflictManager(false, 'conflicts');
}
