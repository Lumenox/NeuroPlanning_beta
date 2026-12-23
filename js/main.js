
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




function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.tab-${tab}`).classList.add('active');
  document.getElementById('table-wrap').style.display       = tab === 'planning'    ? 'block' : 'none';
  document.getElementById('abs-wrap').style.display         = tab === 'absences'    ? 'block' : 'none';
  document.getElementById('semainier-wrap').style.display   = tab === 'semainier'   ? 'block' : 'none';
  document.getElementById('secretariat-wrap').style.display = tab === 'secretariat' ? 'block' : 'none';
  document.getElementById('sandbox-wrap').style.display     = tab === 'sandbox'     ? 'flex'  : 'none';
  document.getElementById('toolbar-planning-extras').style.display = (tab === 'planning' || tab === 'semainier') ? 'flex' : 'none';
  document.getElementById('toolbar-absences-extras').style.display = tab === 'absences' ? 'flex' : 'none';
  document.getElementById('abs-legend').style.display      = tab === 'absences' ? 'flex' : 'none';
  document.getElementById('btn-add-absence').style.display = (tab === 'absences' && currentUser?.role === 'admin') ? 'flex' : 'none';

  if (tab === 'sandbox') checkSandboxState();
  if (tab === 'semainier' && document.getElementById('select-semainier-doc-1').options.length === 0) populateSemainierDocs();
  if (tab === 'secretariat' && document.getElementById('select-secr-doc').options.length === 0) populateSecretariatDoc();
  onFilterChange();
}




