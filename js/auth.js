/* =========================================================
   JobMatch AI — auth.js
   Sign up, sign in, forgot password and the page guard.
   Accounts are stored in this browser (localStorage).
   Passwords and security answers are never stored as plain
   text: they are hashed with PBKDF2-SHA256 + a random salt.
   ========================================================= */
window.JM = window.JM || {};

JM.Auth = (function () {
  var UKEY = 'jm_users', SKEY = 'jm_session', LKEY = 'jm_lock';
  var DAY = 864e5;

  function get(store, k, d) { try { var v = store.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function put(store, k, v) { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function del(store, k) { try { store.removeItem(k); } catch (e) {} }
  var users = function () { return get(localStorage, UKEY, {}); };
  var saveUsers = function (u) { if (!put(localStorage, UKEY, u)) throw new Error('This browser is blocking storage, so accounts cannot be saved.'); };
  var clean = function (e) { return String(e || '').trim().toLowerCase(); };

  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function salt() { var a = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); return hex(a); }

  /* PBKDF2 with 100,000 rounds when the browser supports it */
  async function hash(text, s) {
    if (window.crypto && crypto.subtle) {
      var enc = new TextEncoder();
      var key = await crypto.subtle.importKey('raw', enc.encode(text), 'PBKDF2', false, ['deriveBits']);
      var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(s), iterations: 100000, hash: 'SHA-256' }, key, 256);
      return 'p2$' + hex(bits);
    }
    var h = 5381, str = s + '|' + text;
    for (var r = 0; r < 5000; r++) for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return 'dj$' + (h >>> 0).toString(16);
  }

  /* Too many wrong passwords -> wait 30 seconds */
  function lockLeft() { var l = get(localStorage, LKEY, { n: 0, until: 0 }); return Math.max(0, Math.ceil((l.until - Date.now()) / 1000)); }
  function fail() { var l = get(localStorage, LKEY, { n: 0, until: 0 }); l.n++; if (l.n >= 5) { l.until = Date.now() + 30000; l.n = 0; } put(localStorage, LKEY, l); }
  function okLogin() { del(localStorage, LKEY); }

  function startSession(u, remember) {
    var s = { email: u.email, name: u.name, role: u.role, exp: Date.now() + (remember ? 30 * DAY : DAY) };
    del(localStorage, SKEY); del(sessionStorage, SKEY);
    put(remember ? localStorage : sessionStorage, SKEY, s);
    return s;
  }

  return {
    strength: function (pw) {
      var s = 0;
      if (pw.length >= 8) s++;
      if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
      if (/\d/.test(pw)) s++;
      if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
      return { score: s, label: ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][s] };
    },

    signUp: async function (d) {
      var email = clean(d.email), all = users();
      if (!d.name || d.name.trim().length < 2) throw new Error('Please write your full name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
      if (all[email]) throw new Error('An account with this email already exists. Sign in instead.');
      if (String(d.password).length < 8) throw new Error('Password must be at least 8 characters.');
      if (d.password !== d.confirm) throw new Error('The two passwords do not match.');
      if (!d.question || String(d.answer || '').trim().length < 2) throw new Error('Choose a security question and write its answer. You need it if you forget your password.');
      var s = salt();
      var u = { email: email, name: d.name.trim(), role: d.role === 'employer' ? 'employer' : 'seeker', salt: s,
        pass: await hash(d.password, s), question: d.question, answer: await hash(clean(d.answer), s), created: Date.now() };
      all[email] = u; saveUsers(all);
      return startSession(u, true);
    },

    signIn: async function (email, password, remember) {
      var wait = lockLeft();
      if (wait) throw new Error('Too many wrong tries. Please wait ' + wait + ' seconds.');
      var u = users()[clean(email)];
      if (!u || (await hash(password, u.salt)) !== u.pass) { fail(); throw new Error('Email or password is wrong.'); }
      okLogin();
      return startSession(u, remember);
    },

    question: function (email) { var u = users()[clean(email)]; return u ? u.question : null; },

    resetPassword: async function (email, answer, pw, confirm) {
      var wait = lockLeft();
      if (wait) throw new Error('Too many wrong tries. Please wait ' + wait + ' seconds.');
      var all = users(), u = all[clean(email)];
      if (!u) throw new Error('No account found with this email.');
      if ((await hash(clean(answer), u.salt)) !== u.answer) { fail(); throw new Error('That answer is not correct.'); }
      if (String(pw).length < 8) throw new Error('New password must be at least 8 characters.');
      if (pw !== confirm) throw new Error('The two passwords do not match.');
      u.pass = await hash(pw, u.salt); all[u.email] = u; saveUsers(all); okLogin();
      return true;
    },

    session: function () {
      var s = get(sessionStorage, SKEY, null) || get(localStorage, SKEY, null);
      if (!s || !s.exp || s.exp < Date.now() || !users()[s.email]) return null;
      return s;
    },

    signOut: function () { del(localStorage, SKEY); del(sessionStorage, SKEY); },

    /* Put on every protected page: no session -> go to the sign-in page */
    guard: function () {
      if (this.session()) { document.documentElement.classList.add('authed'); return true; }
      var next = location.hash ? '?next=' + encodeURIComponent(location.hash.slice(1)) : '';
      location.replace('auth.html' + next);
      return false;
    }
  };
})();
