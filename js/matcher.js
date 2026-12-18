/* =========================================================
   JobMatch AI — matcher.js
   Offline CV analysis: skill extraction, job match scoring,
   CV strength score and skill-gap analysis.
   ========================================================= */
window.JM = window.JM || {};

(function () {
  var RX = Object.keys(JM.SKILLS).map(function (k) {
    return [k, new RegExp('(^|[^a-z0-9+#])(' + JM.SKILLS[k].join('|') + ')(?![a-z0-9+#])', 'i')];
  });
  var norm = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9+#]/g, ''); };
  JM.norm = norm;

  /* Build a profile from raw CV text */
  JM.localProfile = function (text) {
    var skills = RX.filter(function (r) { return r[1].test(text); }).map(function (r) { return r[0]; });
    var years = [];
    text.replace(/(\d{1,2})\+?\s*(?:years?|yrs?)/gi, function (m, n) { if (+n < 40) years.push(+n); });
    var months = 0;
    text.replace(/(\d{1,2})\s*months?/gi, function (m, n) { months += +n; });
    var exp = years.length ? Math.max.apply(null, years) : Math.round(months / 12 * 10) / 10;
    var edu = (text.match(/\b(BS|BSc|B\.Sc|MS|MSc|M\.Sc|BBA|MBA|BE|BCS|BSCS|Bachelor[^\n,.]*|Master[^\n,.]*|PhD|Intermediate|FSc)\b[^\n]{0,60}/i) || [''])[0].trim();
    var name = text.split('\n').map(function (s) { return s.trim(); })
      .find(function (s) { return s && s.length < 40 && !/@|\d{3}|curriculum|resume|cv\b/i.test(s); }) || '';
    var email = (text.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [''])[0];
    var phone = (text.match(/(\+?\d[\d\s-]{9,14}\d)/) || [''])[0];
    return { name: name, title: '', summary: '', skills: skills, experienceYears: exp, education: edu, email: email, phone: phone };
  };

  /* Score one profile against many jobs (0–100) */
  JM.localMatch = function (p, jobs) {
    var have = {};
    (p.skills || []).forEach(function (s) { have[norm(s)] = 1; });
    var yrs = +p.experienceYears || 0;
    return jobs.map(function (j) {
      var req = j.skills || [];
      var matched = req.filter(function (s) { return have[norm(s)]; });
      var missing = req.filter(function (s) { return !have[norm(s)]; });
      var skillPart = req.length ? matched.length / req.length : 0;
      var expPart = yrs >= (j.exp || 0) ? 1 : Math.max(0, 1 - ((j.exp - yrs) / 3));
      var score = Math.round(skillPart * 80 + expPart * 20 * (skillPart > 0 ? 1 : 0.3));
      var reason = matched.length
        ? 'You have ' + matched.length + ' of ' + req.length + ' required skills' + (expPart < 1 ? ', but this role asks for ' + j.exp + '+ years of experience.' : ' and the experience it asks for.')
        : 'Your CV does not show the core skills this job needs yet.';
      return { id: j.id, score: score, matched: matched, missing: missing, reason: reason, skillPct: Math.round(skillPart * 100), expPct: Math.round(expPart * 100) };
    });
  };

  /* CV strength: 0–100 plus improvement tips */
  JM.cvScore = function (text, p) {
    var words = (text.match(/\S+/g) || []).length, s = 0, tips = [];
    var add = function (ok, pts, tip) { if (ok) s += pts; else tips.push(tip); };
    add(!!p.email, 10, 'Add a professional email address at the top.');
    add(!!p.phone, 8, 'Add a phone number so employers can call you.');
    add((p.skills || []).length >= 6, 22, 'List more skills (at least 6) in a clear "Skills" section.');
    if ((p.skills || []).length >= 3 && (p.skills || []).length < 6) s += 10;
    add(!!p.education, 12, 'Mention your degree, university and year.');
    add(/experience|intern|worked|developer|engineer|officer/i.test(text), 14, 'Add work experience or internships with dates.');
    add(/project/i.test(text), 12, 'Add 2–3 projects with the tools you used.');
    add(/certif|course|training/i.test(text), 7, 'Add certifications or online courses.');
    add(/linkedin|github|portfolio/i.test(text), 5, 'Add your LinkedIn, GitHub or portfolio link.');
    add(words >= 150 && words <= 1200, 10, words < 150 ? 'Your CV is short. Describe your work and results in more detail.' : 'Your CV is long. Keep it to 1–2 pages.');
    return { score: Math.min(100, s), tips: tips, words: words };
  };

  /* Which missing skills appear most across the best jobs */
  JM.skillGap = function (matches, n) {
    var top = matches.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, n || 6);
    var count = {};
    top.forEach(function (m) { (m.missing || []).forEach(function (s) { count[s] = (count[s] || 0) + 1; }); });
    return Object.keys(count).map(function (k) { return { skill: k, count: count[k], of: top.length }; })
      .sort(function (a, b) { return b.count - a.count; }).slice(0, 6);
  };
})();
