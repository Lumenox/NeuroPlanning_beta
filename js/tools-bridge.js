
function openToolBox() {
  window.open(TOOL_BOX_URL, '_blank', 'noopener');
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
