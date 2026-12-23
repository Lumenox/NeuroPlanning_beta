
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


