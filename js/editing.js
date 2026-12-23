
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
