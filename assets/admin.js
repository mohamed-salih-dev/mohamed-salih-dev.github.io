/* Admin for the CV site: projects, page text, skills, certificates.
 *
 * Everything except the projects list is stored in Supabase:
 *   site_content  key/value rows, Arabic and English
 *   skills        one row per skill, sort_order controls the order
 *   certificates  one row per certificate, sort_order controls the order
 * Reads are open to anyone, writes are limited to the signed-in owner by RLS.
 */
(function () {
  var cfg = window.SUPABASE_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var loginCard = $('loginCard'), appCard = $('appCard'), signOutBtn = $('signOutBtn');
  var loginMsg = $('loginMsg');

  if (!cfg || !window.supabase) {
    loginMsg.className = 'msg err';
    loginMsg.textContent = 'مش قادر أحمّل مكتبة قاعدة البيانات. اتأكد من النت وحدّث الصفحة.';
    return;
  }
  var sb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });

  var state = {
    proj: { id: null, thumb: null, video: null },
    projects: [],
    skills: [],
    certs: [],
    content: {},
    skillId: null,
    certId: null,
    items: [],
    itemEdit: {}
  };

  function show(el, kind, text) { el.className = 'msg ' + kind; el.textContent = text; }
  function clear(el) { el.className = 'msg'; el.textContent = ''; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function upload(file, prefix) {
    var ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    var path = prefix + '/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    return sb.storage.from(cfg.bucket).upload(path, file, { contentType: file.type || undefined, upsert: false })
      .then(function (res) {
        if (res.error) throw res.error;
        return sb.storage.from(cfg.bucket).getPublicUrl(path).data.publicUrl;
      });
  }

  /* ---------------- auth ---------------- */
  /* الدخول باسم مستخدم: حط اليوزر والإيميل هنا وخلاص.
     مادام username فاضي، الخانة بتشتغل بالإيميل زي ما هي بالظبط. */
  var LOGIN_ALIAS = { username: '', email: '' };

  function resolveEmail(input) {
    var v = String(input || '').trim();
    if (LOGIN_ALIAS.username && v.toLowerCase() === LOGIN_ALIAS.username.toLowerCase()) {
      return LOGIN_ALIAS.email;
    }
    return v;
  }

  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    clear(loginMsg);
    var btn = $('loginBtn'); btn.disabled = true; btn.textContent = 'بيدخل…';
    sb.auth.signInWithPassword({ email: resolveEmail($('email').value), password: $('password').value })
      .then(function (res) {
        if (res.error) throw res.error;
        $('password').value = '';
        enterApp(res.data.session);
      })
      .catch(function (err) {
        show(loginMsg, 'err', err && err.message === 'Invalid login credentials'
          ? 'الإيميل أو الباسورد غلط.'
          : ('مشكلة في الدخول: ' + (err && err.message ? err.message : 'حاول تاني')));
      })
      .then(function () { btn.disabled = false; btn.textContent = 'دخول'; });
  });

  // A forgotten password: Supabase sends him the reset mail, he sets a new one, then signs in here.
  var forgotBtn = document.getElementById('forgotBtn');
  if (forgotBtn) {
    forgotBtn.addEventListener('click', function () {
      var email = resolveEmail($('email').value);
      clear(loginMsg);
      if (!email) { show(loginMsg, 'err', 'اكتب إيميلك الأول.'); return; }
      forgotBtn.disabled = true;
      sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })
        .then(function (res) {
          if (res.error) throw res.error;
          show(loginMsg, 'ok', 'بعتنا لك لينك على الإيميل تحدد منه باسورد جديد، وبعدها ادخل بيه.');
        })
        .catch(function (err) {
          show(loginMsg, 'err', 'مش قادر أبعت اللينك: ' + (err && err.message ? err.message : 'حاول تاني'));
        })
        .then(function () { forgotBtn.disabled = false; });
    });
  }

  signOutBtn.addEventListener('click', function () {
    sb.auth.signOut().then(function () { location.reload(); });
  });

  function enterApp(session) {
    if (!session) { loginCard.hidden = false; appCard.hidden = true; signOutBtn.hidden = true; return; }
    loginCard.hidden = true; appCard.hidden = false; signOutBtn.hidden = false;
    loadAll();
  }

  // A recovery link from the reset mail lands here with type=recovery: set the new password first.
  var resetCard = document.getElementById('resetCard');
  var resetForm = document.getElementById('resetForm');
  if (resetForm) {
    resetForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var a = $('newPass').value, b = $('newPass2').value;
      clear($('resetMsg'));
      if (a.length < 8) { show($('resetMsg'), 'err', 'الباسورد لازم ٨ حروف على الأقل.'); return; }
      if (a !== b) { show($('resetMsg'), 'err', 'الباسوردين مش زي بعض.'); return; }
      var rb = $('resetBtn'); rb.disabled = true; rb.textContent = 'بيحفظ…';
      sb.auth.updateUser({ password: a })
        .then(function (res) {
          if (res.error) throw res.error;
          show($('resetMsg'), 'ok', 'الباسورد اتغير. هتدخل بيه دلوقتي.');
          setTimeout(function () { location.href = location.origin + location.pathname; }, 1400);
        })
        .catch(function (err) {
          show($('resetMsg'), 'err', 'مش قادر أحفظ الباسورد: ' + (err && err.message ? err.message : 'حاول تاني'));
        })
        .then(function () { rb.disabled = false; rb.textContent = 'حفظ الباسورد'; });
    });
  }

  function inRecovery() {
    return (location.hash || '').indexOf('type=recovery') !== -1;
  }

  sb.auth.getSession().then(function (res) {
    if (inRecovery() && resetCard) {
      loginCard.hidden = true;
      appCard.hidden = true;
      signOutBtn.hidden = true;
      resetCard.hidden = false;
      return;
    }
    enterApp(res && res.data ? res.data.session : null);
  });

  /* ---------------- tabs ---------------- */
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
    tab.addEventListener('click', function () {
      var name = tab.getAttribute('data-tab');
      Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
        t.classList.toggle('active', t === tab);
      });
      Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (p) {
        p.hidden = p.id !== 'panel-' + name;
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  /* ================= page text ================= */
  var GROUPS = [
    { title: 'أول الشاشة (الهيرو)', items: [
      { key: 'hero.pill', label: 'الشريط الصغير فوق الاسم' },
      { key: 'hero.name1', label: 'الاسم — السطر الأول' },
      { key: 'hero.name2', label: 'الاسم — السطر التاني' },
      { key: 'hero.role', label: 'المسمى الوظيفي', hint: 'سطر لكل صيغة — بيتكتبوا واحدة ورا التانية فوق', multi: true },
      { key: 'hero.lede', label: 'السطر التعريفي تحت الاسم', multi: true },
      { key: 'btn_email', label: 'نص زر الإيميل' },
      { key: 'btn_whatsapp', label: 'نص زر واتساب' }
    ]},
    { title: 'قسم النبذة', items: [
      { key: 'about.title', label: 'عنوان القسم' },
      { key: 'about.sub', label: 'السطر تحت العنوان' },
      { key: 'about.stat1_n', label: 'الرقم الكبير — الأول', one: true },
      { key: 'about.stat1_l', label: 'وصف الرقم — الأول' },
      { key: 'about.stat2_n', label: 'الرقم الكبير — التاني', one: true },
      { key: 'about.stat2_l', label: 'وصف الرقم — التاني' },
      { key: 'about.stat3_n', label: 'الرقم الكبير — التالت', one: true },
      { key: 'about.stat3_l', label: 'وصف الرقم — التالت' },
      { key: 'about.fact4_t', label: 'بطاقة جانبية: عنوان التواصل' }
    ]},
    { title: 'عناوين الأقسام', items: [
      { key: 'skills.title', label: 'عنوان قسم المهارات' },
      { key: 'skills.sub', label: 'السطر تحت عنوان المهارات' },
      { key: 'work.title', label: 'عنوان قسم الأعمال' },
      { key: 'work.sub', label: 'السطر تحت عنوان الأعمال' },
      { key: 'work.empty_tag', label: 'اللافتة الصغيرة لما مفيش مشاريع' },
      { key: 'work.empty_text', label: 'كلام «قيد الإضافة»', multi: true },
      { key: 'certs.title', label: 'عنوان قسم الشهادات' },
      { key: 'certs.sub', label: 'السطر تحت عنوان الشهادات' },
      { key: 'contact.title', label: 'عنوان قسم التواصل' },
      { key: 'contact.lede', label: 'كلام قسم التواصل', multi: true }
    ]},
    { title: 'آخر الصفحة', items: [
      { key: 'footer.name', label: 'الاسم في الفوتر' }
    ]},
    { title: 'بيانات التواصل', items: [
      { key: 'contact.email', label: 'الإيميل اللي بيتكتب على الصفحة', one: true, dir: 'ltr' },
      { key: 'contact.whatsapp', label: 'رقم واتساب', hint: 'أرقام بس بكود الدولة، مثال 201022199563', one: true, dir: 'ltr' },
      { key: 'contact.phone_display', label: 'شكل الرقم اللي بيتعرض', one: true, dir: 'ltr' }
    ]}
  ];

  var FIELD_INPUTS = [];

  function renderContentFields() {
    var host = $('contentGroups');
    host.innerHTML = '';
    FIELD_INPUTS = [];

    GROUPS.forEach(function (group) {
      var box = document.createElement('div');
      box.className = 'group';
      box.innerHTML = '<h3>' + esc(group.title) + '</h3>';
      host.appendChild(box);

      group.items.forEach(function (item) {
        var row = state.content[item.key] || { value_ar: '', value_en: '' };
        var wrap = document.createElement('div');
        wrap.className = 'fld';
        var hint = item.hint ? ' <span class="hint">(' + esc(item.hint) + ')</span>' : '';
        var tag = item.multi ? 'textarea' : 'input';
        var dirAttr = item.dir ? ' dir="' + item.dir + '"' : '';

        /* keys contain dots, so the inputs are looked up by id, not by a
           CSS selector: '#c_hero.pill' would mean something else entirely */
        if (item.one) {
          wrap.innerHTML = '<label>' + esc(item.label) + hint + '</label>' +
            '<' + tag + ' id="c_' + item.key + '"' + dirAttr + '></' + tag + '>';
        } else {
          wrap.innerHTML = '<label>' + esc(item.label) + hint + '</label>' +
            '<div class="pair">' +
            '<div><span class="hint">عربي</span><' + tag + ' id="c_' + item.key + '_ar"></' + tag + '></div>' +
            '<div><span class="hint">English</span><' + tag + ' id="c_' + item.key + '_en" dir="ltr"></' + tag + '></div>' +
            '</div>';
        }
        box.appendChild(wrap);

        if (item.one) {
          var el = document.getElementById('c_' + item.key);
          el.value = row.value_ar || row.value_en || '';
          FIELD_INPUTS.push({ item: item, ar: el, en: null });
        } else {
          var arEl = document.getElementById('c_' + item.key + '_ar');
          var enEl = document.getElementById('c_' + item.key + '_en');
          arEl.value = row.value_ar || '';
          enEl.value = row.value_en || '';
          FIELD_INPUTS.push({ item: item, ar: arEl, en: enEl });
        }
      });
    });
  }

  $('saveContentBtn').addEventListener('click', function () {
    var msg = $('contentMsg'), saved = $('contentSaved');
    clear(msg); saved.textContent = '';
    var btn = $('saveContentBtn'); btn.disabled = true; btn.textContent = 'بيحفظ…';

    var now = new Date().toISOString();
    var rows = FIELD_INPUTS.map(function (f) {
      var ar = f.ar.value;
      var en = f.en ? f.en.value : ar;
      return { key: f.item.key, value_ar: ar, value_en: en, updated_at: now };
    });

    sb.from('site_content').upsert(rows, { onConflict: 'key' }).then(function (res) {
      if (res.error) throw res.error;
      rows.forEach(function (r) { state.content[r.key] = r; });
      show(msg, 'ok', 'اتحفظ. حدّث صفحة الموقع وهتلاقي التعديل.');
    }).catch(function (err) {
      show(msg, 'err', 'مشكلة في الحفظ: ' + (err && err.message ? err.message : 'حاول تاني'));
    }).then(function () {
      btn.disabled = false; btn.textContent = 'حفظ النصوص';
    });
  });

  /* ================= skills ================= */
  function loadSkills() {
    return sb.from('skills').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true })
      .then(function (res) {
        if (res.error) { show($('skillMsg'), 'err', 'مشكلة في تحميل المهارات: ' + res.error.message); return; }
        state.skills = res.data || [];
        renderSkills();
      });
  }

  function renderSkills() {
    var body = $('skillsBody'), table = $('skillsTable'), muted = $('skillsMuted');
    body.innerHTML = '';
    if (!state.skills.length) { table.hidden = true; muted.hidden = false; muted.textContent = 'لسه مفيش مهارات في قاعدة البيانات.'; return; }
    muted.hidden = true; table.hidden = false;

    state.skills.forEach(function (s, i) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + (i + 1) + '</td>' +
        '<td><strong dir="ltr">' + esc(s.name) + '</strong><br><span class="hint">' + esc((s.desc_ar || '').slice(0, 60)) + '</span></td>' +
        '<td><span class="hint" dir="ltr">' + esc(s.cert_no || '—') + '</span></td>' +
        '<td><div class="mini">' +
        '<button class="ghost" type="button" data-up="' + s.id + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button class="ghost" type="button" data-down="' + s.id + '"' + (i === state.skills.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '</div></td>' +
        '<td><div class="mini"><button class="ghost" type="button" data-edit="' + s.id + '">تعديل</button>' +
        '<button class="danger" type="button" data-del="' + s.id + '">حذف</button></div></td>';
      body.appendChild(tr);
    });

    Array.prototype.forEach.call(body.querySelectorAll('[data-edit]'), function (b) {
      b.addEventListener('click', function () { editSkill(b.getAttribute('data-edit')); });
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-del]'), function (b) {
      b.addEventListener('click', function () { removeSkill(b.getAttribute('data-del')); });
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-up]'), function (b) {
      b.addEventListener('click', function () { moveSkill(b.getAttribute('data-up'), -1); });
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-down]'), function (b) {
      b.addEventListener('click', function () { moveSkill(b.getAttribute('data-down'), 1); });
    });
  }

  function resetSkillForm() {
    state.skillId = null;
    $('skillForm').reset();
    $('skillFormTitle').textContent = 'مهارة جديدة';
    $('skillSaveBtn').textContent = 'حفظ المهارة';
    $('skillResetBtn').hidden = true;
    clear($('skillMsg'));
  }

  function editSkill(id) {
    var s = state.skills.filter(function (r) { return r.id === id; })[0];
    if (!s) return;
    state.skillId = s.id;
    $('sk_name').value = s.name || '';
    $('sk_desc_ar').value = s.desc_ar || '';
    $('sk_desc_en').value = s.desc_en || '';
    $('sk_cert').value = s.cert_no || '';
    $('skillFormTitle').textContent = 'تعديل: ' + (s.name || '');
    $('skillSaveBtn').textContent = 'حفظ التعديل';
    $('skillResetBtn').hidden = false;
    clear($('skillMsg'));
    $('skillForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  $('skillResetBtn').addEventListener('click', resetSkillForm);

  $('skillForm').addEventListener('submit', function (e) {
    e.preventDefault();
    clear($('skillMsg'));
    var name = $('sk_name').value.trim();
    if (!name) { show($('skillMsg'), 'err', 'اسم المهارة مطلوب.'); return; }

    var btn = $('skillSaveBtn'); btn.disabled = true;
    var row = {
      name: name,
      desc_ar: $('sk_desc_ar').value.trim() || null,
      desc_en: $('sk_desc_en').value.trim() || null,
      cert_no: $('sk_cert').value.trim() || null
    };

    var job;
    if (state.skillId) {
      job = sb.from('skills').update(row).eq('id', state.skillId);
    } else {
      var maxOrder = state.skills.reduce(function (m, s) { return Math.max(m, s.sort_order || 0); }, -1);
      row.sort_order = maxOrder + 1;
      job = sb.from('skills').insert(row);
    }

    job.then(function (res) {
      if (res.error) throw res.error;
      var wasEdit = !!state.skillId;
      resetSkillForm();
      show($('skillMsg'), 'ok', wasEdit ? 'اتعدّلت.' : 'اتضافت. هتلاقيها في قسم المهارات على الموقع.');
      return loadSkills();
    }).catch(function (err) {
      show($('skillMsg'), 'err', 'مشكلة في الحفظ: ' + (err && err.message ? err.message : 'حاول تاني'));
    }).then(function () { btn.disabled = false; });
  });

  function removeSkill(id) {
    var s = state.skills.filter(function (r) { return r.id === id; })[0];
    if (!confirm('تحذف مهارة «' + ((s && s.name) || '') + '» من الموقع؟')) return;
    sb.from('skills').delete().eq('id', id).then(function (res) {
      if (res.error) { show($('skillMsg'), 'err', 'مشكلة في الحذف: ' + res.error.message); return; }
      show($('skillMsg'), 'ok', 'اتحذفت.');
      if (state.skillId === id) resetSkillForm();
      loadSkills();
    });
  }

  function moveSkill(id, dir) {
    var i = state.skills.map(function (s) { return s.id; }).indexOf(id);
    var j = i + dir;
    if (i < 0 || j < 0 || j >= state.skills.length) return;
    var a = state.skills[i], b = state.skills[j];
    var ao = a.sort_order, bo = b.sort_order;
    if (ao === bo) { ao = i; bo = j; }
    Promise.all([
      sb.from('skills').update({ sort_order: bo }).eq('id', a.id),
      sb.from('skills').update({ sort_order: ao }).eq('id', b.id)
    ]).then(function (res) {
      var bad = res.filter(function (r) { return r.error; })[0];
      if (bad) { show($('skillMsg'), 'err', 'مشكلة في الترتيب: ' + bad.error.message); return; }
      loadSkills();
    });
  }

  /* ================= certificates ================= */
  function loadCerts() {
    return sb.from('certificates').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true })
      .then(function (res) {
        if (res.error) { show($('certMsg'), 'err', 'مشكلة في تحميل الشهادات: ' + res.error.message); return; }
        state.certs = res.data || [];
        renderCerts();
      });
  }

  function renderCerts() {
    var body = $('certsBody'), table = $('certsTable'), muted = $('certsMuted');
    body.innerHTML = '';
    if (!state.certs.length) { table.hidden = true; muted.hidden = false; muted.textContent = 'لسه مفيش شهادات في قاعدة البيانات.'; return; }
    muted.hidden = true; table.hidden = false;

    state.certs.forEach(function (c, i) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + (c.thumb_url ? '<img class="thumb" src="' + esc(c.thumb_url) + '" alt="">' : '<span class="thumb"></span>') + '</td>' +
        '<td><strong dir="ltr">' + esc(c.title) + '</strong><br><span class="hint">' + esc(c.meta_ar || '') + '</span></td>' +
        '<td><span class="hint" dir="ltr">' + esc(c.number || '—') + '</span></td>' +
        '<td><div class="mini">' +
        '<button class="ghost" type="button" data-up="' + c.id + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button class="ghost" type="button" data-down="' + c.id + '"' + (i === state.certs.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '</div></td>' +
        '<td><div class="mini"><button class="ghost" type="button" data-edit="' + c.id + '">تعديل</button>' +
        '<button class="danger" type="button" data-del="' + c.id + '">حذف</button></div></td>';
      body.appendChild(tr);
    });

    Array.prototype.forEach.call(body.querySelectorAll('[data-edit]'), function (b) {
      b.addEventListener('click', function () { editCert(b.getAttribute('data-edit')); });
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-del]'), function (b) {
      b.addEventListener('click', function () { removeCert(b.getAttribute('data-del')); });
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-up]'), function (b) {
      b.addEventListener('click', function () { moveCert(b.getAttribute('data-up'), -1); });
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-down]'), function (b) {
      b.addEventListener('click', function () { moveCert(b.getAttribute('data-down'), 1); });
    });
  }

  function resetCertForm() {
    state.certId = null;
    $('certForm').reset();
    $('ctPdfState').textContent = 'مفيش ملف';
    $('ctThumbState').textContent = 'مفيش صورة';
    $('certFormTitle').textContent = 'شهادة جديدة';
    $('certSaveBtn').textContent = 'حفظ الشهادة';
    $('certResetBtn').hidden = true;
    clear($('certMsg'));
  }

  function editCert(id) {
    var c = state.certs.filter(function (r) { return r.id === id; })[0];
    if (!c) return;
    state.certId = c.id;
    $('ct_title').value = c.title || '';
    $('ct_number').value = c.number || '';
    $('ct_meta_ar').value = c.meta_ar || '';
    $('ct_meta_en').value = c.meta_en || '';
    $('ct_verify').value = c.verify_url || '';
    $('ct_order').value = c.sort_order || 0;
    $('ct_pdf').value = '';
    $('ct_thumb').value = '';
    $('ctPdfState').textContent = c.pdf_url ? 'فيه ملف محفوظ' : 'مفيش ملف';
    $('ctThumbState').textContent = c.thumb_url ? 'فيه صورة محفوظة' : 'مفيش صورة';
    $('certFormTitle').textContent = 'تعديل: ' + (c.title || '');
    $('certSaveBtn').textContent = 'حفظ التعديل';
    $('certResetBtn').hidden = false;
    clear($('certMsg'));
    $('certForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  $('certResetBtn').addEventListener('click', resetCertForm);

  $('ct_pdf').addEventListener('change', function () {
    var f = this.files && this.files[0];
    $('ctPdfState').textContent = f ? (f.name + ' — ' + (f.size / 1048576).toFixed(1) + ' ميجا') : 'مفيش ملف';
  });
  $('ct_thumb').addEventListener('change', function () {
    var f = this.files && this.files[0];
    $('ctThumbState').textContent = f ? (f.name + ' — ' + (f.size / 1048576).toFixed(1) + ' ميجا') : 'مفيش صورة';
  });

  $('certForm').addEventListener('submit', function (e) {
    e.preventDefault();
    clear($('certMsg'));
    var title = $('ct_title').value.trim();
    if (!title) { show($('certMsg'), 'err', 'اسم الشهادة مطلوب.'); return; }

    var pdfFile = $('ct_pdf').files && $('ct_pdf').files[0];
    var thumbFile = $('ct_thumb').files && $('ct_thumb').files[0];
    if (pdfFile && pdfFile.size > 10 * 1048576) { show($('certMsg'), 'err', 'ملف الـPDF أكبر من 10 ميجا.'); return; }
    if (thumbFile && thumbFile.size > 5 * 1048576) { show($('certMsg'), 'err', 'الصورة أكبر من 5 ميجا.'); return; }

    var current = state.certId ? state.certs.filter(function (r) { return r.id === state.certId; })[0] : null;
    var btn = $('certSaveBtn'); btn.disabled = true;

    var pdfUrl = current ? current.pdf_url : null;
    var thumbUrl = current ? current.thumb_url : null;

    (pdfFile ? upload(pdfFile, 'certs') : Promise.resolve(pdfUrl))
      .then(function (u) { pdfUrl = u; return thumbFile ? upload(thumbFile, 'certs') : thumbUrl; })
      .then(function (u) {
        thumbUrl = u;
        var row = {
          title: title,
          number: $('ct_number').value.trim() || null,
          meta_ar: $('ct_meta_ar').value.trim() || null,
          meta_en: $('ct_meta_en').value.trim() || null,
          verify_url: $('ct_verify').value.trim() || null,
          pdf_url: pdfUrl || null,
          thumb_url: thumbUrl || null,
          sort_order: parseInt($('ct_order').value, 10) || 0
        };
        if (!state.certId) {
          var maxOrder = state.certs.reduce(function (m, c) { return Math.max(m, c.sort_order || 0); }, -1);
          row.sort_order = parseInt($('ct_order').value, 10) || (maxOrder + 1);
        }
        return state.certId
          ? sb.from('certificates').update(row).eq('id', state.certId)
          : sb.from('certificates').insert(row);
      })
      .then(function (res) {
        if (res.error) throw res.error;
        var wasEdit = !!state.certId;
        resetCertForm();
        show($('certMsg'), 'ok', wasEdit ? 'اتعدّلت.' : 'اتضافت. هتلاقيها في قسم الشهادات على الموقع.');
        return loadCerts();
      })
      .catch(function (err) {
        show($('certMsg'), 'err', 'مشكلة في الحفظ: ' + (err && err.message ? err.message : 'حاول تاني'));
      })
      .then(function () { btn.disabled = false; });
  });

  function removeCert(id) {
    var c = state.certs.filter(function (r) { return r.id === id; })[0];
    if (!confirm('تحذف شهادة «' + ((c && c.title) || '') + '» من الموقع؟')) return;
    sb.from('certificates').delete().eq('id', id).then(function (res) {
      if (res.error) { show($('certMsg'), 'err', 'مشكلة في الحذف: ' + res.error.message); return; }
      show($('certMsg'), 'ok', 'اتحذفت.');
      if (state.certId === id) resetCertForm();
      loadCerts();
    });
  }

  function moveCert(id, dir) {
    var i = state.certs.map(function (c) { return c.id; }).indexOf(id);
    var j = i + dir;
    if (i < 0 || j < 0 || j >= state.certs.length) return;
    var a = state.certs[i], b = state.certs[j];
    var ao = a.sort_order, bo = b.sort_order;
    if (ao === bo) { ao = i; bo = j; }
    Promise.all([
      sb.from('certificates').update({ sort_order: bo }).eq('id', a.id),
      sb.from('certificates').update({ sort_order: ao }).eq('id', b.id)
    ]).then(function (res) {
      var bad = res.filter(function (r) { return r.error; })[0];
      if (bad) { show($('certMsg'), 'err', 'مشكلة في الترتيب: ' + bad.error.message); return; }
      loadCerts();
    });
  }

  /* ================= projects (unchanged behaviour) ================= */
  var vt = $('video_type');
  function syncVideoFields() {
    var v = vt.value;
    $('videoUrlField').hidden = (v === 'file' || v === 'none');
    $('videoFileField').hidden = (v !== 'file');
    $('video_url').placeholder = v === 'vimeo' ? 'https://vimeo.com/...' : 'https://youtu.be/...';
  }
  vt.addEventListener('change', syncVideoFields);
  syncVideoFields();

  $('thumb').addEventListener('change', function () {
    var f = this.files && this.files[0];
    $('thumbState').textContent = f ? (f.name + ' — ' + (f.size / 1048576).toFixed(1) + ' ميجا') : 'مفيش صورة';
  });
  $('thumbClear').addEventListener('click', function () {
    state.proj.thumb = null;
    $('thumb').value = '';
    $('thumbState').textContent = 'مفيش صورة (هتتشال لو كانت موجودة)';
    $('thumbClear').hidden = true;
  });
  $('video_file').addEventListener('change', function () {
    var f = this.files && this.files[0];
    $('videoState').textContent = f ? (f.name + ' — ' + (f.size / 1048576).toFixed(1) + ' ميجا') : 'مفيش ملف';
  });

  function resetProjForm() {
    state.proj = { id: null, thumb: null, video: null };
    $('projForm').reset();
    vt.value = 'youtube'; syncVideoFields();
    $('published').checked = true;
    $('sort_order').value = 0;
    $('thumbState').textContent = 'مفيش صورة';
    $('videoState').textContent = 'مفيش ملف';
    $('thumbClear').hidden = true;
    $('formTitle').textContent = 'مشروع جديد';
    $('saveBtn').textContent = 'حفظ المشروع';
    $('resetBtn').hidden = true;
    clear($('formMsg'));
  }
  $('resetBtn').addEventListener('click', resetProjForm);

  $('projForm').addEventListener('submit', function (e) {
    e.preventDefault();
    clear($('formMsg'));
    var btn = $('saveBtn');
    var titleAr = $('title_ar').value.trim();
    if (!titleAr) { show($('formMsg'), 'err', 'اسم المشروع بالعربي مطلوب.'); return; }

    var thumbFile = $('thumb').files && $('thumb').files[0];
    var videoFile = $('video_file').files && $('video_file').files[0];
    if (thumbFile && thumbFile.size > 5 * 1048576) { show($('formMsg'), 'err', 'الصورة أكبر من 5 ميجا.'); return; }
    if (vt.value === 'file' && videoFile && videoFile.size > 25 * 1048576) { show($('formMsg'), 'err', 'الفيديو أكبر من 25 ميجا. ارفعه على يوتيوب Unlisted وحط اللينك.'); return; }
    if (vt.value === 'file' && !videoFile && !(state.proj.video && state.proj.video.type === 'file')) { show($('formMsg'), 'err', 'اختار ملف الفيديو أو بدّل النوع لـ لينك يوتيوب.'); return; }
    if ((vt.value === 'youtube' || vt.value === 'vimeo') && !$('video_url').value.trim() && !(state.proj.video && state.proj.video.type === vt.value)) {
      show($('formMsg'), 'err', 'حط لينك الفيديو.'); return;
    }

    btn.disabled = true; var oldLabel = btn.textContent; btn.textContent = 'بيحفظ…';

    var thumbUrl = state.proj.thumb && state.proj.thumb.url ? state.proj.thumb.url : null;
    var thumbJob = thumbFile ? upload(thumbFile, 'thumbs') : Promise.resolve(thumbUrl);

    thumbJob.then(function (url) {
      thumbUrl = url;
      if (vt.value !== 'file') return null;
      if (!videoFile) return state.proj.video ? state.proj.video.url : null;
      return upload(videoFile, 'videos');
    }).then(function (videoUrl) {
      var row = {
        title_ar: titleAr,
        title_en: $('title_en').value.trim() || null,
        desc_ar: $('desc_ar').value.trim() || null,
        desc_en: $('desc_en').value.trim() || null,
        thumb_url: thumbUrl,
        video_type: vt.value === 'none' ? null : vt.value,
        video_url: vt.value === 'none' ? null : (vt.value === 'file' ? (videoUrl || null) : $('video_url').value.trim() || null),
        live_url: $('live_url').value.trim() || null,
        sort_order: parseInt($('sort_order').value, 10) || 0,
        published: $('published').checked
      };
      var q = state.proj.id
        ? sb.from('projects').update(row).eq('id', state.proj.id).select()
        : sb.from('projects').insert(row).select();
      return q.then(function (res) {
        if (res.error) throw res.error;
        return res.data;
      });
    }).then(function () {
      var wasEdit = !!state.proj.id;
      resetProjForm();
      show($('formMsg'), 'ok', wasEdit ? 'اتعدّل. الموقع هيتحدّث في ثانية.' : 'اتضاف. افتح الموقع هتلاقيه في قسم الأعمال.');
      loadProjects();
    }).catch(function (err) {
      show($('formMsg'), 'err', 'مشكلة في الحفظ: ' + (err && (err.message || err.error_description) ? (err.message || err.error_description) : 'حاول تاني'));
    }).then(function () {
      btn.disabled = false; btn.textContent = oldLabel;
    });
  });

  function loadProjects() {
    sb.from('projects').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false })
      .then(function (res) {
        if (res.error) { $('listMuted').hidden = false; $('listMuted').textContent = 'مشكلة في تحميل القائمة: ' + res.error.message; return; }
        state.projects = res.data || [];
        renderProjects();
      });
  }

  function renderProjects() {
    var body = $('listBody'), table = $('listTable'), muted = $('listMuted');
    body.innerHTML = '';
    if (!state.projects.length) { table.hidden = true; muted.hidden = false; muted.textContent = 'لسه مفيش مشاريع.'; return; }
    muted.hidden = true; table.hidden = false;
    state.projects.forEach(function (p) {
      var tr = document.createElement('tr');
      var videoLabel = p.video_type === 'file' ? 'ملف مرفوع' : (p.video_type || '—');
      tr.innerHTML =
        '<td>' + (p.thumb_url ? '<img class="thumb" src="' + esc(p.thumb_url) + '" alt="">' : '<span class="thumb"></span>') + '</td>' +
        '<td><strong>' + esc(p.title_ar || p.title_en) + '</strong><br><span class="hint" dir="ltr">' + esc(p.title_en || '') + '</span></td>' +
        '<td><span class="hint">' + esc(videoLabel) + '</span></td>' +
        '<td>' + (p.published ? '<span class="badge">ظاهر</span>' : '<span class="badge off">مخفي</span>') + '</td>' +
        '<td><div class="mini"><button class="ghost" type="button" data-edit="' + p.id + '">تعديل</button>' +
        '<button class="danger" type="button" data-del="' + p.id + '">حذف</button></div></td>';
      body.appendChild(tr);
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-edit]'), function (b) {
      b.addEventListener('click', function () { startEdit(b.getAttribute('data-edit')); });
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-del]'), function (b) {
      b.addEventListener('click', function () { remove(b.getAttribute('data-del')); });
    });
  }

  function startEdit(id) {
    var p = state.projects.filter(function (r) { return r.id === id; })[0];
    if (!p) return;
    state.proj = { id: p.id, thumb: p.thumb_url ? { url: p.thumb_url } : null, video: p.video_type ? { type: p.video_type, url: p.video_url } : null };
    $('title_ar').value = p.title_ar || '';
    $('title_en').value = p.title_en || '';
    $('desc_ar').value = p.desc_ar || '';
    $('desc_en').value = p.desc_en || '';
    $('live_url').value = p.live_url || '';
    $('sort_order').value = p.sort_order || 0;
    $('published').checked = !!p.published;
    vt.value = p.video_type || 'none'; syncVideoFields();
    $('video_url').value = (p.video_type === 'youtube' || p.video_type === 'vimeo') ? (p.video_url || '') : '';
    $('video_file').value = '';
    $('videoState').textContent = p.video_type === 'file' ? 'فيه فيديو مرفوع' : 'مفيش ملف';
    $('thumbState').textContent = p.thumb_url ? 'فيه صورة' : 'مفيش صورة';
    $('thumbClear').hidden = !p.thumb_url;
    $('formTitle').textContent = 'تعديل: ' + (p.title_ar || p.title_en || '');
    $('saveBtn').textContent = 'حفظ التعديل';
    $('resetBtn').hidden = false;
    clear($('formMsg'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function remove(id) {
    var p = state.projects.filter(function (r) { return r.id === id; })[0];
    if (!confirm('تحذف «' + ((p && (p.title_ar || p.title_en)) || 'المشروع') + '»؟')) return;
    sb.from('projects').delete().eq('id', id).then(function (res) {
      if (res.error) { show($('formMsg'), 'err', 'مشكلة في الحذف: ' + res.error.message); return; }
      show($('formMsg'), 'ok', 'اتحذف.');
      if (state.proj.id === id) resetProjForm();
      loadProjects();
    });
  }

  /* ================= added items =================
     One row per item in site_items. kind decides where it lands on the page:
     about_para = a paragraph in the about section, hero_meta = a point under
     the hero buttons, side_fact = a row in the side card. */
  var ITEM_KINDS = [
    { kind: 'about_para', title: 'فقرات النبذة', help: 'كل فقرة بتظهر تحت بعض في قسم النبذة، فوق البطاقة الجانبية.', hasTitle: false, add: 'إضافة فقرة' },
    { kind: 'hero_meta', title: 'نقاط تحت أزرار أول الشاشة', help: 'السطر اللي فيه «6 شهادات» و«تعلّم من 2020».', hasTitle: false, add: 'إضافة نقطة' },
    { kind: 'side_fact', title: 'عناصر البطاقة الجانبية', help: 'عنوان وقيمة، زي «التخصص — مواقع وتطبيقات ويب».', hasTitle: true, add: 'إضافة عنصر' }
  ];

  function buildItemSections() {
    var host = $('itemsHost');
    if (!host) return;
    host.innerHTML = '';
    ITEM_KINDS.forEach(function (k) {
      var sec = document.createElement('div');
      sec.className = 'group';
      var titleFields = k.hasTitle
        ? '<div class="grid">' +
            '<div class="field"><label for="f_' + k.kind + '_t_ar">العنوان بالعربي</label><input id="f_' + k.kind + '_t_ar" type="text" maxlength="60"></div>' +
            '<div class="field"><label for="f_' + k.kind + '_t_en">العنوان بالإنجليزي</label><input id="f_' + k.kind + '_t_en" type="text" dir="ltr" maxlength="60"></div>' +
          '</div>'
        : '';
      sec.innerHTML =
        '<h3>' + esc(k.title) + '</h3>' +
        '<p class="hint" style="margin-block-end:.8rem">' + esc(k.help) + '</p>' +
        '<form id="form_' + k.kind + '">' + titleFields +
          '<div class="grid">' +
            '<div class="field"><label for="f_' + k.kind + '_ar">' + (k.hasTitle ? 'القيمة بالعربي' : 'بالعربي') + '</label><textarea id="f_' + k.kind + '_ar" maxlength="600"></textarea></div>' +
            '<div class="field"><label for="f_' + k.kind + '_en">' + (k.hasTitle ? 'القيمة بالإنجليزي' : 'بالإنجليزي') + '</label><textarea id="f_' + k.kind + '_en" dir="ltr" maxlength="600"></textarea></div>' +
          '</div>' +
          '<div class="row"><button type="submit" id="b_' + k.kind + '">' + esc(k.add) + '</button>' +
          '<button class="ghost" type="button" id="r_' + k.kind + '" hidden>إلغاء التعديل</button></div>' +
          '<div class="msg" id="m_' + k.kind + '"></div>' +
        '</form>' +
        '<p class="muted" id="mu_' + k.kind + '" style="margin-block-start:1rem">لسه مفيش حاجة هنا.</p>' +
        '<table id="t_' + k.kind + '" hidden>' +
          '<thead><tr><th>#</th><th>المحتوى</th><th>الترتيب</th><th></th></tr></thead>' +
          '<tbody id="tb_' + k.kind + '"></tbody>' +
        '</table>';
      host.appendChild(sec);

      $('form_' + k.kind).addEventListener('submit', function (e) {
        e.preventDefault();
        saveItem(k);
      });
      $('r_' + k.kind).addEventListener('click', function () { resetItemForm(k); });
    });
  }

  function resetItemForm(k) {
    state.itemEdit[k.kind] = null;
    $('form_' + k.kind).reset();
    $('b_' + k.kind).textContent = k.add;
    $('r_' + k.kind).hidden = true;
    clear($('m_' + k.kind));
  }

  function saveItem(k) {
    var msg = $('m_' + k.kind);
    clear(msg);
    var bodyAr = $('f_' + k.kind + '_ar').value.trim();
    var bodyEn = $('f_' + k.kind + '_en').value.trim();
    var row = { kind: k.kind, body_ar: bodyAr || null, body_en: bodyEn || null };
    if (k.hasTitle) {
      row.title_ar = $('f_' + k.kind + '_t_ar').value.trim() || null;
      row.title_en = $('f_' + k.kind + '_t_en').value.trim() || null;
      if (!row.title_ar && !row.title_en) { show(msg, 'err', 'اكتب عنوان العنصر.'); return; }
    }
    if (!bodyAr && !bodyEn) { show(msg, 'err', 'اكتب المحتوى بالعربي أو بالإنجليزي.'); return; }

    var btn = $('b_' + k.kind); btn.disabled = true;
    var id = state.itemEdit[k.kind];
    var job;
    if (id) {
      job = sb.from('site_items').update(row).eq('id', id);
    } else {
      var maxOrder = state.items.filter(function (r) { return r.kind === k.kind; })
        .reduce(function (m, r) { return Math.max(m, r.sort_order || 0); }, -1);
      row.sort_order = maxOrder + 1;
      job = sb.from('site_items').insert(row);
    }
    job.then(function (res) {
      if (res.error) throw res.error;
      show(msg, 'ok', id ? 'اتعدّل.' : 'اتضاف. حدّث صفحة الموقع وهتلاقيه.');
      resetItemForm(k);
      return loadItems();
    }).catch(function (err) {
      show(msg, 'err', 'مشكلة في الحفظ: ' + (err && err.message ? err.message : 'حاول تاني'));
    }).then(function () { btn.disabled = false; });
  }

  function editItem(k, id) {
    var r = state.items.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    state.itemEdit[k.kind] = r.id;
    if (k.hasTitle) {
      $('f_' + k.kind + '_t_ar').value = r.title_ar || '';
      $('f_' + k.kind + '_t_en').value = r.title_en || '';
    }
    $('f_' + k.kind + '_ar').value = r.body_ar || '';
    $('f_' + k.kind + '_en').value = r.body_en || '';
    $('b_' + k.kind).textContent = 'حفظ التعديل';
    $('r_' + k.kind).hidden = false;
    clear($('m_' + k.kind));
    $('form_' + k.kind).scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function removeItem(k, id) {
    var r = state.items.filter(function (x) { return x.id === id; })[0];
    if (!confirm('تحذف «' + ((r && (r.title_ar || r.body_ar || r.body_en)) || 'العنصر') + '» من الموقع؟')) return;
    sb.from('site_items').delete().eq('id', id).then(function (res) {
      if (res.error) { show($('m_' + k.kind), 'err', 'مشكلة في الحذف: ' + res.error.message); return; }
      show($('m_' + k.kind), 'ok', 'اتحذف.');
      if (state.itemEdit[k.kind] === id) resetItemForm(k);
      loadItems();
    });
  }

  /* the order of one kind is rewritten as 0,1,2… after every move */
  function moveItem(k, id, dir) {
    var rows = state.items.filter(function (x) { return x.kind === k.kind; });
    var i = rows.map(function (x) { return x.id; }).indexOf(id);
    var j = i + dir;
    if (i < 0 || j < 0 || j >= rows.length) return;
    var t = rows[i]; rows[i] = rows[j]; rows[j] = t;
    Promise.all(rows.map(function (x, idx) {
      return sb.from('site_items').update({ sort_order: idx }).eq('id', x.id);
    })).then(function (res) {
      var bad = res.filter(function (x) { return x.error; })[0];
      if (bad) { show($('m_' + k.kind), 'err', 'مشكلة في الترتيب: ' + bad.error.message); return; }
      loadItems();
    });
  }

  function renderItemTables() {
    ITEM_KINDS.forEach(function (k) {
      var rows = state.items.filter(function (x) { return x.kind === k.kind; });
      var body = $('tb_' + k.kind), table = $('t_' + k.kind), muted = $('mu_' + k.kind);
      if (!body) return;
      body.innerHTML = '';
      if (!rows.length) { table.hidden = true; muted.hidden = false; return; }
      muted.hidden = true; table.hidden = false;
      rows.forEach(function (r, i) {
        var label = (r.title_ar || r.title_en ? '<strong>' + esc(r.title_ar || r.title_en) + '</strong><br>' : '') +
          esc((r.body_ar || r.body_en || '').slice(0, 90));
        var tr = document.createElement('tr');
        tr.innerHTML =
          '<td>' + (i + 1) + '</td><td>' + label + '</td>' +
          '<td><div class="mini">' +
          '<button class="ghost" type="button" data-iup="' + r.id + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="ghost" type="button" data-idown="' + r.id + '"' + (i === rows.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '</div></td>' +
          '<td><div class="mini">' +
          '<button class="ghost" type="button" data-iedit="' + r.id + '">تعديل</button>' +
          '<button class="danger" type="button" data-idel="' + r.id + '">حذف</button>' +
          '</div></td>';
        body.appendChild(tr);
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-iedit]'), function (b) {
        b.addEventListener('click', function () { editItem(k, b.getAttribute('data-iedit')); });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-idel]'), function (b) {
        b.addEventListener('click', function () { removeItem(k, b.getAttribute('data-idel')); });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-iup]'), function (b) {
        b.addEventListener('click', function () { moveItem(k, b.getAttribute('data-iup'), -1); });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-idown]'), function (b) {
        b.addEventListener('click', function () { moveItem(k, b.getAttribute('data-idown'), 1); });
      });
    });
  }

  function loadItems() {
    return sb.from('site_items').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true })
      .then(function (res) {
        if (res.error) { show($('itemsMsg'), 'err', 'مشكلة في تحميل العناصر: ' + res.error.message); return; }
        state.items = res.data || [];
        renderItemTables();
      });
  }

  buildItemSections();

  /* ================= account: change password ================= */
  /* The new password is typed here, sent straight to Supabase auth and never
     stored, logged or echoed back into the page. */
  $('pwForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('pwMsg');
    clear(msg);
    var a = $('pw1').value;
    var b = $('pw2').value;

    if (!a || !b) { show(msg, 'err', 'اكتب الباسورد الجديد في الخانتين.'); return; }
    if (a.length < 8) { show(msg, 'err', 'الباسورد لازم 8 حروف أو أرقام على الأقل.'); return; }
    if (a !== b) { show(msg, 'err', 'الباسوردين مش زي بعض. اكتبهم تاني.'); return; }

    var btn = $('pwBtn'); btn.disabled = true; btn.textContent = 'بيحفظ…';
    sb.auth.updateUser({ password: a }).then(function (res) {
      if (res.error) throw res.error;
      $('pw1').value = ''; $('pw2').value = '';
      show(msg, 'ok', 'اتغير الباسورد. استخدمه في الدخول المرة الجاية.');
    }).catch(function (err) {
      var text = (err && (err.message || err.error_description)) || '';
      if (/should be different|same as the old/i.test(text)) {
        show(msg, 'err', 'الباسورد الجديد لازم يكون مختلف عن القديم.');
      } else if (/at least|weak|length/i.test(text)) {
        show(msg, 'err', 'الباسورد ضعيف. جرب واحد أطول أو فيه أرقام.');
      } else {
        show(msg, 'err', 'مشكلة في تغيير الباسورد: ' + (text || 'حاول تاني'));
      }
    }).then(function () {
      btn.disabled = false; btn.textContent = 'حفظ الباسورد';
    });
  });


  /* ================= Zohary browser ads ================= */
  var zads = [];
  var zadId = null;
  var zadFile = null;

  /* Downscale a photo before upload so a phone shot stays small. */
  function shrinkImage(file, maxSide, quality) {
    return new Promise(function (resolve) {
      if (!/^image\//.test(file.type) || file.type === 'image/gif') { resolve(file); return; }
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight;
          var scale = Math.min(1, maxSide / Math.max(w, h));
          if (scale >= 1 && file.size < 900 * 1024) { URL.revokeObjectURL(url); resolve(file); return; }
          var c = document.createElement('canvas');
          c.width = Math.round(w * scale); c.height = Math.round(h * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          c.toBlob(function (blob) {
            URL.revokeObjectURL(url);
            if (!blob) { resolve(file); return; }
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }));
          }, 'image/jpeg', quality || 0.85);
        } catch (err) { URL.revokeObjectURL(url); resolve(file); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  function zadSetPreview(url) {
    var wrap = $('zad_previewWrap'), img = $('zad_preview');
    if (!wrap || !img) return;
    if (url) { img.src = url; wrap.hidden = false; } else { img.removeAttribute('src'); wrap.hidden = true; }
  }

  function zadsPreview() {
    var t = $('prevTitle'), b = $('prevBody');
    if (t) t.textContent = ($('zad_title').value || 'عنوان الإعلان');
    if (b) b.textContent = ($('zad_body').value || 'الوصف القصير');
  }

  function loadZads() {
    return sb.from('zohary_ads').select('*').order('sort_order', { ascending: true }).then(function (res) {
      if (res.error) { show($('zadsMsg'), 'err', 'مشكلة في تحميل إعلانات التطبيق: ' + res.error.message); return; }
      zads = res.data || [];
      renderZads();
    });
  }

  function renderZads() {
    var body = $('zadsBody');
    if (!body) return;
    body.innerHTML = '';
    if ($('zadsMuted')) $('zadsMuted').hidden = zads.length > 0;
    if ($('zadsTable')) $('zadsTable').hidden = zads.length === 0;
    zads.forEach(function (a) {
      var tr = document.createElement('tr');
      [a.title || '', a.link_url || '', String(a.sort_order || 0), a.active ? 'ظاهر' : 'موقوف'].forEach(function (v) {
        var td = document.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      });
      var td = document.createElement('td');
      var edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'ghost'; edit.textContent = 'تعديل';
      edit.addEventListener('click', function () { fillZad(a); });
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'ghost'; del.textContent = 'حذف';
      del.addEventListener('click', function () {
        if (!confirm('حذف الإعلان «' + (a.title || '') + '»؟')) return;
        sb.from('zohary_ads').delete().eq('id', a.id).then(function (res) {
          if (res.error) { show($('zadsMsg'), 'err', 'مشكلة في الحذف: ' + res.error.message); return; }
          show($('zadsMsg'), 'ok', 'اتحذف.');
          loadZads();
        });
      });
      td.appendChild(edit); td.appendChild(del); tr.appendChild(td);
      body.appendChild(tr);
    });
  }

  function fillZad(a) {
    zadId = a.id;
    $('zad_title').value = a.title || '';
    $('zad_body').value = a.body || '';
    $('zad_link').value = a.link_url || '';
    $('zad_image').value = a.image_url || '';
    zadFile = null;
    if ($('zad_file')) $('zad_file').value = '';
    zadSetPreview(a.image_url || '');
    $('zad_order').value = a.sort_order || 0;
    $('zad_active').checked = !!a.active;
    $('zadFormTitle').textContent = 'تعديل الإعلان';
    $('zadReset').hidden = false;
    zadsPreview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetZad() {
    zadId = null;
    zadFile = null;
    zadSetPreview('');
    $('zadForm').reset();
    $('zad_order').value = 1;
    $('zad_active').checked = true;
    $('zadFormTitle').textContent = 'إعلان جديد في متصفح Zohary';
    $('zadReset').hidden = true;
    zadsPreview();
  }

  if ($('zadForm')) {
    $('zadForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var row = {
        title: $('zad_title').value.trim(),
        body: $('zad_body').value.trim(),
        link_url: $('zad_link').value.trim(),
        image_url: $('zad_image').value.trim(),
        sort_order: parseInt($('zad_order').value, 10) || 0,
        active: $('zad_active').checked
      };
      if (!row.title || !row.link_url) { show($('zadsMsg'), 'err', 'العنوان واللينك مطلوبين.'); return; }
      var btn = $('zadSave');
      btn.disabled = true; btn.textContent = 'بيحفظ…';
      var uploadJob = zadFile
        ? shrinkImage(zadFile, 1600, 0.85).then(function (f) { return upload(f, 'zads'); })
        : Promise.resolve(row.image_url);
      uploadJob.then(function (url) {
        row.image_url = url || '';
        return zadId
          ? sb.from('zohary_ads').update(row).eq('id', zadId)
          : sb.from('zohary_ads').insert(row);
      }).then(function (res) {
        if (res.error) { show($('zadsMsg'), 'err', 'مشكلة في الحفظ: ' + res.error.message); return; }
        show($('zadsMsg'), 'ok', 'اتحفظ.');
        resetZad();
        loadZads();
      }).catch(function (err) {
        show($('zadsMsg'), 'err', 'مشكلة: ' + (err && err.message ? err.message : 'حاول تاني'));
      }).then(function () {
        btn.disabled = false; btn.textContent = 'حفظ الإعلان';
      });
    });
    $('zadReset').addEventListener('click', resetZad);
    if ($('zad_file')) {
      $('zad_file').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        if (!/^image\//.test(f.type)) { show($('zadsMsg'), 'err', 'لازم صورة (JPG أو PNG أو WebP).'); e.target.value = ''; return; }
        if (f.size > 5 * 1024 * 1024) { show($('zadsMsg'), 'err', 'الصورة أكبر من ٥ ميجا — صغّرها وجرب تاني.'); e.target.value = ''; return; }
        zadFile = f;
        zadSetPreview(URL.createObjectURL(f));
        show($('zadsMsg'), 'ok', 'الصورة اتاختارت — هتترفع مع الحفظ.');
      });
    }
    if ($('zad_removeImg')) {
      $('zad_removeImg').addEventListener('click', function () {
        zadFile = null;
        if ($('zad_file')) $('zad_file').value = '';
        $('zad_image').value = '';
        zadSetPreview('');
      });
    }
    ['zad_title', 'zad_body'].forEach(function (id) {
      var el = $(id); if (el) el.addEventListener('input', zadsPreview);
    });
  }

  /* ================= Zohary updates ================= */
  /* The versionCode of the newest build handed out. Bump it with every build. */
  var ZOHARY_CURRENT_CODE = 1;
  var zups = [];
  var zupId = null;

  function loadZups() {
    return sb.from('zohary_updates').select('*').order('version_code', { ascending: false }).then(function (res) {
      if (res.error) { show($('zupsMsg'), 'err', 'مشكلة في تحميل التحديثات: ' + res.error.message); return; }
      zups = res.data || [];
      renderZups();
      zupHint();
    });
  }

  function renderZups() {
    var body = $('zupsBody');
    if (!body) return;
    body.innerHTML = '';
    if ($('zupsMuted')) $('zupsMuted').hidden = zups.length > 0;
    if ($('zupsTable')) $('zupsTable').hidden = zups.length === 0;
    zups.forEach(function (u) {
      var tr = document.createElement('tr');
      [ (u.version_name || '') + ' (' + u.version_code + ')', u.title || '', u.download_url || '', u.active ? 'ظاهر' : 'موقوف' ].forEach(function (v) {
        var td = document.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      });
      var td = document.createElement('td');
      var edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'ghost'; edit.textContent = 'تعديل';
      edit.addEventListener('click', function () { fillZup(u); });
      var toggle = document.createElement('button');
      toggle.type = 'button'; toggle.className = 'ghost'; toggle.textContent = u.active ? 'إيقاف' : 'تفعيل';
      toggle.addEventListener('click', function () {
        sb.from('zohary_updates').update({ active: !u.active }).eq('id', u.id).then(function (res) {
          if (!res.error && !u.active) {
            return sb.from('zohary_updates').update({ active: false }).neq('id', u.id).then(function () { return res; });
          }
          return res;
        }).then(function (res) {
          if (res.error) { show($('zupsMsg'), 'err', 'مشكلة: ' + res.error.message); return; }
          show($('zupsMsg'), 'ok', u.active ? 'اتوقف.' : 'اتفعّل.');
          loadZups();
        });
      });
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'ghost'; del.textContent = 'حذف';
      del.addEventListener('click', function () {
        if (!confirm('حذف تحديث ' + (u.version_name || '') + '؟')) return;
        sb.from('zohary_updates').delete().eq('id', u.id).then(function (res) {
          if (res.error) { show($('zupsMsg'), 'err', 'مشكلة في الحذف: ' + res.error.message); return; }
          show($('zupsMsg'), 'ok', 'اتحذف.');
          loadZups();
        });
      });
      td.appendChild(edit); td.appendChild(toggle); td.appendChild(del); tr.appendChild(td);
      body.appendChild(tr);
    });
  }

  function fillZup(u) {
    zupId = u.id;
    $('zup_code').value = u.version_code || '';
    $('zup_name').value = u.version_name || '';
    $('zup_title').value = u.title || '';
    $('zup_notes').value = u.notes || '';
    $('zup_url').value = u.download_url || '';
    $('zup_active').checked = !!u.active;
    $('zupFormTitle').textContent = 'تعديل التحديث';
    $('zupReset').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* The newest number that matters: the build in people's hands, or a row already published. */
  function zupNewest() {
    var newest = ZOHARY_CURRENT_CODE;
    zups.forEach(function (u) {
      if (!u.active) return;
      var c = parseInt(u.version_code, 10) || 0;
      if (c > newest) newest = c;
    });
    return newest;
  }

  function zupHint() {
    var el = $('zup_hint');
    if (!el) return;
    var newest = zupNewest();
    el.textContent = 'إصدار التطبيق الحالي ' + ZOHARY_CURRENT_CODE + ' — الإصدار الجاي ' + (newest + 1) +
      '. أي رقم أكبر من ' + ZOHARY_CURRENT_CODE + ' بيقفل النسخ القديمة على شاشة تحديث إجباري.';
    var codeEl = $('zup_code');
    if (codeEl) {
      codeEl.min = String(newest + 1);
      if (!zupId && (!codeEl.value || parseInt(codeEl.value, 10) <= newest)) {
        codeEl.value = newest + 1;
      }
    }
  }

  function resetZup() {
    zupId = null;
    $('zupForm').reset();
    if ($('zup_code')) $('zup_code').value = zupNewest() + 1;
    $('zup_active').checked = true;
    zupHint();
    $('zupFormTitle').textContent = 'نشر تحديث جديد';
    $('zupReset').hidden = true;
  }

  if ($('zupForm')) {
    $('zupForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var row = {
        version_code: parseInt($('zup_code').value, 10) || 0,
        version_name: $('zup_name').value.trim(),
        title: $('zup_title').value.trim(),
        notes: $('zup_notes').value.trim(),
        download_url: $('zup_url').value.trim(),
        active: $('zup_active').checked
      };
      if (!row.version_code || !row.version_name || !row.download_url) {
        show($('zupsMsg'), 'err', 'رقم الإصدار والاسم واللينك مطلوبين.'); return;
      }
      var newest = zupNewest();
      if (row.version_code <= newest) {
        show($('zupsMsg'), 'err', 'الرقم ده مش أكبر من آخر إصدار منشور (' + newest + ') — التطبيق مش هيعرض التحديث.');
        if (!confirm('الرقم ' + row.version_code + ' مش أكبر من آخر إصدار منشور (' + newest + ').\nالتطبيق مش هيعرض التحديث ده.\nتحب تنشره برضه؟')) return;
      }
      var btn = $('zupSave');
      btn.disabled = true; btn.textContent = 'بيحفظ…';
      var save = zupId
        ? sb.from('zohary_updates').update(row).eq('id', zupId)
        : sb.from('zohary_updates').insert(row);
      save.then(function (res) {
        // only the newest update may be active: switching this one on switches the rest off
        if (!res.error && row.active) {
          return sb.from('zohary_updates').update({ active: false })
            .neq('version_code', row.version_code)
            .then(function () { return res; });
        }
        return res;
      }).then(function (res) {
        if (res.error) { show($('zupsMsg'), 'err', 'مشكلة في الحفظ: ' + res.error.message); return; }
        show($('zupsMsg'), 'ok', 'اتحفظ.');
        resetZup();
        loadZups();
      }).then(function () {
        btn.disabled = false; btn.textContent = 'نشر التحديث';
      });
    });
    $('zupReset').addEventListener('click', resetZup);
  }

  /* ================= Zohary stop switch ================= */
  var zcStop = false;

  function loadControl() {
    return sb.from('zohary_control').select('*').eq('id', 1).then(function (res) {
      if (res.error) { show($('zctlMsg'), 'err', 'مشكلة في تحميل حالة التطبيق: ' + res.error.message); return; }
      var row = (res.data && res.data[0]) || { stop: false, message: '' };
      zcStop = !!row.stop;
      if ($('zctl_stop')) $('zctl_stop').checked = zcStop;
      if ($('zctl_msg')) $('zctl_msg').value = row.message || '';
      renderControl();
    });
  }

  function renderControl() {
    var el = $('zctl_state');
    if (!el) return;
    el.textContent = zcStop ? 'التطبيق متوقف لكل الناس دلوقتي' : 'التطبيق شغال عادي';
    el.style.color = zcStop ? '#c0392b' : '#1e8449';
    var btn = $('zctl_apply');
    if (btn) btn.textContent = zcStop ? 'تشغيل التطبيق تاني' : 'إيقاف التطبيق';
  }

  if ($('zctl_apply')) {
    $('zctl_apply').addEventListener('click', function () {
      var next = !zcStop;
      var msg = ($('zctl_msg') && $('zctl_msg').value.trim()) || '';
      if (next && !confirm('التطبيق هيتقفل على كل اللي مركّبه لحد ما ترجّعه. تحب تكمل؟')) return;
      var btn = $('zctl_apply');
      btn.disabled = true; btn.textContent = 'بيبعت…';
      sb.from('zohary_control').update({ stop: next, message: msg, updated_at: new Date().toISOString() }).eq('id', 1)
        .then(function (res) {
          btn.disabled = false;
          if (res.error) { show($('zctlMsg'), 'err', 'مشكلة: ' + res.error.message); return; }
          zcStop = next;
          if ($('zctl_stop')) $('zctl_stop').checked = next;
          show($('zctlMsg'), 'ok', next ? 'التطبيق اتوقف.' : 'التطبيق رجع شغال.');
          renderControl();
        });
    });
  }

  /* ================= Zohary release history ================= */
  var zvers = [];
  var zversBlocked = [];

  function loadBlocked() {
    return sb.from('zohary_control').select('id,message').eq('id', 2).then(function (res) {
      var row = (res.data && res.data[0]) || null;
      var raw = (row && row.message) ? row.message : '';
      zversBlocked = raw.split(',').map(function (s) { return parseInt(s.trim(), 10); })
        .filter(function (n) { return n > 0; });
    });
  }

  function saveBlocked(list) {
    return sb.from('zohary_control')
      .update({ message: list.join(','), updated_at: new Date().toISOString() }).eq('id', 2);
  }

  function loadVersions() {
    if (!$('zversBody')) return Promise.resolve();
    return loadBlocked().then(function () {
      return sb.from('zohary_updates').select('*').order('created_at', { ascending: false });
    }).then(function (res) {
      if (res.error) { show($('zversMsg'), 'err', 'مشكلة في تحميل الإصدارات: ' + res.error.message); return; }
      zvers = res.data || [];
      renderVersions();
    });
  }

  function fmtDate(v) {
    if (!v) return '';
    var d = new Date(v);
    if (isNaN(d.getTime())) return String(v).slice(0, 10);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function renderVersions() {
    var body = $('zversBody');
    if (!body) return;
    body.innerHTML = '';
    if ($('zversMuted')) {
      $('zversMuted').hidden = zvers.length > 0;
      $('zversMuted').textContent = 'لسه مفيش إصدارات مسجلة.';
    }
    if ($('zversTable')) $('zversTable').hidden = zvers.length === 0;
    zvers.forEach(function (v) {
      var code = parseInt(v.version_code, 10) || 0;
      var stopped = code > 0 && zversBlocked.indexOf(code) >= 0;
      var tr = document.createElement('tr');
      [ (v.version_name || '—'), code > 0 ? String(code) : '—', fmtDate(v.created_at || ''),
        stopped ? 'موقوف' : 'شغال' ].forEach(function (t) {
        var td = document.createElement('td');
        td.textContent = t;
        tr.appendChild(td);
      });
      var td = document.createElement('td');
      var stop = document.createElement('button');
      stop.type = 'button'; stop.className = 'ghost'; stop.textContent = stopped ? 'تشغيل' : 'إيقاف';
      stop.addEventListener('click', function () {
        if (code <= 0) {
          show($('zversMsg'), 'err', 'النسخة دي قديمة وملهاش كود، مش هينفع تتوقف لوحدها.');
          return;
        }
        if (!stopped && !confirm('النسخة ' + (v.version_name || code) + ' هتتقفل على كل اللي مركّبها. تحب تكمل؟')) return;
        var list = zversBlocked.slice();
        if (stopped) list = list.filter(function (n) { return n !== code; });
        else if (list.indexOf(code) < 0) list.push(code);
        saveBlocked(list).then(function (res) {
          if (res.error) { show($('zversMsg'), 'err', 'مشكلة: ' + res.error.message); return; }
          zversBlocked = list;
          renderVersions();
          show($('zversMsg'), 'ok', stopped ? 'النسخة رجعت شغالة.' : 'النسخة اتقفلت.');
        });
      });
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'ghost'; del.textContent = 'حذف';
      del.addEventListener('click', function () {
        if (!confirm('حذف الإصدار ' + (v.version_name || code) + ' من السجل؟ مش هيظهر تاني في اللستة.')) return;
        sb.from('zohary_updates').delete().eq('id', v.id).then(function (res) {
          if (res.error) { show($('zversMsg'), 'err', 'مشكلة: ' + res.error.message); return; }
          show($('zversMsg'), 'ok', 'اتحذف.');
          loadVersions();
        });
      });
      td.appendChild(stop);
      td.appendChild(del);
      tr.appendChild(td);
      body.appendChild(tr);
    });
  }

  /* ================= boot ================= */
  function loadContent() {
    return sb.from('site_content').select('*').then(function (res) {
      if (res.error) { show($('contentMsg'), 'err', 'مشكلة في تحميل النصوص: ' + res.error.message); return; }
      state.content = {};
      (res.data || []).forEach(function (r) { state.content[r.key] = r; });
      renderContentFields();
    });
  }

  function loadAll() {
    loadProjects();
    loadContent();
    loadSkills();
    loadCerts();
    loadItems();
    loadZads();
    loadZups();
    zupHint();
    loadVersions();
    loadControl();
  }
})();
