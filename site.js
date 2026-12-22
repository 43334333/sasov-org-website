(function () {
  'use strict';
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var EMAIL = 'info@sasov.org';
  // Windows mail handlers drop links past roughly 2,000 characters.
  var MAX_MAILTO = 1900;
  function t(en, he) { return root.lang === 'he' ? he : en; }
  window.sasovText = t;

  // Next 16 Teves, from the browser's Hebrew calendar.
  function nextYahrzeit() {
    var heb = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' });
    var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    var start = Date.parse(today + 'T12:00:00Z');
    for (var i = 0; i < 400; i++) {
      var d = new Date(start + i * 864e5), p = {};
      heb.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      if (p.day === '16' && /^Tev/.test(p.month)) return d;
    }
    return null;
  }
  var yahrzeit = null;
  try { yahrzeit = nextYahrzeit(); } catch (e) {}

  function render() {
    if (!yahrzeit) return;
    var date = new Intl.DateTimeFormat(t('en-US', 'he-IL'), { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(yahrzeit)
      .replace('Saturday', 'Shabbos');
    $('next-yahrzeit').textContent = t(date + ', beginning the evening before', date + ', החל מהערב שלפניו');
  }

  var ev = $('event');
  if (Date.now() > Date.parse(ev.dataset.ends)) ev.hidden = true;

  $('lang-switch').addEventListener('click', function () {
    var he = root.lang !== 'he';
    root.lang = he ? 'he' : 'en';
    root.dir = he ? 'rtl' : 'ltr';
    try { localStorage.setItem('lang', root.lang); } catch (e) {}
    var url = new URL(location.href);
    url.searchParams.set('lang', root.lang);
    history.replaceState(null, '', url);
    $('k-after').hidden = true;
    render();
  });
  render();

  function kvittel() {
    var from = $('k-from').value.trim();
    return t('Names:', 'שמות:') + '\n' + $('k-names').value.trim() + '\n\n' +
      t('Request:', 'בקשה:') + '\n' + $('k-request').value.trim() +
      (from ? '\n\n' + t('Sent by: ', 'מאת: ') + from : '');
  }
  function status(msg) { $('k-after').hidden = false; $('k-status').textContent = msg; }
  function copy() {
    if (!navigator.clipboard) return Promise.reject(new Error('no clipboard'));
    return navigator.clipboard.writeText(kvittel());
  }
  function copyFailed() {
    status(t('Could not copy. Please copy the names and request from the boxes above and email them to ' + EMAIL + '.',
      'ההעתקה לא הצליחה. נא להעתיק את השמות והבקשה מהתיבות ולשלוח אל ' + EMAIL + '.'));
  }

  $('kvittel-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var head = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(t('Kvittel', 'קוויטל'));
    var full = head + '&body=' + encodeURIComponent(kvittel().replace(/\r?\n/g, '\r\n'));
    if (full.length <= MAX_MAILTO) {
      status(t('Press send in your email to finish. If no email opened, copy the kvittel and send it to ' + EMAIL + '.',
        'לסיום יש ללחוץ על שליחה בתוכנת הדואר. אם לא נפתחה, העתיקו את הקוויטל ושלחו אל ' + EMAIL + '.'));
      location.href = full;
      return;
    }
    copy().then(function () {
      status(t('Your kvittel is long, so it was copied. Paste it into the email and press send. If no email opened, send it to ' + EMAIL + '.',
        'הקוויטל ארוך ולכן הועתק. הדביקו אותו בהודעה ולחצו על שליחה. אם לא נפתחה הודעה, שלחו אל ' + EMAIL + '.'));
      location.href = head;
    }, copyFailed);
  });
  $('k-copy').addEventListener('click', function () {
    copy().then(function () {
      status(t('Copied. Paste it into an email to ' + EMAIL + '.', 'הועתק. הדביקו בהודעת דואר אל ' + EMAIL + '.'));
    }, copyFailed);
  });
})();
