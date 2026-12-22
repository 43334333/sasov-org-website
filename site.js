(function () {
  'use strict';
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var all = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var EMAIL = 'info@sasov.org';
  // Windows mail handlers drop links past roughly 2,000 characters.
  var MAX_MAILTO = 1900;
  function t(en, he) { return root.lang === 'he' ? he : en; }
  window.sasovText = t;

  // ---- Hebrew dates ----
  var MONTHS = {
    Tishri: 'תשרי', Heshvan: 'מרחשון', Kislev: 'כסלו', Tevet: 'טבת', Shevat: 'שבט', Adar: 'אדר',
    'Adar I': 'אדר א׳', 'Adar II': 'אדר ב׳', Nisan: 'ניסן', Iyar: 'אייר', Sivan: 'סיון', Tamuz: 'תמוז', Av: 'אב', Elul: 'אלול'
  };
  var DAYS = ['יום א׳', 'יום ב׳', 'יום ג׳', 'יום ד׳', 'יום ה׳', 'יום ו׳', 'שבת קודש'];
  var hebrew = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  function hebrewParts(d) {
    var p = {};
    hebrew.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return p;
  }
  function gematria(n) {
    var s = '';
    [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'], [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י']].forEach(function (v) {
      if (n === 15 || n === 16) return;
      while (n >= v[0]) { s += v[1]; n -= v[0]; }
    });
    if (n > 9) { s += 'ט'; n -= 9; }
    if (n) s += 'אבגדהוזחט'[n - 1];
    return s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳';
  }
  function hebrewDate(d) {
    var p = hebrewParts(d);
    return gematria(+p.day) + ' ' + (MONTHS[p.month] || p.month) + ' ' + gematria(+p.year % 1000);
  }
  function civilDate(d, options) {
    options.year = 'numeric'; options.day = 'numeric'; options.timeZone = 'UTC';
    return new Intl.DateTimeFormat('en-US', options).format(d).replace('Saturday', 'Shabbos');
  }
  function nextYahrzeit() {
    var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    var start = Date.parse(today + 'T12:00:00Z');
    for (var i = 0; i < 400; i++) {
      var d = new Date(start + i * 864e5), p = hebrewParts(d);
      if (p.day === '16' && p.month === 'Tevet') return d;
    }
    return null;
  }
  var yahrzeit = $('next-yahrzeit') && nextYahrzeit();

  function render() {
    if (yahrzeit) {
      $('next-yahrzeit').textContent = t(
        civilDate(yahrzeit, { weekday: 'long', month: 'long' }) + ', beginning the evening before',
        // The control characters keep the English date in order inside Hebrew text.
        DAYS[yahrzeit.getUTCDay()] + ', ' + hebrewDate(yahrzeit) + ' \u2066(' + civilDate(yahrzeit, { month: 'short' }) + ')\u2069');
    }
    all('time[datetime]').forEach(function (el) {
      var d = new Date(el.getAttribute('datetime') + 'T12:00:00Z');
      el.textContent = t(civilDate(d, { month: 'long' }), hebrewDate(d));
    });
  }

  var ev = $('event');
  if (ev && Date.now() > Date.parse(ev.dataset.ends)) ev.hidden = true;

  $('lang-switch').addEventListener('click', function () {
    var he = root.lang !== 'he';
    root.lang = he ? 'he' : 'en';
    root.dir = he ? 'rtl' : 'ltr';
    try { localStorage.setItem('lang', root.lang); } catch (e) {}
    var url = new URL(location.href);
    url.searchParams.set('lang', root.lang);
    history.replaceState(null, '', url);
    if ($('k-after')) $('k-after').hidden = true;
    render();
  });
  render();

  // ---- Photo viewer ----
  var viewer = $('viewer');
  if (viewer) {
    var links = all('.photos a'), at = 0, big = viewer.querySelector('img');
    var show = function (i) {
      at = (i + links.length) % links.length;
      big.src = links[at].href;
      big.alt = links[at].firstElementChild.alt;
      var text = links[at].parentNode.querySelector('figcaption');
      viewer.querySelector('p').innerHTML = text ? text.innerHTML : '';
    };
    links.forEach(function (a, i) {
      a.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey || !viewer.showModal) return;
        e.preventDefault();
        show(i);
        viewer.showModal();
      });
    });
    viewer.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.step) show(at + Number(b.dataset.step)); else viewer.close();
    });
    viewer.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) show(at + (root.dir === 'rtl' ? -step : step));
    });
    all('[data-step]', viewer).forEach(function (b) { b.hidden = links.length < 2; });
  }

  // ---- Kvittel ----
  var form = $('kvittel-form');
  if (!form) return;
  function kvittel() {
    var from = $('k-from').value.trim();
    return t('Names:', 'השמות:') + '\n' + $('k-names').value.trim() + '\n\n' +
      t('Request:', 'הבקשה:') + '\n' + $('k-request').value.trim() +
      (from ? '\n\n' + t('Sent by: ', 'מאת: ') + from : '');
  }
  function status(msg) { $('k-after').hidden = false; $('k-status').textContent = msg; }
  function copy() {
    if (!navigator.clipboard) return Promise.reject(new Error('no clipboard'));
    return navigator.clipboard.writeText(kvittel());
  }
  function copyFailed() {
    status(t('Could not copy. Please copy the names and request from the boxes above and email them to ' + EMAIL + '.',
      'לא עלתה ההעתקה. נא להעתיק את השמות ואת הבקשה מן התיבות שלמעלה ולשלחם אל ' + EMAIL + '.'));
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var head = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(t('Kvittel', 'קוויטל'));
    var full = head + '&body=' + encodeURIComponent(kvittel().replace(/\r?\n/g, '\r\n'));
    if (full.length <= MAX_MAILTO) {
      status(t('Press send in your email to finish. If no email opened, copy the kvittel and send it to ' + EMAIL + '.',
        'עתה יש לשלוח את המכתב מתוך האימעיל. ואם לא נפתח המכתב, יש להעתיק את הקוויטל ולשלחו אל ' + EMAIL + '.'));
      location.href = full;
      return;
    }
    copy().then(function () {
      status(t('Your kvittel is long, so it was copied. Paste it into the email and press send. If no email opened, send it to ' + EMAIL + '.',
        'מפני אורך הקוויטל הועתקו הדברים. יש להדביקם בתוך המכתב ולשלחו. ואם לא נפתח המכתב, יש לשלחם אל ' + EMAIL + '.'));
      location.href = head;
    }, copyFailed);
  });
  $('k-copy').addEventListener('click', function () {
    copy().then(function () {
      status(t('Copied. Paste it into an email to ' + EMAIL + '.', 'הקוויטל הועתק. יש להדביקו במכתב אל ' + EMAIL + '.'));
    }, copyFailed);
  });
})();
