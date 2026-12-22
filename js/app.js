/* =========================================================
   FaunaLog Escola — Controlador Principal (Ciências & Biologia)
   ========================================================= */

(function () {
  const { DB, Meta, Map: MapCtrl, Species } = window.FaunaLog;

  const state = {
    view: 'sightings',
    layout: 'grid',
    sightings: [],
    trips: [],
    profile: { name: '', className: '', school: '' },
    filters: {
      search: '',
      category: 'all',
      school: 'all',
      className: 'all',
      diet: 'all',
      context: 'all',
      tripId: 'all',
      favoritesOnly: false,
      sort: 'date-desc'
    },
    mapFilters: {
      school: 'all',
      className: 'all',
      tripId: 'all',
      category: 'all'
    },
    formPhotos: [],
    bulk: {
      sightingsMode: false,
      selectedSightings: new Set(),
      tripsMode: false,
      selectedTrips: new Set()
    },
    unseenMedals: new Set(),
    recentMedals: new Set()
  };

  /* ==================== UTILITÁRIOS ==================== */

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDateBR(dateStr) {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function getTripById(id) {
    return state.trips.find((t) => t.id === id) || null;
  }

  function normalizeSpeciesKey(s) {
    const base = (s.scientificName && s.scientificName.trim()) || s.name || '';
    return base.trim().toLowerCase();
  }

  function showToast(message, type = 'default') {
    const container = $('#toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'success' ? 'toast-success' : ''}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      toast.style.transition = 'opacity 200ms, transform 200ms';
      setTimeout(() => toast.remove(), 220);
    }, 2900);
  }

  /* ==================== CELEBRAÇÃO DE MEDALHAS ==================== */

  let celebrationQueue = [];
  let celebrationIndex = 0;
  let celebrationStats = { unlocked: 0, total: 8 };
  let confettiAnimId = null;

  function playMedalFanfare() {
    try {
      if (navigator.vibrate) {
        navigator.vibrate([60, 40, 120]);
      }
    } catch {
      // Ignora em dispositivos sem vibração
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // Dó5, Mi5, Sol5, Dó6
      const now = ctx.currentTime;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.095);
        gain.gain.setValueAtTime(0.0001, now + i * 0.095);
        gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.095 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.095 + (i === notes.length - 1 ? 0.55 : 0.28));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.095);
        osc.stop(now + i * 0.095 + 0.6);
      });
      setTimeout(() => {
        try { ctx.close(); } catch { /* noop */ }
      }, 1200);
    } catch {
      // Ignora se áudio estiver bloqueado
    }
  }

  function stopMedalConfetti() {
    if (confettiAnimId) {
      cancelAnimationFrame(confettiAnimId);
      confettiAnimId = null;
    }
    const canvas = $('#medal-confetti-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function startMedalConfetti() {
    stopMedalConfetti();
    const canvas = $('#medal-confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#f59e0b', '#fbbf24', '#10b981', '#34d399', '#f97316', '#38bdf8', '#ec4899', '#fde047'];
    const particles = Array.from({ length: 80 }, () => {
      const angle = (Math.random() * Math.PI * 1.4) - Math.PI * 1.2;
      const speed = 3.5 + Math.random() * 7.5;
      return {
        x: w * (0.2 + Math.random() * 0.6),
        y: h * (0.18 + Math.random() * 0.25),
        vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1),
        vy: -3 - Math.random() * 7,
        size: 6 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        alpha: 1,
        shape: Math.random() < 0.35 ? 'circle' : 'rect'
      };
    });

    const startTime = performance.now();
    function tick(now) {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.vx *= 0.992;
        p.rot += p.vrot;
        if (elapsed > 2200) {
          p.alpha = Math.max(0, p.alpha - 0.025);
        }
        if (p.alpha > 0 && p.y < h + 30) {
          alive++;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          if (p.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
          }
          ctx.restore();
        }
      }
      if (alive > 0 && elapsed < 4200) {
        confettiAnimId = requestAnimationFrame(tick);
      } else {
        stopMedalConfetti();
      }
    }
    confettiAnimId = requestAnimationFrame(tick);
  }

  function updateMedalNavBadges() {
    const count = state.unseenMedals.size;
    $$('[data-medal-badge]').forEach((el) => {
      if (count > 0) {
        el.textContent = count > 9 ? '9+' : String(count);
        el.classList.remove('hidden');
      } else {
        el.textContent = '';
        el.classList.add('hidden');
      }
    });
  }

  function renderCelebrationStep() {
    const item = celebrationQueue[celebrationIndex];
    if (!item) return;

    const emojiEl = $('#medal-celebration-emoji');
    const titleEl = $('#medal-celebration-title');
    const descEl = $('#medal-celebration-desc');
    const queueEl = $('#medal-celebration-queue');
    const progTextEl = $('#medal-celebration-progress-text');
    const progFillEl = $('#medal-celebration-fill');
    const primaryBtn = $('#btn-medal-primary');

    if (emojiEl) {
      emojiEl.style.animation = 'none';
      void emojiEl.offsetWidth;
      emojiEl.style.animation = '';
      emojiEl.textContent = item.emoji;
    }
    if (titleEl) titleEl.textContent = item.title;
    if (descEl) descEl.textContent = item.desc;

    if (queueEl) {
      if (celebrationQueue.length > 1) {
        queueEl.textContent = `${celebrationIndex + 1} de ${celebrationQueue.length}`;
        queueEl.classList.remove('hidden');
      } else {
        queueEl.classList.add('hidden');
      }
    }

    const pct = Math.round((celebrationStats.unlocked / Math.max(1, celebrationStats.total)) * 100);
    if (progTextEl) {
      progTextEl.textContent = `Você conquistou ${celebrationStats.unlocked} de ${celebrationStats.total} medalhas!`;
    }
    if (progFillEl) {
      progFillEl.style.width = `${pct}%`;
    }

    if (primaryBtn) {
      const hasMore = celebrationIndex < celebrationQueue.length - 1;
      primaryBtn.textContent = hasMore
        ? `Próxima medalha (${celebrationIndex + 2}/${celebrationQueue.length}) →`
        : '🏅 Ver medalhas';
    }
  }

  function triggerMedalCelebration(newlyUnlocked, allItems) {
    if (!newlyUnlocked || !newlyUnlocked.length) return;
    newlyUnlocked.forEach((m) => {
      state.unseenMedals.add(m.id);
      state.recentMedals.add(m.id);
    });
    updateMedalNavBadges();

    celebrationQueue = newlyUnlocked;
    celebrationIndex = 0;
    celebrationStats = {
      unlocked: allItems.filter((b) => b.unlocked).length,
      total: allItems.length
    };

    renderCelebrationStep();
    openModal('modal-medal-celebration');
    playMedalFanfare();
    startMedalConfetti();
  }

  function isNativeCapacitor() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  }

  async function exportFile(content, filename, mimeType, label = 'FaunaLog Escola') {
    const plugins = window.Capacitor && window.Capacitor.Plugins;

    if (isNativeCapacitor() && plugins && plugins.Filesystem) {
      try {
        await plugins.Filesystem.writeFile({
          path: filename,
          data: content,
          directory: 'CACHE',
          encoding: 'utf8'
        });
        const uriResult = await plugins.Filesystem.getUri({
          path: filename,
          directory: 'CACHE'
        });

        if (plugins.Share && typeof plugins.Share.share === 'function') {
          await plugins.Share.share({
            title: label,
            text: `Arquivo do FaunaLog Escola (${filename})`,
            url: uriResult.uri,
            dialogTitle: 'Salvar ou enviar (Google Drive, Classroom, Arquivos, WhatsApp...)'
          });
          return 'shared';
        }
      } catch (err) {
        if (err && /cancel/i.test(String(err.message || err))) {
          return 'cancelled';
        }
        try {
          await plugins.Filesystem.writeFile({
            path: `FaunaLogEscola/${filename}`,
            data: content,
            directory: 'DOCUMENTS',
            encoding: 'utf8',
            recursive: true
          });
          return 'documents';
        } catch (err2) {
          console.error('Erro ao salvar via Capacitor Filesystem:', err2);
        }
      }
    }

    const blob = new Blob([content], { type: mimeType });
    try {
      if (typeof File === 'function' && navigator.share && navigator.canShare) {
        const shareFile = new File([blob], filename, { type: mimeType });
        if (navigator.canShare({ files: [shareFile] })) {
          await navigator.share({
            title: label,
            text: `Arquivo do FaunaLog Escola (${filename})`,
            files: [shareFile]
          });
          return 'shared';
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }

  /* ==================== TEMAS & NAVEGAÇÃO ==================== */

  const THEME_META_COLORS = {
    botanical: '#0d7a5f',
    light: '#1b5e43',
    safari: '#c45d2c',
    dark: '#0b120f'
  };

  function applyTheme(themeName) {
    const valid = ['botanical', 'light', 'safari', 'dark'];
    const theme = valid.includes(themeName) ? themeName : 'botanical';

    if (theme === 'light') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
    localStorage.setItem('faunalog_escola_theme', theme);

    $$('.theme-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeValue === theme);
    });

    const color = THEME_META_COLORS[theme] || '#0d7a5f';
    $$('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color));
  }

  function closeThemeMenu() {
    const menu = $('#theme-menu');
    const btn = $('#btn-theme');
    if (menu) menu.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function initTheme() {
    const saved = localStorage.getItem('faunalog_escola_theme') || 'botanical';
    applyTheme(saved);

    const btn = $('#btn-theme');
    const menu = $('#theme-menu');

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = menu.classList.contains('hidden');
      menu.classList.toggle('hidden', !willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });

    $$('.theme-option').forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        applyTheme(opt.dataset.themeValue);
        closeThemeMenu();
      });
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#theme-picker-wrap')) {
        closeThemeMenu();
      }
    });
  }

  /* ==================== HISTÓRICO & BOTÃO VOLTAR ==================== */

  const viewHistory = ['sightings'];
  const openModalStack = [];
  let suppressNextPopState = false;
  let lastBackExitTime = 0;

  function pushBrowserBackState() {
    if (isNativeCapacitor()) return;
    try {
      window.history.pushState({ faunalogEscola: true, ts: Date.now() }, '');
    } catch {
      // Ignora
    }
  }

  function popBrowserBackStateSilently() {
    if (isNativeCapacitor()) return;
    try {
      if (window.history.state && window.history.state.faunalogEscola && !window.history.state.root) {
        suppressNextPopState = true;
        window.history.back();
      }
    } catch {
      suppressNextPopState = false;
    }
  }

  function switchView(viewName, options = {}) {
    if (state.bulk.sightingsMode || state.bulk.tripsMode) {
      exitBulkModes(false);
    }
    const prevView = state.view;
    state.view = viewName;
    $$('.nav-btn, .mobile-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    $$('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });

    if (!options.fromBack && !options.initial && viewName !== prevView) {
      viewHistory.push(viewName);
      if (viewHistory.length > 30) viewHistory.shift();
      pushBrowserBackState();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (viewName === 'sightings') renderSightingsView();
    if (viewName === 'trips') renderTripsView();
    if (viewName === 'map') renderMapView();
    if (viewName === 'stats') {
      if (state.unseenMedals.size > 0) {
        state.unseenMedals.clear();
        updateMedalNavBadges();
      }
      renderStatsView();
    } else if (prevView === 'stats' && state.recentMedals.size > 0) {
      state.recentMedals.clear();
    }
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const wasHidden = el.classList.contains('hidden');
    el.classList.remove('hidden');
    if (wasHidden) {
      const idx = openModalStack.indexOf(id);
      if (idx !== -1) openModalStack.splice(idx, 1);
      openModalStack.push(id);
      pushBrowserBackState();
    }
  }

  function closeModal(id, fromBack = false) {
    const el = document.getElementById(id);
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('hidden');
    if (id === 'modal-medal-celebration') {
      stopMedalConfetti();
    }
    const idx = openModalStack.indexOf(id);
    if (idx !== -1) openModalStack.splice(idx, 1);
    if (!fromBack) {
      popBrowserBackStateSilently();
    }
  }

  function closeLightbox(fromBack = false) {
    const lb = $('#photo-lightbox');
    if (!lb || lb.classList.contains('hidden')) return;
    lb.classList.add('hidden');
    if (!fromBack) {
      popBrowserBackStateSilently();
    }
  }

  function handleBackAction() {
    const themeMenu = $('#theme-menu');
    if (themeMenu && !themeMenu.classList.contains('hidden')) {
      closeThemeMenu();
      return true;
    }

    const lb = $('#photo-lightbox');
    if (lb && !lb.classList.contains('hidden')) {
      closeLightbox(true);
      return true;
    }

    if (openModalStack.length > 0) {
      const topId = openModalStack[openModalStack.length - 1];
      closeModal(topId, true);
      return true;
    }
    const visibleModal = $$('.modal-backdrop:not(.hidden)').pop();
    if (visibleModal) {
      visibleModal.classList.add('hidden');
      return true;
    }

    const filtersPanel = $('#toolbar-filters-panel');
    const toggleFiltersBtn = $('#btn-toggle-filters');
    if (filtersPanel && filtersPanel.classList.contains('open')) {
      filtersPanel.classList.remove('open');
      if (toggleFiltersBtn) {
        toggleFiltersBtn.classList.remove('open');
        toggleFiltersBtn.setAttribute('aria-expanded', 'false');
      }
      return true;
    }

    if (state.bulk.sightingsMode || state.bulk.tripsMode) {
      exitBulkModes(true);
      return true;
    }

    if (viewHistory.length > 1) {
      viewHistory.pop();
      const prevView = viewHistory[viewHistory.length - 1];
      switchView(prevView, { fromBack: true });
      return true;
    }

    if (state.view !== 'sightings') {
      viewHistory[0] = 'sightings';
      switchView('sightings', { fromBack: true });
      return true;
    }

    return false;
  }

  function initBackNavigation() {
    if (!isNativeCapacitor()) {
      try {
        window.history.replaceState({ faunalogEscola: true, root: true }, '');
      } catch {
        // Ignora
      }

      window.addEventListener('popstate', () => {
        if (suppressNextPopState) {
          suppressNextPopState = false;
          return;
        }
        handleBackAction();
      });
    }

    const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (capApp && typeof capApp.addListener === 'function') {
      capApp.addListener('backButton', () => {
        const handled = handleBackAction();
        if (!handled) {
          const now = Date.now();
          if (now - lastBackExitTime < 2000) {
            capApp.exitApp();
          } else {
            lastBackExitTime = now;
            showToast('Toque em voltar novamente para sair');
          }
        }
      });
    }
  }

  /* ==================== PERFIL ESCOLAR (ESCOLA + TURMA + ALUNO) ==================== */

  function renderStudentBar() {
    const p = state.profile;
    const nameEl = $('#student-bar-name');
    const metaEl = $('#student-bar-meta');

    if (p.name || p.school || p.className) {
      nameEl.textContent = p.name || 'Observador';
      const parts = [p.school, p.className].filter(Boolean);
      metaEl.textContent = parts.length ? parts.join(' · ') : 'Toque para completar Escola e Turma';
    } else {
      nameEl.textContent = 'Identifique-se (Aluno ou Professor)';
      metaEl.textContent = 'Toque aqui para informar Escola, Turma e Nome — sem senha';
    }
  }

  function openStudentProfileModal() {
    $('#profile-school').value = state.profile.school || '';
    $('#profile-class').value = state.profile.className || '';
    $('#profile-name').value = state.profile.name || '';
    openModal('modal-student-profile');
  }

  async function saveStudentProfileFromForm(e) {
    e.preventDefault();
    state.profile = await DB.saveProfile({
      school: $('#profile-school').value,
      className: $('#profile-class').value,
      name: $('#profile-name').value
    });
    renderStudentBar();
    populateDynamicSelects();
    closeModal('modal-student-profile');
    showToast('Identificação escolar salva! 🎓', 'success');
  }

  /* ==================== CARREGAMENTO DE DADOS ==================== */

  async function reloadData() {
    const [sightings, trips] = await Promise.all([
      DB.getAllSightings(),
      DB.getAllTrips()
    ]);
    state.sightings = sightings;
    state.trips = trips.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
    state.profile = DB.getProfile();

    renderStudentBar();
    populateDynamicSelects();
    renderKPIs();

    if (state.view === 'sightings') renderSightingsView();
    if (state.view === 'trips') renderTripsView();
    if (state.view === 'map') renderMapView();
    if (state.view === 'stats') renderStatsView();
  }

  function getUniqueValues(field) {
    const set = new Set();
    state.sightings.forEach((s) => {
      const val = (s[field] || '').trim();
      if (val) set.add(val);
    });
    if (field === 'studentSchool' && state.profile.school) set.add(state.profile.school);
    if (field === 'studentClass' && state.profile.className) set.add(state.profile.className);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  function populateSelectOptions(selectEl, defaultLabel, values, currentVal) {
    if (!selectEl) return;
    const opts = values.map((v) => `<option value="${escapeHTML(v)}">${escapeHTML(v)}</option>`).join('');
    selectEl.innerHTML = `<option value="all">${defaultLabel}</option>${opts}`;
    if (currentVal && values.includes(currentVal)) selectEl.value = currentVal;
    else selectEl.value = 'all';
  }

  function populateDynamicSelects() {
    const schools = getUniqueValues('studentSchool');
    const classes = getUniqueValues('studentClass');

    populateSelectOptions($('#filter-school'), 'Todas as escolas', schools, state.filters.school);
    populateSelectOptions($('#filter-class'), 'Todas as turmas', classes, state.filters.className);
    populateSelectOptions($('#map-filter-school'), 'Todas as escolas', schools, state.mapFilters.school);
    populateSelectOptions($('#map-filter-class'), 'Todas as turmas', classes, state.mapFilters.className);
    populateSelectOptions($('#report-filter-school'), 'Todas as escolas', schools, $('#report-filter-school')?.value);
    populateSelectOptions($('#report-filter-class'), 'Todas as turmas', classes, $('#report-filter-class')?.value);

    const tripOpts = state.trips
      .map((t) => `<option value="${escapeHTML(t.id)}">${escapeHTML(t.name)}</option>`)
      .join('');

    const setTripSelect = (el, label, current) => {
      if (!el) return;
      el.innerHTML = `<option value="all">${label}</option>${tripOpts}`;
      if (current && state.trips.some((t) => t.id === current)) el.value = current;
      else el.value = 'all';
    };

    setTripSelect($('#filter-trip'), 'Todas as atividades', state.filters.tripId);
    setTripSelect($('#map-filter-trip'), 'Todas as atividades', state.mapFilters.tripId);
    setTripSelect($('#report-filter-trip'), 'Todas as atividades', $('#report-filter-trip')?.value);

    const fieldTrip = $('#field-trip');
    if (fieldTrip) {
      fieldTrip.innerHTML = `<option value="">Sem atividade vinculada</option>${tripOpts}`;
    }

    const catOpts = Meta.categories
      .map((c) => `<option value="${c.id}">${c.emoji} ${c.label}</option>`)
      .join('');

    const mapCat = $('#map-filter-category');
    if (mapCat) {
      const prev = mapCat.value;
      mapCat.innerHTML = `<option value="all">Todos os grupos</option>${catOpts}`;
      if (prev) mapCat.value = prev;
    }

    const fieldCat = $('#field-category');
    if (fieldCat && !fieldCat.options.length) {
      fieldCat.innerHTML = catOpts;
    }
  }

  function renderKPIs() {
    const uniqueSpecies = new Set(state.sightings.map(normalizeSpeciesKey)).size;
    const badges = Meta.evaluateBadges(state.sightings);
    const unlockedCount = badges.filter((b) => b.unlocked).length;

    $('#kpi-total').textContent = state.sightings.length;
    $('#kpi-species').textContent = uniqueSpecies;
    $('#kpi-trips').textContent = state.trips.length;
    $('#kpi-medals').textContent = `${unlockedCount}/${badges.length}`;
  }

  /* ==================== VIEW: REGISTROS ==================== */

  function getFilteredSightings() {
    const f = state.filters;
    const q = f.search.trim().toLowerCase();

    let list = state.sightings.filter((s) => {
      const ctx = s.context || 'escola';
      if (f.category !== 'all' && s.category !== f.category) return false;
      if (f.school !== 'all' && (s.studentSchool || '').trim() !== f.school) return false;
      if (f.className !== 'all' && (s.studentClass || '').trim() !== f.className) return false;
      if (f.diet !== 'all' && (s.diet || 'nao_informado') !== f.diet) return false;
      if (f.context !== 'all' && ctx !== f.context) return false;
      if (f.tripId !== 'all' && s.tripId !== f.tripId) return false;
      if (f.favoritesOnly && !s.favorite) return false;

      if (q) {
        const tripName = getTripById(s.tripId)?.name || '';
        const ctxLabel = Meta.getContext(ctx).label;
        const dietLabel = Meta.getDiet(s.diet).label;
        const haystack = [
          s.name,
          s.scientificName,
          s.location,
          s.habitat,
          s.behavior,
          s.notes,
          s.studentName,
          s.studentClass,
          s.studentSchool,
          tripName,
          ctxLabel,
          dietLabel
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (f.sort === 'date-desc') return (b.date || '').localeCompare(a.date || '');
      if (f.sort === 'date-asc') return (a.date || '').localeCompare(b.date || '');
      if (f.sort === 'name-asc') return (a.name || '').localeCompare(b.name || '', 'pt-BR');
      if (f.sort === 'rarity-desc') {
        const ra = Meta.rarities[a.rarity]?.rank || 0;
        const rb = Meta.rarities[b.rarity]?.rank || 0;
        return rb - ra || (b.date || '').localeCompare(a.date || '');
      }
      return 0;
    });

    return list;
  }

  function hasActiveFilters() {
    const f = state.filters;
    return (
      f.search.trim() !== '' ||
      f.category !== 'all' ||
      f.school !== 'all' ||
      f.className !== 'all' ||
      f.diet !== 'all' ||
      f.context !== 'all' ||
      f.tripId !== 'all' ||
      f.favoritesOnly
    );
  }

  function updateFilterToggleBadge() {
    const f = state.filters;
    let activeCount = 0;
    if (f.school !== 'all') activeCount++;
    if (f.className !== 'all') activeCount++;
    if (f.tripId !== 'all') activeCount++;
    if (f.diet !== 'all') activeCount++;
    if (f.context !== 'all') activeCount++;
    if (f.favoritesOnly) activeCount++;
    if (f.sort !== 'date-desc') activeCount++;

    const btn = $('#btn-toggle-filters');
    const badge = $('#filter-active-count');
    if (btn && badge) {
      btn.classList.toggle('has-active', activeCount > 0);
      badge.textContent = activeCount;
      badge.classList.toggle('hidden', activeCount === 0);
    }
  }

  function renderCategoryChips() {
    const container = $('#category-chips');
    const counts = {};
    state.sightings.forEach((s) => {
      counts[s.category] = (counts[s.category] || 0) + 1;
    });

    const allActive = state.filters.category === 'all' ? 'active' : '';
    let html = `
      <button class="cat-chip ${allActive}" data-category="all">
        🌍 Todos <span class="chip-count">${state.sightings.length}</span>
      </button>
    `;

    Meta.categories.forEach((c) => {
      const active = state.filters.category === c.id ? 'active' : '';
      html += `
        <button class="cat-chip ${active}" data-category="${c.id}">
          ${c.emoji} ${c.label} <span class="chip-count">${counts[c.id] || 0}</span>
        </button>
      `;
    });

    container.innerHTML = html;
    container.querySelectorAll('.cat-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.category = btn.dataset.category;
        renderSightingsView();
      });
    });
  }

  function renderSightingsView() {
    renderCategoryChips();
    updateFilterToggleBadge();

    const filtered = getFilteredSightings();
    const activeFilter = hasActiveFilters();

    $('#results-count').textContent =
      filtered.length === 1
        ? 'Mostrando 1 registro'
        : `Mostrando ${filtered.length} registros`;
    $('#btn-clear-filters').classList.toggle('hidden', !activeFilter);

    const container = $('#sightings-container');
    container.className = state.layout === 'list' ? 'sightings-list' : 'sightings-grid';

    const empty = $('#empty-state');
    const selectBtn = $('#btn-select-sightings');
    if (selectBtn) {
      selectBtn.classList.toggle('hidden', filtered.length === 0 || state.bulk.sightingsMode);
    }
    updateBulkSightingsBar(filtered);

    if (filtered.length === 0) {
      container.innerHTML = '';
      empty.classList.remove('hidden');
      $('#btn-empty-clear').classList.toggle('hidden', !activeFilter);
      $('#empty-state-msg').textContent = activeFilter
        ? 'Nenhum registro corresponde aos filtros atuais. Tente limpar ou ajustar sua busca.'
        : 'Seu diário de campo ainda está vazio. Toque em + para fazer seu primeiro registro científico!';
      return;
    }

    empty.classList.add('hidden');

    container.innerHTML = filtered
      .map((s) => {
        const cat = Meta.getCategory(s.category);
        const trip = getTripById(s.tripId);
        const ctx = Meta.getContext(s.context || 'escola');
        const diet = Meta.getDiet(s.diet);
        const evidence = Meta.getEvidence(s.evidence);
        const albumType = trip ? Meta.getAlbumType(trip.type || 'aula') : null;
        const photo = s.photos && s.photos.length > 0 ? s.photos[0] : null;
        const iucn = s.conservation || 'NE';

        const observerParts = [s.studentName, s.studentClass, s.studentSchool].filter(Boolean);
        const observerText = observerParts.join(' · ');
        const inSelect = state.bulk.sightingsMode;
        const isSel = inSelect && state.bulk.selectedSightings.has(s.id);

        return `
          <article class="sighting-card ${photo ? 'has-photo' : ''} ${inSelect ? 'select-mode' : ''} ${isSel ? 'is-selected' : ''}" data-id="${escapeHTML(s.id)}">
            <div class="card-media">
              ${inSelect ? `<div class="select-check-badge">${isSel ? '✓' : ''}</div>` : ''}
              ${
                photo
                  ? `<img src="${photo}" alt="${escapeHTML(s.name)}" loading="lazy" />`
                  : `<div class="card-placeholder">
                       <div class="placeholder-emoji">${cat.emoji}</div>
                       <span>${evidence.emoji} ${escapeHTML(evidence.short)}</span>
                     </div>`
              }
              <div class="card-badges-top">
                <div class="badge-group">
                  <span class="pill pill-category">${cat.emoji} ${cat.label}</span>
                  ${
                    s.evidence && s.evidence !== 'avistamento'
                      ? `<span class="pill pill-rarity-incomum">${evidence.emoji} ${evidence.short}</span>`
                      : ''
                  }
                </div>
                <button class="fav-btn ${s.favorite ? 'active' : ''}" data-fav-id="${escapeHTML(s.id)}" title="${s.favorite ? 'Remover dos favoritos' : 'Favoritar'}">
                  ${s.favorite ? '♥' : '♡'}
                </button>
              </div>
              ${
                photo
                  ? `<div class="card-photo-overlay">
                       <div>
                         <h3 class="card-title">${escapeHTML(s.name)}</h3>
                         ${s.scientificName ? `<p class="card-scientific">${escapeHTML(s.scientificName)}</p>` : ''}
                       </div>
                       ${
                         iucn !== 'NE'
                           ? `<span class="pill-iucn iucn-${escapeHTML(iucn)}" title="${escapeHTML(Meta.conservation[iucn] || iucn)}">${escapeHTML(iucn)}</span>`
                           : ''
                       }
                     </div>`
                  : ''
              }
              ${
                s.photos && s.photos.length > 1
                  ? `<span class="photo-count-badge">📷 ${s.photos.length}</span>`
                  : ''
              }
            </div>

            <div class="card-body">
              <div class="card-title-row card-title-row-body">
                <div>
                  <h3 class="card-title">${escapeHTML(s.name)}</h3>
                  ${
                    s.scientificName
                      ? `<p class="card-scientific">${escapeHTML(s.scientificName)}</p>`
                      : ''
                  }
                </div>
                ${
                  iucn !== 'NE'
                    ? `<span class="pill-iucn iucn-${escapeHTML(iucn)}" title="${escapeHTML(Meta.conservation[iucn] || iucn)}">${escapeHTML(iucn)}</span>`
                    : ''
                }
              </div>

              <div class="card-bio-pills">
                ${diet.id !== 'nao_informado' ? `<span class="mini-bio-pill">${diet.emoji} ${escapeHTML(diet.short)}</span>` : ''}
                <span class="mini-bio-pill">${evidence.emoji} ${escapeHTML(evidence.short)}</span>
              </div>

              <div class="card-meta">
                <div class="card-meta-row">
                  <span>📍</span>
                  <span class="truncate">${escapeHTML(s.location)}</span>
                </div>
                ${
                  observerText
                    ? `<div class="card-observer-row"><span>🎓</span><span class="truncate">${escapeHTML(observerText)}</span></div>`
                    : ''
                }
              </div>

              <div class="card-footer">
                ${
                  trip
                    ? `<span class="trip-tag">${albumType.emoji} ${escapeHTML(trip.name)}</span>`
                    : `<span class="trip-tag context-tag">${ctx.emoji} ${escapeHTML(ctx.short)}</span>`
                }
                <span class="card-date">${formatDateBR(s.date)}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('.sighting-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (state.bulk.sightingsMode) {
          e.preventDefault();
          e.stopPropagation();
          const id = card.dataset.id;
          if (state.bulk.selectedSightings.has(id)) state.bulk.selectedSightings.delete(id);
          else state.bulk.selectedSightings.add(id);
          renderSightingsView();
          return;
        }
        const favBtn = e.target.closest('.fav-btn');
        if (favBtn) {
          e.stopPropagation();
          toggleFavorite(favBtn.dataset.favId);
          return;
        }
        openDetailModal(card.dataset.id);
      });
    });
  }

  async function toggleFavorite(id) {
    const item = state.sightings.find((s) => s.id === id);
    if (!item) return;
    item.favorite = !item.favorite;
    await DB.saveSighting(item);
    renderSightingsView();
    showToast(item.favorite ? 'Adicionado aos favoritos ♥' : 'Removido dos favoritos');
  }

  function clearFilters() {
    state.filters = {
      search: '',
      category: 'all',
      school: 'all',
      className: 'all',
      diet: 'all',
      context: 'all',
      tripId: 'all',
      favoritesOnly: false,
      sort: 'date-desc'
    };
    $('#search-input').value = '';
    $('#filter-school').value = 'all';
    $('#filter-class').value = 'all';
    $('#filter-trip').value = 'all';
    $('#filter-diet').value = 'all';
    $('#filter-context').value = 'all';
    $('#sort-select').value = 'date-desc';
    $('#filter-favorites').classList.remove('active');
    renderSightingsView();
  }

  /* ==================== MODAL: DETALHES ==================== */

  function openDetailModal(id) {
    const s = state.sightings.find((x) => x.id === id);
    if (!s) return;

    const cat = Meta.getCategory(s.category);
    const trip = getTripById(s.tripId);
    const ctx = Meta.getContext(s.context || 'escola');
    const diet = Meta.getDiet(s.diet);
    const evidence = Meta.getEvidence(s.evidence);
    const activity = Meta.getActivityPeriod(s.activityPeriod);
    const photos = s.photos && s.photos.length ? s.photos : [];
    const hasCoords = typeof s.lat === 'number' && !isNaN(s.lat) && typeof s.lng === 'number' && !isNaN(s.lng);

    const content = $('#detail-content');
    content.innerHTML = `
      <div class="detail-scroll">
        ${
          photos.length
            ? `<div class="detail-hero">
                 <img id="detail-main-photo" src="${photos[0]}" alt="${escapeHTML(s.name)}" title="Toque para ampliar" />
               </div>
               ${
                 photos.length > 1
                   ? `<div class="detail-thumbs">
                        ${photos
                          .map(
                            (p, idx) =>
                              `<img class="detail-thumb ${idx === 0 ? 'active' : ''}" src="${p}" data-idx="${idx}" alt="Foto ${idx + 1}" />`
                          )
                          .join('')}
                      </div>`
                   : ''
               }`
            : ''
        }

        <div class="detail-body">
          <div class="detail-top">
            <div>
              <h2 class="detail-title" id="detail-title">${escapeHTML(s.name)}</h2>
              ${s.scientificName ? `<div class="detail-sci">${escapeHTML(s.scientificName)}</div>` : ''}
            </div>
            <button class="btn btn-secondary btn-sm" id="detail-fav-btn">
              ${s.favorite ? '♥ Favorito' : '♡ Favoritar'}
            </button>
          </div>

          <div class="detail-badges">
            <span class="pill pill-category">${cat.emoji} ${cat.label}</span>
            <span class="pill pill-rarity-incomum">${evidence.emoji} ${escapeHTML(evidence.short)}</span>
            ${diet.id !== 'nao_informado' ? `<span class="pill pill-rarity-comum">${diet.emoji} ${escapeHTML(diet.short)}</span>` : ''}
            <span class="pill-iucn iucn-${escapeHTML(s.conservation || 'NE')}">${escapeHTML(Meta.conservation[s.conservation || 'NE'] || s.conservation)}</span>
          </div>

          <div class="detail-specs">
            <div class="spec-item">
              <span class="spec-label">Escola</span>
              <span class="spec-value">${escapeHTML(s.studentSchool || 'Não informada')}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Turma &amp; Observador</span>
              <span class="spec-value">${escapeHTML([s.studentName, s.studentClass].filter(Boolean).join(' · ') || 'Não informado')}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Papel Ecológico</span>
              <span class="spec-value">${diet.emoji} ${escapeHTML(diet.label)}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Evidência &amp; Período</span>
              <span class="spec-value">${evidence.emoji} ${escapeHTML(evidence.short)} · ${activity.emoji} ${escapeHTML(activity.label)}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Data &amp; Local</span>
              <span class="spec-value">${formatDateBR(s.date)}${s.time ? ` às ${escapeHTML(s.time)}` : ''} · ${escapeHTML(s.location)}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Atividade &amp; Contexto</span>
              <span class="spec-value">${trip ? escapeHTML(trip.name) : `${ctx.emoji} ${escapeHTML(ctx.label)}`}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Habitat</span>
              <span class="spec-value">${escapeHTML(s.habitat || 'Não informado')}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Comportamento &amp; Qtd.</span>
              <span class="spec-value">${escapeHTML(s.behavior || 'Não informado')} (${s.count || 1} ind.)</span>
            </div>
          </div>

          ${s.notes ? `<div class="detail-notes">${escapeHTML(s.notes)}</div>` : ''}

          <div id="detail-wiki-box" class="wiki-summary-box hidden"></div>

          <div class="detail-actions">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-secondary btn-sm" id="detail-wiki-btn">📖 Saiba mais</button>
              ${hasCoords ? `<button class="btn btn-secondary btn-sm" id="detail-goto-map">🗺️ Ver no Mapa</button>` : ''}
              <button class="btn btn-primary btn-sm" id="detail-edit-btn">✏️ Editar</button>
            </div>
            <button class="btn btn-danger-outline btn-sm" id="detail-delete-btn">🗑️ Excluir</button>
          </div>
        </div>
      </div>
    `;

    const mainPhoto = $('#detail-main-photo');
    if (mainPhoto) {
      mainPhoto.addEventListener('click', () => {
        openLightbox(mainPhoto.src, `${s.name} — ${s.location} (${formatDateBR(s.date)})`);
      });
    }
    content.querySelectorAll('.detail-thumb').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const idx = Number(thumb.dataset.idx);
        if (mainPhoto && photos[idx]) mainPhoto.src = photos[idx];
        content.querySelectorAll('.detail-thumb').forEach((t) => t.classList.remove('active'));
        thumb.classList.add('active');
      });
    });

    $('#detail-fav-btn').addEventListener('click', async () => {
      await toggleFavorite(s.id);
      openDetailModal(s.id);
    });

    const wikiBtn = $('#detail-wiki-btn');
    const wikiBox = $('#detail-wiki-box');
    if (wikiBtn && wikiBox && Species) {
      wikiBtn.addEventListener('click', async () => {
        if (!wikiBox.classList.contains('hidden') && wikiBox.dataset.loaded === '1') {
          wikiBox.classList.add('hidden');
          return;
        }
        if (!navigator.onLine) {
          showToast('Conecte-se à internet para ler o resumo da Wikipédia.');
          return;
        }
        wikiBox.classList.remove('hidden');
        wikiBox.innerHTML = `<p style="margin:0;color:var(--text-muted)">🔎 Buscando ficha educativa na Wikipédia...</p>`;
        const info = await Species.getWikiSummary(s.scientificName, s.name);
        if (info) {
          wikiBox.dataset.loaded = '1';
          wikiBox.innerHTML = `
            <h4>📖 ${escapeHTML(info.title)}</h4>
            <p>${escapeHTML(info.extract)}</p>
            <a href="${escapeHTML(info.url)}" target="_blank" rel="noopener noreferrer">Ler artigo completo na Wikipédia ↗</a>
          `;
        } else {
          wikiBox.innerHTML = `<p style="margin:0;color:var(--text-muted)">Não encontramos um artigo em português para esta espécie na Wikipédia.</p>`;
        }
      });
    }

    const gotoMap = $('#detail-goto-map');
    if (gotoMap) {
      gotoMap.addEventListener('click', () => {
        closeModal('modal-detail');
        state.mapFilters = { school: 'all', className: 'all', tripId: 'all', category: 'all' };
        populateDynamicSelects();
        switchView('map');
        setTimeout(() => MapCtrl.focusSighting(s.id), 220);
      });
    }

    $('#detail-edit-btn').addEventListener('click', () => {
      closeModal('modal-detail');
      openSightingForm(s);
    });

    $('#detail-delete-btn').addEventListener('click', async () => {
      if (confirm(`Deseja realmente excluir o registro de "${s.name}"?`)) {
        await DB.deleteSighting(s.id);
        closeModal('modal-detail');
        await reloadData();
        showToast('Registro excluído.');
      }
    });

    openModal('modal-detail');
  }

  function openLightbox(src, caption) {
    const lb = $('#photo-lightbox');
    const wasHidden = lb.classList.contains('hidden');
    $('#lightbox-img').src = src;
    $('#lightbox-caption').textContent = caption || '';
    lb.classList.remove('hidden');
    if (wasHidden) pushBrowserBackState();
  }

  /* ==================== FORMULÁRIO DE REGISTRO ESCOLAR ==================== */

  function renderFormPhotoPreviews() {
    const strip = $('#photo-preview-strip');
    strip.innerHTML = state.formPhotos
      .map(
        (src, i) => `
          <div class="preview-item">
            <img src="${src}" alt="Prévia ${i + 1}" />
            <button type="button" class="preview-remove" data-remove-idx="${i}" title="Remover foto">&times;</button>
          </div>
        `
      )
      .join('');

    strip.querySelectorAll('.preview-remove').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.removeIdx);
        state.formPhotos.splice(idx, 1);
        renderFormPhotoPreviews();
      });
    });

    syncPhotoAIPanel();
  }

  function syncPhotoAIPanel() {
    const panel = $('#photo-ai-panel');
    const results = $('#photo-ai-results');
    if (!panel) return;
    const hasPhotos = state.formPhotos.length > 0;
    panel.classList.toggle('hidden', !hasPhotos);
    if (!hasPhotos && results) {
      results.classList.add('hidden');
      results.innerHTML = '';
    }
  }

  async function handlePhotoFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    const hadPhotos = state.formPhotos.length > 0;
    for (const file of files) {
      try {
        const compressed = await DB.compressImage(file);
        state.formPhotos.push(compressed);
      } catch (err) {
        console.error(err);
        showToast('Não foi possível processar uma das imagens.');
      }
    }
    renderFormPhotoPreviews();

    if (!hadPhotos && state.formPhotos.length > 0 && Species && Species.isPhotoAIReady()) {
      const cfg = Species.getAIConfig();
      if (cfg.autoIdentify && !$('#field-name').value.trim()) {
        runPhotoIdentification();
      }
    }
  }

  function setFormContext(contextId) {
    const val = contextId || 'escola';
    $('#field-context').value = val;
    $$('#context-selector .context-pill').forEach((btn) => {
      const active = btn.dataset.context === val;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }

  function openSightingForm(existing = null, prefillTripId = null) {
    $('#sighting-form').reset();
    populateDynamicSelects();

    const today = new Date().toISOString().slice(0, 10);

    if (existing) {
      $('#form-modal-title').textContent = 'Editar Registro de Campo';
      $('#field-id').value = existing.id;
      $('#field-name').value = existing.name || '';
      $('#field-scientific').value = existing.scientificName || '';
      $('#field-category').value = existing.category || 'ave';
      $('#field-rarity').value = existing.rarity || 'comum';
      $('#field-conservation').value = existing.conservation || 'NE';
      $('#field-evidence').value = existing.evidence || 'avistamento';
      $('#field-diet').value = existing.diet || 'nao_informado';
      $('#field-activity').value = existing.activityPeriod || 'nao_informado';
      $('#field-trip').value = existing.tripId || '';
      $('#field-date').value = existing.date || today;
      $('#field-time').value = existing.time || '';
      $('#field-location').value = existing.location || '';
      $('#field-lat').value = existing.lat ?? '';
      $('#field-lng').value = existing.lng ?? '';
      $('#field-count').value = existing.count || 1;
      $('#field-habitat').value = existing.habitat || '';
      $('#field-behavior').value = existing.behavior || '';
      $('#field-notes').value = existing.notes || '';
      $('#field-student-school').value = existing.studentSchool || state.profile.school || '';
      $('#field-student-class').value = existing.studentClass || state.profile.className || '';
      $('#field-student-name').value = existing.studentName || state.profile.name || '';
      $('#field-favorite').checked = !!existing.favorite;
      setFormContext(existing.context || 'escola');
      state.formPhotos = Array.isArray(existing.photos) ? [...existing.photos] : [];
    } else {
      $('#form-modal-title').textContent = 'Novo Registro de Campo';
      $('#field-id').value = '';
      $('#field-date').value = today;
      $('#field-count').value = 1;
      $('#field-trip').value = prefillTripId || '';
      $('#field-student-school').value = state.profile.school || '';
      $('#field-student-class').value = state.profile.className || '';
      $('#field-student-name').value = state.profile.name || '';
      const prefillAlbum = prefillTripId ? getTripById(prefillTripId) : null;
      const typeToCtx = { aula: 'escola', campo: 'trilha', cotidiano: 'casa', parque: 'parque', tema: 'escola' };
      setFormContext(prefillAlbum ? (typeToCtx[prefillAlbum.type] || 'escola') : 'escola');
      state.formPhotos = [];
    }

    renderFormPhotoPreviews();
    const aiRes = $('#photo-ai-results');
    if (aiRes) {
      aiRes.classList.add('hidden');
      aiRes.innerHTML = '';
    }
    openModal('modal-sighting-form');

    const initLat = parseFloat($('#field-lat').value);
    const initLng = parseFloat($('#field-lng').value);
    const pickerEl = $('#picker-map-container');
    setTimeout(() => {
      MapCtrl.initPicker(pickerEl, initLat, initLng, (lat, lng) => {
        $('#field-lat').value = lat;
        $('#field-lng').value = lng;
      });
    }, 60);
  }

  async function saveSightingFromForm(e) {
    e.preventDefault();

    const id = $('#field-id').value.trim();
    const existing = id ? state.sightings.find((s) => s.id === id) : null;

    const latVal = parseFloat($('#field-lat').value);
    const lngVal = parseFloat($('#field-lng').value);

    const prevUnlockedIds = new Set(
      Meta.evaluateBadges(state.sightings)
        .filter((b) => b.unlocked)
        .map((b) => b.id)
    );

    const payload = {
      ...(existing || {}),
      id: id || undefined,
      name: $('#field-name').value.trim(),
      scientificName: $('#field-scientific').value.trim(),
      category: $('#field-category').value,
      context: $('#field-context').value || 'escola',
      evidence: $('#field-evidence').value || 'avistamento',
      diet: $('#field-diet').value || 'nao_informado',
      activityPeriod: $('#field-activity').value || 'nao_informado',
      rarity: $('#field-rarity').value,
      conservation: $('#field-conservation').value,
      tripId: $('#field-trip').value || '',
      date: $('#field-date').value,
      time: $('#field-time').value,
      location: $('#field-location').value.trim(),
      country: 'Brasil',
      lat: !isNaN(latVal) ? latVal : null,
      lng: !isNaN(lngVal) ? lngVal : null,
      count: Math.max(1, parseInt($('#field-count').value, 10) || 1),
      habitat: $('#field-habitat').value.trim(),
      behavior: $('#field-behavior').value.trim(),
      notes: $('#field-notes').value.trim(),
      studentSchool: $('#field-student-school').value.trim(),
      studentClass: $('#field-student-class').value.trim(),
      studentName: $('#field-student-name').value.trim(),
      favorite: $('#field-favorite').checked,
      photos: [...state.formPhotos]
    };

    // Se o aluno ainda não tinha configurado o perfil e preencheu no formulário, já salva como padrão!
    if (!state.profile.name && (payload.studentName || payload.studentSchool)) {
      await DB.saveProfile({
        school: payload.studentSchool,
        className: payload.studentClass,
        name: payload.studentName
      });
    }

    await DB.saveSighting(payload);
    closeModal('modal-sighting-form');
    await reloadData();

    const allBadges = Meta.evaluateBadges(state.sightings);
    const newlyUnlocked = allBadges.filter((b) => b.unlocked && !prevUnlockedIds.has(b.id));
    if (newlyUnlocked.length > 0) {
      setTimeout(() => triggerMedalCelebration(newlyUnlocked, allBadges), 160);
    } else {
      showToast(id ? 'Registro atualizado!' : 'Registro científico salvo! 🐾', 'success');
    }
  }

  /* ==================== VIEW: ATIVIDADES & PROJETOS ==================== */

  function renderTripsView() {
    const grid = $('#trips-grid');
    const selectTripsBtn = $('#btn-select-trips');
    if (selectTripsBtn) {
      selectTripsBtn.classList.toggle('hidden', state.trips.length === 0 || state.bulk.tripsMode);
    }
    updateBulkTripsBar();

    if (!state.trips.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="empty-illustration">🔬</div>
          <h3>Nenhuma atividade criada</h3>
          <p>Crie atividades para organizar registros por aula prática, saída de campo ou projeto escolar.</p>
          <button class="btn btn-primary" id="btn-empty-new-trip">+ Criar Primeira Atividade</button>
        </div>
      `;
      $('#btn-empty-new-trip').addEventListener('click', () => openTripForm());
      return;
    }

    grid.innerHTML = state.trips
      .map((trip) => {
        const tripSightings = state.sightings.filter((s) => s.tripId === trip.id);
        const speciesCount = new Set(tripSightings.map(normalizeSpeciesKey)).size;
        const albumType = Meta.getAlbumType(trip.type || 'aula');
        const photos = tripSightings.flatMap((s) => s.photos || []).slice(0, 3);
        const mosaicClass = photos.length === 1 ? 'mosaic-1' : photos.length === 2 ? 'mosaic-2' : '';
        const dateRange =
          trip.startDate || trip.endDate
            ? `${formatDateBR(trip.startDate)}${trip.endDate && trip.endDate !== trip.startDate ? ` – ${formatDateBR(trip.endDate)}` : ''}`
            : 'Projeto contínuo';
        const inSelect = state.bulk.tripsMode;
        const isSel = inSelect && state.bulk.selectedTrips.has(trip.id);

        return `
          <article class="trip-card ${inSelect ? 'select-mode' : ''} ${isSel ? 'is-selected' : ''}" data-trip-card-id="${escapeHTML(trip.id)}">
            <div class="trip-mosaic ${mosaicClass}">
              ${inSelect ? `<div class="select-check-badge">${isSel ? '✓' : ''}</div>` : ''}
              ${
                photos.length
                  ? photos.map((p) => `<img src="${p}" alt="${escapeHTML(trip.name)}" loading="lazy" />`).join('')
                  : `<div class="trip-mosaic-empty"><span>${albumType.emoji}</span><span>Sem fotos nesta atividade</span></div>`
              }
              <span class="trip-biome-pill">${albumType.emoji} ${escapeHTML(trip.biome || albumType.label)}</span>
            </div>

            <div class="trip-card-body">
              <h3 class="trip-card-title">${escapeHTML(trip.name)}</h3>
              <div class="trip-card-sub">
                ${trip.destination ? `<span>📍 ${escapeHTML(trip.destination)}</span>` : ''}
                <span>📅 ${dateRange}</span>
              </div>
              ${trip.description ? `<p class="trip-desc">${escapeHTML(trip.description)}</p>` : ''}

              <div class="trip-stats-row">
                <span>🐾 ${tripSightings.length} registro(s)</span>
                <span>🧬 ${speciesCount} espécie(s)</span>
              </div>

              <div class="trip-actions">
                <div>
                  <button class="btn btn-primary btn-xs" data-trip-view="${escapeHTML(trip.id)}">🐾 Ver registros</button>
                  <button class="btn btn-secondary btn-xs" data-trip-add="${escapeHTML(trip.id)}">+ Registrar</button>
                </div>
                <div>
                  <button class="btn btn-ghost btn-xs" data-trip-report="${escapeHTML(trip.id)}">📄 Relatório</button>
                  <button class="btn btn-ghost btn-xs" data-trip-edit="${escapeHTML(trip.id)}">✏️ Editar</button>
                  <button class="btn btn-ghost btn-xs" data-trip-delete="${escapeHTML(trip.id)}" style="color:var(--danger)">🗑️ Excluir</button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    if (state.bulk.tripsMode) {
      grid.querySelectorAll('.trip-card').forEach((card) => {
        card.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const id = card.dataset.tripCardId;
          if (state.bulk.selectedTrips.has(id)) state.bulk.selectedTrips.delete(id);
          else state.bulk.selectedTrips.add(id);
          renderTripsView();
        });
      });
      return;
    }

    grid.querySelectorAll('[data-trip-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.tripId = btn.dataset.tripView;
        $('#filter-trip').value = btn.dataset.tripView;
        switchView('sightings');
      });
    });

    grid.querySelectorAll('[data-trip-add]').forEach((btn) => {
      btn.addEventListener('click', () => openSightingForm(null, btn.dataset.tripAdd));
    });

    grid.querySelectorAll('[data-trip-report]').forEach((btn) => {
      btn.addEventListener('click', () => openReportModal(btn.dataset.tripReport));
    });

    grid.querySelectorAll('[data-trip-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const trip = getTripById(btn.dataset.tripEdit);
        if (trip) openTripForm(trip);
      });
    });

    grid.querySelectorAll('[data-trip-delete]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const trip = getTripById(btn.dataset.tripDelete);
        if (!trip) return;
        if (confirm(`Excluir a atividade "${trip.name}"? (Os registros serão mantidos normalmente.)`)) {
          for (const s of state.sightings) {
            if (s.tripId === trip.id) {
              s.tripId = '';
              await DB.saveSighting(s);
            }
          }
          await DB.deleteTrip(trip.id);
          await reloadData();
          showToast('Atividade excluída.');
        }
      });
    });
  }

  function openTripForm(existing = null) {
    $('#trip-form').reset();
    if (existing) {
      $('#trip-modal-title').textContent = 'Editar Atividade';
      $('#trip-id').value = existing.id;
      $('#trip-name').value = existing.name || '';
      $('#trip-type').value = existing.type || 'aula';
      $('#trip-destination').value = existing.destination || '';
      $('#trip-biome').value = existing.biome || '';
      $('#trip-start').value = existing.startDate || '';
      $('#trip-end').value = existing.endDate || '';
      $('#trip-description').value = existing.description || '';
    } else {
      $('#trip-modal-title').textContent = 'Nova Atividade Escolar';
      $('#trip-id').value = '';
      $('#trip-type').value = 'aula';
    }
    openModal('modal-trip-form');
  }

  async function saveTripFromForm(e) {
    e.preventDefault();
    const id = $('#trip-id').value.trim();
    const payload = {
      id: id || undefined,
      name: $('#trip-name').value.trim(),
      type: $('#trip-type').value || 'aula',
      destination: $('#trip-destination').value.trim(),
      biome: $('#trip-biome').value.trim(),
      startDate: $('#trip-start').value,
      endDate: $('#trip-end').value,
      description: $('#trip-description').value.trim()
    };
    await DB.saveTrip(payload);
    closeModal('modal-trip-form');
    await reloadData();
    showToast(id ? 'Atividade atualizada!' : 'Atividade criada com sucesso!', 'success');
  }

  /* ==================== VIEW: MAPA COLETIVO ==================== */

  function renderMapView() {
    const sf = state.mapFilters.school;
    const clf = state.mapFilters.className;
    const tf = state.mapFilters.tripId;
    const cf = state.mapFilters.category;

    const located = state.sightings.filter((s) => {
      const hasCoords = typeof s.lat === 'number' && !isNaN(s.lat) && typeof s.lng === 'number' && !isNaN(s.lng);
      if (!hasCoords) return false;
      if (sf !== 'all' && (s.studentSchool || '').trim() !== sf) return false;
      if (clf !== 'all' && (s.studentClass || '').trim() !== clf) return false;
      if (tf !== 'all' && s.tripId !== tf) return false;
      if (cf !== 'all' && s.category !== cf) return false;
      return true;
    });

    $('#map-pin-count').textContent = located.length;
    $('#map-subtitle').textContent = `${located.length} registro(s) com GPS exibidos no mapa coletivo.`;

    MapCtrl.renderMainMap($('#main-map-container'), located, (id) => openDetailModal(id));

    const listEl = $('#map-pin-list');
    if (!located.length) {
      listEl.innerHTML = `<p style="padding:16px;font-size:0.85rem;color:var(--text-muted);text-align:center">Nenhum registro com GPS para este filtro. Use "Usar meu GPS" ao cadastrar um animal!</p>`;
      return;
    }

    listEl.innerHTML = located
      .map((s) => {
        const cat = Meta.getCategory(s.category);
        const photo = s.photos && s.photos.length ? s.photos[0] : null;
        const author = [s.studentName, s.studentClass, s.studentSchool].filter(Boolean).join(' · ');
        return `
          <button class="map-pin-item" data-focus-id="${escapeHTML(s.id)}">
            ${
              photo
                ? `<img class="map-pin-thumb" src="${photo}" alt="${escapeHTML(s.name)}" />`
                : `<div class="map-pin-thumb">${cat.emoji}</div>`
            }
            <div class="map-pin-info">
              <div class="map-pin-name">${escapeHTML(s.name)}</div>
              <div class="map-pin-loc">${escapeHTML(author || s.location)} · ${formatDateBR(s.date)}</div>
            </div>
          </button>
        `;
      })
      .join('');

    listEl.querySelectorAll('.map-pin-item').forEach((btn) => {
      btn.addEventListener('click', () => MapCtrl.focusSighting(btn.dataset.focusId));
    });
  }

  /* ==================== VIEW: MEDALHAS & RESUMO ==================== */

  function renderStatsView() {
    const dash = $('#stats-dashboard');
    const total = state.sightings.length;
    const badges = Meta.evaluateBadges(state.sightings);
    const unlockedCount = badges.filter((b) => b.unlocked).length;

    const medalsHTML = `
      <div class="stats-card col-12">
        <h3>🏅 Medalhas de Cientista de Campo (${unlockedCount} de ${badges.length} desbloqueadas)</h3>
        <div class="medals-grid">
          ${badges
            .map(
              (b) => {
                const isNew = b.unlocked && state.recentMedals.has(b.id);
                return `
                <div class="medal-card ${b.unlocked ? 'unlocked' : 'locked'}${isNew ? ' medal-card-new' : ''}">
                  ${isNew ? '<span class="medal-new-pill">✨ Nova!</span>' : ''}
                  <div class="medal-head">
                    <div class="medal-emoji">${b.emoji}</div>
                    <div>
                      <div class="medal-title">${escapeHTML(b.title)}</div>
                      <div class="medal-status">${b.unlocked ? '✓ Desbloqueada!' : `${b.current} / ${b.target}`}</div>
                    </div>
                  </div>
                  <p class="medal-desc">${escapeHTML(b.desc)}</p>
                  <div class="bar-track">
                    <div class="bar-fill" style="width:${b.pct}%"></div>
                  </div>
                </div>
              `;
              }
            )
            .join('')}
        </div>
      </div>
    `;

    if (!total) {
      dash.innerHTML = medalsHTML;
      return;
    }

    // Distribuição por grupo taxonômico
    const catBars = Meta.categories
      .map((c) => {
        const count = state.sightings.filter((s) => s.category === c.id).length;
        const pct = Math.round((count / total) * 100);
        return `
          <div>
            <div class="bar-row-head">
              <span>${c.emoji} ${c.label}</span>
              <span>${count} (${pct}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%;background:${c.color}"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Distribuição por papel ecológico
    const dietBars = Meta.diets
      .filter((d) => d.id !== 'nao_informado')
      .map((d) => {
        const count = state.sightings.filter((s) => s.diet === d.id).length;
        const pct = Math.round((count / total) * 100);
        return `
          <div>
            <div class="bar-row-head">
              <span>${d.emoji} ${d.short}</span>
              <span>${count} (${pct}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Participação por Escola / Turma (para professores que juntam JSONs!)
    const groupMap = new Map();
    state.sightings.forEach((s) => {
      const school = (s.studentSchool || '').trim() || 'Sem escola informada';
      const cls = (s.studentClass || '').trim() || 'Sem turma';
      const key = `${school}|||${cls}`;
      if (!groupMap.has(key)) {
        groupMap.set(key, { school, className: cls, count: 0, species: new Set(), students: new Set() });
      }
      const g = groupMap.get(key);
      g.count++;
      g.species.add(normalizeSpeciesKey(s));
      if (s.studentName) g.students.add(s.studentName.trim());
    });
    const schoolRows = Array.from(groupMap.values()).sort((a, b) => b.count - a.count);

    // Lista de Vida
    const speciesMap = new Map();
    state.sightings.forEach((s) => {
      const key = normalizeSpeciesKey(s);
      if (!speciesMap.has(key)) {
        speciesMap.set(key, {
          name: s.name,
          scientificName: s.scientificName || '',
          category: s.category,
          diet: s.diet || 'nao_informado',
          conservation: s.conservation || 'NE',
          sightings: 0,
          lastDate: s.date || '',
          sampleId: s.id
        });
      }
      const entry = speciesMap.get(key);
      entry.sightings++;
      if ((s.date || '') > entry.lastDate) {
        entry.lastDate = s.date || '';
        entry.sampleId = s.id;
      }
    });
    const lifeList = Array.from(speciesMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR')
    );

    dash.innerHTML = `
      ${medalsHTML}

      <div class="stats-card col-6">
        <h3>Por Grupo Taxonômico</h3>
        <div class="bar-list">${catBars}</div>
      </div>

      <div class="stats-card col-6">
        <h3>Por Papel Ecológico (Cadeia Alimentar)</h3>
        <div class="bar-list">${dietBars}</div>
      </div>

      <div class="stats-card col-12">
        <h3>🏫 Participação por Escola &amp; Turma</h3>
        <div class="life-table-wrap">
          <table class="life-table">
            <thead>
              <tr>
                <th>Escola</th>
                <th>Turma</th>
                <th>Participantes</th>
                <th>Registros</th>
                <th>Espécies Únicas</th>
              </tr>
            </thead>
            <tbody>
              ${schoolRows
                .map(
                  (r) => `
                    <tr>
                      <td><strong>${escapeHTML(r.school)}</strong></td>
                      <td>${escapeHTML(r.className)}</td>
                      <td>${r.students.size || '—'}</td>
                      <td>${r.count}</td>
                      <td>${r.species.size}</td>
                    </tr>
                  `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="stats-card col-12">
        <h3>Lista de Vida — Espécies Identificadas (${lifeList.length})</h3>
        <div class="life-table-wrap">
          <table class="life-table">
            <thead>
              <tr>
                <th>Espécie</th>
                <th>Grupo</th>
                <th>Papel Ecológico</th>
                <th>IUCN</th>
                <th>Registros</th>
              </tr>
            </thead>
            <tbody>
              ${lifeList
                .map((sp) => {
                  const cat = Meta.getCategory(sp.category);
                  const diet = Meta.getDiet(sp.diet);
                  return `
                    <tr data-life-id="${escapeHTML(sp.sampleId)}" style="cursor:pointer">
                      <td>
                        <strong>${escapeHTML(sp.name)}</strong>
                        ${sp.scientificName ? `<div style="font-style:italic;font-size:0.79rem;color:var(--text-muted)">${escapeHTML(sp.scientificName)}</div>` : ''}
                      </td>
                      <td>${cat.emoji} ${cat.label}</td>
                      <td>${diet.emoji} ${escapeHTML(diet.short)}</td>
                      <td><span class="pill-iucn iucn-${escapeHTML(sp.conservation)}">${escapeHTML(sp.conservation)}</span></td>
                      <td>${sp.sightings}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    dash.querySelectorAll('[data-life-id]').forEach((row) => {
      row.addEventListener('click', () => openDetailModal(row.dataset.lifeId));
    });
  }

  /* ==================== RELATÓRIO ESCOLAR (PDF & HTML COMPARTILHÁVEL) ==================== */

  function getReportFilteredSightings() {
    const sf = $('#report-filter-school').value;
    const clf = $('#report-filter-class').value;
    const tf = $('#report-filter-trip').value;

    return state.sightings
      .filter((s) => {
        if (sf !== 'all' && (s.studentSchool || '').trim() !== sf) return false;
        if (clf !== 'all' && (s.studentClass || '').trim() !== clf) return false;
        if (tf !== 'all' && s.tripId !== tf) return false;
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function buildReportInnerHTML(items) {
    const sf = $('#report-filter-school').value;
    const clf = $('#report-filter-class').value;
    const tf = $('#report-filter-trip').value;
    const trip = tf !== 'all' ? getTripById(tf) : null;

    const schoolLabel = sf !== 'all' ? sf : state.profile.school || 'Todas as escolas';
    const classLabel = clf !== 'all' ? clf : state.profile.className || 'Todas as turmas';
    const studentLabel = state.profile.name || 'Turma / Observadores';
    const uniqueSpecies = new Set(items.map(normalizeSpeciesKey)).size;
    const todayBR = formatDateBR(new Date().toISOString().slice(0, 10));

    if (!items.length) {
      return `<p style="text-align:center;padding:24px;color:#64748b">Nenhum registro encontrado para os filtros selecionados.</p>`;
    }

    const entriesHTML = items
      .map((s, idx) => {
        const cat = Meta.getCategory(s.category);
        const diet = Meta.getDiet(s.diet);
        const ev = Meta.getEvidence(s.evidence);
        const photo = s.photos && s.photos.length ? s.photos[0] : null;
        const author = [s.studentName, s.studentClass, s.studentSchool].filter(Boolean).join(' · ');

        return `
          <div class="report-entry">
            ${
              photo
                ? `<img src="${photo}" alt="${escapeHTML(s.name)}" />`
                : `<div class="report-entry-placeholder">${cat.emoji}</div>`
            }
            <div>
              <div style="font-weight:700;font-size:0.95rem">
                ${idx + 1}. ${escapeHTML(s.name)}
                ${s.scientificName ? `<span style="font-style:italic;font-weight:400;color:#4b5563"> (${escapeHTML(s.scientificName)})</span>` : ''}
              </div>
              <div style="font-size:0.78rem;color:#4b5563;margin:3px 0">
                ${cat.emoji} ${cat.label} · ${ev.emoji} ${escapeHTML(ev.short)} · ${diet.emoji} ${escapeHTML(diet.short)} · IUCN: ${escapeHTML(s.conservation || 'NE')}
              </div>
              <div style="font-size:0.78rem;color:#374151">
                📍 ${escapeHTML(s.location)} · 📅 ${formatDateBR(s.date)}${author ? ` · 🎓 ${escapeHTML(author)}` : ''}
              </div>
              ${s.notes ? `<div style="font-size:0.8rem;color:#1f2937;margin-top:4px;background:#f4f8f6;padding:6px 8px;border-radius:6px">${escapeHTML(s.notes)}</div>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="report-header-sheet">
        <h3>🔬 Relatório de Campo — FaunaLog Escola</h3>
        <div class="report-meta-grid">
          <div><strong>Escola:</strong> ${escapeHTML(schoolLabel)}</div>
          <div><strong>Turma:</strong> ${escapeHTML(classLabel)}</div>
          <div><strong>Responsável:</strong> ${escapeHTML(studentLabel)}</div>
          <div><strong>Atividade:</strong> ${escapeHTML(trip ? trip.name : 'Geral')}</div>
          <div><strong>Data do relatório:</strong> ${todayBR}</div>
          <div><strong>Totais:</strong> ${items.length} registro(s) · ${uniqueSpecies} espécie(s)</div>
        </div>
      </div>
      ${entriesHTML}
      <div style="margin-top:16px;padding-top:10px;border-top:1px solid #d5e3dd;font-size:0.74rem;color:#64748b;text-align:center">
        Gerado no <strong>FaunaLog Escola</strong> · Idealizado por Prof. Thiago Martini Alves (Biólogo · @thiago_martini)
      </div>
    `;
  }

  function buildStandaloneReportDocument(innerHTML) {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Relatório de Campo — FaunaLog Escola</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #18231e; background: #fff; max-width: 820px; margin: 24px auto; padding: 0 18px; line-height: 1.5; }
    .report-header-sheet { border-bottom: 2px solid #0d7a5f; padding-bottom: 12px; margin-bottom: 16px; }
    .report-header-sheet h3 { margin: 0 0 8px; color: #0d7a5f; font-size: 1.4rem; }
    .report-meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 6px 14px; font-size: 0.88rem; color: #374151; }
    .report-entry { display: grid; grid-template-columns: 110px 1fr; gap: 14px; padding: 12px 0; border-bottom: 1px solid #e5ece9; align-items: start; break-inside: avoid; }
    .report-entry img { width: 110px; height: 84px; object-fit: cover; border-radius: 8px; }
    .report-entry-placeholder { width: 110px; height: 84px; border-radius: 8px; background: #eef4f1; display: grid; place-items: center; font-size: 2rem; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  ${innerHTML}
</body>
</html>`;
  }

  function renderReportPreview() {
    const items = getReportFilteredSightings();
    const inner = buildReportInnerHTML(items);
    $('#report-preview').innerHTML = inner;
    $('#print-sheet').innerHTML = inner;
  }

  function openReportModal(prefillTripId = null) {
    populateDynamicSelects();
    if (prefillTripId) {
      $('#report-filter-trip').value = prefillTripId;
    }
    renderReportPreview();
    openModal('modal-report');
  }

  /* ==================== BACKUP & EXPORTAÇÃO ==================== */

  function bindBackupEvents() {
    $('#btn-backup').addEventListener('click', () => {
      $('#storage-engine-badge').textContent = DB.getEngineName();
      openModal('modal-backup');
    });

    $('#btn-export-json').addEventListener('click', async () => {
      const json = await DB.exportJSON();
      const stamp = new Date().toISOString().slice(0, 10);
      const slug = (state.profile.name || 'turma').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24);
      const res = await exportFile(json, `faunalog-escola-${slug}-${stamp}.json`, 'application/json', 'Backup FaunaLog Escola (JSON)');
      if (res === 'documents') showToast('Backup salvo em Documentos/FaunaLogEscola!', 'success');
      else if (res !== 'cancelled') showToast('Backup JSON pronto para envio!', 'success');
    });

    $('#btn-export-csv').addEventListener('click', async () => {
      const csv = await DB.exportCSV();
      const stamp = new Date().toISOString().slice(0, 10);
      const res = await exportFile(csv, `faunalog-escola-${stamp}.csv`, 'text/csv;charset=utf-8', 'Planilha FaunaLog Escola (CSV)');
      if (res === 'documents') showToast('Planilha salva em Documentos/FaunaLogEscola!', 'success');
      else if (res !== 'cancelled') showToast('Planilha CSV pronta!', 'success');
    });

    $('#input-import-json').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = await DB.importJSON(text);
        await reloadData();
        closeModal('modal-backup');
        showToast(`Importados ${res.addedSightings} registro(s) e ${res.addedTrips} atividade(s)!`, 'success');
      } catch (err) {
        alert('Erro ao importar arquivo JSON: ' + err.message);
      } finally {
        e.target.value = '';
      }
    });

    $('#btn-clear-all').addEventListener('click', async () => {
      if (confirm('ATENÇÃO: Isso apagará todas as atividades, registros e fotos salvas neste aparelho. Deseja continuar?')) {
        await DB.clearAll();
        await reloadData();
        closeModal('modal-backup');
        showToast('Todos os dados foram apagados.');
      }
    });
  }

  /* ==================== GUIA VISUAL & AUTOCOMPLETAR DE ESPÉCIES ==================== */

  let acTimer = null;
  let acSeq = 0;
  let guideState = { category: 'ave', lat: null, lng: null, query: '' };
  let guideTimer = null;
  let guideSeq = 0;

  function applySpeciesSuggestion(item) {
    if (!item) return;
    $('#field-name').value = item.name || '';
    if (item.scientificName) $('#field-scientific').value = item.scientificName;
    if (item.category && Meta.categories.some((c) => c.id === item.category)) {
      $('#field-category').value = item.category;
    }
    if (item.conservation && item.conservation !== 'NE') {
      $('#field-conservation').value = item.conservation;
    }
    if (item.diet && item.diet !== 'nao_informado') {
      $('#field-diet').value = item.diet;
    }
    if (item.activityPeriod && item.activityPeriod !== 'nao_informado') {
      $('#field-activity').value = item.activityPeriod;
    }
    if (item.habitat && !$('#field-habitat').value.trim()) {
      $('#field-habitat').value = item.habitat;
    }
    hideAutocomplete();
    closeModal('modal-species-guide');
    showToast(`Espécie preenchida: ${item.name}!`, 'success');
  }

  function openAIConfigModal() {
    if (!Species) return;
    const cfg = Species.getAIConfig();
    $('#ai-proxy-url').value = cfg.proxyUrl || '';
    $('#ai-api-key').value = cfg.apiKey || '';
    $('#ai-auto-identify').checked = cfg.autoIdentify !== false;
    openModal('modal-ai-config');
  }

  function saveAIConfigFromForm(e) {
    e.preventDefault();
    if (!Species) return;
    Species.saveAIConfig({
      proxyUrl: $('#ai-proxy-url').value,
      apiKey: $('#ai-api-key').value,
      autoIdentify: $('#ai-auto-identify').checked
    });
    closeModal('modal-ai-config');
    showToast('Configuração de IA por foto salva! ✨', 'success');
    if (state.formPhotos.length > 0 && Species.isPhotoAIReady()) {
      runPhotoIdentification();
    }
  }

  async function runPhotoIdentification() {
    const resultsEl = $('#photo-ai-results');
    if (!resultsEl || !Species || !state.formPhotos.length) return;

    resultsEl.classList.remove('hidden');

    if (!navigator.onLine) {
      resultsEl.innerHTML = `<div class="ai-status-msg">📡 Sem internet no momento — você pode salvar a foto agora e identificar depois!</div>`;
      return;
    }

    if (!Species.isPhotoAIReady()) {
      resultsEl.innerHTML = `
        <div class="ai-status-msg">
          Para analisar a foto automaticamente com IA gratuita, configure o <strong>Cloudflare Worker</strong> ou uma <strong>chave Gemini</strong> em <strong>⚙️ Configurar IA</strong> (ou use o botão <em>🔍 Sugerir espécies</em> abaixo).
        </div>
      `;
      return;
    }

    const btn = $('#btn-identify-photo');
    if (btn) btn.disabled = true;
    resultsEl.innerHTML = `<div class="ai-status-msg">✨ Analisando a foto com IA... aguarde alguns segundos.</div>`;

    try {
      const locHint = $('#field-location').value.trim() || 'Brasil';
      const res = await Species.identifyFromPhoto(state.formPhotos[0], locHint);
      const list = res.suggestions || [];

      if (!list.length) {
        resultsEl.innerHTML = `<div class="ai-status-msg">${escapeHTML(res.note || 'Não foi possível identificar um animal claramente nesta foto. Tente outra foto ou use o Guia Visual.')}</div>`;
        return;
      }

      const confLabels = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
      resultsEl.innerHTML = `
        ${res.note ? `<div class="ai-status-msg">${escapeHTML(res.note)}</div>` : ''}
        ${list
          .map((sp, idx) => {
            const cat = Meta.getCategory(sp.category);
            const diet = Meta.getDiet(sp.diet);
            return `
              <button type="button" class="ai-suggestion-card" data-ai-idx="${idx}">
                <div class="ai-sug-info">
                  <div class="ai-sug-head">
                    <span class="ai-sug-name">${cat.emoji} ${escapeHTML(sp.name)}</span>
                    <span class="ai-conf ai-conf-${escapeHTML(sp.confidence)}">${confLabels[sp.confidence] || 'Média'}</span>
                  </div>
                  ${sp.scientificName ? `<div class="ai-sug-sci">${escapeHTML(sp.scientificName)}${diet.id !== 'nao_informado' ? ` · ${diet.emoji} ${escapeHTML(diet.short)}` : ''} · IUCN: ${escapeHTML(sp.conservation)}</div>` : ''}
                  ${sp.reason ? `<div class="ai-sug-reason">${escapeHTML(sp.reason)}</div>` : ''}
                </div>
                <span class="btn btn-primary btn-xs">✓ Usar</span>
              </button>
            `;
          })
          .join('')}
      `;

      resultsEl.querySelectorAll('.ai-suggestion-card').forEach((card) => {
        card.addEventListener('click', () => {
          applySpeciesSuggestion(list[Number(card.dataset.aiIdx)]);
        });
      });
    } catch (err) {
      console.warn('Erro na identificação por foto:', err);
      resultsEl.innerHTML = `<div class="ai-status-msg">Não foi possível analisar a foto agora (${escapeHTML(err.message || 'erro de rede')}). Confira a configuração em ⚙️ Configurar IA.</div>`;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function hideAutocomplete() {
    const dd = $('#species-autocomplete');
    if (dd) {
      dd.classList.add('hidden');
      dd.innerHTML = '';
    }
  }

  function renderGuideCategories() {
    const container = $('#guide-category-tabs');
    if (!container) return;
    container.innerHTML = Meta.categories
      .map(
        (c) => `
          <button type="button" class="cat-chip ${guideState.category === c.id ? 'active' : ''}" data-guide-cat="${c.id}">
            ${c.emoji} ${c.label}
          </button>
        `
      )
      .join('');

    container.querySelectorAll('.cat-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        guideState.category = btn.dataset.guideCat;
        guideState.query = '';
        $('#guide-search-input').value = '';
        renderGuideCategories();
        loadGuideSpecies();
      });
    });
  }

  async function loadGuideSpecies() {
    const grid = $('#guide-species-grid');
    const statusEl = $('#guide-location-status');
    if (!grid || !Species) return;

    const mySeq = ++guideSeq;

    if (!navigator.onLine) {
      grid.innerHTML = `
        <div class="guide-state-msg">
          <div style="font-size:2rem;margin-bottom:6px">📡</div>
          <strong>Você está sem internet no momento.</strong><br/>
          A busca de sugestões precisa de conexão, mas você pode salvar seu registro agora e identificar depois!
        </div>
      `;
      return;
    }

    const q = guideState.query.trim();
    const hasCoords =
      typeof guideState.lat === 'number' && !isNaN(guideState.lat) &&
      typeof guideState.lng === 'number' && !isNaN(guideState.lng);

    if (statusEl) {
      if (q.length >= 2) {
        statusEl.textContent = `Buscando espécies com "${q}" no iNaturalist...`;
      } else if (hasCoords) {
        statusEl.textContent = `📍 Espécies reais observadas perto de você (raio de 40 km)`;
      } else {
        statusEl.textContent = `🇧🇷 Espécies comuns no Brasil — toque em "Perto de mim" para usar o GPS`;
      }
    }

    grid.innerHTML = `<div class="guide-state-msg">🔎 Carregando fotos de espécies...</div>`;

    try {
      const items =
        q.length >= 2
          ? await Species.searchTaxa(q)
          : await Species.getSuggestedSpecies({
              lat: hasCoords ? guideState.lat : null,
              lng: hasCoords ? guideState.lng : null,
              category: guideState.category
            });

      if (mySeq !== guideSeq) return;

      if (!items.length) {
        grid.innerHTML = `<div class="guide-state-msg">Nenhuma espécie encontrada para este filtro. Tente trocar o grupo ou digitar outro nome.</div>`;
        return;
      }

      grid.innerHTML = items
        .map((sp, idx) => {
          const cat = Meta.getCategory(sp.category);
          return `
            <button type="button" class="guide-card" data-guide-idx="${idx}">
              ${
                sp.photo
                  ? `<img src="${escapeHTML(sp.photo)}" alt="${escapeHTML(sp.name)}" loading="lazy" />`
                  : `<div class="guide-card-fallback">${cat.emoji}</div>`
              }
              <div class="guide-card-body">
                <div class="guide-card-name">${escapeHTML(sp.name)}</div>
                <div class="guide-card-sci">${escapeHTML(sp.scientificName)}</div>
                <div class="guide-card-pick">✓ É este!</div>
              </div>
            </button>
          `;
        })
        .join('');

      grid.querySelectorAll('.guide-card').forEach((card) => {
        card.addEventListener('click', () => applySpeciesSuggestion(items[Number(card.dataset.guideIdx)]));
      });
    } catch {
      if (mySeq !== guideSeq) return;
      grid.innerHTML = `<div class="guide-state-msg">Não foi possível carregar as sugestões agora. Verifique sua conexão.</div>`;
    }
  }

  function bindSpeciesHelperEvents() {
    if (!Species) return;

    const nameInput = $('#field-name');
    const dropdown = $('#species-autocomplete');

    nameInput.addEventListener('input', () => {
      clearTimeout(acTimer);
      const q = nameInput.value.trim();
      if (q.length < 2 || !navigator.onLine) {
        hideAutocomplete();
        return;
      }

      acTimer = setTimeout(async () => {
        const mySeq = ++acSeq;
        dropdown.classList.remove('hidden');
        dropdown.innerHTML = `<div class="ac-status">🔎 Buscando espécies...</div>`;
        try {
          const items = await Species.searchTaxa(q);
          if (mySeq !== acSeq) return;
          if (!items.length) {
            hideAutocomplete();
            return;
          }
          dropdown.innerHTML = items
            .map((sp, idx) => {
              const cat = Meta.getCategory(sp.category);
              return `
                <button type="button" class="ac-item" data-ac-idx="${idx}">
                  ${sp.photo ? `<img class="ac-thumb" src="${escapeHTML(sp.photo)}" alt="${escapeHTML(sp.name)}" />` : `<div class="ac-thumb">${cat.emoji}</div>`}
                  <div class="ac-info">
                    <div class="ac-name">${escapeHTML(sp.name)}</div>
                    <div class="ac-sci">${escapeHTML(sp.scientificName)} · ${cat.emoji} ${cat.label}</div>
                  </div>
                </button>
              `;
            })
            .join('');

          dropdown.querySelectorAll('.ac-item').forEach((btn) => {
            btn.addEventListener('click', () => applySpeciesSuggestion(items[Number(btn.dataset.acIdx)]));
          });
        } catch {
          if (mySeq === acSeq) hideAutocomplete();
        }
      }, 360);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.autocomplete-wrap')) hideAutocomplete();
    });

    $('#btn-open-species-guide').addEventListener('click', () => {
      const formCat = $('#field-category').value;
      const lat = parseFloat($('#field-lat').value);
      const lng = parseFloat($('#field-lng').value);

      guideState.category = Meta.categories.some((c) => c.id === formCat) ? formCat : 'ave';
      guideState.lat = !isNaN(lat) ? lat : null;
      guideState.lng = !isNaN(lng) ? lng : null;
      guideState.query = '';
      $('#guide-search-input').value = '';

      renderGuideCategories();
      openModal('modal-species-guide');
      loadGuideSpecies();
    });

    $('#guide-search-input').addEventListener('input', (e) => {
      clearTimeout(guideTimer);
      guideState.query = e.target.value;
      guideTimer = setTimeout(() => loadGuideSpecies(), 400);
    });

    $('#btn-guide-gps').addEventListener('click', () => {
      if (!navigator.geolocation) {
        showToast('GPS não disponível neste dispositivo.');
        return;
      }
      showToast('Obtendo GPS para sugerir animais da região...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          guideState.lat = lat;
          guideState.lng = lng;
          $('#field-lat').value = lat;
          $('#field-lng').value = lng;
          MapCtrl.setPickerCoords($('#picker-map-container'), lat, lng);
          loadGuideSpecies();
          showToast('Mostrando espécies vistas perto de você!', 'success');
        },
        () => showToast('Não foi possível obter o GPS. Mostrando espécies comuns no Brasil.'),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }

  /* ==================== EVENTOS GERAIS ==================== */

  function bindEvents() {
    $$('.nav-btn, .mobile-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    $('#brand-home').addEventListener('click', () => switchView('sightings'));

    // Perfil escolar
    $('#student-bar').addEventListener('click', openStudentProfileModal);
    $('#student-profile-form').addEventListener('submit', saveStudentProfileFromForm);

    // Relatório Escolar
    $('#btn-open-report').addEventListener('click', () => openReportModal());
    $('#btn-stats-report').addEventListener('click', () => openReportModal());
    ['#report-filter-school', '#report-filter-class', '#report-filter-trip'].forEach((sel) => {
      $(sel).addEventListener('change', renderReportPreview);
    });
    $('#btn-report-print').addEventListener('click', () => {
      renderReportPreview();
      window.print();
    });
    $('#btn-report-share').addEventListener('click', async () => {
      const items = getReportFilteredSightings();
      const htmlDoc = buildStandaloneReportDocument(buildReportInnerHTML(items));
      const stamp = new Date().toISOString().slice(0, 10);
      const res = await exportFile(
        htmlDoc,
        `relatorio-faunalog-escola-${stamp}.html`,
        'text/html;charset=utf-8',
        'Relatório Escolar — FaunaLog Escola'
      );
      if (res === 'documents') showToast('Relatório salvo em Documentos/FaunaLogEscola!', 'success');
      else if (res !== 'cancelled') showToast('Relatório escolar pronto!', 'success');
    });

    // Ações principais
    $('#btn-new-sighting').addEventListener('click', () => openSightingForm());
    $('#btn-fab-new').addEventListener('click', () => openSightingForm());
    $('#btn-empty-add').addEventListener('click', () => openSightingForm());
    $('#btn-new-trip').addEventListener('click', () => openTripForm());
    $('#btn-about').addEventListener('click', () => openModal('modal-about'));
    $('#footer-about-link').addEventListener('click', () => openModal('modal-about'));
    $('#btn-open-tutorial').addEventListener('click', () => {
      closeModal('modal-about');
      openTutorial(0);
    });
    $('#btn-open-ai-config').addEventListener('click', () => {
      closeModal('modal-about');
      openAIConfigModal();
    });
    $('#btn-photo-ai-settings').addEventListener('click', openAIConfigModal);
    $('#btn-identify-photo').addEventListener('click', runPhotoIdentification);
    $('#ai-config-form').addEventListener('submit', saveAIConfigFromForm);
    $('#btn-copy-pix').addEventListener('click', async () => {
      const key = ($('#pix-key-text').textContent || '').trim();
      let ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(key);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (!ok) {
        try {
          const ta = document.createElement('textarea');
          ta.value = key;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          ok = document.execCommand('copy');
          ta.remove();
        } catch {
          ok = false;
        }
      }
      const btn = $('#btn-copy-pix');
      if (ok) {
        btn.textContent = '✓ Chave Pix Copiada!';
        showToast('Chave Pix copiada! Muito obrigado pelo apoio 💚', 'success');
        setTimeout(() => {
          btn.textContent = '📋 Copiar Chave Pix';
        }, 2500);
      } else {
        showToast('Selecione e copie a chave acima para fazer o Pix.');
      }
    });

    // Filtros retráteis no celular
    const toggleFiltersBtn = $('#btn-toggle-filters');
    const filtersPanel = $('#toolbar-filters-panel');
    if (toggleFiltersBtn && filtersPanel) {
      toggleFiltersBtn.addEventListener('click', () => {
        const isOpen = filtersPanel.classList.toggle('open');
        toggleFiltersBtn.classList.toggle('open', isOpen);
        toggleFiltersBtn.setAttribute('aria-expanded', String(isOpen));
        if (isOpen) pushBrowserBackState();
        else popBrowserBackStateSilently();
      });
    }

    $('#search-input').addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      renderSightingsView();
    });
    $('#filter-school').addEventListener('change', (e) => {
      state.filters.school = e.target.value;
      renderSightingsView();
    });
    $('#filter-class').addEventListener('change', (e) => {
      state.filters.className = e.target.value;
      renderSightingsView();
    });
    $('#filter-trip').addEventListener('change', (e) => {
      state.filters.tripId = e.target.value;
      renderSightingsView();
    });
    $('#filter-diet').addEventListener('change', (e) => {
      state.filters.diet = e.target.value;
      renderSightingsView();
    });
    $('#filter-context').addEventListener('change', (e) => {
      state.filters.context = e.target.value;
      renderSightingsView();
    });
    $('#sort-select').addEventListener('change', (e) => {
      state.filters.sort = e.target.value;
      renderSightingsView();
    });
    $('#filter-favorites').addEventListener('click', (e) => {
      state.filters.favoritesOnly = !state.filters.favoritesOnly;
      e.currentTarget.classList.toggle('active', state.filters.favoritesOnly);
      renderSightingsView();
    });

    $('#btn-clear-filters').addEventListener('click', clearFilters);
    $('#btn-empty-clear').addEventListener('click', clearFilters);

    $$('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.layout = btn.dataset.layout;
        $$('.mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderSightingsView();
      });
    });

    // Filtros do Mapa Coletivo
    $('#map-filter-school').addEventListener('change', (e) => {
      state.mapFilters.school = e.target.value;
      renderMapView();
    });
    $('#map-filter-class').addEventListener('change', (e) => {
      state.mapFilters.className = e.target.value;
      renderMapView();
    });
    $('#map-filter-trip').addEventListener('change', (e) => {
      state.mapFilters.tripId = e.target.value;
      renderMapView();
    });
    $('#map-filter-category').addEventListener('change', (e) => {
      state.mapFilters.category = e.target.value;
      renderMapView();
    });
    $('#btn-map-fit').addEventListener('click', () => MapCtrl.fitAll());

    // Contexto 1 toque no formulário
    $$('#context-selector .context-pill').forEach((btn) => {
      btn.addEventListener('click', () => setFormContext(btn.dataset.context));
    });

    // Formulário de registro & fotos
    $('#sighting-form').addEventListener('submit', saveSightingFromForm);
    bindSpeciesHelperEvents();

    const dropzone = $('#photo-dropzone');
    const photoInput = $('#field-photos');
    const cameraInput = $('#field-camera');

    $('#btn-camera-capture').addEventListener('click', () => cameraInput.click());
    $('#btn-gallery-pick').addEventListener('click', () => photoInput.click());

    cameraInput.addEventListener('change', (e) => {
      handlePhotoFiles(e.target.files);
      e.target.value = '';
    });

    dropzone.addEventListener('click', (e) => {
      if (e.target.closest('.preview-remove')) return;
      photoInput.click();
    });

    photoInput.addEventListener('change', (e) => {
      handlePhotoFiles(e.target.files);
      e.target.value = '';
    });

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      handlePhotoFiles(e.dataTransfer.files);
    });

    const syncCoordsToPicker = () => {
      const lat = parseFloat($('#field-lat').value);
      const lng = parseFloat($('#field-lng').value);
      MapCtrl.setPickerCoords($('#picker-map-container'), lat, lng);
    };
    $('#field-lat').addEventListener('change', syncCoordsToPicker);
    $('#field-lng').addEventListener('change', syncCoordsToPicker);

    $('#btn-clear-coords').addEventListener('click', () => {
      $('#field-lat').value = '';
      $('#field-lng').value = '';
      MapCtrl.setPickerCoords($('#picker-map-container'), NaN, NaN);
    });

    $('#btn-get-gps').addEventListener('click', () => {
      if (!navigator.geolocation) {
        showToast('Geolocalização não suportada neste aparelho.');
        return;
      }
      showToast('Obtendo sua localização GPS...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          $('#field-lat').value = lat;
          $('#field-lng').value = lng;
          MapCtrl.setPickerCoords($('#picker-map-container'), lat, lng);
          showToast('Localização GPS preenchida!', 'success');
        },
        () => showToast('Não foi possível obter a localização GPS.'),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    $('#trip-form').addEventListener('submit', saveTripFromForm);

    $$('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    $$('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    $('#lightbox-close').addEventListener('click', () => closeLightbox());
    $('#photo-lightbox').addEventListener('click', (e) => {
      if (e.target === $('#photo-lightbox')) closeLightbox();
    });

    // Celebração de medalhas
    const btnMedalDismiss = $('#btn-medal-dismiss');
    const btnMedalPrimary = $('#btn-medal-primary');
    if (btnMedalDismiss) {
      btnMedalDismiss.addEventListener('click', () => closeModal('modal-medal-celebration'));
    }
    if (btnMedalPrimary) {
      btnMedalPrimary.addEventListener('click', () => {
        if (celebrationIndex < celebrationQueue.length - 1) {
          celebrationIndex++;
          renderCelebrationStep();
          playMedalFanfare();
          startMedalConfetti();
        } else {
          closeModal('modal-medal-celebration');
          switchView('stats');
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') handleBackAction();
      else if (e.key === 'BrowserBack') {
        e.preventDefault();
        handleBackAction();
      }
    });

    bindBackupEvents();
    bindTutorialEvents();
    bindBulkSelectionEvents();
  }

  /* ==================== SELEÇÃO MÚLTIPLA & EXCLUSÃO EM LOTE ==================== */

  function exitBulkModes(reRender = true) {
    state.bulk.sightingsMode = false;
    state.bulk.selectedSightings.clear();
    state.bulk.tripsMode = false;
    state.bulk.selectedTrips.clear();
    if (reRender) {
      if (state.view === 'sightings') renderSightingsView();
      if (state.view === 'trips') renderTripsView();
    } else {
      const b1 = $('#bulk-bar-sightings');
      const b2 = $('#bulk-bar-trips');
      if (b1) b1.classList.add('hidden');
      if (b2) b2.classList.add('hidden');
    }
  }

  function updateBulkSightingsBar(visibleList) {
    const bar = $('#bulk-bar-sightings');
    if (!bar) return;
    if (!state.bulk.sightingsMode) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const count = state.bulk.selectedSightings.size;
    $('#bulk-count-sightings').textContent =
      count === 1 ? '1 registro selecionado' : `${count} registros selecionados`;

    const delBtn = $('#btn-bulk-delete-sightings');
    delBtn.disabled = count === 0;
    delBtn.textContent = count > 0 ? `🗑️ Excluir (${count})` : '🗑️ Excluir';

    const allSelected =
      visibleList.length > 0 && visibleList.every((s) => state.bulk.selectedSightings.has(s.id));
    $('#btn-bulk-all-sightings').textContent = allSelected ? 'Desmarcar todos' : 'Selecionar todos';
  }

  function updateBulkTripsBar() {
    const bar = $('#bulk-bar-trips');
    if (!bar) return;
    if (!state.bulk.tripsMode) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const count = state.bulk.selectedTrips.size;
    $('#bulk-count-trips').textContent =
      count === 1 ? '1 atividade selecionada' : `${count} atividades selecionadas`;

    const delBtn = $('#btn-bulk-delete-trips');
    delBtn.disabled = count === 0;
    delBtn.textContent = count > 0 ? `🗑️ Excluir (${count})` : '🗑️ Excluir';

    const allSelected =
      state.trips.length > 0 && state.trips.every((t) => state.bulk.selectedTrips.has(t.id));
    $('#btn-bulk-all-trips').textContent = allSelected ? 'Desmarcar todos' : 'Selecionar todos';
  }

  function bindBulkSelectionEvents() {
    // Registros
    $('#btn-select-sightings').addEventListener('click', () => {
      state.bulk.sightingsMode = true;
      state.bulk.selectedSightings.clear();
      pushBrowserBackState();
      renderSightingsView();
    });

    $('#btn-bulk-cancel-sightings').addEventListener('click', () => exitBulkModes(true));

    $('#btn-bulk-all-sightings').addEventListener('click', () => {
      const visible = getFilteredSightings();
      const allSelected =
        visible.length > 0 && visible.every((s) => state.bulk.selectedSightings.has(s.id));
      if (allSelected) {
        visible.forEach((s) => state.bulk.selectedSightings.delete(s.id));
      } else {
        visible.forEach((s) => state.bulk.selectedSightings.add(s.id));
      }
      renderSightingsView();
    });

    $('#btn-bulk-delete-sightings').addEventListener('click', async () => {
      const ids = Array.from(state.bulk.selectedSightings);
      if (!ids.length) return;
      const msg =
        ids.length === 1
          ? 'Deseja realmente excluir o registro selecionado?'
          : `Deseja realmente excluir os ${ids.length} registros selecionados? Esta ação não pode ser desfeita.`;
      if (!confirm(msg)) return;

      for (const id of ids) {
        await DB.deleteSighting(id);
      }
      exitBulkModes(false);
      await reloadData();
      showToast(
        ids.length === 1 ? '1 registro excluído.' : `${ids.length} registros excluídos.`
      );
    });

    // Atividades
    $('#btn-select-trips').addEventListener('click', () => {
      state.bulk.tripsMode = true;
      state.bulk.selectedTrips.clear();
      pushBrowserBackState();
      renderTripsView();
    });

    $('#btn-bulk-cancel-trips').addEventListener('click', () => exitBulkModes(true));

    $('#btn-bulk-all-trips').addEventListener('click', () => {
      const allSelected =
        state.trips.length > 0 && state.trips.every((t) => state.bulk.selectedTrips.has(t.id));
      if (allSelected) {
        state.bulk.selectedTrips.clear();
      } else {
        state.trips.forEach((t) => state.bulk.selectedTrips.add(t.id));
      }
      renderTripsView();
    });

    $('#btn-bulk-delete-trips').addEventListener('click', async () => {
      const ids = Array.from(state.bulk.selectedTrips);
      if (!ids.length) return;
      const msg =
        ids.length === 1
          ? 'Deseja excluir a atividade selecionada? (Os registros vinculados serão mantidos normalmente.)'
          : `Deseja excluir as ${ids.length} atividades selecionadas? (Os registros vinculados serão mantidos normalmente.)`;
      if (!confirm(msg)) return;

      const idSet = new Set(ids);
      for (const s of state.sightings) {
        if (s.tripId && idSet.has(s.tripId)) {
          s.tripId = '';
          await DB.saveSighting(s);
        }
      }
      for (const id of ids) {
        await DB.deleteTrip(id);
      }
      exitBulkModes(false);
      await reloadData();
      showToast(
        ids.length === 1 ? '1 atividade excluída.' : `${ids.length} atividades excluídas.`
      );
    });
  }

  /* ==================== TUTORIAL INTERATIVO (4 PASSOS) ==================== */

  const TUTORIAL_SEEN_KEY = 'faunalog_escola_tour_seen_v1';
  const TUTORIAL_STEPS = [
    {
      emoji: '🎓',
      title: 'Bem-vindo ao FaunaLog Escola!',
      desc: 'Seu diário de campo de Ciências e Biologia — funciona 100% offline, sem precisar criar conta nem senha.',
      tips: [
        '🏫 Toque na barra no topo para informar sua Escola, Turma e Nome.',
        '🎨 Você pode trocar as cores do app tocando no ícone de paleta no canto superior.'
      ]
    },
    {
      emoji: '📸',
      title: 'Registre animais ou vestígios',
      desc: 'Toque no botão verde "+" no centro da barra inferior sempre que avistar um animal na escola, em casa ou em passeios.',
      tips: [
        '📷 Use "Tirar Foto" para abrir a câmera direto do celular.',
        '🐾 Também vale registrar pegadas, ninhos, penas ou cantos ouvidos!',
        '🌿 Marque o papel ecológico (polinizador, herbívoro, predador...) e o GPS.'
      ]
    },
    {
      emoji: '🔍',
      title: 'Não sabe qual é a espécie?',
      desc: 'O próprio app ajuda você a descobrir usando a base científica do iNaturalist e da Wikipédia!',
      tips: [
        '🖼️ Toque em "Sugerir espécies" no cadastro para ver fotos reais de animais vistos perto de você.',
        '⌨️ Ou comece a digitar o nome popular para preencher o nome científico automaticamente.',
        '📖 Nos detalhes de cada animal, toque em "Saiba mais" para ler o resumo da Wikipédia.'
      ]
    },
    {
      emoji: '🏅',
      title: 'Ganhe medalhas e entregue relatórios',
      desc: 'Cada descoberta desbloqueia Medalhas de Cientista de Campo e gera relatórios prontos para aula.',
      tips: [
        '🏅 Acompanhe seu progresso nas 8 medalhas na aba "Medalhas".',
        '📄 Toque no ícone de folha no topo para gerar seu Relatório Escolar em PDF.',
        '📤 Use "⬇️ → Exportar JSON" para enviar seus registros ao professor e montar o Mapa Coletivo da Turma!'
      ]
    }
  ];

  let tutorialIndex = 0;

  function renderTutorialStep() {
    const step = TUTORIAL_STEPS[tutorialIndex];
    $('#tutorial-step-badge').textContent = `Passo ${tutorialIndex + 1} de ${TUTORIAL_STEPS.length}`;
    $('#tutorial-stage').innerHTML = `
      <div class="tutorial-visual">${step.emoji}</div>
      <h3 id="tutorial-title">${escapeHTML(step.title)}</h3>
      <p>${escapeHTML(step.desc)}</p>
      <ul class="tutorial-tips">
        ${step.tips.map((t) => `<li><span>${escapeHTML(t)}</span></li>`).join('')}
      </ul>
    `;

    $('#tutorial-dots').innerHTML = TUTORIAL_STEPS.map(
      (_, i) => `<span class="tutorial-dot ${i === tutorialIndex ? 'active' : ''}"></span>`
    ).join('');

    $('#btn-tutorial-prev').style.visibility = tutorialIndex === 0 ? 'hidden' : 'visible';
    $('#btn-tutorial-next').textContent =
      tutorialIndex === TUTORIAL_STEPS.length - 1 ? 'Começar! ✓' : 'Próximo →';
  }

  function openTutorial(startAt = 0) {
    tutorialIndex = startAt;
    renderTutorialStep();
    openModal('modal-tutorial');
  }

  function finishTutorial(promptProfile = false) {
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    } catch {
      // Ignora
    }
    closeModal('modal-tutorial');
    if (promptProfile && !state.profile.name && !state.profile.school) {
      setTimeout(() => openStudentProfileModal(), 240);
    }
  }

  function bindTutorialEvents() {
    $('#btn-tutorial-prev').addEventListener('click', () => {
      if (tutorialIndex > 0) {
        tutorialIndex--;
        renderTutorialStep();
      }
    });
    $('#btn-tutorial-next').addEventListener('click', () => {
      if (tutorialIndex < TUTORIAL_STEPS.length - 1) {
        tutorialIndex++;
        renderTutorialStep();
      } else {
        finishTutorial(true);
      }
    });
    $('#btn-tutorial-skip').addEventListener('click', () => finishTutorial(false));
  }

  function maybeShowFirstRunTutorial() {
    try {
      if (!localStorage.getItem(TUTORIAL_SEEN_KEY)) {
        openTutorial(0);
      }
    } catch {
      // Ignora
    }
  }

  /* ==================== PWA ==================== */

  let deferredInstallPrompt = null;

  function initPWA() {
    if (!isNativeCapacitor() && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker não registrado:', err);
      });
    }

    const installBtn = $('#btn-install-app');
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isIOSSafari = isIOS && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV/i.test(ua);

    if (isIOS && !isStandalone && !isNativeCapacitor() && installBtn) {
      installBtn.classList.remove('hidden');
      const labelSpan = installBtn.querySelector('span:last-child');
      if (labelSpan) labelSpan.textContent = 'Instalar iOS';
      installBtn.title = 'Instalar FaunaLog Escola na Tela de Início do iPhone/iPad';
      const safariWarn = $('#ios-safari-warning');
      if (safariWarn) safariWarn.classList.toggle('hidden', isIOSSafari);
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBtn.classList.remove('hidden');
    });

    installBtn.addEventListener('click', async () => {
      if (isIOS && !deferredInstallPrompt) {
        openModal('modal-ios-install');
        return;
      }
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
      if (outcome === 'accepted') {
        showToast('FaunaLog Escola instalado! 🎓', 'success');
      }
    });

    window.addEventListener('appinstalled', () => {
      installBtn.classList.add('hidden');
      deferredInstallPrompt = null;
    });

    const offlineBadge = $('#offline-badge');
    const syncOnlineStatus = (notify = false) => {
      const offline = !navigator.onLine;
      offlineBadge.classList.toggle('hidden', !offline);
      if (notify) {
        showToast(
          offline ? 'Sem internet — modo offline ativo, seus dados continuam salvos.' : 'Conexão restabelecida!',
          offline ? 'default' : 'success'
        );
      }
    };
    syncOnlineStatus(false);
    window.addEventListener('online', () => syncOnlineStatus(true));
    window.addEventListener('offline', () => syncOnlineStatus(true));
  }

  function handleLaunchShortcuts() {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const actionParam = params.get('action');
    if (viewParam && ['sightings', 'trips', 'map', 'stats'].includes(viewParam)) {
      switchView(viewParam, { initial: true });
    }
    if (actionParam === 'new') {
      openSightingForm();
    }
  }

  function initSplashScreen(onFinished) {
    const splash = $('#splash-screen');
    if (!splash) {
      if (onFinished) onFinished();
      return;
    }
    let closed = false;
    const dismiss = () => {
      if (closed) return;
      closed = true;
      splash.classList.add('fade-out');
      setTimeout(() => {
        splash.remove();
        if (onFinished) onFinished();
      }, 420);
    };
    const timer = setTimeout(dismiss, 3000);
    splash.addEventListener('click', () => {
      clearTimeout(timer);
      dismiss();
    });
  }

  /* ==================== BOOTSTRAP ==================== */

  async function init() {
    initTheme();
    bindEvents();
    initBackNavigation();
    initPWA();
    await DB.init();
    await reloadData();
    handleLaunchShortcuts();
    initSplashScreen(() => maybeShowFirstRunTutorial());
  }

  document.addEventListener('DOMContentLoaded', init);
})();
