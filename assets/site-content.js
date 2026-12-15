/* Live content for the CV page.
 *
 * The page ships with its text written into index.html. This script reads the
 * same content from Supabase (site_content, skills, certificates) and overrides
 * the static HTML when the database answers. If the database cannot be reached,
 * or a table is empty, nothing is replaced and the page stays exactly as it is.
 *
 * Order of preference, same as the work section:
 *   live rows -> this browser's last copy (localStorage) -> the static HTML.
 */
(function () {
  var cfg = window.SUPABASE_CONFIG;
  if (!cfg || !window.fetch) return;

  var CACHE_KEY = 'portfolio_content_v2';
  var TIMEOUT_MS = 9000;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Text is written as text, not HTML. A newline in a value becomes a line
     break, which is how the stack line and the role phrases are stored. */
  function html(s) {
    return esc(s).replace(/\r?\n/g, '<br>');
  }

  function splitList(s) {
    return String(s == null ? '' : s).split(/\r?\n|\|/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function langOf(el) {
    return el.classList.contains('en') ? 'en' : 'ar';
  }

  function valueFor(row, lang) {
    if (!row) return null;
    var v = lang === 'en' ? (row.value_en || row.value_ar) : (row.value_ar || row.value_en);
    return v == null || v === '' ? null : v;
  }

  /* ---------- text ---------- */
  function applyContent(rows) {
    var map = {};
    (rows || []).forEach(function (r) { if (r && r.key) map[r.key] = r; });

    var els = document.querySelectorAll('[data-c]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var key = el.getAttribute('data-c');
      var row = map[key];
      if (!row) continue;

      if (key === 'hero.role') {
        /* the hero line is typed out from a list of phrases */
        var arList = splitList(row.value_ar);
        var enList = splitList(row.value_en);
        if (window.__setRolePhrases) window.__setRolePhrases(arList, enList);
        var first = langOf(el) === 'en' ? (enList[0] || arList[0]) : (arList[0] || enList[0]);
        if (first) el.textContent = first;
        continue;
      }

      var val = valueFor(row, langOf(el));
      if (val == null) continue;
      el.innerHTML = html(val);
      if (el.hasAttribute('data-count')) el.setAttribute('data-count', String(val).replace(/[^\d.-]/g, ''));
    }
  }

  /* ---------- contact details ---------- */
  function applyContact(map) {
    var email = map['contact.email'] ? (map['contact.email'].value_ar || '') : '';
    var wa = map['contact.whatsapp'] ? (map['contact.whatsapp'].value_ar || '') : '';
    var digits = String(wa).replace(/[^\d]/g, '');

    if (email) {
      var mails = document.querySelectorAll('a[href^="mailto:"]');
      for (var i = 0; i < mails.length; i++) mails[i].setAttribute('href', 'mailto:' + email);
    }
    if (digits) {
      var was = document.querySelectorAll('a[href*="wa.me/"]');
      for (var j = 0; j < was.length; j++) was[j].setAttribute('href', 'https://wa.me/' + digits);
    }
  }

  /* ---------- skills ---------- */
  function renderSkills(rows) {
    var box = document.querySelector('[data-region="skills"]');
    if (!box || !rows || !rows.length) return;
    var out = '';
    rows.forEach(function (s, i) {
      var n = ('0' + (i + 1)).slice(-2);
      out += '<article class="skill">' +
        '<span class="skill-n">' + n + '</span>' +
        '<h3 class="skill-name" dir="ltr">' + esc(s.name) + '</h3>' +
        '<p class="skill-d"><span class="ar">' + esc(s.desc_ar || s.desc_en || '') + '</span>' +
        '<span class="en">' + esc(s.desc_en || s.desc_ar || '') + '</span></p>' +
        (s.cert_no ? '<p class="skill-cert"><span class="ar">شهادة</span><span class="en">Cert</span> ' +
          '<span class="ltr mono" dir="ltr">' + esc(s.cert_no) + '</span></p>' : '') +
        '</article>';
    });
    box.innerHTML = out;
    stamp(box);
  }

  /* ---------- certificates ---------- */
  function renderCerts(rows) {
    var box = document.querySelector('[data-region="certs"]');
    if (!box || !rows || !rows.length) return;
    var out = '';
    rows.forEach(function (c) {
      var shot = c.thumb_url
        ? '<a class="cert-shot" href="' + esc(c.pdf_url || c.thumb_url) + '" target="_blank" rel="noopener" aria-label="' + esc(c.title) + '">' +
          '<img src="' + esc(c.thumb_url) + '" alt="' + esc(c.title) + '" width="760" height="537" loading="lazy"></a>'
        : '';
      out += '<article class="cert">' + shot +
        '<div class="cert-body">' +
        '<h3 dir="ltr">' + esc(c.title) + '</h3>' +
        '<p class="cert-meta"><span class="ar">' + esc(c.meta_ar || c.meta_en || '') + '</span>' +
        '<span class="en">' + esc(c.meta_en || c.meta_ar || '') + '</span></p>' +
        (c.number ? '<p class="cert-no"><span class="ar">رقم الشهادة</span><span class="en">No.</span> ' +
          '<span class="ltr mono" dir="ltr">' + esc(c.number) + '</span></p>' : '') +
        '<p class="cert-links">' +
        (c.pdf_url ? '<a href="' + esc(c.pdf_url) + '" target="_blank" rel="noopener"><span class="ar">فتح الشهادة</span><span class="en">Open PDF</span></a>' : '') +
        (c.verify_url ? '<a href="' + esc(c.verify_url) + '" target="_blank" rel="noopener"><span class="ar">التحقق</span><span class="en">Verify</span></a>' : '') +
        '</p></div></article>';
    });
    box.innerHTML = out;
    stamp(box);
  }

  /* replaced children need their stagger index back, and the section's own
     reveal (IntersectionObserver on the container) still does the animating */
  function stamp(box) {
    Array.prototype.forEach.call(box.children, function (ch, i) {
      ch.style.setProperty('--i', i);
    });
  }

  /* ---------- items he added: about paragraphs, hero points, side card ---------- */
  function renderItems(rows) {
    var groups = { about_para: [], hero_meta: [], side_fact: [] };
    (rows || []).forEach(function (r) { if (r && groups[r.kind]) groups[r.kind].push(r); });

    function pair(r, field) {
      return {
        ar: r[field + '_ar'] || r[field + '_en'] || '',
        en: r[field + '_en'] || r[field + '_ar'] || ''
      };
    }

    var paras = document.querySelector('[data-region="about_paras"]');
    if (paras && groups.about_para.length) {
      paras.innerHTML = groups.about_para.map(function (r) {
        var v = pair(r, 'body');
        return '<p><span class="ar">' + html(v.ar) + '</span><span class="en">' + html(v.en) + '</span></p>';
      }).join('');
    }

    var meta = document.querySelector('[data-region="hero_meta"]');
    if (meta && groups.hero_meta.length) {
      meta.innerHTML = groups.hero_meta.map(function (r) {
        var v = pair(r, 'body');
        return '<li><span class="ar">' + html(v.ar) + '</span><span class="en">' + html(v.en) + '</span></li>';
      }).join('');
    }

    /* the contact fact stays as written in the page: it carries the links */
    var side = document.querySelector('.about-side');
    var contact = document.getElementById('sideContact');
    if (side && contact && groups.side_fact.length) {
      Array.prototype.forEach.call(side.querySelectorAll('.fact.dyn'), function (el) {
        el.parentNode.removeChild(el);
      });
      groups.side_fact.forEach(function (r) {
        var t = pair(r, 'title'), v = pair(r, 'body');
        var div = document.createElement('div');
        div.className = 'fact dyn';
        div.innerHTML = '<dt><span class="ar">' + esc(t.ar) + '</span><span class="en">' + esc(t.en) + '</span></dt>' +
          '<dd><span class="ar">' + html(v.ar) + '</span><span class="en">' + html(v.en) + '</span></dd>';
        side.insertBefore(div, contact);
      });
    }
  }

  /* ---------- load ---------- */
  function apply(data) {
    var map = {};
    (data.content || []).forEach(function (r) { if (r && r.key) map[r.key] = r; });
    applyContent(data.content);
    applyContact(map);
    renderSkills(data.skills);
    renderCerts(data.certs);
    renderItems(data.items);
  }

  function cached() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      return d && d.content && d.content.length ? d : null;
    } catch (e) { return null; }
  }

  function run() {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;
    var opts = controller ? { signal: controller.signal } : undefined;

    function getWith(path) {
      return fetch(cfg.url + '/rest/v1/' + path, {
        headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey },
        signal: opts && opts.signal
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
    }

    Promise.all([
      getWith('site_content?select=key,value_ar,value_en'),
      getWith('skills?select=*&order=sort_order.asc,created_at.asc'),
      getWith('certificates?select=*&order=sort_order.asc,created_at.asc'),
      getWith('site_items?select=kind,title_ar,title_en,body_ar,body_en&order=sort_order.asc,created_at.asc')
    ]).then(function (res) {
      if (timer) clearTimeout(timer);
      var data = { content: res[0] || [], skills: res[1] || [], certs: res[2] || [], items: res[3] || [] };
      apply(data);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (e) {}
    }).catch(function () {
      if (timer) clearTimeout(timer);
      var old = cached();
      if (old) apply(old);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
