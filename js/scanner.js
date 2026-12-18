/* =========================================================
   JobMatch AI — scanner.js
   AI CV Scanner: camera / photo -> text (OCR or Claude vision)
   -> "is this a CV?" check -> CV-only AI assistant.
   It refuses ordinary papers and only talks about the CV.
   ========================================================= */
window.JM = window.JM || {};

(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var S = { stream: null, facing: 'environment', auto: false, busy: false, timer: null, ocr: null, sample: null, vision: false, cur: null, speak: false, hist: [] };

  /* ---------------- 1. CV detector ----------------
     Looks for the things every CV has: contact details,
     section headings (education, experience, skills...),
     known skills and year ranges. Ordinary papers fail. */
  var SECTIONS = [
    { key: 'contact', label: 'Contact details', pts: 20, test: function (t) { return /[\w.+-]+@[\w-]+\.[\w.]+/.test(t) || /(\+?\d[\d\s-]{9,14}\d)/.test(t); } },
    { key: 'education', label: 'Education', pts: 16, test: function (t) { return /\b(education|academic|qualification|university|college|bachelor|master|bs\s?cs|bscs|b\.?sc|m\.?sc|matric|intermediate|cgpa|gpa)\b/i.test(t); } },
    { key: 'experience', label: 'Experience', pts: 16, test: function (t) { return /\b(experience|employment|work history|internship|intern|worked as|developer at|engineer at)\b/i.test(t); } },
    { key: 'skills', label: 'Skills', pts: 16, test: function (t) { return /\b(skills|technical skills|competencies|expertise|tools)\b/i.test(t); } },
    { key: 'summary', label: 'Objective / summary', pts: 8, test: function (t) { return /\b(objective|summary|profile|about me|career goal)\b/i.test(t); } },
    { key: 'projects', label: 'Projects / certificates', pts: 8, test: function (t) { return /\b(projects?|certifications?|certificates?|courses?|achievements?|awards?)\b/i.test(t); } },
    { key: 'extra', label: 'Languages / references', pts: 5, test: function (t) { return /\b(languages?|references?|hobbies|interests|curriculum vitae|resume|résumé)\b/i.test(t); } }
  ];
  JM.detectCV = function (text) {
    text = text || '';
    var words = (text.match(/[A-Za-z]{2,}/g) || []).length;
    var signals = SECTIONS.map(function (s) { return { key: s.key, label: s.label, ok: s.test(text), pts: s.pts }; });
    var score = signals.reduce(function (a, s) { return a + (s.ok ? s.pts : 0); }, 0);
    var skillHits = JM.localProfile(text).skills.length;
    if (skillHits >= 3) score += 8;
    if (/\b(19|20)\d{2}\s*[-–—to]+\s*((19|20)\d{2}|present|current|now)\b/i.test(text)) score += 5;
    var core = signals.filter(function (s) { return ['education', 'experience', 'skills'].indexOf(s.key) >= 0 && s.ok; }).length;
    var isCV = words >= 25 && score >= 50 && core >= 2;
    var kind = words < 12 ? 'empty' : isCV ? 'cv' : 'other';
    return { isCV: isCV, kind: kind, confidence: Math.min(99, score), signals: signals, words: words, skillHits: skillHits };
  };

  /* ---------------- 2. Camera ---------------- */
  async function startCam() {
    stopCam();
    setState('idle', 'Starting camera…');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocam');
      S.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: S.facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      var v = $('#scVideo'); v.srcObject = S.stream; await v.play();
      $('#scStage').classList.add('live'); $('#scStage').classList.remove('photo');
      $('#scCapture').disabled = false; $('#scFlip').hidden = false;
      $('#scAutoWrap').hidden = !window.Tesseract;
      setState('idle', 'Hold the CV inside the frame, then press Scan');
      $('#scCam').textContent = 'Stop camera';
    } catch (e) {
      setState('notcv', 'Camera not available here. Use "Upload photo" instead.');
      $('#scCam').textContent = 'Start camera';
    }
  }
  function stopCam() {
    if (S.stream) S.stream.getTracks().forEach(function (t) { t.stop(); });
    S.stream = null; setAuto(false);
    $('#scStage').classList.remove('live');
    $('#scCapture').disabled = !$('#scStage').classList.contains('photo');
    $('#scFlip').hidden = true; $('#scCam').textContent = 'Start camera';
  }
  function setAuto(on) {
    S.auto = on; $('#scAuto').checked = on;
    clearInterval(S.timer);
    if (on) S.timer = setInterval(function () { if (!S.busy && S.stream) scan(true); }, 3500);
  }

  /* grab the current camera frame / photo into a canvas, cleaned up for OCR */
  function frameCanvas(maxW) {
    var src = S.stream ? $('#scVideo') : $('#scImg');
    var w = S.stream ? src.videoWidth : src.naturalWidth, h = S.stream ? src.videoHeight : src.naturalHeight;
    if (!w || !h) return null;
    var k = Math.min(1, (maxW || 1600) / w);
    var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    var g = c.getContext('2d'); g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  function cleanForOCR(c) {
    var g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (var i = 0; i < p.length; i += 4) {
      var y = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      y = Math.max(0, Math.min(255, (y - 128) * 1.5 + 140));
      p[i] = p[i + 1] = p[i + 2] = y;
    }
    g.putImageData(d, 0, 0); return c;
  }

  /* ---------------- 3. Reading the paper ---------------- */
  async function getOCR() {
    if (S.ocr) return S.ocr;
    if (!window.Tesseract) throw new Error('Text reader did not load. Check your internet connection.');
    setState('scan', 'Loading text reader (first time only)…');
    S.ocr = await Tesseract.createWorker('eng', 1, {
      logger: function (m) { if (m.status === 'recognizing text' && S.busy) $('#scMsg').textContent = 'Reading text… ' + Math.round(m.progress * 100) + '%'; }
    });
    return S.ocr;
  }
  async function readWithAI(canvas) {
    var blob = await new Promise(function (r) { canvas.toBlob(r, 'image/jpeg', 0.85); });
    var prompt = 'You are the CV scanner of a job app. Look at this photo of a paper or screen.\n' +
      'Decide if it is a CV / resume (a document describing ONE person\'s education, experience and skills for job applications). Letters, forms, books, notes, receipts, ID cards, certificates alone and other papers are NOT CVs.\n' +
      'Return ONLY JSON: {"is_cv":true,"confidence":0,"document_type":"short name of what the paper is","reason":"one sentence","text":"if it is a CV, the full readable text of the CV with line breaks; otherwise empty"}';
    return S.sample.json(prompt, { images: [blob], modelTier: 'default' });
  }

  async function scan(silent) {
    if (S.busy) return;
    var c = frameCanvas(S.vision ? 1400 : 1600);
    if (!c) { if (!silent) setState('notcv', 'Nothing to scan yet. Start the camera or upload a photo.'); return; }
    S.busy = true; $('#scCapture').disabled = true;
    setState('scan', S.vision ? 'AI is looking at the paper…' : 'Reading text…');
    try {
      var text = '', ai = null;
      if (S.vision) {
        ai = await readWithAI(c);
        text = (ai && ai.text) || '';
      } else {
        var w = await getOCR();
        text = (await w.recognize(cleanForOCR(c))).data.text || '';
      }
      var det = JM.detectCV(text);
      if (ai) { det.isCV = !!ai.is_cv && det.words >= 15; det.kind = det.isCV ? 'cv' : (ai.document_type ? 'other' : 'empty'); det.confidence = Math.max(0, Math.min(99, Math.round(+ai.confidence || det.confidence))); det.docType = ai.document_type; det.reason = ai.reason; }
      renderSignals(det);
      if (det.isCV) {
        setAuto(false);
        if (S.stream) freeze(c);
        onCV(text, det);
      } else if (!silent || det.kind === 'other') {
        setState(det.kind === 'empty' ? 'idle' : 'notcv', det.kind === 'empty' ? 'No document found. Bring the CV closer and keep it flat.' : 'This is not a CV' + (det.docType ? ' (looks like: ' + det.docType + ')' : '') + '. I only read CVs.');
        if (!silent && det.kind === 'other') say('❌ This paper is not a CV' + (det.docType ? ' — it looks like ' + det.docType : '') + '. I only scan and explain CVs / resumes. Please show me a CV.', 'bot');
      } else setState('idle', 'Looking for a CV…');
    } catch (e) {
      setState('notcv', (e && e.message) || 'Could not read the image.');
    }
    S.busy = false; $('#scCapture').disabled = !(S.stream || $('#scStage').classList.contains('photo'));
  }

  function freeze(c) {
    var img = $('#scImg'); img.src = c.toDataURL('image/jpeg', 0.85);
    stopCam(); $('#scStage').classList.add('photo'); $('#scCapture').disabled = false;
  }

  /* ---------------- 4. When a CV is found ---------------- */
  function allJobs() { return JM.Store.jobs().concat(JM.SAMPLE); }
  function onCV(text, det) {
    var profile = JM.localProfile(text);
    var matches = JM.localMatch(profile, allJobs()).sort(function (a, b) { return b.score - a.score; });
    var strength = JM.cvScore(text, profile);
    S.cur = { text: text, det: det, profile: profile, matches: matches, strength: strength };
    S.hist = [];
    setState('cv', 'CV detected · ' + det.confidence + '% sure');
    $('#scUse').hidden = false; $('#scChips').hidden = false;
    var top = matches.slice(0, 3).map(function (m, i) { var j = allJobs().find(function (x) { return x.id === m.id; }); return (i + 1) + '. ' + j.title + ' — ' + m.score + '%'; }).join('\n');
    say('✅ CV detected!' + (profile.name ? ' This is the CV of ' + profile.name + '.' : '') + '\n' +
      '• Skills found: ' + (profile.skills.slice(0, 8).join(', ') || 'none clearly listed') + '\n' +
      (profile.education ? '• Education: ' + profile.education + '\n' : '') +
      '• Experience: ' + (profile.experienceYears || 0) + ' year(s)\n' +
      '• CV strength: ' + strength.score + '/100\n\nBest matching jobs:\n' + top + '\n\nAsk me anything about this CV.', 'bot');
  }

  /* ---------------- 5. CV-only assistant ---------------- */
  function section(text, rx) {
    var lines = text.split('\n'), out = [], on = false;
    var head = /^(education|experience|work|employment|skills|technical skills|projects?|certifications?|languages?|references?|objective|summary|profile|hobbies|interests|achievements|contact)\b/i;
    lines.forEach(function (l) {
      var t = l.trim(); if (!t) return;
      if (rx.test(t) && t.length < 40) { on = true; return; }
      if (on && head.test(t) && t.length < 40) on = false;
      if (on) out.push(t);
    });
    return out.slice(0, 6);
  }
  function jobTitle(id) { var j = allJobs().find(function (x) { return x.id === id; }); return j ? j.title + ' (' + j.company + ')' : id; }

  function localAnswer(q) {
    var c = S.cur, p = c.profile, t = q.toLowerCase();
    var has = function (rx) { return rx.test(t); }; /* patterns match word starts, e.g. 'educat' matches 'education' */
    if (has(/\b(name|naam|whose cv|kis ki cv|candidate kaun)/)) return p.name ? 'The candidate\'s name is ' + p.name + '.' : 'I could not find a clear name on this CV.';
    if (has(/\b(email|mail)/)) return p.email ? 'Email: ' + p.email : 'No email address is written on this CV. Adding one is important.';
    if (has(/\b(phone|number|contact|raabta|mobile)/)) return (p.phone ? 'Phone: ' + p.phone : 'No phone number found.') + (p.email ? '\nEmail: ' + p.email : '');
    if (has(/\b(learn|missing|seekh|gap|kami|kya seekhun)/)) {
      var gap = JM.skillGap(c.matches, 6);
      return gap.length ? 'To get the best-matching jobs, learn: ' + gap.map(function (g) { return g.skill; }).join(', ') + '.' : 'This CV already has every skill its top jobs need.';
    }
    if (has(/\b(job|jobs|naukri|match|suitable|fit|best|kaunsi|role)/)) return 'Best jobs for this CV:\n' + c.matches.slice(0, 5).map(function (m, i) { return (i + 1) + '. ' + jobTitle(m.id) + ' — ' + m.score + '% match'; }).join('\n');
    if (has(/\b(skill|skills|hunar|technolog|tools)/)) return p.skills.length ? 'Skills on this CV (' + p.skills.length + '): ' + p.skills.join(', ') + '.' : 'I could not find a clear skills list on this CV.';
    if (has(/\b(educat|degree|taleem|university|college|study|parhai|cgpa|gpa)/)) { var e = section(c.text, /^(education|academic|qualification)/i); return e.length ? 'Education:\n' + e.join('\n') : (p.education ? 'Education: ' + p.education : 'No education details found.'); }
    if (has(/\b(experien|tajurba|work|intern|kaam)/)) { var x = section(c.text, /^(experience|work|employment|internship)/i); return 'Experience: about ' + (p.experienceYears || 0) + ' year(s).' + (x.length ? '\n' + x.join('\n') : ''); }
    if (has(/\b(project)/)) { var pr = section(c.text, /^projects?/i); return pr.length ? 'Projects:\n' + pr.join('\n') : 'No projects section found. Adding 2–3 projects makes a CV much stronger.'; }
    if (has(/\b(language|zaban|zuban)/)) { var lg = section(c.text, /^languages?/i); return lg.length ? 'Languages: ' + lg.join(', ') : 'No languages section found.'; }
    if (has(/\b(score|strength|rating|kitni achi|how good|strong)/)) return 'CV strength: ' + c.strength.score + '/100. ' + (c.strength.score >= 80 ? 'This is a strong CV.' : c.strength.score >= 60 ? 'Good, but it can be better.' : 'It needs more work.');
    if (has(/\b(tip|improve|behtar|better|suggest|mashwara|advice)/)) return c.strength.tips.length ? 'To improve this CV:\n• ' + c.strength.tips.join('\n• ') : 'This CV covers all the basics. Add numbers to results (e.g. "built 2 apps used by 500 users") to stand out.';
    if (has(/\b(summary|overview|describe|about (this|the|her|his|him|candidate|cv)|cv (ke|ka) baare)/)) return (p.name || 'This candidate') + ' has ' + p.skills.length + ' skills (' + p.skills.slice(0, 5).join(', ') + '), ' + (p.experienceYears || 0) + ' year(s) of experience' + (p.education ? ' and studied ' + p.education : '') + '. Best fit: ' + jobTitle(c.matches[0].id) + '.';
    return null;
  }
  var OFF = 'I can only talk about the scanned CV. Try asking about its skills, education, experience, best jobs, CV score or how to improve it.';

  async function ask(q) {
    q = q.trim(); if (!q) return;
    say(q, 'me');
    if (!S.cur) { say('Please scan a CV first. I only answer questions about a CV.', 'bot'); return; }
    var local = localAnswer(q);
    if (S.sample) {
      var typing = say('…', 'bot typing');
      try {
        var top = S.cur.matches.slice(0, 5).map(function (m) { return jobTitle(m.id) + ': ' + m.score + '%'; }).join('; ');
        var msgs = [{ role: 'user', content: 'You are the CV assistant inside a job app. You ONLY discuss the CV below: the candidate, their skills, education, experience, projects, suitable jobs, skill gaps and how to improve the CV. ' +
          'If a question is about anything else (general knowledge, other people, coding help, chit-chat), reply exactly: "' + OFF + '" Answer briefly (max 5 short lines), in the same language the user writes in (English or Roman Urdu).\n\nCV TEXT:\n"""' + S.cur.text.slice(0, 8000) + '"""\n\nJOB MATCHES FROM THE APP: ' + top + '\nCV STRENGTH: ' + S.cur.strength.score + '/100' }, { role: 'assistant', content: 'Understood. I will only discuss this CV.' }]
          .concat(S.hist.slice(-6)).concat([{ role: 'user', content: q }]);
        var r = await S.sample(msgs, { modelTier: 'quick', cache: false, onText: function (u) { typing.textContent = u.text; } });
        typing.classList.remove('typing'); typing.textContent = r.text; speak(r.text);
        S.hist.push({ role: 'user', content: q }, { role: 'assistant', content: r.text });
        return;
      } catch (e) { typing.remove(); }
    }
    say(local || OFF, 'bot');
  }

  /* ---------------- 6. UI helpers ---------------- */
  function setState(kind, msg) {
    var st = $('#scStage'); st.dataset.state = kind;
    $('#scMsg').textContent = msg || '';
    var b = $('#scBadge');
    b.textContent = { idle: 'Waiting', scan: 'Scanning', cv: 'CV detected', notcv: 'Not a CV' }[kind] || '';
    $('#scOrb').dataset.state = kind;
  }
  function renderSignals(det) {
    $('#scSignals').innerHTML = det.signals.slice(0, 6).map(function (s) { return '<span class="sig' + (s.ok ? ' ok' : '') + '">' + (s.ok ? '✓ ' : '○ ') + esc(s.label) + '</span>'; }).join('');
    $('#scConf').style.setProperty('--p', det.isCV ? det.confidence : Math.min(det.confidence, 45));
    $('#scConfN').textContent = det.isCV ? det.confidence + '%' : det.kind === 'empty' ? '—' : 'No';
  }
  function say(text, who) {
    var d = document.createElement('div');
    d.className = 'msg ' + who; d.textContent = text;
    $('#scChat').appendChild(d); $('#scChat').scrollTop = 1e9;
    if (who === 'bot') speak(text);
    return d;
  }
  function speak(text) {
    if (!S.speak || !window.speechSynthesis || text === '…') return;
    try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(text.replace(/[✅❌•…]/g, '')); u.rate = 1.02; speechSynthesis.speak(u); } catch (e) {}
  }

  /* ---------------- 7. wiring ---------------- */
  function init() {
    if (!$('#v-scan')) return;
    $('#scCam').addEventListener('click', function () { S.stream ? stopCam() : startCam(); });
    $('#scFlip').addEventListener('click', function () { S.facing = S.facing === 'environment' ? 'user' : 'environment'; startCam(); });
    $('#scCapture').addEventListener('click', function () { scan(false); });
    $('#scAuto').addEventListener('change', function () { setAuto(this.checked); if (this.checked) setState('scan', 'Auto-detect on: looking for a CV…'); });
    $('#scFile').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      if (!/^image\//.test(f.type)) { setState('notcv', 'Please choose a photo (JPG or PNG).'); return; }
      stopCam();
      var img = $('#scImg'); img.onload = function () { $('#scStage').classList.add('photo'); $('#scCapture').disabled = false; scan(false); };
      img.src = URL.createObjectURL(f); e.target.value = '';
    });
    $('#scAsk').addEventListener('submit', function (e) { e.preventDefault(); var i = $('#scQ'); ask(i.value); i.value = ''; });
    $('#scChips').addEventListener('click', function (e) { var b = e.target.closest('[data-q]'); if (b) ask(b.dataset.q); });
    $('#scSpeak').addEventListener('click', function () { S.speak = !S.speak; this.setAttribute('aria-pressed', S.speak); this.classList.toggle('on', S.speak); if (!S.speak && window.speechSynthesis) speechSynthesis.cancel(); });
    $('#scUse').addEventListener('click', function () {
      if (!S.cur) return;
      $('#cv').value = S.cur.text; location.hash = '#find';
      setTimeout(function () { $('#go').click(); }, 150);
    });
    setState('idle', 'Start the camera or upload a photo of a CV');
    say('Hi! I am your CV assistant. Show me a CV with the camera or upload a photo. I only read CVs / resumes — other papers will be rejected.', 'bot');

    if (window.claude && claude.use) {
      claude.use('sample').then(async function (s) {
        if (!s) return; S.sample = s;
        try { S.vision = !!(await s.limits()).images; } catch (e) { S.vision = false; }
        $('#scEngine').textContent = S.vision ? 'Engine: Claude vision' : 'Engine: on-device OCR + Claude';
      }).catch(function () {});
    }
    $('#scEngine').textContent = 'Engine: on-device OCR';
  }

  JM.Scanner = {
    show: function () {},
    hide: function () { stopCam(); },
    /* check a piece of text directly (used for testing) */
    load: function (text) { var d = JM.detectCV(text); renderSignals(d); if (d.isCV) onCV(text, d); else { setState('notcv', 'This is not a CV. I only read CVs.'); say('❌ This paper is not a CV. I only scan and explain CVs / resumes.', 'bot'); } }
  };
  init();
})();
