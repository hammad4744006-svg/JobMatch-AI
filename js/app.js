/* =========================================================
   JobMatch AI — app.js
   All screens: home, find jobs, browse, saved, applications,
   employer dashboard, job details modal and apply form.
   ========================================================= */
(function () {
  'use strict';
  var Store = JM.Store;

  /* ---------- helpers ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = function (p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  var initials = function (s) { return String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); };
  var hue = function (s) { var h = 0; String(s).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 360; }); return h; };
  var ago = function (t) {
    if (!t) return '';
    var d = (Date.now() - t) / 1000;
    if (d < 3600) return Math.max(1, Math.round(d / 60)) + 'm ago';
    if (d < 86400) return Math.round(d / 3600) + 'h ago';
    return Math.round(d / 86400) + 'd ago';
  };
  var fmtDate = function (t) { return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
  var ringColor = function (s) { return s >= 75 ? 'var(--ok)' : s >= 50 ? 'var(--pri)' : 'var(--acc)'; };
  var ring = function (s, cls) { return '<span class="ring ' + (cls || '') + '" style="--p:' + s + ';--c:' + ringColor(s) + '"><b>' + s + '<small>%</small></b></span>'; };
  var chips = function (a, cls, max) {
    a = a || []; var extra = max && a.length > max ? a.length - max : 0;
    return a.slice(0, max || a.length).map(function (s) { return '<span class="chip ' + (cls || '') + '">' + esc(s) + '</span>'; }).join('') + (extra ? '<span class="chip more">+' + extra + '</span>' : '');
  };
  var ICON = {
    save: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z" fill="currentColor" fill-opacity="var(--fill,0)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.5" fill="currentColor"/></svg>',
    brief: '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="3" y="7" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 7V4h6v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    cash: '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="2" y="6" width="20" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  };

  /* ---------- signed-in user ---------- */
  var ME = JM.Auth.session() || {};
  (function () {
    var ini = initials(ME.name || 'U'), h = hue(ME.email || 'u');
    ['#userAv', '#umAv'].forEach(function (s) { $(s).textContent = ini; $(s).style.setProperty('--h', h); });
    $('#userName').textContent = (ME.name || '').split(' ')[0];
    $('#umName').textContent = ME.name || ''; $('#umEmail').textContent = ME.email || '';
    $('#umRole').textContent = ME.role === 'employer' ? 'Employer account' : 'Job seeker account';
    var btn = $('#userBtn'), menu = $('#userMenu');
    btn.addEventListener('click', function (e) { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', !menu.hidden); });
    document.addEventListener('click', function (e) { if (!menu.hidden && !e.target.closest('#user')) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
    $('#signOut').addEventListener('click', function () { JM.Auth.signOut(); location.replace('auth.html'); });
  })();

  /* ---------- state ---------- */
  var S = { profile: null, mm: {}, strength: null, usedAI: false, cv: '', time: 0, sample: null, tags: [] };
  var last = Store.get('jm_last', null);
  if (last && last.profile) { S.profile = last.profile; S.mm = last.mm || {}; S.strength = last.strength; S.usedAI = last.usedAI; S.time = last.time; }

  var allJobs = function () { return Store.jobs().concat(JM.SAMPLE); };
  var jobById = function (id) { return allJobs().find(function (j) { return j.id === id; }); };
  var matchFor = function (j) {
    if (!S.profile || !j) return null;
    if (!S.mm[j.id]) S.mm[j.id] = JM.localMatch(S.profile, [j])[0];
    return S.mm[j.id];
  };
  var appliedTo = function (id) { return Store.apps().some(function (a) { return a.jobId === id; }); };

  /* ---------- toast ---------- */
  function toast(msg, kind) {
    var t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 2600);
    setTimeout(function () { t.remove(); }, 3100);
  }

  /* ---------- job card ---------- */
  function jobCard(j, opt) {
    opt = opt || {};
    var m = opt.noMatch ? null : matchFor(j);
    var saved = Store.saved().indexOf(j.id) >= 0;
    var applied = appliedTo(j.id);
    return '<article class="job' + (m ? ' has-ring' : '') + '">' +
      (m ? ring(m.score) : '<span class="logo-badge" style="--h:' + hue(j.company) + '">' + esc(initials(j.company)) + '</span>') +
      '<div class="job-main">' +
        '<div class="job-top"><h3><button class="linkish" data-act="open" data-id="' + esc(j.id) + '">' + esc(j.title) + '</button>' + (j.sample ? '<span class="tag">sample</span>' : '<span class="tag new">new</span>') + '</h3>' +
        '<button class="save' + (saved ? ' on' : '') + '" data-act="save" data-id="' + esc(j.id) + '" aria-label="' + (saved ? 'Remove from saved' : 'Save job') + '" aria-pressed="' + saved + '">' + ICON.save + '</button></div>' +
        '<div class="company">' + esc(j.company) + '</div>' +
        '<div class="meta"><span>' + ICON.pin + esc(j.city) + '</span><span>' + ICON.brief + esc(j.type) + '</span><span>' + ICON.clock + (j.exp ? esc(j.exp) + '+ yrs' : 'Freshers') + '</span>' + (j.salary ? '<span>' + ICON.cash + esc(j.salary) + '</span>' : '') + '</div>' +
        (m ? '<p class="why">' + esc(m.reason) + '</p><div class="chips">' + chips(m.matched, 'ok', 6) + chips(m.missing, 'miss', 4) + '</div>'
           : '<div class="chips">' + chips(j.skills, '', 6) + '</div>') +
        '<div class="job-foot"><span class="small">' + esc(ago(j.posted)) + (j.seats > 1 ? ' · ' + esc(j.seats) + ' openings' : '') + '</span>' +
        (opt.extra || '') +
        '<div class="row"><button class="btn sm" data-act="open" data-id="' + esc(j.id) + '">Details</button>' +
        (applied ? '<span class="badge ok">Applied ✓</span>' : '<button class="btn sm pri" data-act="apply" data-id="' + esc(j.id) + '">Apply</button>') + '</div></div>' +
      '</div></article>';
  }
  var emptyBox = function (title, text, link) {
    return '<div class="empty-state small-es"><h3 class="h3">' + esc(title) + '</h3><p>' + text + '</p>' + (link || '') + '</div>';
  };

  /* ---------- select options ---------- */
  function fillSelect(el, label, values) {
    var cur = el.value;
    el.innerHTML = '<option value="">' + esc(label) + '</option>' + values.map(function (v) { return '<option' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('');
  }
  function refreshSelects() {
    var jobs = allJobs();
    var uniq = function (k) { return Array.from(new Set(jobs.map(function (j) { return j[k]; }).filter(Boolean))).sort(); };
    fillSelect($('#rcity'), 'All cities', uniq('city'));
    fillSelect($('#rtype'), 'All types', uniq('type'));
    fillSelect($('#jcity'), 'All cities', uniq('city'));
    fillSelect($('#jtype'), 'All types', uniq('type'));
    fillSelect($('#jcat'), 'All categories', JM.CATS);
  }

  /* ---------- router ---------- */
  var VIEWS = ['home', 'find', 'scan', 'jobs', 'saved', 'apps', 'employer'];
  function show(v) {
    if (VIEWS.indexOf(v) < 0) v = 'home';
    if (v !== 'scan' && JM.Scanner) JM.Scanner.hide();
    $$('.view').forEach(function (s) { s.hidden = s.id !== 'v-' + v; });
    $$('#nav a').forEach(function (a) { a.classList.toggle('active', a.dataset.v === v); });
    RENDER[v]();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', function () { show(location.hash.slice(1)); });
  function rerender() { var v = location.hash.slice(1) || 'home'; if (RENDER[v]) RENDER[v](); counts(); }
  function counts() { $('#n-saved').textContent = Store.saved().length; $('#n-apps').textContent = Store.apps().length; }

  /* ---------- HOME ---------- */
  function renderHome() {
    var jobs = allJobs();
    var companies = new Set(jobs.map(function (j) { return j.company; })).size;
    var cities = new Set(jobs.map(function (j) { return j.city; })).size;
    var stats = [[jobs.length, 'open jobs'], [companies, 'companies'], [cities, 'cities'], [Object.keys(JM.SKILLS).length, 'skills tracked']];
    $('#stats').innerHTML = stats.map(function (s) { return '<div><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('');
    $('#cats').innerHTML = JM.CATS.map(function (c) {
      var n = jobs.filter(function (j) { return j.cat === c; }).length;
      return '<a class="cat" href="#jobs" data-cat="' + esc(c) + '" style="--h:' + hue(c) + '"><b>' + esc(c) + '</b><span>' + n + ' job' + (n === 1 ? '' : 's') + '</span></a>';
    }).join('');
    var latest = jobs.slice().sort(function (a, b) { return (b.posted || 0) - (a.posted || 0); }).slice(0, 6);
    $('#latest').innerHTML = latest.map(function (j) { return jobCard(j); }).join('');
  }

  /* ---------- FIND JOBS ---------- */
  var st = $('#st');
  function status(t, err) { st.textContent = t; st.className = 'status' + (err ? ' err' : ''); }
  async function loadFile(f) {
    $('#fname').textContent = f.name;
    status('Reading ' + f.name + '…');
    try {
      var text = await JM.readCV(f);
      $('#cv').value = text; S.cv = text;
      status('CV loaded (' + text.split(/\s+/).length + ' words). Click "Find my jobs".');
      $('#drop').classList.add('done');
    } catch (e) { status(e.message || 'Could not read this file.', true); }
  }
  $('#file').addEventListener('change', function (e) { if (e.target.files[0]) loadFile(e.target.files[0]); });
  var drop = $('#drop');
  ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]); });
  $('#demo').addEventListener('click', function () {
    $('#cv').value = JM.SAMPLE_CV; $('#pasteBox').open = true;
    $('#fname').textContent = 'Sample CV loaded (made-up person)'; $('#drop').classList.add('done');
    status('Sample CV loaded. Click "Find my jobs".');
  });

  function aiPrompt(cv, jobs) {
    var list = jobs.map(function (j) { return { id: j.id, title: j.title, minExperience: j.exp, skills: j.skills, description: (j.desc || '').slice(0, 250) }; });
    return 'You are the matching engine of a job recommendation app. Read the CV and the job list.\n' +
      '1) Extract a profile from the CV.\n2) Score EVERY job 0-100 for how well this candidate fits (skills overlap, related skills, experience, education, career direction). Be realistic: unrelated jobs score under 25.\n' +
      'For each job list which of its required skills the candidate has (matched) and lacks (missing), using the job\'s own skill names, plus a one-sentence reason in simple English.\n' +
      'Return ONLY JSON: {"profile":{"name":"","title":"best-fit job title","summary":"2 sentences","skills":[""],"experienceYears":0,"education":""},"matches":[{"id":"","score":0,"matched":[""],"missing":[""],"reason":""}]}\n\n' +
      'CV:\n"""' + cv.slice(0, 12000) + '"""\n\nJOBS:\n' + JSON.stringify(list);
  }

  $('#go').addEventListener('click', async function () {
    var cv = $('#cv').value.trim();
    if (cv.length < 40) { status('Please upload or paste your CV first.', true); return; }
    var btn = $('#go'); btn.disabled = true; $('#prog').hidden = false;
    var jobs = allJobs();
    var base = JM.localProfile(cv);
    var mm = {};
    JM.localMatch(base, jobs).forEach(function (m) { mm[m.id] = m; });
    var profile = base, usedAI = false;
    if (S.sample && $('#useAI').checked) {
      status('AI is reading your CV and scoring ' + jobs.length + ' jobs…');
      try {
        var r = await S.sample.json(aiPrompt(cv, jobs), { modelTier: 'default' });
        if (r && r.profile && Array.isArray(r.matches)) {
          profile = Object.assign({}, base, r.profile, { skills: Array.isArray(r.profile.skills) && r.profile.skills.length ? r.profile.skills : base.skills, email: base.email, phone: base.phone });
          r.matches.forEach(function (a) {
            var id = String(a.id);
            if (!mm[id]) return;
            var sc = Math.max(0, Math.min(100, Math.round(+a.score || 0)));
            mm[id] = Object.assign({}, mm[id], { score: sc, matched: a.matched || [], missing: a.missing || [], reason: a.reason || mm[id].reason });
          });
          usedAI = true;
        }
      } catch (e) { status(e && e.code === 'rate_limited' ? 'AI is busy, used keyword matching instead.' : 'AI not available, used keyword matching instead.', true); }
    } else {
      await new Promise(function (r) { setTimeout(r, 700); });
    }
    S.profile = profile; S.mm = mm; S.usedAI = usedAI; S.time = Date.now();
    S.strength = JM.cvScore(cv, profile);
    Store.set('jm_last', { profile: S.profile, mm: S.mm, strength: S.strength, usedAI: S.usedAI, time: S.time });
    btn.disabled = false; $('#prog').hidden = true;
    if (usedAI || !S.sample || !$('#useAI').checked) status('Done. ' + jobs.length + ' jobs ranked by ' + (usedAI ? 'AI.' : 'keyword matching.'));
    renderFind();
    toast('Your job matches are ready', 'ok');
    $('#resultBody').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function renderFind() {
    $('#useAI').closest('.switch').hidden = !S.sample;
    if (!S.profile) { $('#emptyFind').hidden = false; $('#resultBody').hidden = true; return; }
    $('#emptyFind').hidden = true; $('#resultBody').hidden = false;
    var p = S.profile, sg = S.strength || { score: 0, tips: [] };
    $('#prof').innerHTML =
      '<div class="prof-head"><span class="av big" style="--h:' + hue(p.name || 'you') + '">' + esc(initials(p.name || 'You')) + '</span><div>' +
      '<h2 class="h3">' + esc(p.name || 'Your profile') + '</h2>' + (p.title ? '<div class="small">Best fit: <b>' + esc(p.title) + '</b></div>' : '') + '</div></div>' +
      (p.summary ? '<p class="summary">' + esc(p.summary) + '</p>' : '') +
      '<dl class="facts"><div><dt>Experience</dt><dd>' + esc(p.experienceYears || 0) + ' yr</dd></div><div><dt>Skills</dt><dd>' + (p.skills || []).length + '</dd></div><div><dt>Ranked by</dt><dd>' + (S.usedAI ? 'AI' : 'Keywords') + '</dd></div></dl>' +
      (p.education ? '<div class="small edu">🎓 ' + esc(p.education) + '</div>' : '') +
      '<div class="chips">' + (chips(p.skills) || '<span class="small">No known skills found.</span>') + '</div>';
    $('#strength').innerHTML = '<h3 class="h4">CV strength</h3><div class="strength-in">' + ring(sg.score, 'lg') +
      '<div><b>' + (sg.score >= 80 ? 'Excellent' : sg.score >= 60 ? 'Good' : sg.score >= 40 ? 'Needs work' : 'Weak') + '</b>' +
      '<ul class="tips">' + (sg.tips.length ? sg.tips.slice(0, 4).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') : '<li>Your CV covers all the basics. Nice work!</li>') + '</ul></div></div>';
    var gap = JM.skillGap(Object.keys(S.mm).map(function (k) { return S.mm[k]; }), 6);
    $('#gap').innerHTML = '<div class="sec-head"><h3 class="h4">Skills to learn next</h3><span class="small">Most requested skills you are missing in your top 6 jobs</span></div>' +
      (gap.length ? '<div class="gap-list">' + gap.map(function (g) {
        var q = encodeURIComponent(g.skill);
        return '<div class="gap-row"><b>' + esc(g.skill) + '</b><div class="bar"><i style="width:' + Math.round(g.count / g.of * 100) + '%"></i></div><span class="small">' + g.count + ' of ' + g.of + ' jobs</span>' +
          '<span class="learn"><a href="https://www.youtube.com/results?search_query=learn+' + q + '" target="_blank" rel="noopener">YouTube</a><a href="https://www.coursera.org/search?query=' + q + '" target="_blank" rel="noopener">Coursera</a></span></div>';
      }).join('') + '</div>' : '<p class="small">You already have every skill your top jobs ask for.</p>');
    renderResults();
  }
  function renderResults() {
    var q = $('#rq').value.toLowerCase().trim(), city = $('#rcity').value, type = $('#rtype').value, min = +$('#rmin').value, sort = $('#rsort').value;
    var rows = allJobs().map(function (j) { return { j: j, m: matchFor(j) }; }).filter(function (x) {
      return x.m.score >= min && (!city || x.j.city === city) && (!type || x.j.type === type) &&
        (!q || [x.j.title, x.j.company, x.j.city].concat(x.j.skills || []).join(' ').toLowerCase().indexOf(q) >= 0);
    });
    rows.sort(sort === 'new' ? function (a, b) { return (b.j.posted || 0) - (a.j.posted || 0); } :
      sort === 'exp' ? function (a, b) { return (a.j.exp || 0) - (b.j.exp || 0) || b.m.score - a.m.score; } :
      function (a, b) { return b.m.score - a.m.score; });
    $('#rtitle').textContent = 'Recommended jobs (' + rows.length + ')';
    $('#rlist').innerHTML = rows.length ? rows.map(function (x) { return jobCard(x.j); }).join('') : emptyBox('No jobs match these filters', 'Try a lower match score or another city.');
  }
  ['#rq', '#rcity', '#rtype', '#rmin', '#rsort'].forEach(function (s) { $(s).addEventListener('input', renderResults); });

  /* ---------- BROWSE ---------- */
  function renderJobs() {
    var q = $('#jq').value.toLowerCase().trim(), cat = $('#jcat').value, city = $('#jcity').value, type = $('#jtype').value;
    var rows = allJobs().filter(function (j) {
      return (!cat || j.cat === cat) && (!city || j.city === city) && (!type || j.type === type) &&
        (!q || [j.title, j.company, j.city].concat(j.skills || []).join(' ').toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) {
      var ma = matchFor(a), mb = matchFor(b);
      return ma && mb ? mb.score - ma.score : (b.posted || 0) - (a.posted || 0);
    });
    $('#jtitle').textContent = (cat || 'All') + ' jobs (' + rows.length + ')';
    $('#jlist').innerHTML = rows.length ? rows.map(function (j) { return jobCard(j); }).join('') : emptyBox('No jobs found', 'Try another search or category.');
  }
  ['#jq', '#jcat', '#jcity', '#jtype'].forEach(function (s) { $(s).addEventListener('input', renderJobs); });

  /* ---------- SAVED ---------- */
  function renderSaved() {
    var rows = Store.saved().map(jobById).filter(Boolean);
    $('#slist').innerHTML = rows.length ? rows.map(function (j) { return jobCard(j); }).join('') :
      emptyBox('No saved jobs yet', 'Tap the bookmark on any job to keep it here.', '<a class="btn pri" href="#jobs">Browse jobs</a>');
  }

  /* ---------- APPLICATIONS ---------- */
  var STAGES = ['Submitted', 'Shortlisted', 'Interview', 'Hired', 'Rejected'];
  function renderApps() {
    var apps = Store.apps();
    $('#pipe').innerHTML = STAGES.map(function (s) {
      var n = apps.filter(function (a) { return a.status === s; }).length;
      return '<div class="stage st-' + s.toLowerCase() + '"><b>' + n + '</b><span>' + s + '</span></div>';
    }).join('');
    $('#alist').innerHTML = apps.length ? apps.map(function (a) {
      var j = jobById(a.jobId) || { title: a.jobTitle, company: a.company, city: '', type: '' };
      return '<article class="app-row"><span class="logo-badge" style="--h:' + hue(j.company) + '">' + esc(initials(j.company)) + '</span>' +
        '<div class="grow"><h3 class="h4">' + esc(j.title) + '</h3><div class="small">' + esc(j.company) + ' · applied ' + esc(fmtDate(a.date)) + (a.score != null ? ' · ' + a.score + '% match' : '') + '</div></div>' +
        '<span class="badge st-' + esc(a.status.toLowerCase()) + '">' + esc(a.status) + '</span>' +
        '<button class="btn sm" data-act="withdraw" data-id="' + esc(a.id) + '">Withdraw</button></article>';
    }).join('') : emptyBox('No applications yet', 'Find a job that fits you and click Apply.', '<a class="btn pri" href="#find">Find jobs</a>');
  }

  /* ---------- EMPLOYER ---------- */
  $('#pcat').innerHTML = JM.CATS.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
  function renderTags() {
    $$('#tagbox .chip').forEach(function (c) { c.remove(); });
    var inp = $('#taginp');
    S.tags.forEach(function (t, i) {
      var c = document.createElement('span');
      c.className = 'chip x'; c.textContent = t;
      var b = document.createElement('button'); b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', 'Remove ' + t);
      b.addEventListener('click', function () { S.tags.splice(i, 1); renderTags(); });
      c.appendChild(b); inp.parentNode.insertBefore(c, inp);
    });
    var v = inp.value.trim().toLowerCase();
    var sug = Object.keys(JM.SKILLS).filter(function (k) { return S.tags.indexOf(k) < 0 && (!v || k.toLowerCase().indexOf(v) >= 0); }).slice(0, v ? 8 : 10);
    $('#sugg').innerHTML = '<span class="small">Suggestions:</span> ' + sug.map(function (k) { return '<button type="button" class="chip add" data-tag="' + esc(k) + '">+ ' + esc(k) + '</button>'; }).join('');
  }
  function addTag(t) { t = t.trim().replace(/,$/, ''); if (t && S.tags.indexOf(t) < 0 && S.tags.length < 15) S.tags.push(t); $('#taginp').value = ''; renderTags(); }
  $('#taginp').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(this.value); }
    else if (e.key === 'Backspace' && !this.value && S.tags.length) { S.tags.pop(); renderTags(); }
  });
  $('#taginp').addEventListener('input', renderTags);
  $('#tagbox').addEventListener('click', function () { $('#taginp').focus(); });
  $('#sugg').addEventListener('click', function (e) { var t = e.target.closest('[data-tag]'); if (t) addTag(t.dataset.tag); });

  $('#pf').addEventListener('submit', async function (e) {
    e.preventDefault();
    if ($('#taginp').value.trim()) addTag($('#taginp').value);
    var pst = $('#pst');
    if (!S.tags.length) { pst.textContent = 'Add at least one required skill.'; pst.className = 'status full err'; return; }
    var f = new FormData(e.target);
    var job = {
      id: uid('j'), title: f.get('title').trim(), company: f.get('company').trim(), city: f.get('city').trim(), cat: f.get('cat'),
      type: f.get('type'), exp: +f.get('exp') || 0, salary: f.get('salary').trim(), skills: S.tags.slice(), desc: f.get('desc').trim(),
      seats: +f.get('seats') || 1, posted: Date.now()
    };
    $('#pbtn').disabled = true;
    try {
      await Store.addJob(job);
      e.target.reset(); S.tags = []; renderTags();
      pst.textContent = ''; toast('Job published: ' + job.title, 'ok');
    } catch (err) { pst.textContent = 'Could not save the job: ' + (err.message || err.code || 'error'); pst.className = 'status full err'; }
    $('#pbtn').disabled = false;
  });

  function applicantsOf(id) { return Store.apps().filter(function (a) { return a.jobId === id; }); }
  function renderEmployer() {
    renderTags();
    $('#dbnote').textContent = Store.mode() === 'online' ? 'Shared online database' : 'Saved in this browser';
    var mine = Store.jobs();
    var withApps = JM.SAMPLE.filter(function (j) { return applicantsOf(j.id).length; });
    var rows = mine.concat(withApps);
    $('#elist').innerHTML = rows.length ? rows.map(function (j) {
      var n = applicantsOf(j.id).length;
      var extra = '<div class="row emp-act"><button class="btn sm" data-act="applicants" data-id="' + esc(j.id) + '">Applicants (' + n + ')</button>' +
        (j.sample ? '' : '<button class="btn sm danger" data-act="del" data-id="' + esc(j.id) + '">Delete</button>') + '</div>';
      return jobCard(j, { noMatch: true, extra: extra });
    }).join('') : emptyBox('No jobs posted yet', 'Fill in the form to post your first job. It will appear for every job seeker.');
  }

  /* ---------- MODAL ---------- */
  var lastFocus = null;
  function openModal(html) {
    lastFocus = document.activeElement;
    $('#mbody').innerHTML = html; $('#modal').hidden = false;
    document.body.classList.add('locked');
    var f = $('#mbody input, #mbody button, #modal .close'); if (f) f.focus();
  }
  function closeModal() { $('#modal').hidden = true; document.body.classList.remove('locked'); if (lastFocus) lastFocus.focus(); }
  $('#modal').addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

  function openJob(id, focusApply) {
    var j = jobById(id); if (!j) return;
    var m = matchFor(j), applied = appliedTo(id);
    var p = S.profile || {};
    var html = '<div class="m-head"><span class="logo-badge lg" style="--h:' + hue(j.company) + '">' + esc(initials(j.company)) + '</span><div>' +
      '<h2 class="h3" id="mtitle">' + esc(j.title) + '</h2><div class="company">' + esc(j.company) + '</div>' +
      '<div class="meta"><span>' + ICON.pin + esc(j.city) + '</span><span>' + ICON.brief + esc(j.type) + '</span><span>' + ICON.clock + (j.exp ? esc(j.exp) + '+ yrs' : 'Freshers') + '</span>' + (j.salary ? '<span>' + ICON.cash + esc(j.salary) + '</span>' : '') + '</div></div></div>' +
      (m ? '<div class="m-match">' + ring(m.score, 'lg') + '<div class="grow"><p class="why">' + esc(m.reason) + '</p>' +
        '<div class="mini-bars"><div><span>Skills</span><div class="bar"><i style="width:' + (m.skillPct != null ? m.skillPct : Math.round(m.matched.length / Math.max(1, j.skills.length) * 100)) + '%"></i></div></div>' +
        '<div><span>Experience</span><div class="bar"><i style="width:' + (m.expPct != null ? m.expPct : ((+p.experienceYears || 0) >= (j.exp || 0) ? 100 : 40)) + '%"></i></div></div></div></div></div>' : '<p class="note">Upload your CV in <a href="#find" data-close>Find jobs</a> to see your match score.</p>') +
      '<h3 class="h4">About the role</h3><p>' + esc(j.desc) + '</p>' +
      '<h3 class="h4">Required skills</h3><div class="chips">' + (m ? chips(m.matched, 'ok') + chips(m.missing, 'miss') : chips(j.skills)) + '</div>' +
      (applied ? '<div class="note ok">You have applied to this job. Track it in <a href="#apps" data-close>Applications</a>.</div>' :
        '<form class="apply" id="af"><h3 class="h4">Apply now</h3>' +
        '<label>Full name<input name="name" required value="' + esc(p.name || ME.name || '') + '"></label>' +
        '<label>Email<input type="email" name="email" required value="' + esc(p.email || ME.email || '') + '"></label>' +
        '<label>Phone<input name="phone" value="' + esc(p.phone || '') + '"></label>' +
        '<label class="full">Short cover note<textarea name="note" rows="3" placeholder="Why are you a good fit?"></textarea></label>' +
        '<div class="row full"><button class="btn pri" type="submit">Submit application</button><button type="button" class="btn" data-act="save" data-id="' + esc(j.id) + '">' + (Store.saved().indexOf(j.id) >= 0 ? 'Saved ✓' : 'Save for later') + '</button></div></form>');
    openModal(html);
    var af = $('#af');
    if (af) {
      if (focusApply) af.querySelector('input').focus();
      af.addEventListener('submit', function (e) {
        e.preventDefault();
        var f = new FormData(af);
        Store.addApp({
          id: uid('a'), jobId: j.id, jobTitle: j.title, company: j.company, name: f.get('name').trim(), email: f.get('email').trim(),
          phone: f.get('phone').trim(), note: f.get('note').trim(), date: Date.now(), status: 'Submitted',
          score: m ? m.score : null, skills: (S.profile && S.profile.skills) || [], exp: (S.profile && S.profile.experienceYears) || 0
        });
        closeModal(); toast('Application sent to ' + j.company, 'ok'); rerender();
      });
    }
  }

  function openApplicants(id) {
    var j = jobById(id); if (!j) return;
    var list = applicantsOf(id).map(function (a) {
      var sc = JM.localMatch({ skills: a.skills || [], experienceYears: a.exp || 0 }, [j])[0];
      return { a: a, score: a.score != null ? a.score : sc.score, matched: sc.matched };
    }).sort(function (x, y) { return y.score - x.score; });
    openModal('<h2 class="h3" id="mtitle">Applicants · ' + esc(j.title) + '</h2><p class="small">Ranked by match score. Change a status and the candidate sees it in their Applications.</p>' +
      (list.length ? '<div class="applicants">' + list.map(function (x, i) {
        return '<div class="applicant">' + ring(x.score) + '<div class="grow"><b>' + (i === 0 ? '🏆 ' : '') + esc(x.a.name) + '</b><div class="small">' + esc(x.a.email) + (x.a.phone ? ' · ' + esc(x.a.phone) : '') + ' · ' + esc(fmtDate(x.a.date)) + '</div>' +
          (x.a.note ? '<p class="small quote">“' + esc(x.a.note) + '”</p>' : '') + '<div class="chips">' + chips(x.matched, 'ok', 6) + '</div></div>' +
          '<select data-status="' + esc(x.a.id) + '" aria-label="Status">' + STAGES.map(function (s) { return '<option' + (s === x.a.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>';
      }).join('') + '</div>' : '<div class="empty-state small-es"><p>No applicants yet. When job seekers apply, they show up here ranked by match.</p></div>'));
    $$('#mbody [data-status]').forEach(function (s) {
      s.addEventListener('change', function () { Store.updateApp(s.dataset.status, { status: s.value }); toast('Status set to ' + s.value); counts(); });
    });
  }

  /* ---------- global click actions ---------- */
  document.addEventListener('click', async function (e) {
    var cat = e.target.closest('[data-cat]');
    if (cat) { $('#jcat').value = cat.dataset.cat; }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var id = b.dataset.id, act = b.dataset.act;
    if (act === 'open') openJob(id);
    else if (act === 'apply') openJob(id, true);
    else if (act === 'save') {
      var on = Store.toggleSaved(id);
      toast(on ? 'Job saved' : 'Removed from saved');
      if (!$('#modal').hidden) b.textContent = on ? 'Saved ✓' : 'Save for later';
      rerender();
    } else if (act === 'withdraw') { Store.removeApp(id); toast('Application withdrawn'); rerender(); }
    else if (act === 'applicants') openApplicants(id);
    else if (act === 'del') {
      if (b.dataset.confirm) { try { await Store.removeJob(id); toast('Job deleted'); rerender(); } catch (err) { toast('Could not delete', 'err'); } }
      else { b.dataset.confirm = '1'; b.textContent = 'Click again to delete'; setTimeout(function () { if (b.isConnected) { delete b.dataset.confirm; b.textContent = 'Delete'; } }, 3000); }
    }
  });

  /* ---------- theme ---------- */
  $('#theme').addEventListener('click', function () {
    var root = document.documentElement;
    var dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    Store.set('jm_theme', root.dataset.theme);
  });

  /* ---------- start ---------- */
  var RENDER = { scan: function () { if (JM.Scanner) JM.Scanner.show(); }, home: renderHome, find: renderFind, jobs: renderJobs, saved: renderSaved, apps: renderApps, employer: renderEmployer };
  Store.onJobs(function () { refreshSelects(); rerender(); });
  refreshSelects(); counts();
  show(location.hash.slice(1) || 'home');
  if (S.profile) status('Showing your last results from ' + fmtDate(S.time) + '. Upload a new CV to update.');

  Store.connect();
  if (window.claude && claude.use) {
    claude.use('sample').then(function (s) { S.sample = s; if (location.hash === '#find') renderFind(); }).catch(function () {});
  }
})();
