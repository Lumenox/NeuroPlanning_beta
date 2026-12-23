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


async function toggleConflict(rowId) {
  const newVal = !acceptedConflicts[rowId];
  const { error } = await _supabase.from('planning').update({ conflict_accepted: newVal }).eq('id', rowId);
  if (error) { toast('Erreur sauvegarde conflit', 'error'); return; }
  acceptedConflicts[rowId] = newVal;
  toast(newVal ? 'Conflit accepté ✓' : 'Conflit à résoudre', 'warning');
  applyFilters();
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
