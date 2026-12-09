// The accountability buddy's page: getiwill.app/user/<token> (404.html sends it here as
// /user/#<token>, so the token never reaches a server log), or /user/?k=<key> from an email.
// First asks the friend whether they want to be the person's buddy (Accept / Ignore: nothing is
// shown or sent before they accept). Then shows the person's week, lets the buddy react and
// cheer, and sign up for alerts (the iWill app, or email). Everything goes through iWill's `buddy` function (supabase/functions/buddy).
// CONFIG and TEXT are written into the page by build.mjs.
(function () {
  'use strict';
  var app = document.getElementById('app');
  var params = new URLSearchParams(location.search);
  var token = (location.hash || '').replace(/^#/, '');
  var key = params.get('k');
  var auth = /^[A-Za-z0-9]{16,64}$/.test(token) ? { token: token } : key && /^[A-Za-z0-9]{16,64}$/.test(key) ? { key: key } : null;
  var EMOJIS = ['👏', '🔥', '💪', '❤️', '😂'];
  var PHRASES = ['got_this', 'proud', 'tomorrow'];

  // Language: the first of the browser's that iWill has.
  var LOCALES = Object.keys(TEXT);
  function pickLocale() {
    var langs = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < langs.length; i++) {
      var tag = String(langs[i]);
      var lower = tag.toLowerCase();
      if (lower.indexOf('zh') === 0) return /hant|tw|hk|mo/.test(lower) ? 'zh-Hant' : 'zh-Hans';
      if (lower.indexOf('pt') === 0 && TEXT['pt-BR']) return 'pt-BR';
      var base = lower.split('-')[0];
      if (base === 'iw') base = 'he';
      if (base === 'in') base = 'id';
      for (var j = 0; j < LOCALES.length; j++) if (LOCALES[j].toLowerCase() === base) return LOCALES[j];
    }
    return 'en';
  }
  var locale = pickLocale();
  document.documentElement.lang = locale;
  if (locale === 'he' || locale === 'ar') document.documentElement.dir = 'rtl';
  function t(k, values) {
    var s = (TEXT[locale] && TEXT[locale][k]) || TEXT.en[k] || k;
    return s.replace(/\{(\w+)\}/g, function (whole, name) {
      return values && name in values ? String(values[name]) : whole;
    });
  }

  function call(action, fields) {
    var body = Object.assign({ action: action, locale: locale }, auth || {}, fields || {});
    return fetch(CONFIG.api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CONFIG.key, Authorization: 'Bearer ' + CONFIG.key },
      body: JSON.stringify(body),
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var e = new Error(data.reason || 'server');
          e.status = res.status;
          throw e;
        }
        return data;
      });
    });
  }

  // Tiny element helper: el('p', { class: 'x', onclick: fn }, 'text', child…)
  function el(tag, attrs) {
    var node = document.createElement(tag);
    for (var a in attrs || {}) {
      if (a.indexOf('on') === 0) node.addEventListener(a.slice(2), attrs[a]);
      else if (attrs[a] !== false && attrs[a] != null) node.setAttribute(a, attrs[a] === true ? '' : attrs[a]);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }
  function show() {
    app.textContent = '';
    for (var i = 0; i < arguments.length; i++) if (arguments[i]) app.appendChild(arguments[i]);
  }
  function note(text) {
    return el('div', { class: 'card' }, el('p', { class: 'big' }, text));
  }

  var view = null;

  function load() {
    if (!auth) return show(note(t('gone')));
    // From an email: confirm or stop, then show the page.
    var first = Promise.resolve();
    var notice = null;
    if (key && params.get('confirm')) first = call('email_confirm', { key: key }).then(function () { notice = 'emailConfirmed'; }, function () {});
    if (key && params.get('stop')) first = call('email_stop', { key: key }).then(function () { notice = 'emailStopped'; }, function () {});
    first.then(function () {
      if (notice === 'emailStopped') {
        // The key is gone with the email: nothing more to show from this link.
        show(note(t('unsubscribed')));
        return;
      }
      return call('web_view', { optIn: 1 }).then(function (v) {
        view = v;
        if (v.pending) return ask(false);
        render(notice);
      });
    }).catch(function (e) {
      show(note(e.status === 404 ? t('gone') : t('offline')), e.status === 404 ? null : el('button', { class: 'btn', onclick: load }, t('retry')));
    });
  }

  // "Do you want to be their buddy?" Accept links them (with the name the owner will see).
  function ask(ignored) {
    var v = view;
    var name = v.ownerName;
    if (ignored) {
      return show(
        note(t('ignored', { name: name })),
        el('p', { class: 'leave' }, el('button', { class: 'link', onclick: function () { ask(false); } }, t('changedMind'))),
      );
    }
    var input = el('input', { type: 'text', maxlength: '24', value: v.buddyName || '', placeholder: t('namePlaceholder'), 'aria-label': t('nameAsk', { name: name }), autocomplete: 'given-name' });
    var problem = el('p', { class: 'muted small', role: 'status' });
    var form = el(
      'form',
      { class: 'card ask', onsubmit: function (ev) {
        ev.preventDefault();
        var value = input.value.trim();
        if (!value) { input.focus(); return; }
        call('web_accept', { name: value }).then(function () {
          return call('web_view', { optIn: 1 }).then(function (next) { view = next; render('accepted'); });
        }, function () { problem.textContent = t('offline'); });
      } },
      el('h1', null, t('askTitle', { name: name })),
      el('p', null, t('askBody')),
      el('label', { class: 'big' }, t('nameAsk', { name: name })),
      el('div', { class: 'row' }, input),
      el('div', { class: 'row' }, el('button', { class: 'btn', type: 'submit' }, t('accept')), el('button', { class: 'link', type: 'button', onclick: function () { ask(true); } }, t('ignore'))),
      problem,
    );
    show(form);
  }

  function render(notice) {
    var v = view;
    var name = v.ownerName;
    var week = v.week;
    var parts = [];
    if (notice) parts.push(el('div', { class: 'notice', role: 'status' }, t(notice, { name: name })));

    // What should they call you (once).
    if (!v.buddyName) {
      var input = el('input', { type: 'text', maxlength: '24', placeholder: t('namePlaceholder'), 'aria-label': t('nameAsk', { name: name }), autocomplete: 'given-name' });
      parts.push(
        el('form', { class: 'card ask', onsubmit: function (ev) {
          ev.preventDefault();
          var value = input.value.trim();
          if (!value) return;
          call('web_name', { name: value }).then(function () { v.buddyName = value; render(); });
        } }, el('label', { class: 'big' }, t('nameAsk', { name: name })), el('div', { class: 'row' }, input, el('button', { class: 'btn', type: 'submit' }, t('save')))),
      );
    }

    parts.push(el('h1', null, t('title', { name: name })));
    parts.push(el('p', { class: 'lede' }, week.total ? t('summary', { done: week.done, total: week.total }) : t('nothing')));
    if (week.paused) parts.push(el('p', { class: 'muted' }, t('paused', { name: name })));

    // The week, newest day first.
    week.days.forEach(function (day) {
      if (!day.items.length && !day.rest) return;
      var list = el('div', { class: 'day' }, el('h2', null, day.label));
      if (day.rest && !day.items.length) list.appendChild(el('p', { class: 'muted' }, t('rest')));
      day.items.forEach(function (item) { list.appendChild(itemCard(item)); });
      parts.push(list);
    });

    if (!week.paused) parts.push(cheerCard(name));
    parts.push(alertsCard(name));
    parts.push(el('p', { class: 'leave' }, el('button', { class: 'link', onclick: function () {
      if (!confirm(t('leaveConfirm', { name: name }))) return;
      call('web_leave').then(function () { show(note(t('left', { name: name }))); });
    } }, t('leave', { name: name }))));
    show.apply(null, parts);
  }

  function itemCard(item) {
    var done = item.status === 'done';
    var missed = item.status === 'missed';
    var detail = item.upcoming ? t('upcoming', { time: item.time }) : item.status === 'due' ? t('notYet', { time: item.time }) : done && item.photo ? item.time + ' · ' + t('photo') : item.time;
    var card = el(
      'div',
      { class: 'item ' + item.status },
      el('span', { class: 'mark', 'aria-hidden': 'true' }, done ? '✓' : missed ? '✕' : item.status === 'silenced' ? '–' : '·'),
      el('div', null, el('p', { class: 'sentence' }, item.sentence), el('p', { class: 'muted small' }, detail)),
    );
    if (done || missed) {
      var row = el('div', { class: 'reactions' });
      EMOJIS.forEach(function (e) {
        row.appendChild(el('button', { class: 'emoji' + (item.reaction === e ? ' on' : ''), 'aria-pressed': item.reaction === e ? 'true' : 'false', 'aria-label': t('reactWith', { emoji: e }), onclick: function () {
          var before = item.reaction;
          item.reaction = e;
          render();
          call('web_react', { slotId: item.id, emoji: e }).then(function () { toast(t('cheerSentTo', { name: view.ownerName })); }, function () { item.reaction = before; render(); });
        } }, e));
      });
      card.appendChild(row);
    }
    return card;
  }

  // A short note at the bottom of the screen that fades by itself: "Your cheer has been sent to Mel".
  var toastTimer = null;
  function toast(text) {
    var box = document.getElementById('toast');
    if (!box) {
      box = el('div', { id: 'toast', class: 'toast', role: 'status', 'aria-live': 'polite' });
      document.body.appendChild(box);
    }
    box.textContent = text;
    box.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.classList.remove('on'); }, 3200);
  }

  function cheerCard(name) {
    var card = el('div', { class: 'card' }, el('h2', null, t('cheerTitle', { name: name })));
    if (view.cheersLeft <= 0) {
      card.appendChild(el('p', { class: 'muted' }, t('cheersDone')));
      return card;
    }
    var emojis = el('div', { class: 'reactions big-emoji' });
    EMOJIS.forEach(function (e) { emojis.appendChild(el('button', { class: 'emoji', 'aria-label': t('reactWith', { emoji: e }), onclick: function () { cheer({ emoji: e }, e); } }, e)); });
    var chips = el('div', { class: 'chips' });
    PHRASES.forEach(function (p) { chips.appendChild(el('button', { class: 'chip', onclick: function () { cheer({ phrase: p }, t('phrase_' + p)); } }, t('phrase_' + p))); });
    card.appendChild(emojis);
    card.appendChild(chips);
    // Or their own words (checked before it's passed on: kind notes only, no links).
    var box = el('input', { type: 'text', maxlength: '200', placeholder: t('messagePlaceholder'), 'aria-label': t('messageLabel', { name: name }) });
    var problem = el('p', { class: 'muted small', role: 'status' });
    var sendBtn = el('button', { class: 'btn', type: 'submit' }, t('send'));
    card.appendChild(el('form', { class: 'message', onsubmit: function (ev) {
      ev.preventDefault();
      var value = box.value.trim();
      if (!value || sendBtn.disabled) return;
      sendBtn.disabled = true;
      problem.textContent = '';
      call('web_react', { message: value }).then(function (r) {
        view.cheersLeft = r.cheersLeft;
        render();
        toast(t('cheerSentTo', { name: view.ownerName }));
      }, function (e) {
        sendBtn.disabled = false;
        problem.textContent = e.status === 422 ? t('messageNotAllowed') : e.status === 429 ? t('cheersDone') : t('offline');
      });
    } }, el('div', { class: 'row' }, box, sendBtn), problem));
    return card;
  }
  function cheer(fields, label) {
    call('web_react', fields).then(function (r) {
      view.cheersLeft = r.cheersLeft;
      render();
      toast(t('cheerSentTo', { name: view.ownerName }));
    }, function () {});
  }

  function storeLink() {
    var ua = navigator.userAgent;
    var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    // Android goes straight to Google Play: AppsFlyer's OneLink answered "The app you are looking
    // for is unavailable" on Android (2026-12-08), even after its store status was refreshed.
    // The invite rides in Play's install referrer (it ends CONFIG.play, encoded), and iWill 1.0.8+
    // opens it on first launch; older versions ignore it, and the code on this page still works.
    if (/Android/.test(ua)) return auth.token ? CONFIG.play + encodeURIComponent('&buddy=' + auth.token) : CONFIG.play;
    if (CONFIG.oneLink && auth.token) return CONFIG.oneLink + (CONFIG.oneLink.indexOf('?') < 0 ? '?' : '&') + 'pid=buddy&deep_link_value=' + encodeURIComponent('buddy:' + auth.token);
    if (ios) return CONFIG.appStore;
    if (/Android/.test(ua)) return CONFIG.play;
    return null;
  }

  function alertsCard(name) {
    var v = view;
    var card = el('div', { class: 'card' }, el('h2', null, t('alertsTitle', { name: name })));
    if (v.inApp) {
      card.appendChild(el('p', null, t('inApp')));
    } else {
      card.appendChild(el('p', null, t('alertsBody')));
      var link = storeLink();
      if (link) card.appendChild(el('p', null, el('a', { class: 'btn', href: link }, t('getApp'))));
      else card.appendChild(el('div', { class: 'badges' }, el('a', { href: CONFIG.appStore }, el('img', { src: '/assets/app-store-badge.svg', alt: 'App Store', width: '162', height: '54' })), el('a', { href: CONFIG.play }, el('img', { src: '/assets/google-play-badge.png', alt: 'Google Play', width: '207', height: '80' }))));
      if (auth.token) card.appendChild(el('p', null, el('a', { class: 'link', href: 'iwill://buddy/join?t=' + encodeURIComponent(auth.token) }, t('openApp'))));
      card.appendChild(el('p', { class: 'muted small' }, t('codeHelp', { code: v.code })));
    }
    if (v.emailAvailable) {
      if (v.email === 'on') {
        card.appendChild(el('p', null, t('emailOn') + ' ', el('button', { class: 'link', onclick: function () {
          call('web_email_off').then(function () { v.email = 'none'; render('emailStopped'); }, function () {});
        } }, t('emailStop'))));
      } else if (v.email === 'pending') {
        card.appendChild(el('p', { class: 'muted' }, t('emailSent')));
      } else {
        var email = el('input', { type: 'email', placeholder: t('emailPlaceholder'), 'aria-label': t('emailTitle'), autocomplete: 'email' });
        var problem = el('p', { class: 'muted small', role: 'status' });
        card.appendChild(el('h3', null, t('emailTitle')));
        card.appendChild(el('form', { class: 'row', onsubmit: function (ev) {
          ev.preventDefault();
          call('web_email', { email: email.value }).then(function () { v.email = 'pending'; render(); }, function (e) { problem.textContent = e.message === 'email' ? t('emailBad') : t('offline'); });
        } }, email, el('button', { class: 'btn', type: 'submit' }, t('emailButton'))));
        card.appendChild(problem);
      }
    }
    return card;
  }

  load();
})();
