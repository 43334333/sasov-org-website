// Card donations through Sola (Cardknox) iFields and the notzer.org Apps Script
// backend. The card number is typed into Sola's own frame; this page only ever
// holds a one-time token.
(function () {
  'use strict';
  var cfg = window.SASOV_CONFIG || {}, t = window.sasovText;
  if (!cfg.appsScriptUrl || !cfg.solaIfieldsKey || !cfg.turnstileSiteKey) return;

  var IFIELDS = 'https://cdn.cardknox.com/ifields/3.4.2602.2001/';
  var $ = function (id) { return document.getElementById(id); };
  var form = $('donate-form'), btn = $('d-submit'), custom = $('d-custom');
  var human = null, widget = null;

  function load(src) {
    return new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = function () { fail(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function say(msg) { $('d-status').textContent = msg; }
  function field(id) { return $(id).value.trim(); }
  function picked() { return form.querySelector('[name=amount]:checked'); }
  function amount() {
    var n = custom.value ? parseFloat(custom.value) : picked() ? parseFloat(picked().value) : 0;
    return Math.round(n * 100) / 100;
  }
  custom.addEventListener('input', function () { if (custom.value && picked()) picked().checked = false; });
  form.querySelector('.amounts').addEventListener('change', function () { custom.value = ''; });

  function tokenize() {
    return new Promise(function (ok, fail) {
      window.getTokens(function () {
        var card = form.querySelector('[data-ifields-id="card-number-token"]').value;
        var cvv = form.querySelector('[data-ifields-id="cvv-token"]').value;
        if (card && cvv) ok({ card: card, cvv: cvv }); else fail(new Error('empty token'));
      }, function () { fail(new Error('tokenize')); }, 30000);
    });
  }
  function retry(msg) {
    say(msg);
    btn.disabled = false;
    human = null;
    window.turnstile.reset(widget);
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (btn.disabled) return;
    var sum = amount();
    if (!(sum >= 1)) { say(t('Choose or enter an amount.', 'נא לבחור סכום או לכתבו.')); return; }
    if (!human) { say(t('Security check is still running. Try again in a moment.', 'עדיין לא נגמרה בדיקת הבטיחות. נא לנסות שנית בעוד רגע.')); return; }
    btn.disabled = true;
    say(t('Processing…', 'נא להמתין…'));

    var card;
    try { card = await tokenize(); } catch (err) {
      retry(t('Check your card number and CVV, then try again.', 'נא לעיין במספר הכרטיס וב־CVV ולנסות שנית.'));
      return;
    }

    var first = field('d-first'), last = field('d-last'), data;
    try {
      var res = await fetch(cfg.appsScriptUrl, {
        method: 'POST',
        redirect: 'follow',
        // text/plain avoids a CORS preflight, which Apps Script cannot answer.
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'processPayment', gateway: 'cardknox', amount: sum,
          firstName: first, lastName: last, displayName: first + ' ' + last,
          email: field('d-email'), phone: field('d-phone'),
          street: field('d-street'), city: '', state: '', zip: field('d-zip'),
          memo: '', anonymous: false, teams: '',
          isRecurring: false, frequency: '', totalPayments: 0, isInstallment: false,
          totalPledgeAmount: 0, recurringAmount: sum, startDate: '', initialAmount: 0, deferStart: false,
          campaign: cfg.campaignName, campaignCode: cfg.campaignId,
          turnstileToken: human, cardToken: card.card, cvvToken: card.cvv, exp: field('d-exp')
        })
      });
      data = await res.json();
    } catch (err) {
      // The charge may have gone through, so the button stays off.
      say(t('We lost the connection and cannot tell whether your donation went through. Please email info@sasov.org before trying again.',
        'נפסק הקשר, ואין אנו יודעים אם נתקבלה הנדבה. קודם שינסה שנית יפנה נא אל info@sasov.org.'));
      return;
    }

    var ref = data.refNum ? ' (' + data.refNum + ')' : '';
    var refused = data.status === 'declined' || data.status === 'gateway_error';
    if (data.status === 'success') {
      say(t('Thank you. Your donation of $' + sum.toFixed(2) + ' was received' + ref + '.',
        'יישר כח. נתקבלה הנדבה בסך $' + sum.toFixed(2) + ref + '. תזכו למצוות.'));
    } else if (data.status === 'accounting_error' || (data.refNum && !refused)) {
      say(t('Your card was charged' + ref + ', but we could not record it. Do not donate again. Please email info@sasov.org.',
        'הסכום נגבה מן הכרטיס' + ref + ', אבל לא עלה הרישום. אין לנדב שנית. נא לפנות אל info@sasov.org.'));
    } else {
      retry(data.message || t('The donation did not go through. Please try again.', 'לא נתקבלה הנדבה. נא לנסות שנית.'));
    }
  });

  form.querySelectorAll('.ifield').forEach(function (f) { f.src = IFIELDS + 'ifield.htm'; });
  Promise.all([
    load(IFIELDS + 'ifields.min.js'),
    load('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
  ]).then(function () {
    window.setAccount(cfg.solaIfieldsKey, 'SasovOhel', '1.0.0');
    var style = {
      border: '0', width: '100%', height: '46px', padding: '0 12px', 'box-sizing': 'border-box',
      'font-size': '17px', color: '#f3ecdd', 'background-color': '#031401', outline: 'none'
    };
    window.setIfieldStyle('card-number', style);
    window.setIfieldStyle('cvv', style);
    window.enableAutoFormatting(' ');
    $('donate-closed').hidden = true;
    form.hidden = false;
    widget = window.turnstile.render('#d-turnstile', {
      sitekey: cfg.turnstileSiteKey, theme: 'dark',
      callback: function (token) { human = token; },
      'expired-callback': function () { human = null; }
    });
  }).catch(function (err) { console.error(err); });
})();
