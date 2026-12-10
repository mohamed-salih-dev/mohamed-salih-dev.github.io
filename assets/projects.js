/* Work section: reads published projects from Supabase and renders the cards. */
(function () {
  var cfg = window.SUPABASE_CONFIG;
  var grid = document.getElementById('projects');
  var empty = document.getElementById('work-empty');
  if (!cfg || !grid) return;

  var modal = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ytId(u) {
    var m = String(u).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : '';
  }
  function vimeoId(u) {
    var m = String(u).match(/vimeo\.com\/(?:video\/)?(\d{6,})/);
    return m ? m[1] : '';
  }

  function embedUrl(p) {
    if (p.video_type === 'youtube') {
      var id = ytId(p.video_url || '');
      return id ? 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0' : '';
    }
    if (p.video_type === 'vimeo') {
      var vid = vimeoId(p.video_url || '');
      return vid ? 'https://player.vimeo.com/video/' + vid + '?autoplay=1' : '';
    }
    return '';
  }

  function openVideo(p) {
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'vmodal';
      modal.innerHTML = '<div class="vmodal-in"><button class="vmodal-x" type="button" aria-label="إغلاق / Close">✕</button><div class="vmodal-body"></div></div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target.className === 'vmodal-x') closeVideo();
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeVideo(); });
    }
    var body = modal.querySelector('.vmodal-body');
    var html = '';
    if (p.video_type === 'file' && p.video_url) {
      html = '<video src="' + esc(p.video_url) + '" controls autoplay playsinline></video>';
    } else {
      var src = embedUrl(p);
      if (!src) return;
      html = '<iframe src="' + esc(src) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    }
    body.innerHTML = html;
    modal.classList.add('open');
    document.documentElement.style.overflow = 'hidden';
  }

  function closeVideo() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.querySelector('.vmodal-body').innerHTML = '';
    document.documentElement.style.overflow = '';
  }

  function initials(t) {
    var s = String(t || '').trim();
    return s ? s.slice(0, 2) : '★';
  }

  function card(p) {
    var el = document.createElement('article');
    el.className = 'proj';

    var hasVideo = !!(p.video_type && p.video_type !== 'none' && p.video_url);
    var shot = document.createElement(hasVideo ? 'button' : 'div');
    shot.className = 'proj-shot';
    if (hasVideo) shot.type = 'button';
    var img = p.thumb_url
      ? '<img src="' + esc(p.thumb_url) + '" alt="' + esc(p.title_ar || p.title_en) + '" loading="lazy">'
      : '<span class="proj-fallback">' + esc(initials(p.title_ar || p.title_en)) + '</span>';
    shot.innerHTML = img + (hasVideo ? '<span class="proj-play" aria-hidden="true"></span>' : '');
    if (hasVideo) shot.addEventListener('click', function () { openVideo(p); });

    var body = document.createElement('div');
    body.className = 'proj-body';
    var title = '<h3><span class="ar">' + esc(p.title_ar || p.title_en) + '</span><span class="en">' + esc(p.title_en || p.title_ar) + '</span></h3>';
    var desc = (p.desc_ar || p.desc_en)
      ? '<p class="proj-d"><span class="ar">' + esc(p.desc_ar || p.desc_en) + '</span><span class="en">' + esc(p.desc_en || p.desc_ar) + '</span></p>'
      : '';
    var links = '<div class="proj-links">';
    if (hasVideo) links += '<button type="button" class="proj-open"><span class="ar">شاهد الفيديو</span><span class="en">Watch the video</span></button>';
    if (p.live_url) links += '<a href="' + esc(p.live_url) + '" target="_blank" rel="noopener"><span class="ar">زيارة المشروع</span><span class="en">Visit the project</span></a>';
    links += '</div>';
    body.innerHTML = title + desc + links;

    var openBtn = body.querySelector('.proj-open');
    if (openBtn) openBtn.addEventListener('click', function () { openVideo(p); });

    el.appendChild(shot);
    el.appendChild(body);
    return el;
  }

  var cacheKey = 'portfolio_projects_v1';

  function render(rows) {
    grid.innerHTML = '';
    if (!rows || !rows.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    rows.forEach(function (p) { grid.appendChild(card(p)); });
  }

  function cachedRows() {
    try {
      var saved = localStorage.getItem(cacheKey);
      if (saved === null) return null;
      var rows = JSON.parse(saved);
      return Array.isArray(rows) ? rows : null;
    } catch (_) {
      return null;
    }
  }

  /* Snapshot written by scripts/snapshot.mjs and committed with the site. It is
     the last resort before the placeholder: it only renders when the live
     database cannot be reached and this browser has no copy of its own. */
  function snapshotRows() {
    return fetch(new URL('assets/projects-snapshot.json', document.baseURI).href)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        var rows = Array.isArray(data) ? data : (data && Array.isArray(data.projects) ? data.projects : null);
        if (!rows || !rows.length) throw new Error('Snapshot has no projects');
        return rows;
      });
  }

  function fallback() {
    var cached = cachedRows();
    // A cached list with rows in it is what this browser last saw live. An empty
    // cached list means it loaded the page while the section was still empty, so
    // it falls through to the snapshot instead of pinning an empty section.
    if (cached && cached.length) { render(cached); return; }
    snapshotRows()
      .then(function (rows) { render(rows); })
      .catch(function () { render(null); });
  }

  var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timeout = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;

  fetch(cfg.url + '/rest/v1/projects?select=*&published=eq.true&order=sort_order.asc,created_at.desc', {
    headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey },
    signal: controller ? controller.signal : undefined
  })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (rows) {
      if (!Array.isArray(rows)) throw new Error('Invalid projects response');
      if (timeout) clearTimeout(timeout);
      try { localStorage.setItem(cacheKey, JSON.stringify(rows)); } catch (_) {}
      render(rows);
    })
    .catch(function () {
      if (timeout) clearTimeout(timeout);
      fallback();
    });
})();
