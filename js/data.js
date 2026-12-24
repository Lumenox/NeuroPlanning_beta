async function loadEquipe() {
  const { data, error } = await _supabase.schema('commun').from('neurologues').select('*').order('initiales');
  if (!error && data) {
    listeMedecins = data;
    absenceColNames = listeMedecins.map(m => m.initiales).filter(init => init && init.trim());
  }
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
  computeReposGarde(rows);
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
		  if (idx >= 0) {
		    allData[idx] = payload.new;
		  } else {
		    allData.push(payload.new);
		    allData.sort((a, b) => a.date.localeCompare(b.date) || a.heure.localeCompare(b.heure));
		  }
		}
       else if (payload.eventType === 'INSERT') {
        allData.push(payload.new);
        allData.sort((a, b) => a.date.localeCompare(b.date) || a.heure.localeCompare(b.heure));
      } else if (payload.eventType === 'DELETE') {
        allData = allData.filter(r => r.id !== payload.old.id);
      }
	  computeReposGarde(allData);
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

function computeReposGarde(rows) {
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
}

async function refreshAll() {
  showLoading(true);
  await loadData();      // Recharge le planning
  await loadAbsences();  // Recharge les absences
  toast('Données actualisées', 'info');
  showLoading(false);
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
	
