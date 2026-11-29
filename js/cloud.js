'use strict';
/* Optional accounts: email sign-in and cross-device sync through Supabase.
   Disabled until js/config.js is filled in; the app then stays device-only. */

const CFG = window.FITPLAN_CONFIG || {};
const cloud = { on: !!(CFG.supabaseUrl && CFG.supabaseAnonKey), client: null, user: null, ready: false, failed: false, msg: '', lastSync: 0, recover: false };
let pushTimer = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Could not load ' + src));
    document.head.appendChild(s);
  });
}

async function initCloud() {
  if (!cloud.on) return;
  try {
    await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js');
    cloud.client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
    cloud.client.auth.onAuthStateChange((event, session) => {
      // Keep this callback synchronous: Supabase calls made inside it can deadlock.
      if (event === 'PASSWORD_RECOVERY') {
        cloud.recover = true; cloud.user = session?.user || null;
        setTimeout(() => { location.hash = '#profile'; render(); }, 0);
      } else if (event === 'SIGNED_OUT') cloud.user = null;
    });
    const { data } = await cloud.client.auth.getSession();
    cloud.user = data.session?.user || null;
    cloud.ready = true;
    if (cloud.user) await syncNow(false);
  } catch {
    cloud.failed = true;
  }
  render();
}

async function fetchRemote() {
  const { data, error } = await cloud.client.from('user_data').select('data').eq('user_id', cloud.user.id).maybeSingle();
  if (error) throw error;
  return data?.data || null;
}

async function pushNow() {
  clearTimeout(pushTimer); pushTimer = null;
  if (!cloud.user || !S.profile) return;
  const { error } = await cloud.client.from('user_data').upsert({ user_id: cloud.user.id, data: S, updated_at: new Date().toISOString() });
  if (error) throw error;
  cloud.lastSync = Date.now(); cloud.msg = '';
}

function schedulePush() {
  if (!cloud.user) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => pushNow().catch(() => { cloud.msg = 'Last change is not synced yet. It will retry on your next change.'; }), 1500);
}

function adopt(remote) {
  S = Object.assign({}, DEFAULTS, remote);
  lastSaved = snapshot();
  storeLocal();
  gameSeen = null; // totals just changed wholesale, so do not announce it as new XP
}

// interactive = right after signing in, when this device and the account may hold different people's data.
async function syncNow(interactive) {
  try {
    if (pushTimer) await pushNow();
    const remote = await fetchRemote();
    const r = remote?.updatedAt || 0, l = S.updatedAt || 0;
    if (!remote) await pushNow();
    else if (!S.profile) adopt(remote);
    else if (interactive && r !== l) {
      if (confirm('This account already has saved data.\n\nOK: load the account data onto this device (replaces what is here).\nCancel: keep this device\'s data and save it to the account instead.')) adopt(remote);
      else await pushNow();
    } else if (r > l) adopt(remote);
    else if (l > r) await pushNow();
    cloud.lastSync = Date.now(); cloud.msg = '';
    return true;
  } catch {
    cloud.msg = 'Could not sync with your account. Check your connection.';
    return false;
  }
}

async function cloudErase() {
  if (!cloud.user) return;
  clearTimeout(pushTimer); pushTimer = null;
  const { error } = await cloud.client.from('user_data').delete().eq('user_id', cloud.user.id);
  if (error) toast('Could not erase the copy in your account. Try again while online.');
}

function accountBody() {
  if (!cloud.on) return '<p class="muted">Accounts are not switched on for this site yet, so your data stays on this device. See the README for the one-time setup.</p>';
  if (cloud.failed) return '<p class="error">Could not connect to the account service. Reload the page to try again. Your data on this device is safe.</p>';
  if (!cloud.ready) return '<p class="muted" role="status">Connecting…</p>';
  if (cloud.recover) return `<form data-form="newpw"><label>Choose a new password<input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
    <p class="error small" id="authMsg" hidden></p><button class="btn primary block">Save new password</button></form>`;
  if (cloud.user) return `<p>Signed in as <b>${esc(cloud.user.email)}</b></p>
    <p class="${cloud.msg ? 'error' : 'muted'} small">${esc(cloud.msg) || (cloud.lastSync ? `Synced at ${new Date(cloud.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Changes save to your account automatically.` : 'Changes save to your account automatically.')}</p>
    <div class="row wrap"><button class="btn" data-action="syncNow">Sync now</button><button class="btn" data-action="signOut">Sign out</button></div>`;
  return `<form data-form="auth"><p class="muted">Sign in to back up your data and use it on any device.</p>
    <label>Email<input name="email" type="email" autocomplete="email" required></label>
    <label>Password<input name="password" type="password" autocomplete="current-password" minlength="8" required></label>
    <p class="error small" id="authMsg" hidden></p>
    <div class="row wrap"><button class="btn primary grow" name="mode" value="signin">Sign in</button><button class="btn grow" name="mode" value="signup">Create account</button></div>
    <button type="button" class="btn sm linkbtn" data-action="forgotPw">Forgot password?</button></form>`;
}

function authMsg(text, ok) {
  const el = $('#authMsg');
  if (!el) return toast(text);
  el.textContent = text; el.hidden = !text; el.classList.toggle('ok', !!ok);
}
function setBusy(form, busy) { form.querySelectorAll('button').forEach(b => { b.disabled = busy; }); }

async function authSubmit(form, mode) {
  const email = form.elements.email.value.trim(), password = form.elements.password.value;
  if (!/^\S+@\S+\.\S+$/.test(email)) return authMsg('Enter a valid email address.');
  if (password.length < 8) return authMsg('Use a password with at least 8 characters.');
  setBusy(form, true); authMsg('');
  try {
    const res = mode === 'signup' ? await cloud.client.auth.signUp({ email, password }) : await cloud.client.auth.signInWithPassword({ email, password });
    if (res.error) throw res.error;
    if (!res.data.session) { setBusy(form, false); return authMsg('Almost there. Open the confirmation link we emailed you, then sign in.', true); }
    cloud.user = res.data.user;
    await syncNow(true);
    toast(mode === 'signup' ? 'Account created' : 'Signed in');
    render();
  } catch (e) {
    setBusy(form, false);
    authMsg(e?.message || 'Something went wrong. Try again.');
  }
}

Object.assign(actions, {
  syncNow: () => { syncNow(false).then(ok => { render(); toast(ok ? 'Synced' : 'Sync failed'); }); return false; },
  signOut: () => {
    (async () => {
      try { await pushNow(); }
      catch { if (!confirm('Your latest changes could not be saved to your account. Sign out anyway and lose them?')) return; }
      await cloud.client.auth.signOut();
      cloud.user = null;
      S = Object.assign({}, DEFAULTS, { workouts: [], weights: [], mealSwaps: {}, foodLog: {}, water: {} });
      lastSaved = snapshot(); storeLocal(); stopRest();
      location.hash = ''; render(); toast('Signed out');
    })();
    return false;
  },
  forgotPw: () => {
    const email = $('[data-form=auth] [name=email]')?.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email || '')) { authMsg('Type your email above first, then tap "Forgot password?".'); return false; }
    cloud.client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })
      .then(({ error }) => authMsg(error ? error.message : 'If that email has an account, a reset link is on its way.', !error));
    return false;
  },
});

view.addEventListener('submit', ev => {
  const form = ev.target;
  if (form.dataset.form === 'auth') authSubmit(form, ev.submitter?.value || 'signin');
  else if (form.dataset.form === 'newpw') {
    setBusy(form, true);
    cloud.client.auth.updateUser({ password: form.elements.password.value }).then(({ error }) => {
      if (error) { setBusy(form, false); return authMsg(error.message); }
      cloud.recover = false; render(); toast('Password updated');
    });
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && cloud.user && !S.active) syncNow(false).then(render);
});

render();
initCloud();
