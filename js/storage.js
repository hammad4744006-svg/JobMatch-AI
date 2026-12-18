/* =========================================================
   JobMatch AI — storage.js
   Saves data in the browser (localStorage).
   When the app runs online inside Claude, posted jobs are
   kept in a shared database instead, so everyone sees them.
   ========================================================= */
window.JM = window.JM || {};

JM.Store = (function () {
  function get(key, def) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch (e) { return def; }
  }
  function set(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }

  var db = null;              // online shared database (null on a PC)
  var listeners = [];
  var postedJobs = get('jm_jobs', []);

  function emit() { listeners.forEach(function (fn) { fn(postedJobs); }); }

  return {
    get: get,
    set: set,
    mode: function () { return db ? 'online' : 'local'; },
    onJobs: function (fn) { listeners.push(fn); },
    jobs: function () { return postedJobs; },

    /* Try to connect to the online database (only works inside Claude) */
    connect: async function () {
      if (!window.claude || !claude.use) return false;
      try {
        db = await claude.use('db');
        if (!db) return false;
        db.collection('jobs').onSnapshot(function (snap) {
          postedJobs = snap.docs.map(function (d) { var x = Object.assign({}, d.data()); x.id = d.id; return x; });
          emit();
        }, function () {});
        return true;
      } catch (e) { db = null; return false; }
    },

    addJob: async function (job) {
      if (db) { await db.doc('jobs/' + job.id).set(job); return; }
      postedJobs = [job].concat(postedJobs.filter(function (j) { return j.id !== job.id; }));
      if (!set('jm_jobs', postedJobs)) throw new Error('Browser storage is blocked.');
      emit();
    },

    removeJob: async function (id) {
      if (db) { await db.doc('jobs/' + id).delete(); return; }
      postedJobs = postedJobs.filter(function (j) { return j.id !== id; });
      set('jm_jobs', postedJobs);
      emit();
    },

    /* Saved jobs, applications and last CV result: always this browser only */
    saved: function () { return get('jm_saved', []); },
    toggleSaved: function (id) {
      var s = get('jm_saved', []);
      var i = s.indexOf(id);
      if (i >= 0) s.splice(i, 1); else s.unshift(id);
      set('jm_saved', s);
      return i < 0;
    },
    apps: function () { return get('jm_apps', []); },
    addApp: function (a) { var list = get('jm_apps', []); list.unshift(a); set('jm_apps', list); },
    updateApp: function (id, patch) {
      var list = get('jm_apps', []).map(function (a) { return a.id === id ? Object.assign({}, a, patch) : a; });
      set('jm_apps', list);
    },
    removeApp: function (id) { set('jm_apps', get('jm_apps', []).filter(function (a) { return a.id !== id; })); }
  };
})();
