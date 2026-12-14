/* ENGINOVA authentication client.
   Talks to Supabase Auth using ONLY the public URL + anon key, delivered by
   /api/config from server environment variables. The service-role key is never
   used here. When the project is not configured yet the site keeps working:
   data stays on the device and the account page says so honestly. */
'use strict';
(function () {
  function validEmail(email) {
    var e = String(email || '').trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  }
  function passwordIssue(pw) {
    var p = String(pw || '');
    if (p.length < 8) return 'Use at least 8 characters.';
    if (p.length > 72) return 'Passwords longer than 72 characters are not accepted.';
    if (/^\s+$/.test(p)) return 'Use letters or numbers, not only spaces.';
    return null;
  }
  function friendlyError(message) {
    var m = String(message || '').toLowerCase();
    if (m.indexOf('invalid login credentials') !== -1) return 'Email or password is wrong.';
    if (m.indexOf('user already registered') !== -1 || m.indexOf('already been registered') !== -1) return 'An account with this email already exists. Sign in instead.';
    if (m.indexOf('email not confirmed') !== -1) return 'Confirm your email first: open the verification link we sent you.';
    if (m.indexOf('password should be at least') !== -1) return 'Use at least 8 characters.';
    if (m.indexOf('rate limit') !== -1) return 'Too many attempts. Wait a few minutes and try again.';
    if (m.indexOf('fetch failed') !== -1 || m.indexOf('networkerror') !== -1) return 'Network problem. Check your connection and try again.';
    return message || 'Something went wrong. Try again.';
  }

  var listeners = [];
  var state = { configured: false, client: null, user: null, profile: null, error: null };
  var AUTH = {
    state: state,
    validEmail: validEmail,
    passwordIssue: passwordIssue,
    friendlyError: friendlyError,
    user: function () { return state.user; },
    signedIn: function () { return !!state.user; },
    onChange: function (cb) { listeners.push(cb); if (state.client) cb(); },
    emit: function () { listeners.forEach(function (cb) { try { cb(); } catch (e) {} }); },

    /* Loads /api/config, then the Supabase client when configured. */
    init: function (done) {
      done = done || function () {};
      if (state.client) { done(); return; }
      fetch('/api/config').then(function (r) { return r.json(); }).then(function (cfg) {
        if (!cfg || !cfg.configured) { done(); return; }
        state.configured = true;
        var s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
        s.onload = function () {
          try {
            state.client = window.supabase.createClient(cfg.url, cfg.anonKey, {
              auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
            });
          } catch (e) { state.error = e.message; done(); return; }
          state.client.auth.onAuthStateChange(function () { AUTH.refresh(done); });
          AUTH.refresh(done);
        };
        s.onerror = function () { state.error = 'Could not load the sign-in library.'; done(); };
        document.head.appendChild(s);
      }).catch(function () { done(); });
    },

    refresh: function (done) {
      var c = state.client; if (!c) { done && done(); return; }
      c.auth.getSession().then(function (r) {
        state.user = (r.data && r.data.session && r.data.session.user) || null;
        if (!state.user) { state.profile = null; AUTH.emit(); done && done(); return; }
        return c.from('profiles').select('*').eq('id', state.user.id).maybeSingle().then(function (pr) {
          state.profile = (pr && pr.data) || null;
          AUTH.emit(); done && done();
        });
      }).catch(function () { AUTH.emit(); done && done(); });
    },

    signUp: function (email, password, displayName, role) {
      var c = state.client;
      if (!c) return Promise.reject(new Error('Accounts are not connected yet.'));
      return c.auth.signUp({
        email: String(email).trim(), password: password,
        options: { data: { display_name: String(displayName || '').trim(), role: role || 'customer' },
                   emailRedirectTo: window.location.origin + '/account.html' }
      }).then(function (r) {
        if (r.error) throw new Error(r.error.message);
        if (!r.data.session) return { verifyEmail: true };
        return AUTH.refresh().then(function () { return { signedIn: true }; });
      });
    },
    signIn: function (email, password) {
      var c = state.client;
      if (!c) return Promise.reject(new Error('Accounts are not connected yet.'));
      return c.auth.signInWithPassword({ email: String(email).trim(), password: password }).then(function (r) {
        if (r.error) throw new Error(r.error.message);
        return AUTH.refresh().then(function () { return { signedIn: true }; });
      });
    },
    signOut: function () {
      var c = state.client;
      if (!c) return Promise.resolve();
      return c.auth.signOut().then(function () { return AUTH.refresh(); });
    },
    requestPasswordReset: function (email) {
      var c = state.client;
      if (!c) return Promise.reject(new Error('Accounts are not connected yet.'));
      return c.auth.resetPasswordForEmail(String(email).trim(), { redirectTo: window.location.origin + '/account.html' })
        .then(function (r) { if (r.error) throw new Error(r.error.message); return { sent: true }; });
    },
    updatePassword: function (newPassword) {
      var c = state.client;
      if (!c) return Promise.reject(new Error('Accounts are not connected yet.'));
      return c.auth.updateUser({ password: newPassword }).then(function (r) {
        if (r.error) throw new Error(r.error.message); return { updated: true };
      });
    },
    resendVerification: function (email) {
      var c = state.client;
      if (!c) return Promise.reject(new Error('Accounts are not connected yet.'));
      return c.auth.resend({ type: 'signup', email: String(email).trim() }).then(function (r) {
        if (r.error) throw new Error(r.error.message); return { sent: true };
      });
    },
    saveProfile: function (patch) {
      var c = state.client;
      if (!c || !state.user) return Promise.reject(new Error('Sign in first.'));
      return c.from('profiles').update(patch).eq('id', state.user.id).then(function (r) {
        if (r.error) throw new Error(r.error.message);
        return AUTH.refresh().then(function () { return { saved: true }; });
      });
    }
  };

  var HELPERS = { validEmail: validEmail, passwordIssue: passwordIssue, friendlyError: friendlyError };
  if (typeof module !== 'undefined' && module.exports) module.exports = HELPERS;
  else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { auth: AUTH });
  return HELPERS;
})();

