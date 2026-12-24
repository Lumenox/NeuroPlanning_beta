
	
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
  document.getElementById('secr-sim-thumb').style.transform = simOn ? 'translateX(16px)' : '';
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
