/* =========================================================
   JobMatch AI — auth-page.js
   Buttons and forms of the sign in / sign up / forgot page.
   ========================================================= */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var next = new URLSearchParams(location.search).get('next');
  var target = 'index.html' + (next && /^[a-z]+$/.test(next) ? '#' + next : '');

  /* ---- switching panels ---- */
  function go(name) {
    ['in', 'up', 'forgot'].forEach(function (p) { $('#p-' + p).hidden = p !== name; });
    $('#tab-in').setAttribute('aria-selected', name === 'in');
    $('#tab-up').setAttribute('aria-selected', name === 'up');
    $('.tabs').classList.toggle('dim', name === 'forgot');
    $$('.msg').forEach(function (m) { m.textContent = ''; m.className = 'msg'; });
    var first = $('#p-' + name + ' input:not([type=radio]):not([type=checkbox])'); if (first) first.focus();
    if (name === 'forgot') { $('#f-fg1').hidden = false; $('#f-fg2').hidden = true; $('#fg-lead').textContent = 'Write the email you signed up with. We will ask your security question.'; }
  }
  $$('.tabs button').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.panel); }); });
  $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });

  /* ---- show / hide password ---- */
  $$('.eye').forEach(function (b) {
    b.addEventListener('click', function () {
      var i = b.previousElementSibling, show = i.type === 'password';
      i.type = show ? 'text' : 'password'; b.textContent = show ? 'hide' : 'show';
      b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });

  /* ---- password strength ---- */
  $('#newpw').addEventListener('input', function () {
    var s = JM.Auth.strength(this.value), m = $('#meter');
    m.dataset.s = this.value ? s.score : '';
    $$('i', m).forEach(function (i, k) { i.classList.toggle('on', this.value && k < Math.max(1, s.score)); }, this);
    $('span', m).textContent = this.value ? s.label : '';
  });

  /* ---- helpers ---- */
  function say(form, text, ok) { var m = $('.msg', form); m.textContent = text; m.className = 'msg ' + (ok ? 'ok' : 'err'); if (!ok) shake(); }
  function shake() { var c = $('#card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
  function busy(form, on) { var b = $('.seal-btn', form); b.disabled = on; b.classList.toggle('busy', on); }
  function approve(name) {
    var st = $('#stamp'); st.textContent = 'Approved'; st.classList.add('show');
    $('#card').classList.add('done');
    setTimeout(function () { location.replace(target); }, 1300);
  }

  /* ---- sign in ---- */
  $('#f-in').addEventListener('submit', async function (e) {
    e.preventDefault(); var f = e.target;
    if (!f.email.value || !f.password.value) return say(f, 'Please enter your email and password.');
    busy(f, true);
    try { await JM.Auth.signIn(f.email.value, f.password.value, f.remember.checked); approve(); }
    catch (err) { say(f, err.message); busy(f, false); }
  });

  /* ---- sign up ---- */
  $('#f-up').addEventListener('submit', async function (e) {
    e.preventDefault(); var f = e.target;
    if (!f.agree.checked) return say(f, 'Please tick the box to agree.');
    busy(f, true);
    try {
      await JM.Auth.signUp({ name: f.name.value, email: f.email.value, password: f.password.value, confirm: f.confirm.value,
        role: f.role.value, question: f.question.value, answer: f.answer.value });
      approve();
    } catch (err) { say(f, err.message); busy(f, false); }
  });

  /* ---- forgot password: step 1 ---- */
  var fgEmail = '';
  $('#f-fg1').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, q = JM.Auth.question(f.email.value);
    if (!q) return say(f, 'No account found with this email.');
    fgEmail = f.email.value;
    $('#fg-q').textContent = q;
    $('#fg-lead').textContent = 'Answer your security question and choose a new password.';
    f.hidden = true; $('#f-fg2').hidden = false; $('#f-fg2').answer.focus();
  });
  /* ---- forgot password: step 2 ---- */
  $('#f-fg2').addEventListener('submit', async function (e) {
    e.preventDefault(); var f = e.target;
    busy(f, true);
    try {
      await JM.Auth.resetPassword(fgEmail, f.answer.value, f.password.value, f.confirm.value);
      f.reset(); busy(f, false); go('in');
      $('#f-in').email.value = fgEmail;
      say($('#f-in'), 'Password changed. Sign in with your new password.', true);
      $('#f-in').password.focus();
    } catch (err) { say(f, err.message); busy(f, false); }
  });

  /* ---- demo account (for teachers / viva) ---- */
  $('#demo').addEventListener('click', async function () {
    var b = this; b.disabled = true;
    try {
      try { await JM.Auth.signIn('demo@jobmatch.pk', 'Demo@1234', false); }
      catch (e) {
        await JM.Auth.signUp({ name: 'Demo User', email: 'demo@jobmatch.pk', password: 'Demo@1234', confirm: 'Demo@1234', role: 'seeker',
          question: 'What is your favourite food?', answer: 'biryani' });
      }
      approve();
    } catch (err) { say($('#f-in'), err.message); b.disabled = false; }
  });

  if (next) say($('#f-in'), 'Please sign in to open JobMatch AI.', true);
  $('#f-in').email.focus();
})();
