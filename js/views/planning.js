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


function toggleStatsPanel() {
  const panel = document.getElementById('stats-panel');
  const btn   = document.getElementById('stats-toggle-btn');
  panel.classList.toggle('collapsed');
  btn.textContent = panel.classList.contains('collapsed') ? '‹' : '›';
}


function toggleToolbarFilters() {
  const filters = document.getElementById('toolbar-filters');
  const btn     = document.getElementById('toolbar-toggle-btn');
  const isNowCollapsed = filters.classList.toggle('collapsed');
  btn.textContent = isNowCollapsed ? '▼' : '▲';
  btn.title = isNowCollapsed ? 'Afficher les filtres' : 'Masquer les filtres';
}

