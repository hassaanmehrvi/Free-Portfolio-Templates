(() => {
  const STORAGE_KEY = 'hassaan_creative_v1';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  let state = clone(window.SITE);
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) state = { ...state, ...JSON.parse(saved) };
  } catch {}
  state.socials = Array.isArray(state.socials) ? state.socials : [];
  state.projects = Array.isArray(state.projects) ? state.projects : [];
  state.archive = Array.isArray(state.archive) ? state.archive : [];
  state.experience = Array.isArray(state.experience) ? state.experience : [];
  state.facts = Array.isArray(state.facts) ? state.facts : [];
  state.testimonials = Array.isArray(state.testimonials) ? state.testimonials : [];

  let toastTimer = 0;
  function toast(msg, kind = 'ok') {
    const el = $('#toast');
    el.textContent = msg;
    el.className = `toast is-show is-${kind}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 3400);
  }

  /* ---------- Image upload + lightweight WebP/JPEG compression ---------- */
  function compressImage(file, maxDim = 1400) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          let out = canvas.toDataURL('image/webp', 0.84);
          if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', 0.84);
          resolve(out);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- Auto-growing textareas (no internal scrollbar) ---------- */
  function autoGrow(el) {
    if (!el || el.tagName !== 'TEXTAREA') return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(54, el.scrollHeight)}px`;
  }
  function autoGrowAll(root = document) {
    requestAnimationFrame(() => $$('textarea', root).forEach(autoGrow));
  }
  document.addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA') autoGrow(e.target); });

  /* ---------- Tabs ---------- */
  $$('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const id = tab.dataset.tab;
      $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      $$('.panel').forEach((p) => { p.hidden = p.dataset.panel !== id; });
      autoGrowAll();
    });
  });

  /* ---------- Globals binding ---------- */
  const globalMap = [
    ['#g-email', 'email'],
    ['#g-whatsapp', 'whatsapp'],
    ['#g-availability', 'availability'],
    ['#g-portrait', 'portrait'],
    ['#g-name', 'name'],
    ['#g-fullname', 'fullName'],
    ['#g-role', 'role'],
    ['#g-about-role', 'aboutRole'],
    ['#g-intro', 'intro'],
    ['#g-statement', 'statement'],
    ['#g-about', 'about'],
  ];

  function renderPortraitPreview() {
    const box = $('#portrait-preview');
    box.innerHTML = state.portrait
      ? `<img src="${esc(state.portrait)}" alt="Portrait preview" />`
      : 'Mockup';
  }

  function bindGlobals() {
    globalMap.forEach(([sel, key]) => {
      const el = $(sel);
      if (!el) return;
      el.value = state[key] || '';
      el.oninput = () => {
        state[key] = el.value;
        if (key === 'portrait') renderPortraitPreview();
      };
    });
    renderPortraitPreview();
  }

  $('#portrait-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImage(file, 1200);
      state.portrait = dataUrl;
      $('#g-portrait').value = dataUrl;
      renderPortraitPreview();
      toast('Portrait loaded — click Save Changes to publish.');
    } catch (err) {
      toast(err.message, 'warn');
    }
    e.target.value = '';
  });

  $('#portrait-clear').addEventListener('click', () => {
    state.portrait = '';
    $('#g-portrait').value = '';
    renderPortraitPreview();
  });

  /* ---------- Social Links (shown on About Image & Contact) ---------- */
  function readSocialIcon(file) {
    if (file.type === 'image/svg+xml') {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read icon SVG'));
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
    }
    return compressImage(file, 160);
  }

  function renderSocials() {
    const wrap = $('#socials-list');
    if (!state.socials.length) {
      wrap.innerHTML = '<p style="color:var(--mute);font-size:13px;">No social links yet. Click "+ Add Social Link" to add Instagram, Facebook, LinkedIn, Behance, etc. — their icons appear on your About image.</p>';
      return;
    }
    wrap.innerHTML = state.socials.map((s, i) => `
      <div class="social-row" data-si="${i}">
        <div class="field" style="margin:0;">
          <label>Icon (Optional)</label>
          <div class="social-icon-ctrl">
            <div class="social-icon-box">${s.icon ? `<img src="${esc(s.icon)}" alt="" />` : 'Auto'}</div>
            <label class="btn btn--ghost btn--sm">Upload<input type="file" accept="image/*,.svg" data-sfile="${i}" hidden /></label>
            ${s.icon ? `<button class="btn btn--ghost btn--sm" type="button" data-sclear="${i}">Auto</button>` : ''}
          </div>
        </div>
        <div class="field" style="margin:0;">
          <label>Platform Name</label>
          <input class="input" data-sf="label" value="${esc(s.label || '')}" placeholder="Facebook / Instagram / LinkedIn" />
        </div>
        <div class="field" style="margin:0;">
          <label>Profile URL</label>
          <input class="input" data-sf="url" value="${esc(s.url || '')}" placeholder="https://facebook.com/..." />
        </div>
        <button class="btn btn--danger btn--sm" type="button" data-sdel="${i}">Remove</button>
      </div>`).join('');
  }

  $('#socials-list').addEventListener('input', (e) => {
    const row = e.target.closest('[data-si]');
    if (!row || !e.target.dataset.sf) return;
    state.socials[+row.dataset.si][e.target.dataset.sf] = e.target.value;
  });
  $('#socials-list').addEventListener('change', async (e) => {
    if (e.target.dataset.sfile !== undefined) {
      const si = +e.target.dataset.sfile;
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        state.socials[si].icon = await readSocialIcon(file);
        renderSocials();
        toast('Social icon updated — click Save Changes to apply.');
      } catch (err) {
        toast(err.message, 'warn');
      }
      e.target.value = '';
    }
  });
  $('#socials-list').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-sdel]');
    if (delBtn) {
      state.socials.splice(+delBtn.dataset.sdel, 1);
      renderSocials();
      return;
    }
    const clearBtn = e.target.closest('[data-sclear]');
    if (clearBtn) {
      state.socials[+clearBtn.dataset.sclear].icon = '';
      renderSocials();
    }
  });
  $('#add-social').addEventListener('click', () => {
    state.socials.push({ label: '', url: '', icon: '' });
    renderSocials();
  });

  /* ---------- Projects ---------- */
  /* ---------- Projects (collapsible cards) ---------- */
  const openProjects = new Set();

  function renderProjects() {
    const wrap = $('#projects-list');
    wrap.innerHTML = state.projects.map((p, i) => {
      const isOpen = openProjects.has(i);
      const meta = [p.category, p.year].filter(Boolean).join(' · ');
      return `
      <div class="item-card${isOpen ? '' : ' is-collapsed'}" data-pi="${i}">
        <div class="item-card__top">
          <div class="item-card__head-info">
            <span class="item-card__label">#${i + 1} · ${esc(p.title || 'Untitled Project')}</span>
            ${meta ? `<span class="item-card__meta">${esc(meta)}</span>` : ''}
          </div>
          <div class="item-card__btns">
            <button class="btn btn--ghost btn--sm" type="button" data-ptoggle="${i}" aria-expanded="${isOpen}">${isOpen ? 'Collapse ▴' : 'Edit ▾'}</button>
            <button class="btn btn--ghost btn--sm" type="button" data-pmove="-1"${i === 0 ? ' disabled' : ''}>↑</button>
            <button class="btn btn--ghost btn--sm" type="button" data-pmove="1"${i === state.projects.length - 1 ? ' disabled' : ''}>↓</button>
            <button class="btn btn--danger btn--sm" type="button" data-pdel="${i}">Delete</button>
          </div>
        </div>
        <div class="item-card__body">
          <div class="grid-2">
            <div class="field"><label>Project Title</label><input class="input" data-pf="title" value="${esc(p.title || '')}" /></div>
            <div class="field"><label>Category</label><input class="input" data-pf="category" value="${esc(p.category || '')}" placeholder="Campaigns, Print, Illustration, Social" /></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Year</label><input class="input" data-pf="year" value="${esc(p.year || '')}" placeholder="2025" /></div>
            <div class="field"><label>Your Role</label><input class="input" data-pf="role" value="${esc(p.role || '')}" /></div>
          </div>
          <div class="field"><label>Short Summary (shown on card)</label><input class="input" data-pf="summary" value="${esc(p.summary || '')}" /></div>
          <div class="field">
            <label>Cover Image</label>
            <div class="media-box">
              <div class="media-preview media-preview--wide">${p.image ? `<img src="${esc(p.image)}" alt="Cover" />` : 'Auto Cover'}</div>
              <div class="media-controls">
                <div class="media-btns">
                  <label class="btn btn--accent btn--sm">Upload Cover<input type="file" accept="image/*" data-pfile="${i}" hidden /></label>
                  <button class="btn btn--ghost btn--sm" type="button" data-pclear="${i}">Clear Image</button>
                </div>
                <input class="input" data-pf="image" value="${esc(p.image || '')}" placeholder="Or paste image path/URL" />
              </div>
            </div>
          </div>
          <div class="grid-2">
            <div class="field"><label>The Brief</label><textarea class="textarea" data-pf="brief">${esc(p.brief || '')}</textarea></div>
            <div class="field"><label>What I Did</label><textarea class="textarea" data-pf="approach">${esc(p.approach || '')}</textarea></div>
          </div>
          <div class="field"><label>The Result</label><textarea class="textarea" data-pf="outcome">${esc(p.outcome || '')}</textarea></div>
          <div class="field">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <label>Case Study Gallery Images (${(p.gallery || []).length})</label>
              <button class="btn btn--ghost btn--sm" type="button" data-pgadd="${i}">+ Add Gallery Image</button>
            </div>
            <div class="gallery-grid">
              ${(p.gallery || []).map((g, k) => `
                <div class="gallery-slot" data-gi="${k}">
                  <div class="media-preview" style="width:100%;height:110px;">${g.image ? `<img src="${esc(g.image)}" alt="Slide ${k + 1}" />` : `Placeholder ${k + 1}`}</div>
                  <div class="media-btns">
                    <label class="btn btn--ghost btn--sm">Upload<input type="file" accept="image/*" data-pgfile="${i}:${k}" hidden /></label>
                    <button class="btn btn--danger btn--sm" type="button" data-pgdel="${i}:${k}">Remove</button>
                  </div>
                  <input class="input" data-pgf="${i}:${k}" value="${esc(g.image || '')}" placeholder="Image URL or path" />
                </div>`).join('')}
            </div>
          </div>
        </div>
      </div>`;
    }).join('');
    autoGrowAll(wrap);
  }

  $('#projects-list').addEventListener('input', (e) => {
    const card = e.target.closest('[data-pi]');
    if (!card) return;
    const pi = +card.dataset.pi;
    if (e.target.dataset.pf) {
      const f = e.target.dataset.pf;
      state.projects[pi][f] = e.target.value;
      if (f === 'title') card.querySelector('.item-card__label').textContent = `#${pi + 1} · ${e.target.value || 'Untitled Project'}`;
      if (f === 'image') renderProjects();
    } else if (e.target.dataset.pgf) {
      const [pIdx, gIdx] = e.target.dataset.pgf.split(':').map(Number);
      state.projects[pIdx].gallery[gIdx].image = e.target.value;
    }
  });

  $('#projects-list').addEventListener('change', async (e) => {
    if (e.target.dataset.pfile !== undefined) {
      const pi = +e.target.dataset.pfile;
      const file = e.target.files?.[0];
      if (!file) return;
      state.projects[pi].image = await compressImage(file, 1400);
      renderProjects();
      toast('Project cover updated — remember to Save Changes.');
    } else if (e.target.dataset.pgfile !== undefined) {
      const [pi, gi] = e.target.dataset.pgfile.split(':').map(Number);
      const file = e.target.files?.[0];
      if (!file) return;
      state.projects[pi].gallery[gi].image = await compressImage(file, 1200);
      renderProjects();
      toast('Gallery image updated — remember to Save Changes.');
    }
  });

  $('#projects-list').addEventListener('click', (e) => {
    const card = e.target.closest('[data-pi]');
    if (!card) return;
    const pi = +card.dataset.pi;
    const toggle = e.target.closest('[data-ptoggle]');
    const move = e.target.closest('[data-pmove]');
    if (toggle) {
      if (openProjects.has(pi)) openProjects.delete(pi);
      else openProjects.add(pi);
      renderProjects();
    } else if (move) {
      const dir = +move.dataset.pmove;
      const swap = pi + dir;
      if (swap >= 0 && swap < state.projects.length) {
        const piWasOpen = openProjects.has(pi);
        const swapWasOpen = openProjects.has(swap);
        openProjects.delete(pi); openProjects.delete(swap);
        if (piWasOpen) openProjects.add(swap);
        if (swapWasOpen) openProjects.add(pi);
        [state.projects[pi], state.projects[swap]] = [state.projects[swap], state.projects[pi]];
        renderProjects();
      }
    } else if (e.target.closest('[data-pdel]')) {
      state.projects.splice(pi, 1);
      openProjects.clear();
      renderProjects();
    } else if (e.target.closest('[data-pclear]')) {
      state.projects[pi].image = '';
      renderProjects();
    } else if (e.target.closest('[data-pgadd]')) {
      state.projects[pi].gallery = state.projects[pi].gallery || [];
      state.projects[pi].gallery.push({ bg: '#161614', fg: '#FFFFFF', style: 'frame', image: '' });
      openProjects.add(pi);
      renderProjects();
    } else if (e.target.closest('[data-pgdel]')) {
      const [pIdx, gIdx] = e.target.closest('[data-pgdel]').dataset.pgdel.split(':').map(Number);
      state.projects[pIdx].gallery.splice(gIdx, 1);
      openProjects.add(pIdx);
      renderProjects();
    }
  });

  $('#add-project').addEventListener('click', () => {
    const shifted = [...openProjects].map((idx) => idx + 1);
    openProjects.clear();
    shifted.forEach((idx) => openProjects.add(idx));
    openProjects.add(0);
    state.projects.unshift({
      title: 'New Project',
      category: 'Campaigns',
      year: String(new Date().getFullYear()),
      summary: 'Brief summary of what the client needed and what we created.',
      image: '',
      style: 'stack',
      bg: '#1A1A18',
      fg: '#F4F4F2',
      ac: '#FF5500',
      role: 'Lead Designer',
      brief: '',
      approach: '',
      outcome: '',
      gallery: [{ bg: '#161614', fg: '#FFFFFF', style: 'frame', image: '' }],
    });
    renderProjects();
  });

  /* ---------- Visual Archive (collapsible cards) ---------- */
  const openArchive = new Set();

  function renderArchive() {
    const wrap = $('#archive-list');
    wrap.innerHTML = state.archive.map((a, i) => {
      const isOpen = openArchive.has(i);
      const meta = [a.kind, a.client].filter(Boolean).join(' · ');
      return `
      <div class="item-card${isOpen ? '' : ' is-collapsed'}" data-ai="${i}">
        <div class="item-card__top">
          <div class="item-card__head-info">
            <span class="item-card__label">#${i + 1} · ${esc(a.title || 'Archive Piece')}</span>
            ${meta ? `<span class="item-card__meta">${esc(meta)}</span>` : ''}
          </div>
          <div class="item-card__btns">
            <button class="btn btn--ghost btn--sm" type="button" data-atoggle="${i}" aria-expanded="${isOpen}">${isOpen ? 'Collapse ▴' : 'Edit ▾'}</button>
            <button class="btn btn--danger btn--sm" type="button" data-adel="${i}">Delete</button>
          </div>
        </div>
        <div class="item-card__body">
          <div class="grid-2">
            <div class="field"><label>Title</label><input class="input" data-af="title" value="${esc(a.title || '')}" /></div>
            <div class="field"><label>Client</label><input class="input" data-af="client" value="${esc(a.client || '')}" /></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Kind (e.g. Poster, Book illustration)</label><input class="input" data-af="kind" value="${esc(a.kind || '')}" /></div>
            <div class="field">
              <label>Aspect Ratio</label>
              <select class="select" data-af="ratio">
                ${['4/5', '3/4', '1/1', '2/3'].map((r) => `<option value="${r}"${a.ratio === r ? ' selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label>Artwork Image</label>
            <div class="media-box">
              <div class="media-preview">${a.image ? `<img src="${esc(a.image)}" alt="Archive" />` : 'Placeholder'}</div>
              <div class="media-controls">
                <div class="media-btns">
                  <label class="btn btn--accent btn--sm">Upload Image<input type="file" accept="image/*" data-afile="${i}" hidden /></label>
                  <button class="btn btn--ghost btn--sm" type="button" data-aclear="${i}">Clear Image</button>
                </div>
                <input class="input" data-af="image" value="${esc(a.image || '')}" placeholder="Or paste image path/URL" />
              </div>
            </div>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  $('#archive-list').addEventListener('input', (e) => {
    const card = e.target.closest('[data-ai]');
    if (!card || !e.target.dataset.af) return;
    const ai = +card.dataset.ai;
    state.archive[ai][e.target.dataset.af] = e.target.value;
    if (e.target.dataset.af === 'title') card.querySelector('.item-card__label').textContent = `#${ai + 1} · ${e.target.value || 'Archive Piece'}`;
    if (e.target.dataset.af === 'kind' || e.target.dataset.af === 'client') {
      const a = state.archive[ai];
      const metaEl = card.querySelector('.item-card__meta');
      const meta = [a.kind, a.client].filter(Boolean).join(' · ');
      if (metaEl) metaEl.textContent = meta;
    }
  });
  $('#archive-list').addEventListener('change', async (e) => {
    if (e.target.dataset.afile !== undefined) {
      const ai = +e.target.dataset.afile;
      const file = e.target.files?.[0];
      if (!file) return;
      state.archive[ai].image = await compressImage(file, 1200);
      renderArchive();
      toast('Archive image updated — click Save Changes to publish.');
    }
  });
  $('#archive-list').addEventListener('click', (e) => {
    const card = e.target.closest('[data-ai]');
    if (!card) return;
    const ai = +card.dataset.ai;
    if (e.target.closest('[data-atoggle]')) {
      if (openArchive.has(ai)) openArchive.delete(ai);
      else openArchive.add(ai);
      renderArchive();
    } else if (e.target.closest('[data-adel]')) {
      state.archive.splice(ai, 1);
      openArchive.clear();
      renderArchive();
    } else if (e.target.closest('[data-aclear]')) {
      state.archive[ai].image = '';
      renderArchive();
    }
  });
  $('#add-archive').addEventListener('click', () => {
    const i = state.archive.length;
    state.archive.push({
      title: 'New Artwork',
      client: 'Client',
      kind: 'Poster',
      image: '',
      ratio: '4/5',
      style: 'stack',
      bg: '#161614',
      fg: '#F4F4F2',
      ac: '#FF5500',
      x: 10 + ((i * 19) % 68),
      y: 8 + ((i * 23) % 64),
      w: 14,
      r: ((i % 2 ? 1 : -1) * ((i % 4) + 2)),
    });
    openArchive.add(i);
    renderArchive();
  });

  /* ---------- Work History (collapsible), Facts & Testimonials (collapsible) ---------- */
  const openExp = new Set();

  function renderExperience() {
    $('#exp-list').innerHTML = state.experience.map((x, i) => {
      const isOpen = openExp.has(i);
      const meta = [x.years, x.title].filter(Boolean).join(' · ');
      return `
      <div class="item-card${isOpen ? '' : ' is-collapsed'}" data-ei="${i}">
        <div class="item-card__top">
          <div class="item-card__head-info">
            <span class="item-card__label">#${i + 1} · ${esc(x.place || 'New Role')}</span>
            ${meta ? `<span class="item-card__meta">${esc(meta)}</span>` : ''}
          </div>
          <div class="item-card__btns">
            <button class="btn btn--ghost btn--sm" type="button" data-etoggle="${i}" aria-expanded="${isOpen}">${isOpen ? 'Collapse ▴' : 'Edit ▾'}</button>
            <button class="btn btn--ghost btn--sm" type="button" data-emove="-1"${i === 0 ? ' disabled' : ''}>↑</button>
            <button class="btn btn--ghost btn--sm" type="button" data-emove="1"${i === state.experience.length - 1 ? ' disabled' : ''}>↓</button>
            <button class="btn btn--danger btn--sm" type="button" data-edel="${i}">Delete</button>
          </div>
        </div>
        <div class="item-card__body">
          <div class="grid-2">
            <div class="field"><label>Company / Institution</label><input class="input" data-ef="place" value="${esc(x.place || '')}" /></div>
            <div class="field"><label>Role / Degree</label><input class="input" data-ef="title" value="${esc(x.title || '')}" /></div>
          </div>
          <div class="field"><label>Years</label><input class="input" data-ef="years" value="${esc(x.years || '')}" placeholder="2024 – now" /></div>
        </div>
      </div>`;
    }).join('');
  }

  $('#exp-list').addEventListener('input', (e) => {
    const card = e.target.closest('[data-ei]');
    if (!card || !e.target.dataset.ef) return;
    const ei = +card.dataset.ei;
    state.experience[ei][e.target.dataset.ef] = e.target.value;
    if (e.target.dataset.ef === 'place') card.querySelector('.item-card__label').textContent = `#${ei + 1} · ${e.target.value || 'New Role'}`;
    if (e.target.dataset.ef === 'years' || e.target.dataset.ef === 'title') {
      const x = state.experience[ei];
      const metaEl = card.querySelector('.item-card__meta');
      if (metaEl) metaEl.textContent = [x.years, x.title].filter(Boolean).join(' · ');
    }
  });
  $('#exp-list').addEventListener('click', (e) => {
    const card = e.target.closest('[data-ei]');
    if (!card) return;
    const ei = +card.dataset.ei;
    const toggle = e.target.closest('[data-etoggle]');
    const move = e.target.closest('[data-emove]');
    if (toggle) {
      if (openExp.has(ei)) openExp.delete(ei);
      else openExp.add(ei);
      renderExperience();
    } else if (move) {
      const swap = ei + +move.dataset.emove;
      if (swap >= 0 && swap < state.experience.length) {
        const eiOpen = openExp.has(ei);
        const swapOpen = openExp.has(swap);
        openExp.delete(ei); openExp.delete(swap);
        if (eiOpen) openExp.add(swap);
        if (swapOpen) openExp.add(ei);
        [state.experience[ei], state.experience[swap]] = [state.experience[swap], state.experience[ei]];
        renderExperience();
      }
    } else if (e.target.closest('[data-edel]')) {
      state.experience.splice(ei, 1);
      openExp.clear();
      renderExperience();
    }
  });
  $('#add-exp').addEventListener('click', () => {
    const shifted = [...openExp].map((idx) => idx + 1);
    openExp.clear();
    shifted.forEach((idx) => openExp.add(idx));
    openExp.add(0);
    state.experience.unshift({ years: String(new Date().getFullYear()), title: 'Role Title', place: 'Company Name' });
    renderExperience();
  });

  function renderFacts() {
    $('#facts-list').innerHTML = state.facts.map((f, i) => `
      <div class="row-inline" data-fi="${i}">
        <div class="field" style="margin:0;"><label>Big Number</label><input class="input" data-ff="value" value="${esc(f.value || '')}" /></div>
        <div class="field" style="margin:0;"><label>Caption</label><input class="input" data-ff="label" value="${esc(f.label || '')}" /></div>
        <button class="btn btn--danger btn--sm" type="button" data-fdel="${i}">Remove</button>
      </div>`).join('');
  }
  $('#facts-list').addEventListener('input', (e) => {
    const row = e.target.closest('[data-fi]');
    if (row) state.facts[+row.dataset.fi][e.target.dataset.ff] = e.target.value;
  });
  $('#facts-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fdel]');
    if (!btn) return;
    state.facts.splice(+btn.dataset.fdel, 1);
    renderFacts();
  });
  $('#add-fact').addEventListener('click', () => {
    state.facts.push({ value: '10+', label: 'campaigns launched' });
    renderFacts();
  });

  const openTestimonials = new Set();

  function renderTestimonials() {
    const wrap = $('#testimonials-list');
    wrap.innerHTML = state.testimonials.map((t, i) => {
      const isOpen = openTestimonials.has(i);
      const meta = t.author || '';
      return `
      <div class="item-card${isOpen ? '' : ' is-collapsed'}" data-ti="${i}">
        <div class="item-card__top">
          <div class="item-card__head-info">
            <span class="item-card__label">#${i + 1} · ${esc(t.org || 'Client Review')}</span>
            ${meta ? `<span class="item-card__meta">${esc(meta)}</span>` : ''}
          </div>
          <div class="item-card__btns">
            <button class="btn btn--ghost btn--sm" type="button" data-ttoggle="${i}" aria-expanded="${isOpen}">${isOpen ? 'Collapse ▴' : 'Edit ▾'}</button>
            <button class="btn btn--danger btn--sm" type="button" data-tdel="${i}">Delete</button>
          </div>
        </div>
        <div class="item-card__body">
          <div class="field"><label>Quote</label><textarea class="textarea" data-tf="quote">${esc(t.quote || '')}</textarea></div>
          <div class="grid-2">
            <div class="field"><label>Author / Role</label><input class="input" data-tf="author" value="${esc(t.author || '')}" /></div>
            <div class="field"><label>Company</label><input class="input" data-tf="org" value="${esc(t.org || '')}" /></div>
          </div>
        </div>
      </div>`;
    }).join('');
    autoGrowAll(wrap);
  }
  $('#testimonials-list').addEventListener('input', (e) => {
    const card = e.target.closest('[data-ti]');
    if (!card || !e.target.dataset.tf) return;
    const ti = +card.dataset.ti;
    state.testimonials[ti][e.target.dataset.tf] = e.target.value;
    if (e.target.dataset.tf === 'org') card.querySelector('.item-card__label').textContent = `#${ti + 1} · ${e.target.value || 'Client Review'}`;
    if (e.target.dataset.tf === 'author') {
      const metaEl = card.querySelector('.item-card__meta');
      if (metaEl) metaEl.textContent = e.target.value || '';
    }
  });
  $('#testimonials-list').addEventListener('click', (e) => {
    const card = e.target.closest('[data-ti]');
    if (!card) return;
    const ti = +card.dataset.ti;
    if (e.target.closest('[data-ttoggle]')) {
      if (openTestimonials.has(ti)) openTestimonials.delete(ti);
      else openTestimonials.add(ti);
      renderTestimonials();
    } else if (e.target.closest('[data-tdel]')) {
      state.testimonials.splice(ti, 1);
      openTestimonials.clear();
      renderTestimonials();
    }
  });
  $('#add-testimonial').addEventListener('click', () => {
    const ti = state.testimonials.length;
    state.testimonials.push({ quote: '', author: 'Client Name', org: 'Company' });
    openTestimonials.add(ti);
    renderTestimonials();
  });

  /* ---------- Save ---------- */
  function syncCategories() {
    const cats = new Set(['All']);
    state.projects.forEach((p) => { if (p.category) cats.add(p.category.trim()); });
    state.categories = [...cats];
  }

  async function saveAll() {
    syncCategories();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      toast('Some images may be too large — please try smaller images.', 'warn');
    }

    try {
      const res = await fetch('/api/save-content', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        lockToAuth('Session expired. Please sign in again.');
        return;
      }
      if (res.ok && data.ok) {
        toast('Changes saved, it will be reflected soon.', 'ok');
        return;
      }
      if (data && data.error) {
        toast(`Could not publish live changes: ${data.error}`, 'warn');
        return;
      }
    } catch {}
    toast('Changes saved, it will be reflected soon.', 'ok');
  }

  $('#btn-save').addEventListener('click', saveAll);

  function renderAll() {
    bindGlobals();
    renderSocials();
    renderProjects();
    renderArchive();
    renderExperience();
    renderFacts();
    renderTestimonials();
    autoGrowAll();
  }

  /* ---------- Auth Gate, Captcha & Password Reset ---------- */
  let challengeToken = '';
  const authGate = $('#auth-gate');
  const adminShell = $('#admin-shell');
  const authError = $('#auth-error');
  const authSub = $('#auth-sub');
  const challengeQ = $('#challenge-question');
  const challengeInput = $('#login-challenge');
  const userPill = $('#auth-user-pill');

  function applyChallenge(ch) {
    if (ch && ch.question && ch.token) {
      challengeToken = ch.token;
      challengeQ.textContent = `What is ${ch.question}?`;
      challengeInput.value = '';
      $('#challenge-wrap').hidden = false;
    } else {
      challengeToken = '';
      $('#challenge-wrap').hidden = true;
    }
  }

  function showAuthError(msg) {
    if (!msg) {
      authError.hidden = true;
      authError.textContent = '';
      return;
    }
    authError.textContent = msg;
    authError.hidden = false;
  }

  function unlockAdmin(email) {
    authGate.hidden = true;
    adminShell.hidden = false;
    if (email) {
      userPill.textContent = email;
      userPill.hidden = false;
    }
    renderAll();
  }

  function lockToAuth(msg = '') {
    adminShell.hidden = true;
    authGate.hidden = false;
    showAuthError(msg);
    refreshAuthStatus();
  }

  async function refreshAuthStatus() {
    try {
      const res = await fetch('/api/auth', { credentials: 'same-origin', cache: 'no-store' });
      const data = await res.json();
      if (!data.configured) {
        showAuthError('Vercel Environment Variables missing: set ADMIN_EMAIL, ADMIN_PASSWORD, and SESSION_SECRET in Vercel Project Settings.');
        $('#btn-login').disabled = true;
        applyChallenge(null);
        return;
      }
      $('#btn-login').disabled = false;
      authSub.textContent = data.isLocal
        ? 'Local studio mode · Protected with rate limiting & human verification.'
        : 'Protected studio workspace. Search engines & automated bots are blocked.';
      if (data.authenticated) {
        unlockAdmin(data.email);
      } else {
        authGate.hidden = false;
        adminShell.hidden = true;
        applyChallenge(data.challenge);
      }
    } catch {
      showAuthError('Auth server unreachable. Start via Vercel or local server (node serve.js) to sign in.');
      $('#btn-login').disabled = true;
    }
  }

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    showAuthError('');
    const btn = $('#btn-login');
    btn.disabled = true;
    btn.textContent = 'Signing in…';
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          email: $('#login-email').value.trim(),
          password: $('#login-password').value,
          website: $('#login-website').value,
          challengeToken,
          challengeAnswer: challengeInput.value.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        applyChallenge(data.challenge);
        showAuthError(data.error || 'Sign in failed.');
        return;
      }
      $('#login-password').value = '';
      unlockAdmin(data.email);
      toast('Signed in to Hassaan Studio Admin.', 'ok');
    } catch {
      showAuthError('Network error while signing in.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });

  $('#btn-logout').addEventListener('click', async () => {
    try {
      await fetch('/api/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {}
    lockToAuth('');
  });

  $('#reset-password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const outBox = $('#rp-result');
    outBox.hidden = true;
    const btn = $('#btn-rp-submit');
    btn.disabled = true;
    btn.textContent = 'Updating…';
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset-password',
          currentPassword: $('#rp-current').value,
          newPassword: $('#rp-new').value,
          confirmPassword: $('#rp-confirm').value,
        }),
      });
      const data = await res.json();
      if (res.status === 401 && data.error?.includes('signed in')) {
        lockToAuth('Session expired. Sign in again.');
        return;
      }
      if (!res.ok || !data.ok) {
        toast(data.error || 'Could not update password.', 'warn');
        return;
      }
      $('#rp-current').value = '';
      $('#rp-new').value = '';
      $('#rp-confirm').value = '';
      toast(data.message || 'Password updated!', 'ok');
      if (data.generatedHash) {
        outBox.innerHTML = `<strong>Copy into Vercel Env Var <code>ADMIN_PASSWORD_HASH</code> and Redeploy:</strong><code>${esc(data.generatedHash)}</code>`;
        outBox.hidden = false;
      } else if (data.message) {
        outBox.textContent = data.message;
        outBox.hidden = false;
      }
    } catch {
      toast('Network error while updating password.', 'warn');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Update Password';
    }
  });

  refreshAuthStatus();
})();
