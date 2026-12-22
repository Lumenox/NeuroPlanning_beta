_supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    showChangePassword();
  }
});

async function doLogin() {
  const input  = document.getElementById('auth-login').value.trim();
  const pass   = document.getElementById('auth-pass').value;
  const errEl  = document.getElementById('auth-error');
  errEl.style.display = 'none';

  let email = input;

  // Si ce n'est pas un email, on passe par la RPC de lookup
  if (!input.includes('@')) {
const { data: foundEmail, error: lookupError } = await _supabase
  .schema('commun')
  .rpc('get_email_from_hospital_id', { h_id: input });

    if (lookupError || !foundEmail) {
      errEl.textContent = 'Identifiant inconnu.';
      errEl.style.display = 'block';
      return;
    }
    email = foundEmail;
  }

  const { data, error } = await _supabase.auth.signInWithPassword({
    email, password: pass
  });

  if (error) {
    errEl.textContent = 'Mot de passe incorrect.';
    errEl.style.display = 'block';
    return;
  }

  await applySession(data.session);
}


async function applySession(session) {
const { data: profile, error } = await _supabase
  .schema('commun')
  .from('profiles')
  .select('*')
  .eq('id', session.user.id)
  .single();

  if (error || !profile) {
    toast('Profil introuvable. Contactez l\'administrateur.', 'error');
    await _supabase.auth.signOut();
    return;
  }

  currentUser = {
    login:       profile.hospital_id,
    email:       profile.email,
    initiales:            profile.initiales,
    role:        profile.role,
    permissions: profile.permissions
  }


if (profile.preferences) {
  window._userPrefs = profile.preferences;
} else {
  window._userPrefs = {};
};

 window.userPermissions = profile.permissions;
  document.getElementById('auth-overlay').style.display = 'none';
  document.getElementById('auth-error').style.display   = 'none';

  if (profile.role === 'admin') {
    document.getElementById('btn-toggle-edit').style.display = 'inline';
    document.body.classList.add('is-admin');
    document.getElementById('tab-btn-secretariat').style.display = 'inline-block';
    document.getElementById('tab-btn-sandbox').style.display = 'inline-block';
  } else {
          // Sécurité : on s'assure que la classe n'est pas là si ce n'est pas un admin
          document.body.classList.remove('is-admin');
          document.getElementById('btn-toggle-edit').style.display = 'none';
          document.getElementById('btn-save-all').style.display = 'none';
          document.getElementById('stats-panel').classList.add('hidden');
     }
	document.getElementById('btn-print').style.display = 'inline';
  const userBadge = document.getElementById('user-id-badge');
  if (userBadge) { userBadge.textContent = profile.hospital_id; userBadge.style.display = 'inline'; }
  window._userPrefs = profile.preferences || {};
  init();
}


async function logout() {
  if (realtimeSub)    _supabase.removeChannel(realtimeSub);
  if (realtimeAbsSub) _supabase.removeChannel(realtimeAbsSub);
  closeDropdown(); closeAbsModal();
  await _supabase.auth.signOut();
  currentUser = null; isEditMode = false; pendingEdits = {}; pendingEditsAbs = {}; allData = []; absencesData = [];
  document.body.classList.remove('is-admin');
  document.getElementById('auth-overlay').style.display = 'flex';
  document.getElementById('auth-login').value = '';
  document.getElementById('auth-pass').value  = '';
  document.getElementById('status-dot').className = '';
  document.getElementById('realtime-badge').classList.remove('active');
  document.getElementById('stats-panel').classList.remove('hidden');
  const userBadge = document.getElementById('user-id-badge');
  if (userBadge) { userBadge.textContent = ''; userBadge.style.display = 'none'; }
  const btn = document.getElementById('btn-toggle-edit');
  btn.textContent = "✏️ Modifier";
  btn.classList.replace('btn-danger', 'btn-ghost');
  btn.style.display = 'none';
}




function showForgotPassword() {
  document.getElementById('auth-overlay').innerHTML = `
    <div class="auth-box">
      <h2>🔑 Réinitialiser le mot de passe</h2>
      <p style="font-size:13px;color:var(--text-muted)">
        Entrez votre identifiant hôpital. Vous recevrez un email pour choisir un nouveau mot de passe.
      </p>
      <input type="text" id="reset-hospital-id" placeholder="Identifiant hôpital (APH)" />
      <div id="reset-error"   style="color:var(--red);font-size:11px;display:none;"></div>
      <div id="reset-success" style="color:var(--green);font-size:12px;display:none;"></div>
      <button class="btn-primary" onclick="sendResetEmail()">Envoyer le lien</button>
      <p style="text-align:center;margin-top:8px;font-size:12px;">
        <a href="#" onclick="location.reload()" 
           style="color:var(--accent);text-decoration:none;">← Retour</a>
      </p>
    </div>`;
}

async function sendResetEmail() {
  const hospitalId = document.getElementById('reset-hospital-id').value.trim();
  const errEl = document.getElementById('reset-error');
  const okEl = document.getElementById('reset-success');
  
  if (!hospitalId) {
    errEl.textContent = 'Veuillez entrer un identifiant.';
    errEl.style.display = 'block';
    return;
  }

const { data: email, error: lookupError } = await _supabase
  .schema('commun')
  .rpc('get_email_from_hospital_id', { h_id: hospitalId });

  if (lookupError || !email) {
    errEl.textContent = 'Identifiant inconnu.';
    errEl.style.display = 'block';
    return;
  }

  const { error } = await _supabase.auth.resetPasswordForEmail(email, {redirectTo: window.location.href.split('#')[0]});
  if (error) {
    errEl.textContent = error.message;
    errEl.style.display = 'block';
  } else {
    okEl.textContent = 'Email envoyé !';
    okEl.style.display = 'block';
  }
}


function showChangePassword() {
  // Petit modal inline
  const modal = document.createElement('div');
  modal.id = 'change-pass-modal';
  modal.style.cssText = `
    position:fixed;inset:0;background:rgba(0,0,0,.5);
    display:flex;align-items:center;justify-content:center;z-index:9999`;
  modal.innerHTML = `
    <div class="auth-box" style="max-width:340px;width:100%">
      <h2>🔑 Changer mon mot de passe</h2>
      <input type="password" id="cp-new"     placeholder="Nouveau mot de passe (8 car. min.)" />
      <input type="password" id="cp-confirm" placeholder="Confirmer" style="margin-top:8px"/>
      <div id="cp-error" style="color:var(--red);font-size:11px;display:none;margin-top:6px;"></div>
      <div style="display:flex;gap:8px;margin-top:12px">
        <button class="btn-primary"  onclick="doChangePassword()">Enregistrer</button>
        <button class="btn-ghost"    onclick="document.getElementById('change-pass-modal').remove()">Annuler</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function doChangePassword() {
  const pass    = document.getElementById('cp-new').value;
  const confirm = document.getElementById('cp-confirm').value;
  const errEl   = document.getElementById('cp-error');

  if (pass.length < 8) {
    errEl.textContent = 'Minimum 8 caractères.'; errEl.style.display = 'block'; return;
  }
  if (pass !== confirm) {
    errEl.textContent = 'Les mots de passe ne correspondent pas.'; errEl.style.display = 'block'; return;
  }

  const { error } = await _supabase.auth.updateUser({ password: pass });
  if (error) {
    errEl.textContent = error.message; errEl.style.display = 'block'; return;
  }

  document.getElementById('change-pass-modal').remove();
  toast('✓ Mot de passe mis à jour');
}

function showPasswordSetup(session) {
  document.getElementById('auth-overlay').innerHTML = `
    <div class="auth-box">
      <h2>🔐 Choisir mon mot de passe</h2>
      <p>Bienvenue ! Définissez votre mot de passe pour accéder au planning.</p>
      <input type="password" id="new-pass"         placeholder="Nouveau mot de passe (8 car. min.)" />
      <input type="password" id="new-pass-confirm" placeholder="Confirmer le mot de passe" />
      <div id="setup-error" style="color:var(--red);font-size:11px;display:none;"></div>
      <button class="btn-primary" onclick="setNewPassword()">Enregistrer</button>
    </div>`;
  document.getElementById('auth-overlay').style.display = 'flex';
  window._pendingSession = session;
}

async function setNewPassword() {
  const pass    = document.getElementById('new-pass').value;
  const confirm = document.getElementById('new-pass-confirm').value;
  const errEl   = document.getElementById('setup-error');
  if (pass.length < 8) { errEl.textContent = 'Minimum 8 caractères.'; errEl.style.display = 'block'; return; }
  if (pass !== confirm) { errEl.textContent = 'Les mots de passe ne correspondent pas.'; errEl.style.display = 'block'; return; }
  const { error } = await _supabase.auth.updateUser({ password: pass });
  if (error) { errEl.textContent = error.message; errEl.style.display = 'block'; return; }
  window.history.replaceState({}, document.title, window.location.pathname);
  toast('Mot de passe enregistré ✓');
  await applySession(window._pendingSession);
}


document.getElementById('auth-pass').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });



// Restaure la session si l'utilisateur est déjà connecté
// et gère le lien d'invitation reçu par email
window.addEventListener('load', async () => {
  const hash = window.location.hash;

  // L'utilisateur arrive depuis un lien d'invitation
  if (hash.includes('type=invite') || hash.includes('type=recovery')) {
    const { data: { session } } = await _supabase.auth.getSession();
    if (session) { showPasswordSetup(session); return; }
  }

  // Session déjà active (page rechargée)
  const { data: { session } } = await _supabase.auth.getSession();
  if (session) await applySession(session);
});
