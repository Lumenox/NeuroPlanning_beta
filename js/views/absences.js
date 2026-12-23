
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

