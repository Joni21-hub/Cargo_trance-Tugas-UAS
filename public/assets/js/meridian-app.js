/* ==========================================================================
   MERIDIAN — Full-Screen Clean Daylight Enterprise Application
   100% Bahasa Indonesia · 4 Role Consoles (Admin, Operator, Shipper, Buyer)
   Non-Marketplace Coffee Directory · Anti-Fraud Verification · Multimodal 3D Map
   ========================================================================== */

window.MeridianApp = (function () {
  const state = {
    page: 'home',
    user: null,
    locations: [],
    carriers: [],
    customers: [],
    operators: [],
    stats: {},
    delayThresholdHours: 12,
    platformFeePercent: 2.0,
    demoToolsEnabled: true,
    unreadNotifications: 0,
    unreadChats: 0,

    // Active data
    shipments: [],
    selectedShipment: null,
    pickupRequests: [],
    exportProducts: [],
    supportTickets: [],
    notifications: [],
    wallet: {
      balance_usd: 0,
      exchange_rate_idr: 16200,
      supported_banks: [],
      bank_accounts: [],
      pending_topups: [],
      topups: [],
      withdrawals: [],
      mutations: [],
      escrows: [],
    },
    walletTab: null,
    afterQrisEscrowShipmentId: null,
    chatThreads: [],
    chatContacts: [],
    chatMessages: [],
    activeChatPeerId: null,
    activeChatProductId: null,

    // Admin data
    adminOverview: null,
    adminUsers: [],
    adminCarriers: [],
    adminWaStatus: null,
    adminWaOtps: [],
    auditLogs: [],
    editingUserId: null,
    editingCarrierId: null,
    editingLocationId: null,

    // UI tabs & filters
    adminTab: 'overview',
    operatorTab: 'create',
    shipperTab: 'shipments',
    buyerTab: 'directory',
    operatorBranchOnly: false,
    coffeeIslandFilter: 'ALL',
    coffeeSearch: '',
    searchQuery: '',
    filterStatus: '',
    filterCarrier: '',
    filterOrigin: '',
    filterDest: '',
    filterDelayed: '',
    filterDateFrom: '',
    filterDateTo: '',
    sortOption: 'created_at:desc',
    shipmentPage: 1,
    shipmentPerPage: 15,
    shipmentMeta: { current_page: 1, last_page: 1, total: 0 },
    prefillPickupId: null,
    utilityDrawer: null,
    inlineGlobeCollapsed: false,
  };

  /* ========================================================================
     100% BAHASA INDONESIA LABEL TRANSLATORS
     ======================================================================== */
  const STATUS_ID = {
    CREATED: { text: 'Menunggu Persetujuan Pengirim', cls: 'badge-warn' },
    BOOKED: { text: 'Terjadwal Muat', cls: 'badge-warn' },
    CONFIRMED: { text: 'Disetujui Pengirim', cls: 'badge-sky' },
    PICKED_UP: { text: 'Dijemput Armada Truk', cls: 'badge-sky' },
    IN_TRANSIT: { text: 'Dalam Perjalanan', cls: 'badge-sky' },
    DELIVERED: { text: 'Tiba & Selesai', cls: 'badge-ok' },
    CANCELLED: { text: 'Dibatalkan', cls: 'badge-neutral' },
  };

  const EXCEPTION_ID = {
    CUSTOMS_HOLD: 'Ditahan Bea Cukai',
    WEATHER_DELAY: 'Tunda Cuaca Buruk',
    PORT_CONGESTION: 'Antrean Pelabuhan',
    DAMAGED: 'Kerusakan Barang',
    MISROUTED: 'Salah Rute',
    DOCUMENTATION_ISSUE: 'Kendala Dokumen',
  };

  const EVENT_ID = {
    DEPARTURE: 'Berangkat dari Pelabuhan/Bandara',
    IN_TRANSIT_CHECKPOINT: 'Singgah / Dalam Perjalanan',
    CUSTOMS_INSPECTION: 'Pemeriksaan Bea Cukai',
    ARRIVAL: 'Tiba di Pelabuhan/Bandara Tujuan',
    OUT_FOR_DELIVERY: 'Diantar Truk ke Gudang Pembeli',
    DELIVERED: 'Barang Diterima Pembeli',
    CONFIRMED_BY_SHIPPER: 'Disetujui oleh Pengirim',
  };

  const ESCROW_ID = {
    PENDING_DEPOSIT: { text: 'Menunggu Setoran Pembeli', cls: 'badge-warn' },
    HELD_IN_ESCROW: { text: 'Dana Aman di Rekening Jaminan', cls: 'badge-sky' },
    FROZEN_ON_EXCEPTION: { text: 'Dana Ditahan Sementara (Ada Kendala)', cls: 'badge-danger' },
    RELEASED: { text: 'Dana Sudah Cair ke Pengirim', cls: 'badge-ok' },
    DISPUTED: { text: 'Dalam Sengketa (Tinjauan Admin)', cls: 'badge-danger' },
    REFUNDED: { text: 'Dana Dikembalikan ke Pembeli', cls: 'badge-neutral' },
  };

  const MODE_ID = {
    SEA: 'Kapal Laut (Mitra Pelayaran)',
    AIR: 'Pesawat Kargo (Jalur Cepat)',
    LAND: 'Truk Darat (Armada Cabang)',
  };

  const PICKUP_ID = {
    PENDING_INSPECTION: { text: 'Menunggu Cek Fisik Operator', cls: 'badge-warn' },
    OPERATOR_DISPATCHED: { text: 'Mobil Operator Menuju Lokasi', cls: 'badge-sky' },
    CONVERTED_TO_SHIPMENT: { text: 'Sudah Dicatat Manifest Resmi', cls: 'badge-ok' },
    CANCELLED: { text: 'Dibatalkan', cls: 'badge-neutral' },
  };

  const ROLE_ID = {
    admin: 'Administrator',
    operator: 'Operator Cabang',
    shipper: 'Pengirim (Shipper)',
    buyer: 'Pembeli (Buyer)',
    customer: 'Pengirim / Pembeli',
    surveyor: 'Pemeriksa Mutu',
    public: 'Pengunjung Publik',
  };

  function getUserCustomerType(u) {
    if (!u || u.role !== 'customer') return null;
    if (u.customer_type === 'shipper' || u.customer_type === 'buyer') return u.customer_type;
    return (u.email || '').toLowerCase().includes('buyer') ? 'buyer' : 'shipper';
  }

  function getEffectiveRole(u) {
    if (!u) return 'public';
    if (u.role === 'customer') return getUserCustomerType(u) || 'shipper';
    return u.role || 'public';
  }

  function parseProductImages(p) {
    if (Array.isArray(p?.images) && p.images.length > 0) {
      const cleaned = p.images.map(u => String(u || '').trim()).filter(Boolean);
      if (cleaned.length > 0) return cleaned;
    }
    return defaultCoffeeImagesForIsland(p?.island);
  }

  function defaultCoffeeImagesForIsland(island) {
    const map = {
      Sumatra: [
        '/assets/images/coffee/gayo-beans.jpg',
        '/assets/images/coffee/green-coffee-closeup.jpg',
        '/assets/images/coffee/coffee-plantation-cherries.jpg',
        '/assets/images/coffee/gayo-black-cup.jpg',
      ],
      Jawa: [
        '/assets/images/coffee/indonesia-drying-racks.png',
        '/assets/images/coffee/java-kalibaru-drying.jpg',
        '/assets/images/coffee/arabica-cherries.jpg',
      ],
      Kalimantan: [
        '/assets/images/coffee/arabica-cherries.jpg',
        '/assets/images/coffee/coffee-plantation-cherries.jpg',
        '/assets/images/coffee/arabica-green-sorted.jpg',
      ],
      Sulawesi: [
        '/assets/images/coffee/toraja-roasted-robusta.jpg',
        '/assets/images/coffee/coffee-macro-roast.jpg',
        '/assets/images/coffee/arabica-green-sorted.jpg',
      ],
      Papua: [
        '/assets/images/coffee/arabica-green-sorted.jpg',
        '/assets/images/coffee/coffee-plantation-cherries.jpg',
        '/assets/images/coffee/indonesia-drying-racks.png',
      ],
    };
    return map[island] || [
      '/assets/images/coffee/gayo-beans.jpg',
      '/assets/images/coffee/coffee-plantation-cherries.jpg',
      '/assets/images/coffee/roasted-beans.jpg',
    ];
  }

  let productCarouselTimers = [];

  function clearProductCarousels() {
    productCarouselTimers.forEach(id => clearInterval(id));
    productCarouselTimers = [];
  }

  function moveProductCarousel(carouselId, stepOrIndex, isAbsolute = false) {
    const box = document.getElementById(carouselId);
    if (!box) return;
    const total = Number(box.dataset.total || 0);
    if (total <= 1) return;
    const current = Number(box.dataset.index || 0);
    const nextIdx = isAbsolute
      ? ((Number(stepOrIndex) % total) + total) % total
      : (((current + Number(stepOrIndex)) % total) + total) % total;

    box.dataset.index = String(nextIdx);
    const track = box.querySelector('.coffee-carousel-track');
    if (track) track.style.transform = `translateX(-${nextIdx * 100}%)`;

    const counter = box.querySelector('.coffee-carousel-counter');
    if (counter) counter.textContent = `${nextIdx + 1}/${total} Auto`;

    box.querySelectorAll('.coffee-carousel-dot').forEach((dot, i) => {
      dot.classList.toggle('is-active', i === nextIdx);
    });
  }

  function initProductCarousels() {
    clearProductCarousels();
    document.querySelectorAll('.coffee-carousel[data-total]').forEach((box, cardIdx) => {
      const total = Number(box.dataset.total || 0);
      if (total <= 1) return;
      const cid = box.id;
      let paused = false;
      box.addEventListener('mouseenter', () => { paused = true; });
      box.addEventListener('mouseleave', () => { paused = false; });

      const intervalMs = 3100 + ((cardIdx % 4) * 320);
      const timerId = setInterval(() => {
        if (paused || !document.body.contains(box)) return;
        moveProductCarousel(cid, 1, false);
      }, intervalMs);
      productCarouselTimers.push(timerId);
    });
  }

  function renderCommodityCarouselHtml(p, scopePrefix = 'pc') {
    const imgs = parseProductImages(p);
    const cid = `${scopePrefix}-${p.id}`;
    const islandLabel = p.island === 'Internasional' ? 'Global / Impor' : `Pulau ${p.island || 'Nusantara'}`;
    const multi = imgs.length > 1;
    return `
      <div class="coffee-carousel" id="${cid}" data-index="0" data-total="${imgs.length}">
        <div class="coffee-carousel-track">
          ${imgs.map((src, idx) => `
            <div class="coffee-carousel-slide">
              <img src="${esc(src)}" alt="${esc(p.name)} - Foto ${idx + 1}" loading="lazy" onerror="this.src='/assets/images/coffee/gayo-beans.jpg'">
            </div>`).join('')}
        </div>
        <div class="coffee-carousel-gradient"></div>
        <div class="coffee-carousel-badges">
          <span class="badge badge-sky">${esc(islandLabel)}</span>
          <span class="badge badge-neutral">${esc(p.bean_type || 'Kopi')}</span>
        </div>
        ${multi ? `
          <button type="button" class="coffee-carousel-nav prev" aria-label="Foto sebelumnya" onclick="MeridianApp.moveProductCarousel('${cid}', -1, false)">&#8249;</button>
          <button type="button" class="coffee-carousel-nav next" aria-label="Foto berikutnya" onclick="MeridianApp.moveProductCarousel('${cid}', 1, false)">&#8250;</button>
          <div class="coffee-carousel-footer">
            <div class="coffee-carousel-dots">
              ${imgs.map((_, i) => `<button type="button" class="coffee-carousel-dot ${i === 0 ? 'is-active' : ''}" aria-label="Foto ${i + 1}" onclick="MeridianApp.moveProductCarousel('${cid}', ${i}, true)"></button>`).join('')}
            </div>
            <span class="coffee-carousel-counter">1/${imgs.length} Auto</span>
          </div>` : ''}
      </div>`;
  }

  function formatUserRole(u) {
    if (!u) return '';
    const eff = getEffectiveRole(u);
    return ROLE_ID[eff] || ROLE_ID[u.role] || u.role || '';
  }

  function userRoleBadge(u) {
    const eff = getEffectiveRole(u);
    const cls = eff === 'admin'
      ? 'badge-indigo'
      : eff === 'operator'
        ? 'badge-sky'
        : eff === 'buyer'
          ? 'badge-ok'
          : eff === 'shipper'
            ? 'badge-warn'
            : 'badge-neutral';
    return `<span class="badge ${cls}">${esc(formatUserRole(u))}</span>`;
  }

  function getShippersList() {
    const list = state.customers.filter(c => getUserCustomerType(c) === 'shipper');
    return list.length > 0 ? list : state.customers;
  }

  function getBuyersList() {
    const list = state.customers.filter(c => getUserCustomerType(c) === 'buyer');
    return list.length > 0 ? list : state.customers;
  }

  /* ========================================================================
     UTILITIES & API FETCH CLIENT
     ======================================================================== */
  function csrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
  }

  function getAuthToken() {
    try { return window.sessionStorage.getItem('meridian_api_token') || ''; } catch { return ''; }
  }

  function setAuthToken(token) {
    try {
      if (token) window.sessionStorage.setItem('meridian_api_token', token);
      else window.sessionStorage.removeItem('meridian_api_token');
    } catch {}
  }

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function fmtDate(d) {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return '—';
    return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function fmtDateTime(d) {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return '—';
    return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function fmtMoney(v) {
    const n = Number(v || 0);
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function statusBadge(status, isDelayed) {
    if (isDelayed && status !== 'DELIVERED') {
      return `<span class="badge badge-danger">Terlambat · ${esc(STATUS_ID[status]?.text || status)}</span>`;
    }
    const info = STATUS_ID[status] || { text: status || '—', cls: 'badge-neutral' };
    return `<span class="badge ${info.cls}">${esc(info.text)}</span>`;
  }

  function escrowBadge(escrow) {
    if (!escrow) return '<span class="badge badge-neutral">Tanpa Jaminan</span>';
    const info = ESCROW_ID[escrow.status] || { text: escrow.status, cls: 'badge-neutral' };
    return `<span class="badge ${info.cls}">${esc(info.text)}</span>`;
  }

  function modeBadge(mode) {
    const m = (mode || 'SEA').toUpperCase();
    if (m === 'AIR') return '<span class="badge badge-indigo">Pesawat (Cepat)</span>';
    if (m === 'LAND') return '<span class="badge badge-warn">Truk Darat</span>';
    return '<span class="badge badge-sky">Kapal Laut</span>';
  }

  function renderDelayExplanationHtml(s) {
    const exp = s.delay_explanation || {};
    const threshold = exp.threshold_hours ?? state.delayThresholdHours ?? 12;
    const delayHrs = Number(exp.delay_hours ?? s.delay_hours ?? 0);
    const sev = (exp.severity || s.delay_severity || 'NONE').toUpperCase();
    const isDelayed = Boolean(exp.is_delayed ?? s.is_delayed);
    const sevCls = sev === 'HIGH' ? 'badge-danger' : (sev === 'MEDIUM' ? 'badge-warn' : (sev === 'LOW' ? 'badge-sky' : 'badge-ok'));
    const reasonText = exp.reason || (delayHrs > 0
      ? `Selisih ETA +${delayHrs} jam terhadap jadwal rencana (ambang batas ${threshold} jam).`
      : `Tepat waktu sesuai jadwal rencana (ambang batas keterlambatan ${threshold} jam).`);

    return `
      <div class="delay-breakdown-box ${isDelayed ? 'is-delayed' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <strong style="font-size:12.5px;">Evaluasi ETA &amp; Aturan Keterlambatan Deterministik</strong>
          <span class="badge ${sevCls}">Tingkat: ${esc(sev)}</span>
        </div>
        <div class="muted-sm" style="margin-top:4px;font-size:12px;">${esc(reasonText)}</div>
        <div class="delay-breakdown-grid">
          <div class="delay-metric-pill"><span>Jadwal Tiba Rencana</span><strong class="mono">${fmtDate(exp.expected_arrival || s.expected_arrival)}</strong></div>
          <div class="delay-metric-pill"><span>ETA Terkalkulasi</span><strong class="mono">${fmtDate(exp.calculated_eta || s.calculated_eta || s.expected_arrival)}</strong></div>
          <div class="delay-metric-pill"><span>Durasi Keterlambatan</span><strong class="mono">+${delayHrs} Jam</strong></div>
          <div class="delay-metric-pill"><span>Ambang Kelompok</span><strong class="mono">&ge; ${threshold} Jam</strong></div>
        </div>
        <div class="muted-sm mono" style="margin-top:8px;font-size:11px;opacity:0.9;">
          Rumus: calculated_eta = expected_arrival + &Sigma;(impact_hours kendala aktif = +${exp.active_exception_impact_hours ?? 0} jam)
        </div>
      </div>
    `;
  }

  function toast(msg, type = 'info') {
    const c = document.getElementById('toast-container');
    if (!c) return;
    const el = document.createElement('div');
    el.className = `toast-item ${type === 'ok' ? 'toast-ok' : type === 'err' ? 'toast-err' : ''}`;
    el.innerHTML = `<span class="toast-dot"></span><span>${esc(msg)}</span>`;
    c.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 220);
    }, 3600);
  }

  async function api(path, options = {}) {
    const token = getAuthToken();
    const opts = {
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-CSRF-TOKEN': csrfToken(),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
      ...options,
    };
    const res = await fetch(path, opts);
    const json = await res.json().catch(() => ({ success: false, message: 'Respons server tidak valid.' }));
    if (!res.ok) {
      const err = new Error(json.message || `Permintaan gagal (${res.status})`);
      err.status = res.status;
      err.errors = json.data || json.errors || null;
      throw err;
    }
    return json;
  }

  /* ISO 6346 Client Generator & Validator */
  const ISO_MAP = {
    A: 10, B: 12, C: 13, D: 14, E: 15, F: 16, G: 17, H: 18, I: 19, J: 20, K: 21, L: 23, M: 24,
    N: 25, O: 26, P: 27, Q: 28, R: 29, S: 30, T: 31, U: 32, V: 34, W: 35, X: 36, Y: 37, Z: 38,
  };
  function calcIsoCheckDigit(prefix10) {
    let sum = 0;
    for (let i = 0; i < 10; i++) {
      const ch = prefix10[i];
      const val = /[A-Z]/.test(ch) ? ISO_MAP[ch] : parseInt(ch, 10);
      sum += val * Math.pow(2, i);
    }
    const rem = sum % 11;
    return rem === 10 ? 0 : rem;
  }
  function generateIso6346(owner = 'MSKU') {
    const serial = String(Math.floor(100000 + Math.random() * 899999));
    const p10 = owner.toUpperCase().slice(0, 4) + serial;
    return p10 + calcIsoCheckDigit(p10);
  }
  function validateIso6346(raw) {
    const clean = (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 11 || !/^[A-Z]{4}\d{7}$/.test(clean)) return { valid: false, clean };
    const expected = calcIsoCheckDigit(clean.slice(0, 10));
    return { valid: parseInt(clean[10], 10) === expected, clean, expected };
  }

  /* ========================================================================
     OFFICIAL UNIQUE MEMBER ID (MRD-BYR-XXXX / MRD-SHP-XXXX) & LOOKUP HELPERS
     ======================================================================== */
  function formatMemberCode(u) {
    if (!u || !u.id) return '';
    if (u.member_code) return String(u.member_code);
    const pad = String(u.id).padStart(4, '0');
    if (u.role === 'admin') return `MRD-ADM-${pad}`;
    if (u.role === 'operator') return `MRD-OPR-${pad}`;
    return getUserCustomerType(u) === 'buyer' ? `MRD-BYR-${pad}` : `MRD-SHP-${pad}`;
  }

  function formatMemberIdLabel(u) {
    if (!u) return 'ID';
    if (u.role === 'admin') return 'ID Admin';
    if (u.role === 'operator') return 'ID Operator';
    return getUserCustomerType(u) === 'buyer' ? 'ID Buyer' : 'ID Shipper';
  }

  async function copyMemberCode(code) {
    const clean = String(code || '').trim();
    if (!clean) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(clean);
      } else {
        const ta = document.createElement('textarea');
        ta.value = clean;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      toast(`Kode ${clean} berhasil disalin ke papan klip!`, 'ok');
    } catch {
      toast(`Kode ID: ${clean}`, 'info');
    }
  }

  function copyMyMemberId() {
    if (!state.user) return;
    copyMemberCode(formatMemberCode(state.user));
  }

  function isReleaseDocReady(s) {
    if (!s || s.status === 'CANCELLED') return false;
    if (s.release_document_number) return true;
    if (s.escrow && Number(s.escrow.amount_usd || 0) > 0) {
      return ['HELD_IN_ESCROW', 'RELEASED'].includes(s.escrow.status);
    }
    return ['CONFIRMED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(s.status);
  }

  function calcEscrowBreakdown(escrowOrAmount) {
    if (escrowOrAmount && typeof escrowOrAmount === 'object') {
      const gross = Math.round(Number(escrowOrAmount.amount_usd || 0) * 100) / 100;
      const rate = Number(escrowOrAmount.platform_fee_rate || state.platformFeePercent || 2.0);
      const fee = escrowOrAmount.platform_fee_usd !== undefined && Number(escrowOrAmount.platform_fee_usd) > 0
        ? Number(escrowOrAmount.platform_fee_usd)
        : Math.round(gross * (rate / 100) * 100) / 100;
      const net = escrowOrAmount.net_payout_usd !== undefined && Number(escrowOrAmount.net_payout_usd) > 0
        ? Number(escrowOrAmount.net_payout_usd)
        : Math.max(0, Math.round((gross - fee) * 100) / 100);
      return { gross, rate, fee, net };
    }
    const gross = Math.max(0, Math.round(Number(escrowOrAmount || 0) * 100) / 100);
    const rate = Number(state.platformFeePercent || 2.0);
    const fee = Math.round(gross * (rate / 100) * 100) / 100;
    const net = Math.max(0, Math.round((gross - fee) * 100) / 100);
    return { gross, rate, fee, net };
  }

  function updateEscrowBreakdownHint(inputId, hintId) {
    const inp = document.getElementById(inputId);
    const hint = document.getElementById(hintId);
    if (!inp || !hint) return;
    const b = calcEscrowBreakdown(inp.value);
    if (b.gross <= 0) {
      hint.innerHTML = 'Tanpa kontrak Rekening Jaminan ($0 USD).';
      return;
    }
    hint.innerHTML = `Setor Buyer 100%: <strong>${fmtMoney(b.gross)}</strong> &middot; Komisi Meridian ${b.rate}%: <strong style="color:var(--warn);">-${fmtMoney(b.fee)}</strong> &middot; Cair Bersih Shipper (98%): <strong style="color:var(--ok);">${fmtMoney(b.net)}</strong>`;
  }

  const CARGO_CATEGORIES = [
    'Hasil Bumi, Rempah & Kopi',
    'Manufaktur, Mesin & Industri',
    'Elektronik & Suku Cadang',
    'Tekstil, Furnitur & Kerajinan',
    'Bahan Baku & Pangan',
    'Barang Impor & Kargo Umum',
  ];

  function inferCargoCategory(text) {
    const s = String(text || '').toLowerCase();
    if (/kopi|arabika|robusta|liberika|rempah|kakao|lada|cengkeh|teh|sawit|vanili|karet/.test(s)) {
      return 'Hasil Bumi, Rempah & Kopi';
    }
    if (/elektronik|chip|komponen|baterai|panel|sensor|komputer/.test(s)) {
      return 'Elektronik & Suku Cadang';
    }
    if (/furnitur|jati|rotan|tekstil|kain|garmen|kerajinan|kayu/.test(s)) {
      return 'Tekstil, Furnitur & Kerajinan';
    }
    if (/pangan|beras|gula|tepung|ikan|udang|beku|makanan/.test(s)) {
      return 'Bahan Baku & Pangan';
    }
    if (/mesin|industri|baja|otomotif|pabrik|traktor/.test(s)) {
      return 'Manufaktur, Mesin & Industri';
    }
    return 'Hasil Bumi, Rempah & Kopi';
  }

  function resolvePickupTransportMode(pkp) {
    if (!pkp) return 'SEA';
    const bType = pkp.branch_location?.type;
    const dType = pkp.destination_location?.type;
    if (bType === 'AIRPORT' || dType === 'AIRPORT') return 'AIR';
    if (bType === 'PORT' && dType === 'PORT') return 'SEA';
    if (pkp.preferred_mode === 'AIR' || pkp.preferred_mode === 'SEA') return pkp.preferred_mode;
    if (pkp.target_days && Number(pkp.target_days) <= 7) return 'AIR';
    return 'SEA';
  }

  function resolvePickupCargoSpecs(pkp) {
    if (!pkp) {
      const defCategory = inferCargoCategory(state.user?.company_name || '');
      return {
        itemName: '',
        category: defCategory,
        weightKg: 18000,
        quantity: 300,
        volumeCbm: 56.3,
        hasExplicitWeight: false,
        isLegacyNumericOnly: false,
      };
    }
    const rawSummary = String(pkp.commodity_summary || '').trim();
    const numericOnlyMatch = rawSummary.match(/^(\d+(?:[.,]\d+)?)\s*(kg|ton)?$/i);
    let itemName = rawSummary;
    let isLegacyNumericOnly = false;
    let legacyParsedKg = null;

    if (numericOnlyMatch) {
      isLegacyNumericOnly = true;
      itemName = '';
      const rawNum = parseFloat(numericOnlyMatch[1].replace(',', '.'));
      const unit = (numericOnlyMatch[2] || 'kg').toLowerCase();
      if (!isNaN(rawNum) && rawNum > 0) {
        legacyParsedKg = unit === 'ton' ? rawNum * 1000 : rawNum;
      }
    }

    const explicitWeight = Number(pkp.estimated_weight_kg || 0);
    const weightKg = explicitWeight > 0
      ? explicitWeight
      : (legacyParsedKg && legacyParsedKg > 0 ? legacyParsedKg : 18000);
    const explicitQty = Number(pkp.estimated_quantity || 0);
    const quantity = explicitQty > 0
      ? explicitQty
      : Math.max(1, Math.round(weightKg / 60));
    const category = (pkp.cargo_category && CARGO_CATEGORIES.includes(pkp.cargo_category))
      ? pkp.cargo_category
      : inferCargoCategory(`${itemName} ${pkp.shipper?.company_name || ''} ${pkp.shipper?.name || ''}`);
    const volumeCbm = Math.max(0.5, Math.round((weightKg / 320) * 10) / 10);

    return {
      itemName,
      category,
      weightKg,
      quantity,
      volumeCbm,
      hasExplicitWeight: explicitWeight > 0 || Boolean(legacyParsedKg),
      isLegacyNumericOnly,
    };
  }

  function formatPickupCargoLine(pkp) {
    if (!pkp) return 'Muatan Kargo';
    const specs = resolvePickupCargoSpecs(pkp);
    const label = specs.itemName || 'Muatan Kargo';
    const parts = [label];
    if (Number(pkp.estimated_weight_kg) > 0 || specs.isLegacyNumericOnly) {
      parts.push(`${Number(specs.weightKg).toLocaleString('id-ID')} kg`);
    }
    if (Number(pkp.estimated_quantity) > 0) {
      parts.push(`${Number(pkp.estimated_quantity).toLocaleString('id-ID')} Koli`);
    }
    return parts.join(' · ');
  }

  function renderMemberVerifiedCardHtml(member, expectedType = 'buyer') {
    if (!member || !member.id) {
      return '';
    }
    const code = formatMemberCode(member);
    const locParts = [member.city, member.country].filter(Boolean).join(', ');
    return `
      <div class="member-verified-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
          <span class="mono" style="font-weight:800;color:#6ee7b7;">&#10003; ID DITEMUKAN &middot; ${esc(code)}</span>
          ${member.is_verified ? '<span class="verified-badge">Terverifikasi Admin</span>' : '<span class="badge badge-neutral">Terdaftar</span>'}
        </div>
        <div style="font-weight:800;font-size:13.5px;color:#ffffff;">${esc(member.name)}</div>
        <div class="muted-sm" style="color:#cbd5e1;">
          ${esc(member.company_name || 'Akun Resmi Meridian')}${locParts ? ' &middot; ' + esc(locParts) : ''}
        </div>
      </div>`;
  }

  const memberLookupTimers = {};
  async function lookupMemberInput(prefix, expectedType = 'buyer', immediate = false) {
    const codeEl = document.getElementById(`${prefix}-code`);
    const idEl = document.getElementById(prefix);
    const previewEl = document.getElementById(`${prefix}-preview`);
    if (!codeEl || !previewEl) return;

    clearTimeout(memberLookupTimers[prefix]);
    const raw = codeEl.value.trim();

    if (!raw) {
      if (idEl) idEl.value = '';
      previewEl.innerHTML = renderMemberVerifiedCardHtml(null, expectedType);
      return;
    }

    const execute = async () => {
      const currentVal = codeEl.value.trim();
      if (!currentVal) return;
      previewEl.innerHTML = `<div class="member-hint-card">Memeriksa kode <strong class="mono">${esc(currentVal.toUpperCase())}</strong> di server Meridian...</div>`;
      try {
        const res = await api(`/api/v1/users/lookup-member?code=${encodeURIComponent(currentVal)}&type=${encodeURIComponent(expectedType)}`);
        const u = res.data;
        if (idEl) idEl.value = String(u.id);
        if (immediate && u.member_code) {
          codeEl.value = u.member_code;
        }
        previewEl.innerHTML = renderMemberVerifiedCardHtml(u, expectedType);
      } catch (err) {
        if (idEl) idEl.value = '';
        previewEl.innerHTML = `<div class="member-error-card">&#9888; ${esc(err.message || 'Kode ID tidak ditemukan.')}</div>`;
      }
    };

    if (immediate) {
      await execute();
    } else {
      if (idEl) idEl.value = '';
      if (raw.length < 4 && !/^\d+$/.test(raw)) {
        previewEl.innerHTML = renderMemberVerifiedCardHtml(null, expectedType);
        return;
      }
      memberLookupTimers[prefix] = setTimeout(execute, 280);
    }
  }

  function selectMemberQuickChip(prefix, code, expectedType = 'buyer') {
    const codeEl = document.getElementById(`${prefix}-code`);
    if (!codeEl) return;
    codeEl.value = code;
    lookupMemberInput(prefix, expectedType, true);
  }

  async function startChatByCode(e) {
    e.preventDefault();
    const inp = document.getElementById('chat-lookup-code');
    const code = (inp?.value || '').trim();
    if (!code) return;
    try {
      const res = await api(`/api/v1/users/lookup-member?code=${encodeURIComponent(code)}`);
      const peer = res.data;
      if (peer.id === state.user?.id) {
        toast('Itu adalah Kode ID akun Anda sendiri.', 'info');
        return;
      }
      if (!state.chatContacts.some(c => c.id === peer.id)) {
        state.chatContacts.unshift(peer);
      }
      if (inp) inp.value = '';
      await selectChatPeer(peer.id);
      toast(`Terhubung ke obrolan dengan ${peer.name} (${formatMemberCode(peer)}).`, 'ok');
    } catch (err) {
      toast(err.message, 'err');
    }
  }

  function openCreatePickupForPeer(peerId) {
    const peer = state.chatContacts.find(c => c.id === Number(peerId))
      || state.chatThreads.find(t => t.peer?.id === Number(peerId))?.peer
      || null;
    openCreatePickupModal(null, peer);
  }

  /* ========================================================================
     BOOTSTRAP & DATA LOADERS
     ======================================================================== */
  function resolveHomeWorkspaceForUser(user) {
    if (!user) return 'login';
    if (user.role === 'admin') return 'admin';
    if (user.role === 'operator') return 'operator';
    return getUserCustomerType(user) === 'buyer' ? 'buyer' : 'shipper';
  }

  async function loadBootstrap() {
    const res = await api('/api/v1/bootstrap');
    const d = res.data || {};
    state.user = d.user || null;
    state.locations = d.locations || [];
    state.carriers = d.carriers || [];
    state.customers = d.customers || [];
    state.operators = d.operators || [];
    state.stats = d.stats || {};
    state.delayThresholdHours = d.delay_threshold_hours || 12;
    state.platformFeePercent = Number(d.platform_fee_percent ?? 2.0);
    state.demoToolsEnabled = d.demo_tools_enabled !== false;
    state.unreadNotifications = d.unread_notifications || 0;
    state.unreadChats = d.unread_chats || 0;
    renderHomeSummary();
  }

  async function loadRoleShipments() {
    if (state.page === 'track' && !state.user) {
      state.shipments = [];
      state.shipmentMeta = { current_page: 1, last_page: 1, total: 0 };
      return;
    }
    const [sortBy, sortDir] = (state.sortOption || 'created_at:desc').split(':');
    const params = new URLSearchParams({
      per_page: String(state.shipmentPerPage || 15),
      page: String(state.shipmentPage || 1),
      sort_by: sortBy || 'created_at',
      sort_dir: sortDir || 'desc',
    });
    if (state.searchQuery.trim()) params.set('search', state.searchQuery.trim());
    if (state.filterStatus) params.set('status', state.filterStatus);
    if (state.filterCarrier) params.set('carrier_id', state.filterCarrier);
    if (state.filterOrigin) params.set('origin_location_id', state.filterOrigin);
    if (state.filterDest) params.set('destination_location_id', state.filterDest);
    if (state.filterDelayed !== '') params.set('is_delayed', state.filterDelayed);
    if (state.filterDateFrom) params.set('date_from', state.filterDateFrom);
    if (state.filterDateTo) params.set('date_to', state.filterDateTo);

    if (state.page === 'shipper' && state.user) params.set('customer_id', state.user.id);
    else if (state.page === 'buyer' && state.user) params.set('buyer_id', state.user.id);
    else if (state.page === 'operator' && state.operatorBranchOnly && state.user?.location_id) {
      params.set('branch_location_id', state.user.location_id);
    }

    const res = await api('/api/v1/shipments?' + params.toString());
    state.shipments = res.data?.data || res.data || [];
    state.shipmentMeta = {
      current_page: Number(res.data?.current_page || 1),
      last_page: Number(res.data?.last_page || 1),
      total: Number(res.data?.total ?? state.shipments.length),
    };
    if (state.selectedShipment) {
      const fresh = state.shipments.find(s => s.id === state.selectedShipment.id);
      state.selectedShipment = fresh || null;
    }
  }

  async function loadExportProducts() {
    const params = new URLSearchParams();
    if (state.coffeeIslandFilter && state.coffeeIslandFilter !== 'ALL') params.set('island', state.coffeeIslandFilter);
    if (state.coffeeSearch.trim()) params.set('search', state.coffeeSearch.trim());
    if (state.page === 'shipper' && state.user) params.set('shipper_id', state.user.id);
    const res = await api('/api/v1/export-products?' + params.toString());
    state.exportProducts = res.data || [];
  }

  async function loadPickupRequests() {
    if (!state.user) return;
    const params = new URLSearchParams();
    if (state.page === 'operator' && state.operatorBranchOnly && state.user.location_id) {
      params.set('branch_location_id', state.user.location_id);
    }
    const res = await api('/api/v1/pickup-requests?' + params.toString());
    state.pickupRequests = res.data || [];
  }

  async function loadChatData() {
    if (!state.user) return;
    const res = await api('/api/v1/chats/threads');
    state.chatThreads = res.data?.threads || [];
    state.chatContacts = res.data?.contacts || [];
    if (!state.activeChatPeerId && state.chatThreads.length > 0) {
      state.activeChatPeerId = state.chatThreads[0].peer.id;
    }
    if (state.activeChatPeerId) {
      const mRes = await api(`/api/v1/chats/messages?peer_id=${state.activeChatPeerId}`);
      state.chatMessages = mRes.data || [];
    } else {
      state.chatMessages = [];
    }
  }

  async function loadSupportTickets() {
    if (!state.user) return;
    const res = await api('/api/v1/support-tickets');
    state.supportTickets = res.data || [];
  }

  async function loadUtilityData() {
    if (!state.user) return;
    try {
      const nRes = await api('/api/v1/notifications');
      state.notifications = nRes.data?.items || [];
      state.unreadNotifications = nRes.data?.unread_count ?? 0;
    } catch {}
    if (['customer', 'admin'].includes(state.user.role)) {
      try {
        const wRes = await api('/api/v1/wallet');
        state.wallet = wRes.data || { balance_usd: 0, mutations: [] };
      } catch {}
    }
  }

  async function loadAdminExtras() {
    if (!state.user || state.user.role !== 'admin') return;
    try {
      const [ov, us, ca, au, tk, pr, wa] = await Promise.all([
        api('/api/v1/admin/overview'),
        api('/api/v1/admin/users'),
        api('/api/v1/admin/carriers'),
        api('/api/v1/audit-logs'),
        api('/api/v1/support-tickets'),
        api('/api/v1/export-products?include_inactive=1'),
        api('/api/v1/admin/wa/status').catch(() => ({ data: { gateway: null, recent_otps: [] } })),
      ]);
      state.adminOverview = ov.data;
      state.adminUsers = us.data || [];
      state.adminCarriers = ca.data || [];
      state.auditLogs = au.data || [];
      state.supportTickets = tk.data || [];
      state.exportProducts = pr.data || [];
      state.adminWaStatus = wa?.data?.gateway || null;
      state.adminWaOtps = wa?.data?.recent_otps || [];
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  async function refreshCurrentWorkspace() {
    await loadBootstrap();
    await loadUtilityData();
    if (state.page === 'admin') {
      await Promise.all([loadRoleShipments(), loadAdminExtras()]);
    } else if (state.page === 'operator') {
      await Promise.all([loadRoleShipments(), loadPickupRequests(), loadChatData()]);
    } else if (state.page === 'shipper') {
      await Promise.all([loadRoleShipments(), loadPickupRequests(), loadExportProducts(), loadChatData()]);
    } else if (state.page === 'buyer') {
      await Promise.all([loadRoleShipments(), loadExportProducts(), loadChatData()]);
    }
    renderWorkspace();
    window.MeridianGlobe.syncWorkspaceData(state.locations, state.shipments, state.selectedShipment);
  }

  /* ========================================================================
     SPA ROUTING & PAGE VISIBILITY
     ======================================================================== */
  async function navigate(page, urlPath = null, opts = {}) {
    if (['admin', 'operator', 'shipper', 'buyer'].includes(page)) {
      if (!state.user) {
        toast('Silakan masuk terlebih dahulu untuk mengakses ruang kerja.', 'info');
        return navigate('login', '/login');
      }
      if (page === 'admin' && state.user.role !== 'admin') {
        const own = resolveHomeWorkspaceForUser(state.user);
        toast('Halaman Administrator khusus akun Admin.', 'err');
        return navigate(own, '/' + own);
      }
      if (page === 'operator' && !['operator', 'admin'].includes(state.user.role)) {
        const own = resolveHomeWorkspaceForUser(state.user);
        toast('Halaman Operator khusus petugas cabang.', 'err');
        return navigate(own, '/' + own);
      }
      if (page === 'shipper' && state.user.role === 'customer' && getUserCustomerType(state.user) === 'buyer') {
        toast('Akun Anda terdaftar sebagai Pembeli (Buyer). Dialihkan ke Portal Pembeli.', 'info');
        return navigate('buyer', '/buyer');
      }
      if (page === 'buyer' && state.user.role === 'customer' && getUserCustomerType(state.user) === 'shipper') {
        toast('Akun Anda terdaftar sebagai Pengirim (Shipper). Dialihkan ke Portal Pengirim.', 'info');
        return navigate('shipper', '/shipper');
      }
    }

    if (state.page !== page && page !== 'track') {
      state.selectedShipment = null;
    }
    state.page = page;
    if (page !== 'admin') clearAdminWaPolling();
    closeUtilityDrawer();
    if (urlPath && window.location.pathname !== urlPath) {
      window.history.pushState({ page }, '', urlPath);
    }

    const isWorkspace = ['admin', 'operator', 'shipper', 'buyer', 'track'].includes(page);
    const isAuthPage = ['login', 'register', 'forgot-password', 'reset-password'].includes(page);
    const isAdminV2 = page === 'admin';
    document.body.classList.toggle('admin-glass-v2-active', isAdminV2);
    document.body.classList.toggle('admin-v14-dark', isAdminV2 && adminV14Dark);
    document.getElementById('cosmic-starfield')?.classList.toggle('hidden', isAdminV2);
    document.getElementById('page-home')?.classList.toggle('hidden', page !== 'home');
    document.getElementById('page-auth')?.classList.toggle('hidden', !isAuthPage);
    document.getElementById('page-workspace')?.classList.toggle('hidden', !isWorkspace);

    if (page === 'home') {
      renderHomeSummary();
      setTimeout(() => {
        window.MeridianGlobe.initHeroGlobe('hero-globe-map', state.locations);
      }, 50);
    } else if (isAuthPage) {
      if (page === 'forgot-password') switchAuthTab('forgot', opts);
      else if (page === 'reset-password') switchAuthTab('reset', opts);
      else switchAuthTab(page === 'register' ? 'register' : 'login', opts);
      if (window.MeridianGlobe?.initStarfield) {
        window.MeridianGlobe.initStarfield('cosmic-starfield');
      }
    } else if (isWorkspace) {
      if (page === 'track' && opts.trackingNumber) {
        await performPublicTrackLookup(opts.trackingNumber);
      } else {
        await refreshCurrentWorkspace();
      }
    }
  }

  function openUserDashboard() {
    if (!state.user) return navigate('login', '/login');
    const target = resolveHomeWorkspaceForUser(state.user);
    navigate(target, '/' + target);
  }

  /* ========================================================================
     PAGE 1: PUBLIC HOME RENDERING
     ======================================================================== */
  function renderHomeSummary() {
    const elPorts = document.getElementById('home-stat-ports');
    const elCarriers = document.getElementById('home-stat-carriers');
    const elCoffee = document.getElementById('home-stat-coffee');
    const elShip = document.getElementById('home-stat-shipments');
    if (elPorts) elPorts.textContent = String(state.locations.length).padStart(2, '0');
    if (elCarriers) elCarriers.textContent = String(state.carriers.length).padStart(2, '0');
    if (elCoffee) elCoffee.textContent = String(state.stats.coffee_products ?? 9).padStart(2, '0');
    if (elShip) elShip.textContent = String(state.stats.total_shipments ?? 0);

    document.getElementById('nav-btn-signin')?.classList.toggle('hidden', !!state.user);
    document.getElementById('nav-btn-console')?.classList.toggle('hidden', !state.user);

    const tbody = document.getElementById('home-ports-tbody');
    if (tbody) {
      tbody.innerHTML = state.locations.map(l => {
        const isAir = l.type === 'AIRPORT';
        return `
          <tr>
            <td><span class="tag-mono">${esc(l.code)}</span></td>
            <td class="ch-td-name">${esc(l.name)}</td>
            <td class="ch-td-body">${esc(l.island || l.country)}</td>
            <td><span class="tag-mono ${isAir ? 'tag-mode-air' : 'tag-mode-sea'}">${isAir ? 'Bandara Pesawat' : 'Pelabuhan Kapal'}</span></td>
            <td class="ch-td-body">${esc(l.country)}</td>
            <td class="ch-td-coord">${Number(l.latitude).toFixed(4)}, ${Number(l.longitude).toFixed(4)}</td>
          </tr>`;
      }).join('');
    }
  }

  async function handlePublicTrackSubmit(e) {
    e.preventDefault();
    const val = (document.getElementById('home-track-input')?.value || '').trim();
    if (!val) return toast('Masukkan nomor resi atau nomor kontainer terlebih dahulu.', 'err');
    await navigate('track', `/track/${encodeURIComponent(val)}`, { trackingNumber: val });
  }

  async function performPublicTrackLookup(trackingNumber) {
    try {
      const res = await api(`/api/v1/public/track/${encodeURIComponent(trackingNumber)}`);
      state.selectedShipment = res.data;
      state.shipments = [res.data];
      renderWorkspace();
      setTimeout(() => {
        window.MeridianGlobe.syncWorkspaceData(state.locations, state.shipments, state.selectedShipment);
        window.MeridianGlobe.focusShipment(state.selectedShipment);
      }, 80);
    } catch (e) {
      state.selectedShipment = null;
      state.shipments = [];
      renderWorkspace();
      toast(e.message || 'Nomor resi tidak ditemukan.', 'err');
    }
  }

  /* ========================================================================
     PAGE 2: AUTHENTICATION (PURE ENTERPRISE LOGIN & REGISTER)
     ======================================================================== */
  let regOtpState = null;
  let regOtpCooldownTimer = null;
  let regLocAutoAttempted = false;
  let adminWaPollTimer = null;

  function clearAdminWaPolling() {
    if (adminWaPollTimer) {
      clearInterval(adminWaPollTimer);
      adminWaPollTimer = null;
    }
  }

  function syncAdminWaPolling() {
    clearAdminWaPolling();
    if (state.page !== 'admin' || state.adminTab !== 'wa-gateway') return;
    const st = state.adminWaStatus?.status;
    if (st === 'qr' || st === 'connecting') {
      adminWaPollTimer = setInterval(async () => {
        if (state.page !== 'admin' || state.adminTab !== 'wa-gateway') {
          clearAdminWaPolling();
          return;
        }
        await loadAdminWaStatus({ silent: true });
      }, 3000);
    }
  }

  function switchAuthTab(tab, opts = {}) {
    const mode = ['login', 'register', 'register-otp', 'forgot', 'reset'].includes(tab) ? tab : 'login';
    const isLogin = mode === 'login';
    const isReg = mode === 'register';
    const isRegOtp = mode === 'register-otp';
    const isForgot = mode === 'forgot';
    const isReset = mode === 'reset';

    // Mode daftar: kartu menyesuaikan tinggi layar & formulir bergulir di dalam panel kiri
    document.getElementById('page-auth')?.classList.toggle('is-register-mode', isReg || isRegOtp);
    document.querySelector('#page-auth .auth-glass-shell')?.classList.toggle('is-register', isReg || isRegOtp);

    document.getElementById('auth-main-tabs')?.classList.toggle('hidden', isForgot || isReset || isRegOtp);
    document.getElementById('tab-auth-login')?.classList.toggle('active', isLogin);
    document.getElementById('tab-auth-register')?.classList.toggle('active', isReg || isRegOtp);
    document.getElementById('form-login')?.classList.toggle('hidden', !isLogin);
    document.getElementById('form-register')?.classList.toggle('hidden', !isReg);
    document.getElementById('form-register-otp')?.classList.toggle('hidden', !isRegOtp);
    document.getElementById('form-forgot-password')?.classList.toggle('hidden', !isForgot);
    document.getElementById('form-reset-password')?.classList.toggle('hidden', !isReset);
    document.getElementById('auth-error-box')?.classList.add('hidden');
    if (!opts.keepNotice) {
      document.getElementById('auth-success-box')?.classList.add('hidden');
    }
    if (!isForgot) {
      document.getElementById('forgot-dev-preview')?.classList.add('hidden');
    }

    const titleEl = document.getElementById('auth-page-title');
    const subEl = document.getElementById('auth-page-sub');
    const titles = {
      login: 'Masuk ke Meridian',
      register: 'Daftar Akun Meridian',
      'register-otp': 'Verifikasi Pendaftaran',
      forgot: 'Lupa Kata Sandi',
      reset: 'Atur Ulang Kata Sandi',
    };
    const subs = {
      login: 'Masukkan email dan kata sandi akun Anda untuk membuka ruang kerja sesuai peran.',
      register: 'Pilih peran dan lengkapi data akun Anda.',
      'register-otp': 'Masukkan kode OTP 6 digit untuk mengaktifkan akun Meridian Anda.',
      forgot: 'Masukkan alamat email akun terdaftar untuk menerima tautan & token pemulihan kata sandi.',
      reset: 'Masukkan email, token pemulihan, dan kata sandi baru akun Meridian Anda.',
    };
    if (titleEl) titleEl.textContent = titles[mode];
    if (subEl) subEl.textContent = subs[mode];

    if (isForgot) {
      const loginEmail = (document.getElementById('login-email')?.value || '').trim();
      const forgotInp = document.getElementById('forgot-email');
      if (forgotInp && !forgotInp.value.trim() && loginEmail) {
        forgotInp.value = loginEmail;
      }
    }

    if (isReset) {
      const params = new URLSearchParams(window.location.search);
      const emailVal = (opts.email ?? params.get('email') ?? document.getElementById('forgot-email')?.value ?? '').trim();
      const tokenVal = (opts.token ?? params.get('token') ?? '').trim();
      const resetEmailInp = document.getElementById('reset-email');
      const resetTokenInp = document.getElementById('reset-token');
      if (resetEmailInp && emailVal) resetEmailInp.value = emailVal;
      if (resetTokenInp && tokenVal) resetTokenInp.value = tokenVal;
    }

    const countryInp = document.getElementById('reg-country');
    if (countryInp && !countryInp.dataset.boundInput) {
      countryInp.dataset.boundInput = '1';
      countryInp.addEventListener('input', () => {
        countryInp.dataset.autofilled = '0';
        syncPhoneVerificationHint();
      });
    }

    if (isReg) {
      syncPhoneVerificationHint();
      if (!regLocAutoAttempted) {
        regLocAutoAttempted = true;
        detectRegistrationLocation({ silent: true });
      }
    }

    // Pastikan kolom sandi kembali tertutup saat berpindah tab
    ['login-password', 'reg-password', 'reg-password-confirmation', 'reset-password', 'reset-password-confirmation'].forEach(id => {
      const inp = document.getElementById(id);
      if (inp && inp.type !== 'password') {
        const btn = inp.parentElement?.querySelector('.btn-password-toggle');
        togglePasswordVisibility(id, btn);
      }
    });
  }

  function selectRegisterRole(type) {
    if (type !== 'shipper' && type !== 'buyer') return;
    const isShipper = type === 'shipper';
    const hiddenInp = document.getElementById('reg-customer-type');
    if (hiddenInp) hiddenInp.value = type;

    const grid = document.querySelector('#reg-role-field .role-choice-grid');
    grid?.classList.remove('needs-choice');
    document.getElementById('auth-error-box')?.classList.add('hidden');

    const cardShipper = document.getElementById('role-card-shipper');
    const cardBuyer = document.getElementById('role-card-buyer');
    const chkShipper = document.getElementById('role-check-shipper');
    const chkBuyer = document.getElementById('role-check-buyer');

    cardShipper?.classList.toggle('selected-shipper', isShipper);
    cardShipper?.setAttribute('aria-checked', isShipper ? 'true' : 'false');
    if (chkShipper) chkShipper.textContent = isShipper ? '✓ Dipilih' : 'Pilih';

    cardBuyer?.classList.toggle('selected-buyer', !isShipper);
    cardBuyer?.setAttribute('aria-checked', !isShipper ? 'true' : 'false');
    if (chkBuyer) chkBuyer.textContent = !isShipper ? '✓ Dipilih' : 'Pilih';

    const hintEl = document.getElementById('reg-role-hint');
    if (hintEl) {
      hintEl.className = 'role-choice-hint hidden';
      hintEl.textContent = '';
    }

    const lblComp = document.getElementById('lbl-reg-company');
    const inpComp = document.getElementById('reg-company');
    const inpCity = document.getElementById('reg-city');
    const inpCountry = document.getElementById('reg-country');
    const lblId = document.getElementById('lbl-reg-identity');
    const inpId = document.getElementById('reg-identity');
    const btn = document.getElementById('btn-register-submit');

    if (lblComp) lblComp.textContent = isShipper ? 'Nama Perusahaan / Produsen' : 'Nama Perusahaan / Importir';
    if (inpComp) inpComp.placeholder = isShipper ? 'PT / CV / Koperasi' : 'PT / LLC / Global Importers';
    if (inpCity) inpCity.placeholder = isShipper ? 'Cth: Jakarta / Surabaya / Medan' : 'Cth: Los Angeles / Rotterdam';
    if (inpCountry) {
      const detectedSrc = document.getElementById('reg-location-source')?.value || '';
      const auto = inpCountry.dataset.autofilled === '1' || !inpCountry.value.trim();
      if (isShipper && auto && !inpCountry.value.trim()) {
        inpCountry.value = 'Indonesia';
        inpCountry.dataset.autofilled = '1';
      } else if (!isShipper && !detectedSrc && inpCountry.dataset.autofilled === '1' && inpCountry.value === 'Indonesia') {
        inpCountry.value = '';
      }
      inpCountry.placeholder = isShipper ? 'Indonesia' : 'Cth: Amerika Serikat / Belanda';
    }
    if (lblId) lblId.textContent = isShipper ? 'NIB / NPWP (Opsional)' : 'Tax ID / EIN (Opsional)';
    if (inpId) inpId.placeholder = isShipper ? 'NIB / NPWP / Izin Ekspor' : 'EIN / KVK / Tax ID';

    if (btn) {
      btn.textContent = isShipper ? 'Daftar Sebagai Pengirim (Shipper)' : 'Daftar Sebagai Pembeli (Buyer)';
      btn.classList.remove('btn-ok');
    }
    syncPhoneVerificationHint();
  }

  function showAuthError(msg, errors = null) {
    const box = document.getElementById('auth-error-box');
    if (!box) return;

    const translateAuthText = (txt) => {
      if (!txt) return '';
      const str = String(txt);
      if (str.includes('has already been taken')) return 'Email ini sudah terdaftar. Silakan gunakan email lain atau masuk ke akun Anda.';
      if (str.includes('confirmation does not match')) return 'Konfirmasi kata sandi tidak cocok.';
      if (str.includes('must be at least 6 characters')) return 'Kata sandi minimal 6 karakter.';
      if (str.includes('Invalid email or password')) return 'Email atau kata sandi tidak sesuai.';
      return str;
    };

    let innerHtml = '';
    if (errors && typeof errors === 'object') {
      const messages = [];
      Object.keys(errors).forEach(k => {
        const item = errors[k];
        if (Array.isArray(item)) {
          item.forEach(m => messages.push(translateAuthText(m)));
        } else if (typeof item === 'string') {
          messages.push(translateAuthText(item));
        }
      });
      if (messages.length > 0) {
        innerHtml = `<div style="font-weight:700;margin-bottom:6px;">Pendaftaran belum dapat diproses:</div><ul style="margin:0;padding-left:18px;line-height:1.5;">${messages.map(m => `<li>${esc(m)}</li>`).join('')}</ul>`;
      }
    }

    if (!innerHtml) {
      innerHtml = `<div>${esc(translateAuthText(msg))}</div>`;
    }

    box.innerHTML = innerHtml;
    box.classList.remove('hidden');
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    if (btn) {
      btn.classList.toggle('is-visible', isPassword);
      btn.setAttribute('aria-pressed', isPassword ? 'true' : 'false');
      const openIcon = btn.querySelector('.eye-open');
      const closedIcon = btn.querySelector('.eye-closed');
      if (openIcon && closedIcon) {
        if (isPassword) {
          openIcon.classList.add('hidden');
          closedIcon.classList.remove('hidden');
          btn.setAttribute('aria-label', 'Sembunyikan kata sandi');
          btn.setAttribute('title', 'Sembunyikan kata sandi');
        } else {
          openIcon.classList.remove('hidden');
          closedIcon.classList.add('hidden');
          btn.setAttribute('aria-label', 'Lihat kata sandi');
          btn.setAttribute('title', 'Lihat kata sandi');
        }
      }
    }
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    const email = (document.getElementById('login-email')?.value || '').trim();
    const password = document.getElementById('login-password')?.value || '';
    const btn = document.getElementById('btn-login-submit');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/v1/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (res.data?.token) setAuthToken(res.data.token);
      state.user = res.data.user;
      toast(`Selamat datang, ${state.user.name}`, 'ok');
      const target = resolveHomeWorkspaceForUser(state.user);
      await navigate(target, '/' + target);
    } catch (err) {
      showAuthError(err.message || 'Email atau kata sandi salah.');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function inferIsIndonesianPhone(rawPhone, rawCountry) {
    const raw = String(rawPhone || '').trim();
    const country = String(rawCountry || '').trim().toLowerCase();
    const digits = raw.replace(/\D+/g, '');
    if (!raw) {
      return !country || country.includes('indonesia') || country === 'id';
    }
    if (raw.startsWith('+')) {
      return digits.startsWith('62');
    }
    if (digits.startsWith('00')) {
      return digits.slice(2).startsWith('62');
    }
    if (digits.startsWith('62') && digits.length >= 10) {
      return true;
    }
    if (digits.startsWith('08')) {
      return true;
    }
    if (digits.startsWith('0')) {
      return !country || country.includes('indonesia') || country === 'id';
    }
    return !country || country.includes('indonesia') || country === 'id';
  }

  function syncPhoneVerificationHint() {
    const pill = document.getElementById('reg-phone-mode-hint');
    if (!pill) return;
    const phone = document.getElementById('reg-phone')?.value || '';
    const country = document.getElementById('reg-country')?.value || '';
    const isId = inferIsIndonesianPhone(phone, country);
    pill.textContent = isId ? 'OTP WA & Gmail' : 'No. luar negeri: Gmail saja';
    pill.classList.toggle('is-foreign', !isId);
  }

  function applyDetectedLocation(locData, sourceCode = 'browser_gps') {
    const cityInp = document.getElementById('reg-city');
    const countryInp = document.getElementById('reg-country');
    const latInp = document.getElementById('reg-lat');
    const lngInp = document.getElementById('reg-lng');
    const srcInp = document.getElementById('reg-location-source');
    const statusEl = document.getElementById('reg-loc-status');

    if (cityInp && locData?.city && (cityInp.dataset.autofilled !== '0' || !cityInp.value.trim())) {
      cityInp.value = locData.city;
      cityInp.dataset.autofilled = '1';
    }
    if (countryInp && locData?.country && (countryInp.dataset.autofilled !== '0' || !countryInp.value.trim())) {
      countryInp.value = locData.country;
      countryInp.dataset.autofilled = '1';
    }
    if (latInp && locData?.latitude != null) latInp.value = String(locData.latitude);
    if (lngInp && locData?.longitude != null) lngInp.value = String(locData.longitude);
    if (srcInp) srcInp.value = sourceCode;

    if (statusEl && (locData?.city || locData?.country)) {
      const place = [locData.city, locData.country].filter(Boolean).join(', ');
      statusEl.textContent = `Lokasi terdeteksi: ${place}`;
      statusEl.className = 'auth-loc-status';
    }
    syncPhoneVerificationHint();
  }

  async function detectRegistrationLocation(opts = {}) {
    const silent = Boolean(opts.silent);
    const btn = document.getElementById('btn-detect-reg-location');
    const statusEl = document.getElementById('reg-loc-status');
    const oldLabel = btn ? btn.textContent : 'Deteksi Lokasi';
    if (btn && !silent) {
      btn.disabled = true;
      btn.textContent = 'Mendeteksi...';
    }

    const tryIpDetect = async () => {
      try {
        const res = await api('/api/v1/location/detect');
        if (res.data?.found && (res.data.city || res.data.country)) {
          applyDetectedLocation(res.data, 'ip_lookup');
          return true;
        }
      } catch {}
      return false;
    };

    const runBrowserGps = () => new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            const res = await api(`/api/v1/location/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
            if (res.data?.found) {
              applyDetectedLocation(res.data, 'browser_gps');
              if (!silent) toast('Lokasi Anda berhasil dideteksi otomatis.', 'ok');
              resolve(true);
              return;
            }
          } catch {}
          resolve(false);
        },
        () => resolve(false),
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
      );
    });

    try {
      if (!silent) {
        const gpsOk = await runBrowserGps();
        if (!gpsOk) {
          const ipOk = await tryIpDetect();
          if (!ipOk && statusEl) {
            statusEl.textContent = 'Izin lokasi tidak aktif. Silakan isi Kota & Negara secara manual.';
            statusEl.className = 'auth-loc-status is-muted';
          }
        }
      } else {
        const ipOk = await tryIpDetect();
        if (!ipOk && navigator.geolocation) {
          await runBrowserGps();
        }
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = oldLabel || 'Deteksi Lokasi';
      }
    }
  }

  function startOtpCooldownTimer(seconds) {
    if (regOtpCooldownTimer) {
      clearInterval(regOtpCooldownTimer);
      regOtpCooldownTimer = null;
    }
    const btn = document.getElementById('btn-resend-reg-otp');
    if (!btn) return;
    let rem = Math.max(0, Number(seconds || 0));
    const paint = () => {
      if (rem > 0) {
        btn.disabled = true;
        btn.textContent = `Kirim Ulang (${rem}d)`;
      } else {
        btn.disabled = false;
        btn.textContent = 'Kirim Ulang OTP';
      }
    };
    paint();
    if (rem > 0) {
      regOtpCooldownTimer = setInterval(() => {
        rem -= 1;
        paint();
        if (rem <= 0) {
          clearInterval(regOtpCooldownTimer);
          regOtpCooldownTimer = null;
        }
      }, 1000);
    }
  }

  function renderOtpVerificationStep(data) {
    const isDual = data.channel_mode === 'dual';
    const banner = document.getElementById('otp-mode-banner');
    const grid = document.getElementById('otp-inputs-grid');
    const waGroup = document.getElementById('otp-wa-group');
    const waInp = document.getElementById('otp-wa-code');
    const emailInp = document.getElementById('otp-email-code');
    const emailTarget = document.getElementById('otp-email-target');
    const waTarget = document.getElementById('otp-wa-target');
    const devBox = document.getElementById('otp-dev-preview');

    if (banner) {
      banner.innerHTML = isDual
        ? `Verifikasi Ganda aktif untuk nomor Indonesia: masukkan <strong>OTP Gmail</strong> (${esc(data.email_masked)}) dan <strong>OTP WhatsApp</strong> (${esc(data.phone_masked)}).`
        : `Nomor luar negeri terdeteksi: akun diverifikasi cukup melalui <strong>OTP Gmail</strong> (${esc(data.email_masked)}) tanpa wajib WhatsApp.`;
    }
    grid?.classList.toggle('is-single', !isDual);
    waGroup?.classList.toggle('hidden', !isDual);
    if (waInp) {
      waInp.required = isDual;
      waInp.value = '';
    }
    if (emailInp) emailInp.value = '';
    if (emailTarget) emailTarget.textContent = `Dikirim ke ${data.email_masked || ''}`;
    if (waTarget) waTarget.textContent = isDual ? `Dikirim ke ${data.phone_masked || ''}` : '';

    if (devBox) {
      const devLines = [];
      if (data.dev_email_otp) devLines.push(`OTP Gmail: <strong class="mono-token">${esc(data.dev_email_otp)}</strong>`);
      if (data.dev_wa_otp) devLines.push(`OTP WhatsApp: <strong class="mono-token">${esc(data.dev_wa_otp)}</strong>`);
      if (devLines.length > 0) {
        devBox.innerHTML = `<strong>Mode Simulasi Lokal:</strong> ${devLines.join(' &middot; ')}`;
        devBox.classList.remove('hidden');
      } else {
        devBox.classList.add('hidden');
      }
    }

    switchAuthTab('register-otp', { keepNotice: true });
    startOtpCooldownTimer(data.cooldown_seconds || 60);
    setTimeout(() => document.getElementById('otp-email-code')?.focus(), 40);
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    const customerType = (document.getElementById('reg-customer-type')?.value || '').trim();
    if (customerType !== 'shipper' && customerType !== 'buyer') {
      const grid = document.querySelector('#reg-role-field .role-choice-grid');
      grid?.classList.add('needs-choice');
      const hintEl = document.getElementById('reg-role-hint');
      if (hintEl) {
        hintEl.className = 'role-choice-hint is-error';
        hintEl.textContent = 'Wajib pilih salah satu: Pengirim (Shipper) atau Pembeli (Buyer) sebelum mendaftar.';
      }
      showAuthError('Silakan pilih terlebih dahulu apakah Anda mendaftar sebagai Pengirim (Shipper) atau Pembeli (Buyer).');
      document.getElementById('reg-role-field')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const termsChecked = Boolean(document.getElementById('reg-terms-accepted')?.checked);
    if (!termsChecked) {
      showAuthError('Anda wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi Meridian terlebih dahulu.');
      document.getElementById('reg-terms-accepted')?.focus();
      return;
    }

    const pwd = (document.getElementById('reg-password')?.value || '');
    const pwdConfirm = (document.getElementById('reg-password-confirmation')?.value || '');

    if (!pwd) {
      showAuthError('Kata sandi wajib diisi.');
      document.getElementById('reg-password')?.focus();
      return;
    }
    if (pwd.length < 6) {
      showAuthError('Kata sandi minimal 6 karakter.');
      document.getElementById('reg-password')?.focus();
      return;
    }
    if (pwd !== pwdConfirm) {
      showAuthError('Konfirmasi kata sandi tidak cocok. Pastikan kolom Kata Sandi dan Konfirmasi Kata Sandi sama persis.');
      document.getElementById('reg-password-confirmation')?.focus();
      return;
    }

    const rawCountry = (document.getElementById('reg-country')?.value || '').trim();
    const rawLat = document.getElementById('reg-lat')?.value;
    const rawLng = document.getElementById('reg-lng')?.value;
    const payload = {
      customer_type: customerType,
      name: (document.getElementById('reg-name')?.value || '').trim(),
      company_name: (document.getElementById('reg-company')?.value || '').trim(),
      email: (document.getElementById('reg-email')?.value || '').trim(),
      phone: (document.getElementById('reg-phone')?.value || '').trim(),
      city: (document.getElementById('reg-city')?.value || '').trim(),
      country: rawCountry || (customerType === 'shipper' ? 'Indonesia' : ''),
      latitude: rawLat ? Number(rawLat) : null,
      longitude: rawLng ? Number(rawLng) : null,
      location_source: document.getElementById('reg-location-source')?.value || (rawLat ? 'browser_gps' : 'manual'),
      identity_number: (document.getElementById('reg-identity')?.value || '').trim(),
      password: pwd,
      password_confirmation: pwdConfirm,
      terms_accepted: termsChecked,
    };
    const btn = document.getElementById('btn-register-submit');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/v1/register/initiate', { method: 'POST', body: JSON.stringify(payload) });
      regOtpState = res.data;
      showAuthSuccess(res.message || 'Kode OTP verifikasi telah dikirim.');
      toast(res.message || 'Kode OTP verifikasi dikirim.', 'ok');
      renderOtpVerificationStep(res.data);
    } catch (err) {
      showAuthError(err.message || 'Pendaftaran gagal.', err.errors);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleVerifyRegisterOtpSubmit(e) {
    e.preventDefault();
    if (!regOtpState?.verification_token) {
      showAuthError('Sesi verifikasi sudah berakhir. Silakan ulangi pendaftaran.');
      switchAuthTab('register');
      return;
    }
    const emailOtp = (document.getElementById('otp-email-code')?.value || '').replace(/\D+/g, '');
    const waOtp = (document.getElementById('otp-wa-code')?.value || '').replace(/\D+/g, '');
    if (emailOtp.length !== 6) {
      showAuthError('Masukkan 6 digit kode OTP Gmail.');
      document.getElementById('otp-email-code')?.focus();
      return;
    }
    if (regOtpState.channel_mode === 'dual' && waOtp.length !== 6) {
      showAuthError('Masukkan 6 digit kode OTP WhatsApp.');
      document.getElementById('otp-wa-code')?.focus();
      return;
    }

    const btn = document.getElementById('btn-verify-otp-submit');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/v1/register/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          verification_token: regOtpState.verification_token,
          email_otp: emailOtp,
          wa_otp: regOtpState.channel_mode === 'dual' ? waOtp : null,
        }),
      });
      if (regOtpCooldownTimer) {
        clearInterval(regOtpCooldownTimer);
        regOtpCooldownTimer = null;
      }
      regOtpState = null;
      if (res.data?.token) setAuthToken(res.data.token);
      state.user = res.data.user;
      const target = resolveHomeWorkspaceForUser(state.user);
      const roleLabel = target === 'buyer' ? 'Pembeli (Buyer)' : 'Pengirim (Shipper)';
      toast(`Verifikasi selesai! Selamat datang di Portal ${roleLabel}.`, 'ok');
      await navigate(target, '/' + target);
    } catch (err) {
      showAuthError(err.message || 'Kode OTP tidak valid.', err.errors);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function resendRegistrationOtp() {
    if (!regOtpState?.verification_token) {
      switchAuthTab('register');
      return;
    }
    const btn = document.getElementById('btn-resend-reg-otp');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/v1/register/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ verification_token: regOtpState.verification_token }),
      });
      regOtpState = { ...regOtpState, ...res.data };
      showAuthSuccess(res.message || 'Kode OTP baru telah dikirim ulang.');
      toast('Kode OTP baru telah dikirim.', 'ok');
      renderOtpVerificationStep(regOtpState);
    } catch (err) {
      showAuthError(err.message || 'Gagal mengirim ulang OTP.', err.errors);
      if (err.errors?.retry_after) {
        startOtpCooldownTimer(Number(err.errors.retry_after));
      } else if (btn) {
        btn.disabled = false;
      }
    }
  }

  function cancelRegistrationOtp() {
    if (regOtpCooldownTimer) {
      clearInterval(regOtpCooldownTimer);
      regOtpCooldownTimer = null;
    }
    switchAuthTab('register');
  }

  function showAuthSuccess(msg) {
    document.getElementById('auth-error-box')?.classList.add('hidden');
    const box = document.getElementById('auth-success-box');
    if (!box) return;
    box.innerHTML = `<div>${esc(msg)}</div>`;
    box.classList.remove('hidden');
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function handleForgotPasswordSubmit(e) {
    e.preventDefault();
    const email = (document.getElementById('forgot-email')?.value || '').trim();
    const btn = document.getElementById('btn-forgot-submit');
    const devBox = document.getElementById('forgot-dev-preview');
    devBox?.classList.add('hidden');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/v1/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      showAuthSuccess(res.message || 'Instruksi pemulihan kata sandi telah dikirim ke email Anda.');
      toast('Permintaan atur ulang sandi diproses.', 'ok');

      if (devBox && res.data?.dev_token && res.data?.dev_reset_url) {
        devBox.innerHTML = `
          <div><strong>Mode Pengembang Lokal (MAIL_MAILER=log):</strong> Email dikirim ke log server. Anda dapat langsung membuka formulir atur ulang sandi dari sini:</div>
          <code class="mono-token">${esc(res.data.dev_token)}</code>
          <button type="button" id="btn-open-local-reset" class="btn btn-glass btn-sm" style="margin-top:8px;">
            Buka Form Atur Ulang Sandi &rarr;
          </button>
        `;
        devBox.classList.remove('hidden');
        document.getElementById('btn-open-local-reset')?.addEventListener('click', () => {
          navigate('reset-password', '/reset-password', { email, token: res.data.dev_token });
        });
      }
    } catch (err) {
      showAuthError(err.message || 'Gagal mengirim tautan pemulihan kata sandi.', err.errors);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleResetPasswordSubmit(e) {
    e.preventDefault();
    const email = (document.getElementById('reset-email')?.value || '').trim();
    const token = (document.getElementById('reset-token')?.value || '').trim();
    const password = document.getElementById('reset-password')?.value || '';
    const passwordConfirmation = document.getElementById('reset-password-confirmation')?.value || '';

    if (!token) {
      showAuthError('Token pemulihan wajib diisi.');
      document.getElementById('reset-token')?.focus();
      return;
    }
    if (password.length < 6) {
      showAuthError('Kata sandi baru minimal 6 karakter.');
      document.getElementById('reset-password')?.focus();
      return;
    }
    if (password !== passwordConfirmation) {
      showAuthError('Konfirmasi kata sandi baru tidak cocok. Pastikan kedua kolom sama persis.');
      document.getElementById('reset-password-confirmation')?.focus();
      return;
    }

    const btn = document.getElementById('btn-reset-submit');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/v1/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email,
          token,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });

      const tokEl = document.getElementById('reset-token');
      const pEl = document.getElementById('reset-password');
      const pcEl = document.getElementById('reset-password-confirmation');
      if (tokEl) tokEl.value = '';
      if (pEl) pEl.value = '';
      if (pcEl) pcEl.value = '';

      const loginEmailEl = document.getElementById('login-email');
      if (loginEmailEl && email) loginEmailEl.value = email;

      toast(res.message || 'Kata sandi berhasil diperbarui.', 'ok');
      await navigate('login', '/login', { keepNotice: true });
      showAuthSuccess(res.message || 'Kata sandi Anda berhasil diperbarui. Silakan masuk dengan kata sandi baru.');
      document.getElementById('login-password')?.focus();
    } catch (err) {
      showAuthError(err.message || 'Gagal mengatur ulang kata sandi.', err.errors);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleLogout() {
    try { await api('/api/v1/logout', { method: 'POST' }); } catch {}
    setAuthToken(null);
    state.user = null;
    state.selectedShipment = null;
    state.shipments = [];
    toast('Anda telah keluar dari sesi.', 'info');
    await loadBootstrap();
    await navigate('home', '/');
  }

  /* ========================================================================
     CONSOLE SHELL RENDERER (SIDEBAR + TOPBAR + MOBILE BOTTOM NAV)
     ======================================================================== */
  function renderWorkspace() {
    const roleMeta = {
      admin: { text: 'ADMINISTRATOR', cls: 'role-admin' },
      operator: { text: 'OPERATOR CABANG', cls: 'role-operator' },
      shipper: { text: 'PENGIRIM (SHIPPER)', cls: 'role-shipper' },
      buyer: { text: 'PEMBELI (BUYER)', cls: 'role-buyer' },
      track: { text: 'LACAK RESI PUBLIK', cls: '' },
    }[state.page] || { text: 'LACAK PUBLIK', cls: '' };

    const badge = document.getElementById('ws-role-badge');
    if (badge) {
      badge.textContent = roleMeta.text;
      badge.className = 'role-pill ' + roleMeta.cls;
    }

    const branchEl = document.getElementById('ws-branch-badge');
    if (branchEl) {
      if (state.page === 'operator' && state.user?.branch_location) {
        branchEl.textContent = `${state.user.branch_location.island || ''} · ${state.user.branch_location.code}`;
        branchEl.classList.remove('hidden');
      } else {
        branchEl.classList.add('hidden');
      }
    }

    const logged = !!state.user;
    document.getElementById('ws-user-dock')?.classList.toggle('hidden', !logged);
    document.getElementById('ws-btn-logout')?.classList.toggle('hidden', !logged);
    document.getElementById('ws-btn-login')?.classList.toggle('hidden', logged);
    document.getElementById('ws-btn-notif')?.classList.toggle('hidden', !logged);
    document.getElementById('ws-btn-settings')?.classList.toggle('hidden', !logged);

    const cta = document.getElementById('ws-top-primary-cta');
    if (cta) {
      if (!logged || !['shipper', 'buyer', 'operator'].includes(state.page)) {
        cta.classList.add('hidden');
      } else {
        cta.classList.remove('hidden');
        if (state.page === 'shipper') {
          cta.textContent = '+ Buat Pengiriman';
          cta.onclick = () => openCreatePickupModal();
        } else if (state.page === 'buyer') {
          cta.textContent = '+ Setor Dana';
          cta.onclick = () => toggleUtilityDrawer('wallet', 'topup');
        } else {
          cta.textContent = '+ Input Barang';
          cta.onclick = () => setOperatorTab('create');
        }
      }
    }

    const popName = document.getElementById('ws-pop-user-name');
    const popRole = document.getElementById('ws-pop-role-text');
    if (popName && logged) popName.textContent = state.user.name || 'Pengguna';
    if (popRole && logged) popRole.textContent = `${roleMeta.text} · ${formatMemberCode(state.user)}`;

    const pill = document.getElementById('ws-btn-profile-pill');
    const dockSub = document.getElementById('ws-dock-role-sub');
    if (pill) {
      pill.classList.toggle('hidden', !logged);
      if (logged) {
        document.getElementById('ws-user-name').textContent = state.user.name;
        document.getElementById('ws-user-avatar').textContent = (state.user.name || 'U')[0].toUpperCase();
        if (dockSub) dockSub.textContent = `${roleMeta.text.split(' ')[0]} · ${formatMemberCode(state.user)}`;
      }
    }

    const notifCount = document.getElementById('ws-notif-count');
    if (notifCount) notifCount.textContent = String(state.unreadNotifications || 0);

    const btnMemberId = document.getElementById('ws-btn-member-id');
    if (btnMemberId) {
      btnMemberId.classList.toggle('hidden', !logged);
      if (logged) {
        const myCode = formatMemberCode(state.user);
        const myLbl = formatMemberIdLabel(state.user);
        btnMemberId.innerHTML = `<span class="hide-xs">${esc(myLbl)}: </span><strong>${esc(myCode)}</strong>`;
      }
    }

    const btnWallet = document.getElementById('ws-btn-wallet');
    if (btnWallet) {
      const showW = logged && ['shipper', 'buyer', 'admin'].includes(state.page);
      btnWallet.classList.toggle('hidden', !showW);
      if (showW) {
        const bal = state.wallet.balance_usd ?? state.user.wallet_balance_usd ?? 0;
        btnWallet.textContent = state.page === 'admin' ? `Kas Komisi: ${fmtMoney(bal)}` : `Dompet: ${fmtMoney(bal)}`;
      }
    }

    renderSidebarAndMobileNav();
    applyWorkspaceThemeBody();
    renderAdminV2SpatialShell();
    syncWorkspaceInlineGlobe();
    clearProductCarousels();
    document.getElementById('console-main')?.classList.remove('is-empty-stage');

    if (state.page === 'admin') renderAdminConsole();
    else if (state.page === 'operator') renderOperatorConsole();
    else if (state.page === 'shipper') renderShipperConsole();
    else if (state.page === 'buyer') renderBuyerConsole();
    else renderPublicTrackConsole();

    initProductCarousels();
  }

  function shouldShowInlineGlobe() {
    if (state.page === 'admin') return false;
    if (state.page === 'operator') return state.operatorTab === 'fleet';
    if (state.page === 'shipper') return state.shipperTab === 'shipments';
    if (state.page === 'buyer') return state.buyerTab === 'orders';
    return state.page === 'track';
  }

  let wsThemeMode = 'dark';
  try {
    const saved = window.localStorage.getItem('meridian_ws_theme');
    if (saved === 'light' || saved === 'dark') wsThemeMode = saved;
  } catch {}
  let wsRightModeFilter = 'ALL'; // 'ALL' | 'SEA' | 'AIR'
  let wsRightSearch = '';
  const wsWeatherCache = new Map();

  function applyWorkspaceThemeBody() {
    const inWorkspace = ['admin', 'operator', 'shipper', 'buyer', 'track'].includes(state.page);
    const useTopNav = ['operator', 'shipper', 'buyer', 'track'].includes(state.page);
    const terraView = Boolean(useTopNav && isThreeZoneDashboardActive() && !state.inlineGlobeCollapsed);
    document.body.classList.toggle('ws-topnav-active', useTopNav);
    document.body.classList.toggle('is-terralogix-view', terraView);
    document.body.classList.toggle('ws-theme-light', inWorkspace && wsThemeMode === 'light');
    document.body.classList.toggle('ws-theme-dark', inWorkspace && wsThemeMode === 'dark');
    document.getElementById('ws-btn-theme-light')?.classList.toggle('active', wsThemeMode === 'light');
    document.getElementById('ws-btn-theme-dark')?.classList.toggle('active', wsThemeMode === 'dark');
  }

  let wsSettingsOutsideBound = false;
  function toggleSettingsMenu(forceState = null, evt = null) {
    if (evt) evt.stopPropagation();
    const pop = document.getElementById('ws-settings-popover');
    if (!pop) return;
    const willOpen = forceState === null ? pop.classList.contains('hidden') : Boolean(forceState);
    pop.classList.toggle('hidden', !willOpen);
    if (!wsSettingsOutsideBound) {
      wsSettingsOutsideBound = true;
      document.addEventListener('click', (e) => {
        const box = document.getElementById('ws-settings-popover');
        const btn = document.getElementById('ws-btn-settings');
        if (box && !box.classList.contains('hidden') && !box.contains(e.target) && !btn?.contains(e.target)) {
          box.classList.add('hidden');
        }
      });
    }
  }

  function setWorkspaceTheme(mode) {
    wsThemeMode = mode === 'light' ? 'light' : 'dark';
    try { window.localStorage.setItem('meridian_ws_theme', wsThemeMode); } catch {}
    applyWorkspaceThemeBody();
    if (window.MeridianGlobe?.setWorkspaceTheme) {
      window.MeridianGlobe.setWorkspaceTheme(wsThemeMode);
    }
    if (state.page === 'admin' && state.user) {
      setAdminTheme(wsThemeMode);
    }
  }

  function toggleInlineGlobeCollapse() {
    state.inlineGlobeCollapsed = !state.inlineGlobeCollapsed;
    syncWorkspaceInlineGlobe();
  }

  function isThreeZoneDashboardActive() {
    if (state.page === 'buyer') return state.buyerTab === 'orders';
    if (state.page === 'shipper') return state.shipperTab === 'shipments';
    if (state.page === 'operator') return state.operatorTab === 'fleet';
    return state.page === 'track';
  }

  function setRightPanelModeFilter(mode) {
    wsRightModeFilter = ['SEA', 'AIR'].includes(mode) ? mode : 'ALL';
    renderRightInTransitPanel();
  }

  function setRightPanelSearch(val) {
    wsRightSearch = String(val || '');
    renderRightInTransitPanel();
  }

  let wsMobilePane = 'list'; // 'list' | 'info'
  let wsResizeBound = false;

  function syncMobileThreeZoneTabs() {
    const wrap = document.getElementById('ws-inline-globe-wrap');
    const tabWrap = document.getElementById('ws-mobile-3z-tabs');
    const btnList = document.getElementById('ws-mob-tab-list');
    const btnInfo = document.getElementById('ws-mob-tab-info');
    if (wrap) wrap.setAttribute('data-mob-pane', wsMobilePane);
    if (tabWrap) tabWrap.classList.toggle('hidden', !!state.inlineGlobeCollapsed || !isThreeZoneDashboardActive());
    if (btnList) {
      btnList.classList.toggle('active', wsMobilePane === 'list');
      btnList.textContent = `Daftar Kargo (${(state.shipments || []).length})`;
    }
    if (btnInfo) {
      btnInfo.classList.toggle('active', wsMobilePane === 'info');
      btnInfo.textContent = state.selectedShipment
        ? `Info Rute · ${String(state.selectedShipment.tracking_number || '').slice(-4)}`
        : 'Info Rute & Cuaca';
    }
  }

  function setMobileThreeZonePane(pane, autoPick = true) {
    wsMobilePane = pane === 'info' ? 'info' : 'list';
    if (wsMobilePane === 'info' && autoPick && !state.selectedShipment && (state.shipments || []).length > 0) {
      const first = state.shipments[0];
      state.selectedShipment = first;
      window.MeridianGlobe?.focusShipment?.(first);
      renderInlineGlobeSidePanel();
      renderRightInTransitPanel();
    }
    syncMobileThreeZoneTabs();
  }

  function selectThreeZoneShipment(id) {
    const found = state.shipments.find(s => Number(s.id) === Number(id));
    if (!found) return;
    state.selectedShipment = found;
    wsMobilePane = 'info';
    window.MeridianGlobe?.focusShipment?.(found);
    renderInlineGlobeSidePanel();
    renderRightInTransitPanel();
    syncMobileThreeZoneTabs();
  }

  function renderRightInTransitPanel() {
    const panel = document.getElementById('ws-globe-right-panel');
    if (!panel) return;
    if (!isThreeZoneDashboardActive() || state.inlineGlobeCollapsed) {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      return;
    }

    const q = wsRightSearch.trim().toLowerCase();
    const list = (state.shipments || []).filter(s => {
      const m = (s.transport_mode || s.carrier?.transport_mode || 'SEA').toUpperCase();
      if (wsRightModeFilter !== 'ALL' && m !== wsRightModeFilter) return false;
      if (!q) return true;
      return (s.tracking_number || '').toLowerCase().includes(q)
        || (s.container_number || '').toLowerCase().includes(q)
        || (s.cargo_description || '').toLowerCase().includes(q)
        || (s.origin_location?.code || '').toLowerCase().includes(q)
        || (s.destination_location?.code || '').toLowerCase().includes(q);
    });

    const activeId = state.selectedShipment?.id || null;
    const activeCalls = state.page === 'shipper'
      ? (state.pickupRequests || []).filter(p => p.status !== 'CANCELLED' && p.status !== 'CONVERTED_TO_SHIPMENT')
      : [];
    const needActionCount = list.filter(s =>
      (state.page === 'shipper' && ['CREATED', 'BOOKED'].includes(s.status))
      || (state.page === 'buyer' && s.escrow?.status === 'PENDING_DEPOSIT')
    ).length;

    panel.classList.remove('hidden');
    panel.innerHTML = `
      <div class="ws-3z-head">
        <div>
          <div class="ws-3z-kicker">PANTAUAN KARGO</div>
          <div class="ws-3z-title">Dalam Perjalanan</div>
        </div>
        <div style="display:flex;align-items:center;gap:5px;">
          ${needActionCount > 0 ? `<span class="ws-3z-action-dot mono">${needActionCount} Perlu Aksi</span>` : ''}
          <span class="ws-3z-count mono">${list.length}</span>
        </div>
      </div>

      <div class="ws-3z-filters">
        <button type="button" class="ws-3z-chip ${wsRightModeFilter === 'ALL' ? 'active' : ''}" onclick="MeridianApp.setRightPanelModeFilter('ALL')">Semua</button>
        <button type="button" class="ws-3z-chip ${wsRightModeFilter === 'SEA' ? 'active' : ''}" onclick="MeridianApp.setRightPanelModeFilter('SEA')">Laut</button>
        <button type="button" class="ws-3z-chip ${wsRightModeFilter === 'AIR' ? 'active' : ''}" onclick="MeridianApp.setRightPanelModeFilter('AIR')">Udara</button>
      </div>

      <input type="text" class="ws-3z-search" value="${esc(wsRightSearch)}" placeholder="Cari resi atau kontainer..." oninput="MeridianApp.setRightPanelSearch(this.value)">

      <div class="ws-3z-list">
        ${activeCalls.map(p => {
          const pMode = resolvePickupTransportMode(p);
          return `
          <div class="ws-3z-item is-pickup">
            <div class="ws-3z-item-top">
              <span class="mono ws-3z-track">${esc(p.request_code)}</span>
              <span class="ws-3z-mode">${pMode === 'AIR' ? 'Udara' : 'Laut'} &middot; Cek Fisik</span>
            </div>
            <div class="ws-3z-route">${esc(p.pickup_city)} &rarr; ${esc(p.destination_location?.code || 'POD')}</div>
            <div class="ws-3z-item-foot">
              <span class="ws-3z-cargo">${esc(formatPickupCargoLine(p))}</span>
              <div style="display:flex;gap:4px;">
                ${p.assigned_operator ? `<button type="button" class="ws-3z-detail-btn" onclick="MeridianApp.startChatWith(${p.assigned_operator.id})">Chat</button>` : ''}
                <button type="button" class="ws-3z-detail-btn is-danger" onclick="MeridianApp.handleCancelPickup(${p.id})">Batal</button>
              </div>
            </div>
          </div>`;
        }).join('')}

        ${list.length === 0 && activeCalls.length === 0
          ? `<div class="ws-3z-empty">Belum ada pengiriman pada filter ini.</div>`
          : list.slice(0, 14).map(s => {
              const m = (s.transport_mode || s.carrier?.transport_mode || 'SEA').toUpperCase();
              const isSelected = Number(activeId) === Number(s.id);
              const oCode = s.origin_location?.code || 'ORIG';
              const dCode = s.destination_location?.code || 'DEST';
              const needsShipperOk = state.page === 'shipper' && ['CREATED', 'BOOKED'].includes(s.status);
              const needsBuyerPay = state.page === 'buyer' && s.escrow?.status === 'PENDING_DEPOSIT';
              const stLabel = needsShipperOk
                ? 'Perlu Persetujuan'
                : (needsBuyerPay ? 'Bayar Escrow' : (s.is_delayed && s.status !== 'DELIVERED' ? 'Terlambat' : (STATUS_ID[s.status]?.text || s.status)));
              const escrowMoney = s.escrow ? fmtMoney(s.escrow.amount_usd) : '';
              const rawPct = Number(s.travel_progress_pct ?? (m === 'AIR' ? 45 : 30));
              const isDone = s.status === 'DELIVERED' || rawPct >= 100;
              const pct = isDone ? 100 : Math.max(8, Math.min(95, rawPct));
              const trackLeft = isDone ? 'calc(100% - 3.5px)' : `${pct}%`;
              return `
                <div role="button" tabindex="0" class="ws-3z-item ${isSelected ? 'is-selected' : ''}" onclick="MeridianApp.selectThreeZoneShipment(${s.id})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();MeridianApp.selectThreeZoneShipment(${s.id});}">
                  <div class="ws-3z-item-top">
                    <span class="mono ws-3z-track">${esc(s.tracking_number)}</span>
                    <span class="ws-3z-status-dot ${(needsShipperOk || needsBuyerPay || (s.is_delayed && s.status !== 'DELIVERED')) ? 'is-warn-txt' : ''}">&bull; ${esc(stLabel)}</span>
                  </div>
                  <div class="ws-3z-minitrack">
                    <span class="mono">${esc(oCode)}</span>
                    <span class="ws-3z-line"><i style="left:${trackLeft};${isDone ? 'border-color:#10b981;' : ''}"></i></span>
                    <span class="mono">${esc(dCode)}</span>
                    <span class="ws-3z-mode">${m === 'AIR' ? 'Udara' : 'Laut'}</span>
                  </div>
                  <div class="ws-3z-item-foot">
                    <span class="ws-3z-cargo">${esc(s.cargo_description || 'Kargo Logistik')} ${escrowMoney ? `· ${esc(escrowMoney)}` : ''}</span>
                    <button type="button" class="ws-3z-detail-btn" onclick="event.stopPropagation(); MeridianApp.openShipmentDetailModal(${s.id})">Detail</button>
                  </div>
                </div>`;
            }).join('')}
      </div>
    `;
  }

  async function loadLeftPanelWeather(s) {
    const box = document.getElementById('ws-3z-weather');
    if (!box || !s) return;
    const origId = s.origin_location_id || s.origin_location?.id;
    const destId = s.destination_location_id || s.destination_location?.id;
    const targets = [
      origId ? { id: origId, role: 'Asal', code: s.origin_location?.code || 'ORIG' } : null,
      destId && destId !== origId ? { id: destId, role: 'Tujuan', code: s.destination_location?.code || 'DEST' } : null,
    ].filter(Boolean);
    if (!targets.length) return;

    const results = await Promise.all(targets.map(async t => {
      if (wsWeatherCache.has(t.id)) return { ...t, w: wsWeatherCache.get(t.id) };
      try {
        const res = await api(`/api/v1/weather?location_id=${t.id}`);
        const w = res.data || {};
        wsWeatherCache.set(t.id, w);
        return { ...t, w };
      } catch {
        return { ...t, w: { temperature_c: 28, condition: 'Cerah Berawan', wind_speed_kmh: 12 } };
      }
    }));

    const curBox = document.getElementById('ws-3z-weather');
    if (!curBox || Number(state.selectedShipment?.id) !== Number(s.id)) return;
    curBox.innerHTML = results.map(r => {
      const temp = r.w.temperature_c !== undefined ? `${Math.round(Number(r.w.temperature_c))}°C` : '28°C';
      const cond = r.w.condition || r.w.weather_label || 'Cerah';
      const wind = r.w.wind_speed_kmh !== undefined ? `${r.w.wind_speed_kmh} km/j` : '12 km/j';
      return `
        <div class="ws-3z-weather-cell">
          <div class="ws-3z-w-head"><span>${esc(r.role)} &middot; ${esc(r.code)}</span><strong>${esc(temp)}</strong></div>
          <div class="ws-3z-w-sub">${esc(cond)} &middot; ${esc(wind)}</div>
        </div>`;
    }).join('');
  }

  function syncWorkspaceInlineGlobe() {
    const wrap = document.getElementById('ws-inline-globe-wrap');
    const bodyEl = document.getElementById('ws-inline-globe-body');
    const stage = document.getElementById('ws-inline-globe-stage');
    const toggleBtn = document.getElementById('btn-toggle-inline-globe');
    const mainEl = document.getElementById('console-main');
    if (!wrap) return;

    const show = shouldShowInlineGlobe();
    const threeZone = show && isThreeZoneDashboardActive();
    const useTopNav = ['operator', 'shipper', 'buyer', 'track'].includes(state.page);
    document.body.classList.toggle('is-terralogix-view', Boolean(useTopNav && threeZone && !state.inlineGlobeCollapsed));
    wrap.classList.toggle('hidden', !show);
    wrap.classList.toggle('is-3zone', threeZone);
    if (mainEl) mainEl.classList.toggle('has-globe-above', Boolean(show && !state.inlineGlobeCollapsed));
    if (!show) return;

    if (bodyEl) bodyEl.classList.toggle('hidden', !!state.inlineGlobeCollapsed);
    if (stage) stage.classList.toggle('hidden', !!state.inlineGlobeCollapsed);
    if (toggleBtn) toggleBtn.textContent = state.inlineGlobeCollapsed ? 'Tampilkan Bola Dunia' : 'Ringkas Peta';

    renderInlineGlobeSidePanel();
    renderRightInTransitPanel();
    syncMobileThreeZoneTabs();

    if (!wsResizeBound) {
      wsResizeBound = true;
      let rTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(rTimer);
        rTimer = setTimeout(() => window.MeridianGlobe?.resizeAll?.(), 120);
      });
    }

    if (!state.inlineGlobeCollapsed) {
      setTimeout(() => {
        window.MeridianGlobe.initInlineGlobe('ws-inline-globe-map', id => {
          const found = state.shipments.find(s => s.id === id);
          if (found) {
            state.selectedShipment = found;
            wsMobilePane = 'info';
            renderInlineGlobeSidePanel();
            renderRightInTransitPanel();
            syncMobileThreeZoneTabs();
          }
        });
        window.MeridianGlobe.setWorkspaceTheme?.(wsThemeMode);
        window.MeridianGlobe.syncWorkspaceData(state.locations, state.shipments, state.selectedShipment);
        window.MeridianGlobe.resizeAll();
      }, 40);
    }
  }

  function renderTransitStopsHtml(s, clickableOnGlobe = true) {
    const stops = window.MeridianGlobe?.getShipmentTransitStops
      ? window.MeridianGlobe.getShipmentTransitStops(s)
      : [];

    if (stops.length === 0) {
      return `
        <div class="ws-route-stepper">
          <div class="ws-route-step step-origin">
            <div class="muted-sm">Titik Asal</div>
            <div style="font-weight:700;font-size:13px;">${esc(s.origin_location?.code || '—')} &middot; ${esc(s.origin_location?.name || 'Pelabuhan/Bandara Asal')}</div>
          </div>
          <div class="ws-route-step step-dest">
            <div class="muted-sm">Titik Tujuan</div>
            <div style="font-weight:700;font-size:13px;">${esc(s.destination_location?.code || '—')} &middot; ${esc(s.destination_location?.name || 'Pelabuhan/Bandara Tujuan')}</div>
          </div>
        </div>`;
    }

    return `
      <div class="ws-route-stepper">
        ${stops.map((st, idx) => {
          const kindCls = st.kind === 'pickup' || st.kind === 'origin'
            ? 'step-origin'
            : (st.kind === 'dest' ? 'step-dest' : 'step-transit');
          const stateCls = st.state === 'current'
            ? 'step-current'
            : (st.state === 'done' ? 'step-done' : 'step-upcoming');
          const stageTag = st.kind === 'pickup'
            ? 'JEMPUT DARAT'
            : (st.kind === 'origin'
              ? 'ASAL MUAT'
              : (st.kind === 'dest' ? 'TUJUAN AKHIR' : `TRANSIT ${st.transitIndex || idx}`));
          const stateBadge = st.state === 'current'
            ? '<span class="badge badge-sky" style="font-size:10px;padding:1px 6px;">● Posisi Saat Ini</span>'
            : (st.state === 'done'
              ? '<span class="badge badge-ok" style="font-size:10px;padding:1px 6px;">✓ Lewat</span>'
              : '<span class="badge badge-neutral" style="font-size:10px;padding:1px 6px;">Jadwal</span>');
          const safeName = esc(st.name).replace(/'/g, '&#39;');
          const safeCode = esc(st.code).replace(/'/g, '&#39;');
          const clickAttr = clickableOnGlobe && !isNaN(st.lat) && !isNaN(st.lng)
            ? `onclick="MeridianGlobe.zoomToPort(${st.lat}, ${st.lng}, '${safeName}', '${safeCode}')" title="Klik untuk fokus ke titik ini di Bola Dunia"`
            : '';
          const timeStr = st.recordedEvent?.event_time
            ? `Tercatat: ${fmtDateTime(st.recordedEvent.event_time)}`
            : (st.etaIso ? `Est: ${fmtDate(st.etaIso)}` : '');

          const tagKindCls = st.kind === 'transit' ? 'is-transit' : (st.kind === 'dest' ? 'is-dest' : 'is-origin');

          return `
            <div class="ws-route-step ${kindCls} ${stateCls} ${clickAttr ? 'is-clickable' : ''}" ${clickAttr}>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="mono ws-stage-tag ${tagKindCls}">${esc(stageTag)} &middot; ${esc(st.code)}</span>
                ${stateBadge}
              </div>
              <div style="font-weight:700;font-size:12.5px;margin-top:2px;color:var(--ink-1);">${esc(st.name)}${st.country ? ` <span class="muted-sm" style="font-weight:500;">(${esc(st.country)})</span>` : ''}</div>
              <div class="muted-sm" style="font-size:11px;display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:1px;">
                <span>${esc(st.role)}</span>
                ${timeStr ? `<span class="mono">${esc(timeStr)}</span>` : ''}
              </div>
            </div>`;
        }).join('')}
      </div>
    `;
  }

  function renderInlineGlobeSidePanel() {
    const panel = document.getElementById('ws-globe-side-panel');
    const kicker = document.getElementById('ws-globe-kicker-text');
    const s = state.selectedShipment;
    if (!panel) return;

    if (!s) {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      if (kicker) kicker.textContent = 'PANTAUAN RUTE 3D';
      return;
    }

    const mode = (s.transport_mode || s.carrier?.transport_mode || 'SEA').toUpperCase();
    const pct = Math.max(0, Math.min(100, Number(s.travel_progress_pct ?? 15)));
    const stops = window.MeridianGlobe?.getShipmentTransitStops
      ? window.MeridianGlobe.getShipmentTransitStops(s)
      : [];
    const transitCount = stops.filter(st => st.kind === 'transit').length;
    const canTimeTravel = Boolean(state.demoToolsEnabled && state.user && !['DELIVERED', 'CANCELLED'].includes(s.status));
    if (kicker) kicker.textContent = `RUTE AKTIF · ${s.tracking_number}`;

    const origCode = s.origin_location?.code || 'ORIG';
    const destCode = s.destination_location?.code || 'DEST';
    const origCountry = s.origin_location?.island && s.origin_location.island !== 'Internasional'
      ? s.origin_location.island
      : (s.origin_location?.country || 'Asal');
    const destCountry = s.destination_location?.country || 'Tujuan';

    const escrowStatusText = s.escrow ? (ESCROW_ID[s.escrow.status]?.text || s.escrow.status) : 'Tanpa Escrow';
    const escrowAmt = s.escrow ? fmtMoney(s.escrow.amount_usd) : '—';
    const docReady = isReleaseDocReady(s);

    const miniModeIcon = mode === 'AIR'
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/></svg>`;

    // Quick role action button
    let quickBtn = `<button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.openShipmentDetailModal(${s.id})">Detail Lengkap</button>`;
    if (state.page === 'buyer') {
      if (s.escrow?.status === 'PENDING_DEPOSIT') {
        quickBtn = `<button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.openEscrowPaymentModal(${s.id})">Bayar Jaminan</button>`;
      } else if (docReady) {
        quickBtn = `<button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.openReleaseDocModal(${s.id})">Surat Rilis A4</button>`;
      }
    } else if (state.page === 'shipper' && ['CREATED', 'BOOKED'].includes(s.status)) {
      quickBtn = `<button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.handleShipperConfirm(${s.id})">Setujui Manifest</button>`;
    } else if (state.page === 'operator' && !['DELIVERED', 'CANCELLED'].includes(s.status)) {
      quickBtn = `<button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.setOperatorTab('ops')">+ Progres</button>`;
    }

    panel.classList.remove('hidden');
    panel.innerHTML = `
      <div class="ws-3z-head">
        <div style="min-width:0;flex:1;">
          <div class="mono ws-3z-track">${esc(s.tracking_number)}</div>
          <div class="ws-3z-cargo-main">${esc(s.cargo_description || 'Pengiriman Kargo')}</div>
        </div>
        <button type="button" class="btn btn-sm btn-outline" style="padding:3px 9px;font-size:11px;flex-shrink:0;" onclick="MeridianApp.clearFocusedShipment()">&times;</button>
      </div>

      <div class="ws-route-corridor-banner">
        <div class="ws-corridor-end">
          <div class="ws-corridor-code mono">${esc(origCode)}</div>
          <div class="ws-corridor-sub">${esc(origCountry)}</div>
        </div>
        <div class="ws-corridor-bridge">
          <div class="ws-corridor-line">
            <span class="ws-corridor-dot dot-start"></span>
            <span class="ws-corridor-beam"></span>
            <span class="ws-corridor-icon">${miniModeIcon}</span>
            <span class="ws-corridor-beam is-dim"></span>
            <span class="ws-corridor-dot dot-end"></span>
          </div>
          <div class="ws-corridor-meta mono">${transitCount} Transit &middot; ${pct}%</div>
        </div>
        <div class="ws-corridor-end is-right">
          <div class="ws-corridor-code mono">${esc(destCode)}</div>
          <div class="ws-corridor-sub">${esc(destCountry)}</div>
        </div>
      </div>

      <div class="ws-3z-block">
        <div class="ws-3z-block-lbl">CUACA PELABUHAN LIVE (OPEN-METEO)</div>
        <div id="ws-3z-weather" class="ws-3z-weather-grid">
          <div class="ws-3z-weather-cell"><span class="ws-3z-w-sub">Memuat cuaca...</span></div>
        </div>
      </div>

      <div class="ws-3z-block">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px;">
          <span class="ws-3z-block-lbl">PERKIRAAN TIBA (ETA)</span>
          <strong class="mono" style="font-size:11.5px;">${fmtDate(s.calculated_eta || s.expected_arrival)}</strong>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          ${statusBadge(s.status, s.is_delayed)}
          <span class="muted-sm mono" style="font-size:10.5px;">${esc(escrowStatusText)} &middot; ${esc(escrowAmt)}</span>
        </div>
        <div class="progress-track"><div class="progress-fill ${s.status === 'DELIVERED' ? 'ok' : (s.is_delayed ? 'danger' : '')}" style="width:${pct}%"></div></div>
      </div>

      ${(s.is_delayed && s.status !== 'DELIVERED') ? `
        <div class="ws-3z-alert">
          Terlambat +${Number(s.delay_hours || 0)} jam dari jadwal (perlu pantauan kendala / cuaca).
        </div>` : ''}

      <div>
        <div class="ws-3z-block-lbl" style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <span>TAHAP TRANSIT (${stops.length})</span>
          <span style="font-weight:500;">Klik &rarr; Zoom</span>
        </div>
        <div class="ws-transit-scroll">
          ${renderTransitStopsHtml(s, true)}
        </div>
      </div>

      ${canTimeTravel ? `
        <div class="ws-timetravel-box" style="padding:7px 10px;">
          <span style="font-size:11px;font-weight:700;">Simulasi Hari</span>
          <div class="ws-timetravel-arrows">
            <button type="button" class="btn btn-outline ws-arrow-btn" onclick="MeridianApp.runTimeTravel(-24, ${s.id})" title="Kemarin">&lsaquo;</button>
            <span class="ws-day-pill">${s.simulated_days_elapsed > 0 ? `H+${s.simulated_days_elapsed}` : 'Hari Ini'}</span>
            <button type="button" class="btn btn-primary ws-arrow-btn" onclick="MeridianApp.runTimeTravel(24, ${s.id})" title="Besok">&rsaquo;</button>
          </div>
        </div>` : ''}

      <div style="display:flex;gap:6px;justify-content:space-between;align-items:center;">
        ${quickBtn}
        <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.openShipmentDetailModal(${s.id})">Rincian</button>
      </div>
    `;

    loadLeftPanelWeather(s);
  }

  function setHeader(title, sub) {
    const t = document.getElementById('header-page-title');
    const s = document.getElementById('header-page-sub');
    if (t) t.textContent = title;
    if (s) s.textContent = sub;
  }

  const WS_NAV_ICONS = {
    dash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/></svg>',
    box: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    chat: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    wallet: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    doc: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
    pulse: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
  };

  function renderSidebarAndMobileNav() {
    const navEl = document.getElementById('sidebar-nav');
    const topNavEl = document.getElementById('ws-top-nav');
    const mobEl = document.getElementById('mobile-bottom-nav');
    if (!mobEl) return;

    let items = [];
    let currentTab = '';
    let setter = '';

    if (state.page === 'admin') {
      currentTab = state.adminTab;
      setter = 'setAdminTab';
      const openTickets = state.supportTickets.filter(t => t.status !== 'RESOLVED').length;
      items = [
        { id: 'overview', label: 'Ringkasan Utama', short: 'Ringkas', icon: WS_NAV_ICONS.dash },
        { id: 'users', label: 'Pengguna & Verifikasi', short: 'Akun', count: state.adminUsers.length },
        { id: 'shipments', label: 'Semua Pengiriman', short: 'Kargo', count: state.shipments.length },
        { id: 'products', label: 'Etalase Komoditas', short: 'Komoditas', count: state.exportProducts.length },
        { id: 'locations', label: 'Pelabuhan & Bandara', short: 'Jaringan', count: state.locations.length },
        { id: 'carriers', label: 'Mitra Kapal & Pesawat', short: 'Mitra', count: state.adminCarriers.length },
        { id: 'support', label: 'Kotak Bantuan Masuk', short: 'Bantuan', count: openTickets },
        { id: 'audit', label: 'Riwayat Aktivitas', short: 'Audit' },
        { id: 'profile', label: 'Profil Saya', short: 'Profil' },
      ];
    } else if (state.page === 'operator') {
      currentTab = state.operatorTab;
      setter = 'setOperatorTab';
      const pendingCalls = state.pickupRequests.filter(p => ['PENDING_INSPECTION', 'OPERATOR_DISPATCHED'].includes(p.status)).length;
      items = [
        { id: 'create', label: 'Loket Input', short: 'Input', icon: WS_NAV_ICONS.plus, count: pendingCalls || undefined },
        { id: 'fleet', label: 'Daftar Kiriman', short: 'Kiriman', icon: WS_NAV_ICONS.box, count: state.shipments.length },
        { id: 'ops', label: 'Update Progres', short: 'Progres', icon: WS_NAV_ICONS.pulse },
        { id: 'chat', label: 'Obrolan', short: 'Chat', icon: WS_NAV_ICONS.chat, count: state.unreadChats },
      ];
    } else if (state.page === 'shipper') {
      currentTab = state.shipperTab;
      setter = 'setShipperTab';
      items = [
        { id: 'shipments', label: 'Dashboard', short: 'Dashboard', icon: WS_NAV_ICONS.dash },
        { id: 'products', label: 'Etalase Komoditas', short: 'Etalase', icon: WS_NAV_ICONS.box },
        { id: 'chat', label: 'Obrolan', short: 'Chat', icon: WS_NAV_ICONS.chat, count: state.unreadChats },
        { id: 'branches', label: 'Cabang 5 Pulau', short: 'Cabang', icon: WS_NAV_ICONS.pin },
        { id: 'escrow', label: 'Escrow & Dompet', short: 'Escrow', icon: WS_NAV_ICONS.wallet, onclick: "MeridianApp.toggleUtilityDrawer('wallet')" },
      ];
    } else if (state.page === 'buyer') {
      currentTab = state.buyerTab;
      setter = 'setBuyerTab';
      const readyDocs = state.shipments.filter(s => isReleaseDocReady(s)).length;
      items = [
        { id: 'directory', label: 'Etalase Komoditas', short: 'Etalase', icon: WS_NAV_ICONS.box },
        { id: 'orders', label: 'Pengiriman', short: 'Kiriman', icon: WS_NAV_ICONS.dash, count: state.shipments.length || undefined },
        { id: 'documents', label: 'Surat D/O', short: 'Surat D/O', icon: WS_NAV_ICONS.doc, count: readyDocs },
        { id: 'chat', label: 'Obrolan', short: 'Chat', icon: WS_NAV_ICONS.chat, count: state.unreadChats },
        { id: 'escrow', label: 'Escrow & Dompet', short: 'Escrow', icon: WS_NAV_ICONS.wallet, onclick: "MeridianApp.toggleUtilityDrawer('wallet')" },
      ];
    } else {
      items = [{ id: 'track', label: 'Lacak Resi 3D', short: 'Lacak', icon: WS_NAV_ICONS.dash }];
      currentTab = 'track';
      setter = '';
    }

    if (navEl) {
      navEl.innerHTML = items.map(it => {
        const handler = it.onclick || (setter ? `MeridianApp.${setter}('${it.id}')` : '');
        return `
          <button type="button" class="nav-item ${currentTab === it.id ? 'active' : ''}" ${handler ? `onclick="${handler}"` : ''}>
            <span>${esc(it.label)}</span>
            ${it.count !== undefined ? `<span class="nav-count">${it.count}</span>` : ''}
          </button>
        `;
      }).join('');
    }

    if (topNavEl) {
      topNavEl.innerHTML = items.map(it => {
        const handler = it.onclick || (setter ? `MeridianApp.${setter}('${it.id}')` : '');
        return `
          <button type="button" class="ws-top-tab ${currentTab === it.id ? 'active' : ''}" title="${esc(it.label)}" aria-label="${esc(it.label)}" ${handler ? `onclick="${handler}"` : ''}>
            ${it.icon ? `<span class="ws-tab-ico">${it.icon}</span>` : ''}
            <span class="ws-tab-lbl">${esc(it.label)}</span>
            ${it.count > 0 ? `<span class="ws-top-tab-badge">${it.count}</span>` : ''}
          </button>
        `;
      }).join('');
    }

    // Mobile Bottom Nav: top 4 primary tabs + Bantuan/Escrow
    const mobItems = items.slice(0, 4);
    mobEl.innerHTML = mobItems.map(it => {
      const handler = it.onclick || (setter ? `MeridianApp.${setter}('${it.id}')` : '');
      return `
        <button type="button" class="mob-nav-btn ${currentTab === it.id ? 'active' : ''}" ${handler ? `onclick="${handler}"` : ''}>
          <span>${esc(it.short)}</span>
        </button>
      `;
    }).join('') + `
      <button type="button" class="mob-nav-btn" onclick="MeridianApp.openHelpModal()">
        <span>Bantuan</span>
      </button>
    `;
  }

  /* ========================================================================
     DASHBOARD 1: ADMINISTRATOR (/admin) — DASHBOARD V14 × GLASSY V2 DUAL-THEME UI
     ======================================================================== */
  let adminStatusChart = null;
  let adminCarrierChart = null;
  let adminV2ActivityQuery = '';
  let adminV2WeatherPortIdx = 0;
  let adminV2WeatherCache = null;
  let adminV14SearchOpen = false;
  let adminV14Dark = false;
  try {
    adminV14Dark = window.localStorage.getItem('meridian_admin_theme') === 'dark';
  } catch {}

  const ADMIN_V2_ICONS = {
    sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
    moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    overview: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/></svg>',
    users: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    shipments: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    products: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>',
    locations: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    carriers: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/></svg>',
    support: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    audit: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    'wa-gateway': '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/></svg>',
    profile: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    logout: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  };

  function setAdminTheme(mode) {
    const nextDark = mode === 'dark';
    const wipe = document.createElement('div');
    wipe.className = 'av14-theme-wipe';
    wipe.style.background = nextDark
      ? 'linear-gradient(135deg, #0f1115 0%, #181b22 100%)'
      : 'linear-gradient(135deg, #ffffff 0%, #f4f5f8 100%)';
    document.body.appendChild(wipe);
    setTimeout(() => wipe.remove(), 660);

    adminV14Dark = nextDark;
    try {
      window.localStorage.setItem('meridian_admin_theme', nextDark ? 'dark' : 'light');
    } catch {}

    const isAdmin = state.page === 'admin' && !!state.user;
    document.body.classList.toggle('admin-v14-dark', isAdmin && adminV14Dark);
    renderAdminV2SpatialShell();
    if (isAdmin && state.adminTab === 'overview') {
      renderAdminOverviewCharts();
    }
  }

  function toggleAdminQuickSearch(forceState = null) {
    adminV14SearchOpen = forceState !== null ? Boolean(forceState) : !adminV14SearchOpen;
    const pop = document.getElementById('admin-v14-search-pop');
    if (pop) {
      pop.classList.toggle('hidden', !adminV14SearchOpen);
      if (adminV14SearchOpen) {
        setTimeout(() => document.getElementById('av2-quick-cmd')?.focus(), 20);
      }
    }
  }

  function animateAdminV14Numbers() {
    const nodes = document.querySelectorAll('.av14-countup');
    if (!nodes.length) return;
    const start = performance.now();
    const duration = 560;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      nodes.forEach(el => {
        if (t >= 1) {
          el.textContent = el.dataset.final || el.textContent;
          return;
        }
        const target = Number(el.dataset.target || 0);
        const prefix = el.dataset.prefix || '';
        const suffix = el.dataset.suffix || '';
        const decimals = Number(el.dataset.decimals || 0);
        const val = target * eased;
        const formatted = decimals > 0
          ? val.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
          : Math.round(val).toLocaleString('en-US');
        el.textContent = `${prefix}${formatted}${suffix}`;
      });
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderAdminV2SpatialShell() {
    const topEl = document.getElementById('admin-v2-topbar');
    const railEl = document.getElementById('admin-v2-rail');
    const dockEl = document.getElementById('admin-v2-dock');
    const isAdmin = state.page === 'admin' && !!state.user;
    document.body.classList.toggle('admin-glass-v2-active', isAdmin);
    document.body.classList.toggle('admin-v14-dark', isAdmin && adminV14Dark);
    document.getElementById('cosmic-starfield')?.classList.toggle('hidden', isAdmin);

    let searchPop = document.getElementById('admin-v14-search-pop');
    if (!searchPop && topEl) {
      topEl.insertAdjacentHTML('afterend', `
        <form id="admin-v14-search-pop" class="av14-search-pop hidden" onsubmit="MeridianApp.handleAdminQuickCommand(event)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="color:var(--av-ink-3);flex-shrink:0;"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="av2-quick-cmd" type="text" placeholder="Cari cepat nomor resi, kontainer, kode ID (MRD-SHP-0008), nama pengguna, atau kopi..." autocomplete="off">
          <button type="submit" class="av2-seg-btn is-dark" style="padding:5px 13px;">Cari</button>
          <button type="button" class="av2-seg-btn" style="padding:5px 10px;" onclick="MeridianApp.toggleAdminQuickSearch(false)">Tutup</button>
        </form>
      `);
      searchPop = document.getElementById('admin-v14-search-pop');
    }

    if (!topEl || !railEl || !dockEl) return;
    topEl.classList.toggle('hidden', !isAdmin);
    railEl.classList.toggle('hidden', !isAdmin);
    dockEl.classList.toggle('hidden', !isAdmin);
    if (searchPop) searchPop.classList.toggle('hidden', !isAdmin || !adminV14SearchOpen);
    if (!isAdmin) return;

    const uName = (state.user?.name || 'Administrator').split('(')[0].trim();
    const initial = (uName[0] || 'A').toUpperCase();
    const myCode = formatMemberCode(state.user);
    const openTickets = state.supportTickets.filter(t => t.status !== 'RESOLVED').length;
    const unreadNotif = Number(state.unreadNotifications || 0);

    const topTabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'shipments', label: 'Pengiriman' },
      { id: 'users', label: 'Pengguna' },
      { id: 'wa-gateway', label: 'WA Web' },
      { id: 'products', label: 'Katalog Kopi' },
      { id: 'locations', label: 'Pelabuhan' },
      { id: 'carriers', label: 'Mitra' },
      { id: 'audit', label: 'Laporan' },
    ];

    topEl.innerHTML = `
      <div class="av14-brand" onclick="MeridianApp.setAdminTab('overview')" title="Meridian Executive Control">
        <span class="av14-brand-mark">M</span>
        <span class="av14-brand-name">Meridian</span>
      </div>

      <nav class="av14-top-tabs" aria-label="Modul Utama Administrator">
        ${topTabs.map(t => `
          <button type="button" class="av14-top-tab ${state.adminTab === t.id ? 'active' : ''}" onclick="MeridianApp.setAdminTab('${t.id}')">
            ${esc(t.label)}
          </button>
        `).join('')}
      </nav>

      <div class="av2-top-actions">
        <button type="button" class="av14-util-circle" onclick="MeridianApp.toggleAdminQuickSearch()" title="Pencarian Cepat Sistem" aria-label="Pencarian Cepat">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        </button>
        <button type="button" class="av14-util-circle" onclick="MeridianApp.openMapModal()" title="Buka Bola Dunia 3D & Rute Live" aria-label="Buka Peta 3D">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        </button>
        <button type="button" class="av14-util-circle av14-mob-only" onclick="MeridianApp.setAdminTheme('${adminV14Dark ? 'light' : 'dark'}')" title="Ganti Tema Siang / Malam" aria-label="Ganti Tema">
          ${adminV14Dark ? ADMIN_V2_ICONS.sun : ADMIN_V2_ICONS.moon}
        </button>
        <button type="button" class="av14-util-circle" onclick="MeridianApp.toggleUtilityDrawer('notifications')" title="Notifikasi Sistem (${unreadNotif})" aria-label="Notifikasi">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          ${(unreadNotif > 0 || openTickets > 0) ? '<span class="av14-notif-dot"></span>' : ''}
        </button>
        <button type="button" class="av14-util-circle av14-mob-only" onclick="MeridianApp.handleLogout()" title="Keluar Sesi" aria-label="Keluar Sesi">
          ${ADMIN_V2_ICONS.logout}
        </button>

        <div class="av14-profile-pill" onclick="MeridianApp.setAdminTab('profile')" title="Pengaturan Profil Admin">
          <span class="av14-profile-ava">${esc(initial)}</span>
          <span class="av14-profile-meta hide-xs">
            <span class="av14-profile-name">${esc(uName)}</span>
            <span class="av14-profile-sub" onclick="event.stopPropagation(); MeridianApp.copyMyMemberId()" title="Klik untuk salin ID Admin">${esc(myCode)}</span>
          </span>
        </div>
      </div>
    `;

    const waNeedAttention = state.adminWaStatus && !state.adminWaStatus.connected;
    const coreRailItems = [
      { id: 'overview', tip: 'Ringkasan Eksekutif' },
      { id: 'support', tip: `Kotak Bantuan (${openTickets})`, dot: openTickets > 0 },
      { id: 'users', tip: `Pengguna & Verifikasi (${state.adminUsers.length})` },
      { id: 'wa-gateway', tip: 'WA Web OTP Gateway', dot: Boolean(waNeedAttention) },
      { id: 'shipments', tip: `Semua Pengiriman (${state.shipments.length})` },
      { id: 'products', tip: `Direktori Kopi 5 Pulau (${state.exportProducts.length})` },
      { id: 'locations', tip: `Pelabuhan & Bandara (${state.locations.length})` },
      { id: 'carriers', tip: `Mitra Armada (${state.adminCarriers.length})` },
      { id: 'audit', tip: 'Laporan & Komisi 2%' },
    ];

    railEl.innerHTML = `
      <div class="av14-rail-capsule" role="group" aria-label="Tema Tampilan">
        <button type="button" class="av2-rail-btn ${!adminV14Dark ? 'active' : ''}" onclick="MeridianApp.setAdminTheme('light')" aria-label="Mode Terang">
          ${ADMIN_V2_ICONS.sun}
          <span class="av2-rail-tip">Mode Terang (Clean White)</span>
        </button>
        <button type="button" class="av2-rail-btn ${adminV14Dark ? 'active' : ''}" onclick="MeridianApp.setAdminTheme('dark')" aria-label="Mode Gelap">
          ${ADMIN_V2_ICONS.moon}
          <span class="av2-rail-tip">Mode Gelap (Obsidian Dark)</span>
        </button>
      </div>

      <div class="av14-rail-capsule" role="group" aria-label="Modul Admin">
        ${coreRailItems.map(it => `
          <button type="button" class="av2-rail-btn ${state.adminTab === it.id ? 'active' : ''}" onclick="MeridianApp.setAdminTab('${it.id}')" aria-label="${esc(it.tip)}">
            ${ADMIN_V2_ICONS[it.id] || ''}
            ${it.dot ? '<span class="av2-rail-dot"></span>' : ''}
            <span class="av2-rail-tip">${esc(it.tip)}</span>
          </button>
        `).join('')}
      </div>

      <div class="av14-rail-capsule" role="group" aria-label="Pengaturan & Sesi">
        <button type="button" class="av2-rail-btn ${state.adminTab === 'profile' ? 'active' : ''}" onclick="MeridianApp.setAdminTab('profile')" aria-label="Pengaturan Profil">
          ${ADMIN_V2_ICONS.profile}
          <span class="av2-rail-tip">Pengaturan Profil</span>
        </button>
        <button type="button" class="av2-rail-btn" onclick="MeridianApp.handleLogout()" aria-label="Keluar dari Sesi">
          ${ADMIN_V2_ICONS.logout}
          <span class="av2-rail-tip">Keluar Sesi</span>
        </button>
      </div>
    `;

    const dockTabs = [...topTabs, { id: 'support', label: `Bantuan (${openTickets})` }];
    dockEl.innerHTML = dockTabs.map(it => `
      <button type="button" class="av2-dock-pill ${state.adminTab === it.id ? 'active' : ''}" onclick="MeridianApp.setAdminTab('${it.id}')">
        ${esc(it.label)}
      </button>
    `).join('');
  }

  function handleAdminQuickCommand(e) {
    e.preventDefault();
    const raw = (document.getElementById('av2-quick-cmd')?.value || '').trim();
    if (!raw) return;
    toggleAdminQuickSearch(false);
    const upper = raw.toUpperCase();
    if (upper.startsWith('MRD-ADM') || upper.startsWith('MRD-OPR') || upper.startsWith('MRD-SHP') || upper.startsWith('MRD-BYR') || raw.includes('@')) {
      setAdminTab('users');
      toast(`Menampilkan daftar pengguna untuk "${raw}".`, 'info');
      return;
    }
    state.searchQuery = raw;
    state.shipmentPage = 1;
    setAdminTab('shipments');
    loadRoleShipments().then(() => renderWorkspace());
  }

  function filterAdminV2Activities(val) {
    adminV2ActivityQuery = String(val || '');
    const tbody = document.getElementById('av2-recent-shipments-tbody');
    if (!tbody) return;
    tbody.innerHTML = buildAdminV2RecentRowsHtml();
  }

  function buildAdminV2RecentRowsHtml() {
    const q = adminV2ActivityQuery.trim().toLowerCase();
    const filtered = state.shipments.filter(s => {
      if (!q) return true;
      return [
        s.tracking_number,
        s.container_number,
        s.cargo_description,
        s.customer?.name,
        s.buyer?.name,
        s.origin_location?.code,
        s.destination_location?.code,
      ].some(v => String(v || '').toLowerCase().includes(q));
    }).slice(0, 6);

    if (filtered.length === 0) {
      return `<tr><td colspan="5" style="text-align:center;color:var(--av-ink-3);padding:18px;">Tidak ada pengiriman yang cocok dengan pencarian.</td></tr>`;
    }

    return filtered.map(s => {
      const eb = s.escrow ? calcEscrowBreakdown(s.escrow) : null;
      return `
        <tr onclick="MeridianApp.openShipmentDetailModal(${s.id})">
          <td>
            <div class="mono" style="font-weight:800;font-size:12px;color:var(--av-ink-1);">${esc(s.tracking_number)}</div>
            <div class="mono" style="font-size:10.5px;color:var(--av-ink-3);">${esc(s.container_number || '—')}</div>
          </td>
          <td>
            <div style="font-weight:700;color:var(--av-ink-1);max-width:240px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(s.cargo_description)}</div>
            <div style="font-size:11px;color:var(--av-ink-3);">${esc(s.origin_location?.code || '—')} &rarr; ${esc(s.destination_location?.code || '—')} &middot; ${esc(s.customer?.company_name || s.customer?.name || '')}</div>
          </td>
          <td class="mono" style="font-weight:800;color:var(--av-ink-1);">
            ${eb ? `${fmtMoney(eb.gross)}<div style="font-size:10px;font-weight:700;color:#f97316;">Fee 2%: ${fmtMoney(eb.fee)}</div>` : '<span style="color:var(--av-ink-3);">—</span>'}
          </td>
          <td>${statusBadge(s.status, s.is_delayed)}</td>
          <td style="font-size:11.5px;color:var(--av-ink-2);">${fmtDate(s.calculated_eta || s.expected_arrival)}</td>
        </tr>`;
    }).join('');
  }

  async function loadAdminV2PortWeather(forceNext = false) {
    const idPorts = state.locations.filter(l => l.type === 'PORT' && l.country === 'Indonesia');
    const ports = idPorts.length ? idPorts : state.locations;
    if (!ports.length) return;
    if (forceNext) {
      adminV2WeatherPortIdx = (adminV2WeatherPortIdx + 1) % ports.length;
      adminV2WeatherCache = null;
    }
    const loc = ports[adminV2WeatherPortIdx % ports.length];
    const box = document.getElementById('av2-weather-body');
    if (!box) return;

    if (adminV2WeatherCache && adminV2WeatherCache.locId === loc.id) {
      box.innerHTML = adminV2WeatherCache.html;
      return;
    }

    try {
      const res = await api(`/api/v1/weather?location_id=${loc.id}`);
      const w = res.data || {};
      const temp = w.temperature_c !== undefined ? `${Math.round(Number(w.temperature_c))}°C` : '29°C';
      const cond = w.condition || w.weather_label || 'Cerah Berawan';
      const wind = w.wind_speed_kmh !== undefined ? `${w.wind_speed_kmh} km/j` : '12 km/j';
      const html = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
          <span style="font-size:10px;font-weight:800;letter-spacing:0.06em;opacity:0.92;">CUACA PELABUHAN &middot; ${esc(loc.code)}</span>
          <span style="font-size:10px;background:rgba(255,255,255,0.24);padding:1px 7px;border-radius:999px;">Ganti &rarr;</span>
        </div>
        <div style="display:flex;align-items:baseline;gap:8px;margin:4px 0 2px;">
          <strong style="font-size:22px;font-weight:800;letter-spacing:-0.02em;">${esc(temp)}</strong>
          <span style="font-size:11.5px;font-weight:700;">${esc(cond)}</span>
        </div>
        <div style="font-size:10.5px;opacity:0.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
          ${esc(loc.island || loc.name)} &middot; Angin ${esc(wind)}
        </div>
      `;
      adminV2WeatherCache = { locId: loc.id, html };
      const freshBox = document.getElementById('av2-weather-body');
      if (freshBox) freshBox.innerHTML = html;
    } catch {
      if (box) {
        box.innerHTML = `<div style="font-size:11px;font-weight:700;">Cuaca ${esc(loc.code)} &middot; 29°C Cerah</div><div style="font-size:10px;opacity:0.88;">Open-Meteo Aktif</div>`;
      }
    }
  }

  function cycleAdminWeatherPort() {
    loadAdminV2PortWeather(true);
  }

  function exportAdminReportCsv() {
    const rows = [
      ['No_Resi', 'Kontainer', 'Status', 'Pengirim', 'Pembeli', 'Asal', 'Tujuan', 'Kontrak_USD', 'Komisi_Meridian_2Pct_USD', 'Cair_Bersih_Shipper_98Pct_USD', 'ETA'],
      ...state.shipments.map(s => {
        const eb = s.escrow ? calcEscrowBreakdown(s.escrow) : { gross: 0, fee: 0, net: 0 };
        return [
          s.tracking_number || '',
          s.container_number || '',
          s.status || '',
          (s.customer?.company_name || s.customer?.name || '').replace(/,/g, ' '),
          (s.buyer?.company_name || s.buyer?.name || '').replace(/,/g, ' '),
          s.origin_location?.code || '',
          s.destination_location?.code || '',
          eb.gross,
          eb.fee,
          eb.net,
          s.calculated_eta || s.expected_arrival || '',
        ];
      }),
    ];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan_Eksekutif_Meridian_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Laporan CSV berhasil diunduh.', 'ok');
  }

  function renderAdminOverviewCharts() {
    if (typeof window.Chart === 'undefined') return;
    const statusCanvas = document.getElementById('chart-shipments-status');
    const carrierCanvas = document.getElementById('chart-shipments-carrier');
    if (adminStatusChart) { adminStatusChart.destroy(); adminStatusChart = null; }
    if (adminCarrierChart) { adminCarrierChart.destroy(); adminCarrierChart = null; }

    const isDark = adminV14Dark;
    const tickColor = isDark ? '#94a3b8' : '#64748b';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
    const secondaryBarColor = isDark ? '#334155' : '#18181b';
    const deliveredSliceColor = isDark ? '#10b981' : '#18181b';

    const byStatus = state.adminOverview?.by_status || {};
    const statusKeys = ['CREATED', 'CONFIRMED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'];
    const statusLabels = statusKeys.map(k => STATUS_ID[k]?.text || k);
    const statusData = statusKeys.map(k => Number(byStatus[k] || 0));

    if (statusCanvas) {
      const hasAny = statusData.some(v => v > 0);
      adminStatusChart = new window.Chart(statusCanvas.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: hasAny ? statusLabels : ['Belum Ada Pengiriman'],
          datasets: [{
            data: hasAny ? statusData : [1],
            backgroundColor: hasAny
              ? ['#f59e0b', '#3b82f6', '#8b5cf6', '#f97316', deliveredSliceColor]
              : ['rgba(148,163,184,0.25)'],
            borderColor: isDark ? '#181b22' : '#ffffff',
            borderWidth: 2.5,
            cutout: '70%',
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
          },
        },
      });
    }

    if (carrierCanvas) {
      const carriers = (state.adminOverview?.by_carrier || []).slice(0, 6);
      const actualCounts = carriers.map(c => Number(c.shipments_count || 0));
      const benchmarkCounts = actualCounts.map(v => Math.max(1, v + 1));
      adminCarrierChart = new window.Chart(carrierCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: carriers.map(c => c.code || c.name),
          datasets: [
            {
              label: 'Kargo Aktif/Selesai',
              data: actualCounts,
              backgroundColor: '#f97316',
              borderRadius: 6,
              borderSkipped: false,
              barPercentage: 0.56,
            },
            {
              label: 'Kapasitas Jalur',
              data: benchmarkCounts,
              backgroundColor: secondaryBarColor,
              borderRadius: 6,
              borderSkipped: false,
              barPercentage: 0.56,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: {
              stacked: true,
              ticks: { color: tickColor, font: { size: 10.5, weight: '600' } },
              grid: { display: false },
            },
            y: {
              stacked: true,
              beginAtZero: true,
              ticks: { precision: 0, color: tickColor, font: { size: 10.5 } },
              grid: { color: gridColor },
            },
          },
          plugins: {
            legend: { display: false },
          },
        },
      });
    }
  }

  function renderAdminConsole() {
    const main = document.getElementById('console-main');
    const m = state.adminOverview?.metrics || {};
    setHeader('Pusat Kendali Administrator', 'Verifikasi identitas pengguna, kelola jaringan 5 pulau, mitra kapal/pesawat & kotak bantuan');

    if (state.adminTab === 'overview') {
      const hr = new Date().getHours();
      const greet = hr < 11 ? 'Selamat pagi' : (hr < 15 ? 'Selamat siang' : (hr < 19 ? 'Selamat sore' : 'Selamat malam'));
      const shortName = (state.user?.name || 'Administrator').split('(')[0].trim();
      const kasBal = Number(m.platform_revenue_usd ?? state.wallet.balance_usd ?? 0);
      const escrowVol = Number(m.escrow_volume_usd ?? 0);
      const pendingFee = Number(m.pending_fee_usd ?? 0);
      const netShipper = Number(m.released_net_shipper_usd ?? 0);
      const heldEscrow = Math.max(0, escrowVol - (netShipper + kasBal));
      const feeRate = m.platform_fee_rate ?? state.platformFeePercent ?? 2;
      const totalShip = Number(m.total_shipments ?? state.shipments.length ?? 0);
      const onTimeVal = Number(m.on_time_rate ?? 100);
      const byStatus = state.adminOverview?.by_status || {};
      const statusBreak = [
        { label: 'Dalam Perjalanan', count: Number(byStatus.IN_TRANSIT || 0), color: '#f97316' },
        { label: 'Tiba & Selesai', count: Number(byStatus.DELIVERED || 0), color: '#10b981' },
        { label: 'Menunggu / Baru', count: Number(byStatus.CREATED || 0) + Number(byStatus.CONFIRMED || 0), color: '#f59e0b' },
        { label: 'Kendala Aktif', count: Number(m.open_exceptions || 0), color: '#ef4444' },
      ];

      main.innerHTML = `
        <div class="av2-head-bar">
          <div>
            <h2 class="av2-greeting">${esc(greet)}, ${esc(shortName)}</h2>
            <div class="av2-greeting-sub">Pantauan eksekutif jaringan 5 pulau, rekening jaminan &amp; komisi pihak ketiga Meridian (${feeRate}%)</div>
          </div>
          <div class="av2-seg-bar">
            <button type="button" class="av2-seg-btn is-dark" onclick="MeridianApp.setAdminTab('overview')">Ringkasan Live</button>
            <button type="button" class="av2-seg-btn" onclick="MeridianApp.setAdminTab('shipments')">Semua Kargo (${totalShip})</button>
            <button type="button" class="av2-seg-btn" onclick="MeridianApp.setAdminTab('support')">Bantuan (${m.open_tickets ?? 0})</button>
            <button type="button" class="av2-seg-btn is-dark" onclick="MeridianApp.exportAdminReportCsv()">&darr; Export CSV</button>
          </div>
        </div>

        <!-- TOP BENTO ROW: ESCROW BALANCE & WALLETS | 2x2 KPI TILES (ORANGE V14 HERO) | STACKED ROUNDED BAR CHART -->
        <div class="av2-top-bento">
          <div class="av2-glass-card av2-lift">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span style="font-size:12px;font-weight:700;color:var(--av-ink-3);">Total Volume Kontrak Escrow</span>
              <span class="av2-top-code">USD &middot; Fee ${feeRate}%</span>
            </div>
            <div class="av2-balance-num av14-countup" data-target="${escrowVol}" data-prefix="$" data-decimals="2" data-final="${fmtMoney(escrowVol)}.00">${fmtMoney(escrowVol)}.00</div>
            <div style="font-size:11px;color:#10b981;font-weight:700;">&uarr; Komisi pihak ketiga ${feeRate}% otomatis masuk Kas Admin saat tiba</div>

            <div class="av2-cta-row">
              <button type="button" class="av2-pill-dark" onclick="MeridianApp.toggleUtilityDrawer('wallet', 'withdraw')">
                &nearr; Kas Komisi (${fmtMoney(kasBal)})
              </button>
              <button type="button" class="av2-pill-light" onclick="MeridianApp.toggleUtilityDrawer('wallet', 'history')">
                &harr; Mutasi ${feeRate}%
              </button>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--av-ink-3);font-weight:700;">
              <span>Alokasi Dana Escrow</span>
              <span>Total 3 Pos Utama</span>
            </div>
            <div class="av2-mini-wallets">
              <div class="av2-mini-wallet">
                <div class="av2-mini-wallet-tag"><span>KAS ${feeRate}%</span><span style="color:#f97316;">&#9679;</span></div>
                <div class="av2-mini-wallet-val">${fmtMoney(kasBal)}</div>
                <div class="av2-mini-wallet-sub">Komisi Cair</div>
              </div>
              <div class="av2-mini-wallet">
                <div class="av2-mini-wallet-tag"><span>DITAHAN</span><span style="color:#f59e0b;">&#9679;</span></div>
                <div class="av2-mini-wallet-val">${fmtMoney(heldEscrow)}</div>
                <div class="av2-mini-wallet-sub">Escrow Aktif</div>
              </div>
              <div class="av2-mini-wallet">
                <div class="av2-mini-wallet-tag"><span>SHIPPER 98%</span><span style="color:#10b981;">&#9679;</span></div>
                <div class="av2-mini-wallet-val">${fmtMoney(netShipper)}</div>
                <div class="av2-mini-wallet-sub">Cair Bersih</div>
              </div>
            </div>
          </div>

          <div class="av2-kpi-quad">
            <div class="av2-glass-card av2-kpi-tile av14-orange-hero av2-lift" onclick="MeridianApp.setAdminTab('shipments')" style="cursor:pointer;">
              <div class="av2-tile-head">
                <span class="av2-tile-lbl">On-Time Rate</span>
                <span class="av2-tile-ico">&#10003;</span>
              </div>
              <div class="av2-tile-val av14-countup" data-target="${onTimeVal}" data-suffix="%" data-final="${onTimeVal}%">${onTimeVal}%</div>
              <div>
                <span class="av2-delta-pill">&uarr; ${m.delivered ?? 0} Tiba</span>
                <span class="av2-tile-sub" style="font-size:10.5px;margin-left:4px;">dari ${totalShip} kargo</span>
              </div>
            </div>

            <div class="av2-glass-card av2-kpi-tile av2-lift" onclick="MeridianApp.toggleUtilityDrawer('wallet', 'history')" style="cursor:pointer;">
              <div class="av2-tile-head">
                <span class="av2-tile-lbl">Komisi Meridian</span>
                <span class="av2-tile-ico">$</span>
              </div>
              <div class="av2-tile-val av14-countup" data-target="${kasBal}" data-prefix="$" data-final="${fmtMoney(kasBal)}">${fmtMoney(kasBal)}</div>
              <div>
                <span class="av2-delta-pill">+${fmtMoney(pendingFee)}</span>
                <span style="font-size:10.5px;color:var(--av-ink-3);margin-left:4px;">antrean</span>
              </div>
            </div>

            <div class="av2-glass-card av2-kpi-tile av2-lift" onclick="MeridianApp.setAdminTab('users')" style="cursor:pointer;">
              <div class="av2-tile-head">
                <span class="av2-tile-lbl">Akun Terverifikasi</span>
                <span class="av2-tile-ico">&#9733;</span>
              </div>
              <div class="av2-tile-val">${m.verified_users ?? 0}/${m.total_users ?? state.adminUsers.length}</div>
              <div>
                <span class="av2-delta-pill">5 Pulau</span>
                <span style="font-size:10.5px;color:var(--av-ink-3);margin-left:4px;">Shipper &amp; Buyer</span>
              </div>
            </div>

            <div class="av2-glass-card av2-kpi-tile av2-lift" onclick="MeridianApp.setAdminTab('shipments')" style="cursor:pointer;">
              <div class="av2-tile-head">
                <span class="av2-tile-lbl">Exception &amp; Delay</span>
                <span class="av2-tile-ico">!</span>
              </div>
              <div class="av2-tile-val">${m.open_exceptions ?? 0}</div>
              <div>
                <span class="av2-delta-pill ${(m.open_exceptions || 0) > 0 ? 'is-coral' : ''}">Delay ${m.delay_rate ?? 0}%</span>
                <span style="font-size:10.5px;color:var(--av-ink-3);margin-left:4px;">&ge;${state.delayThresholdHours}j</span>
              </div>
            </div>
          </div>

          <div class="av2-glass-card av2-lift" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
              <div>
                <div style="font-size:13.5px;font-weight:800;color:var(--av-ink-1);">Volume Kargo Mitra</div>
                <div style="font-size:11px;color:var(--av-ink-3);">Aktif vs kapasitas koridor</div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;font-size:10.5px;font-weight:700;color:var(--av-ink-2);">
                <span><span style="color:#f97316;">&#9679;</span> Aktif</span>
                <span><span style="color:var(--av-ink-2);">&#9679;</span> Kuota</span>
              </div>
            </div>
            <div style="position:relative;height:195px;width:100%;">
              <canvas id="chart-shipments-carrier"></canvas>
            </div>
          </div>
        </div>

        <!-- MIDDLE BENTO ROW: SLA PROGRESS + TREASURY/WEATHER CARDS | RECENT ACTIVITIES TABLE -->
        <div class="av2-mid-bento">
          <div class="av2-left-stack">
            <div class="av2-glass-card av2-lift">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span style="font-size:13px;font-weight:800;color:var(--av-ink-1);">Target Ketepatan SLA Jaringan</span>
                <span style="font-size:11px;font-weight:700;color:#f97316;">${onTimeVal}% On-Time</span>
              </div>
              <div class="av2-limit-track">
                <div class="av2-limit-fill" style="width:${Math.min(100, Math.max(8, onTimeVal))}%;"></div>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--av-ink-3);font-weight:600;">
                <span>${m.total_locations ?? 17} Pelabuhan/Bandara &middot; ${m.total_carriers ?? 11} Armada</span>
                <span>${m.total_products ?? 11} Kopi Nusantara</span>
              </div>
            </div>

            <div class="av2-glass-card av2-lift">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span style="font-size:13px;font-weight:800;color:var(--av-ink-1);">Kartu Kas &amp; Cuaca Hub</span>
                <button type="button" class="av2-seg-btn" style="padding:4px 10px;border:1px solid var(--av-card-border);" onclick="MeridianApp.openMapModal()">+ Peta 3D</button>
              </div>
              <div class="av2-metal-cards">
                <div class="av2-metal-card is-charcoal" onclick="MeridianApp.toggleUtilityDrawer('wallet', 'history')" style="cursor:pointer;">
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:800;opacity:0.84;">
                    <span>MERIDIAN TREASURY</span>
                    <span>2% FEE</span>
                  </div>
                  <div class="mono" style="font-size:19px;font-weight:800;margin:6px 0 2px;">${fmtMoney(kasBal)}</div>
                  <div class="mono" style="font-size:10px;opacity:0.8;">${esc(formatMemberCode(state.user))} &middot; USD</div>
                </div>

                <div class="av2-metal-card is-teal" id="av2-weather-body" onclick="MeridianApp.cycleAdminWeatherPort()" style="cursor:pointer;" title="Klik untuk melihat cuaca pelabuhan pulau berikutnya">
                  <div style="font-size:10px;font-weight:800;opacity:0.92;">CUACA PELABUHAN</div>
                  <div style="font-size:18px;font-weight:800;">Memuat...</div>
                  <div style="font-size:10px;opacity:0.88;">Open-Meteo Live</div>
                </div>
              </div>
            </div>
          </div>

          <div class="av2-glass-card av2-lift">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
              <div>
                <div style="font-size:14px;font-weight:800;color:var(--av-ink-1);">Pengiriman &amp; Aktivitas Kargo Terbaru</div>
                <div style="font-size:11px;color:var(--av-ink-3);">Klik baris pengiriman untuk membuka rincian segel, rute 7 tahap &amp; escrow</div>
              </div>
              <div class="av2-table-search">
                <input type="text" class="av2-mini-search" value="${esc(adminV2ActivityQuery)}" placeholder="Cari resi atau komoditas..." oninput="MeridianApp.filterAdminV2Activities(this.value)">
                <button type="button" class="av2-pill-light" style="padding:6px 12px;font-size:11.5px;" onclick="MeridianApp.setAdminTab('shipments')">Semua &nearr;</button>
              </div>
            </div>
            <div style="overflow-x:auto;">
              <table class="av2-act-table">
                <thead>
                  <tr>
                    <th>No. Resi</th>
                    <th>Komoditas &amp; Koridor</th>
                    <th>Escrow (Fee 2%)</th>
                    <th>Status</th>
                    <th>ETA</th>
                  </tr>
                </thead>
                <tbody id="av2-recent-shipments-tbody">
                  ${buildAdminV2RecentRowsHtml()}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- BOTTOM ANALYTICS BENTO ROW: STATUS DONUT + BREAKDOWN | AUDIT LOGS -->
        <div class="av2-bot-bento">
          <div class="av2-glass-card av2-lift">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <div>
                <div style="font-size:13.5px;font-weight:800;color:var(--av-ink-1);">Distribusi Status Pengiriman</div>
                <div style="font-size:11px;color:var(--av-ink-3);">Komposisi real-time per tahapan siklus kargo</div>
              </div>
              <span class="av2-top-code">${totalShip} Total</span>
            </div>
            <div style="display:grid;grid-template-columns:150px 1fr;align-items:center;gap:16px;">
              <div style="position:relative;height:145px;width:145px;margin:0 auto;">
                <canvas id="chart-shipments-status"></canvas>
              </div>
              <div class="av2-cat-bars">
                ${statusBreak.map(sb => {
                  const pct = totalShip > 0 ? Math.round((sb.count / totalShip) * 100) : 0;
                  return `
                    <div class="av2-cat-row">
                      <span style="font-weight:700;color:var(--av-ink-2);"><span style="color:${sb.color};">&#9679;</span> ${esc(sb.label)}</span>
                      <div class="av2-cat-track"><div class="av2-cat-fill" style="width:${pct}%;background:${sb.color};"></div></div>
                      <strong class="mono" style="text-align:right;color:var(--av-ink-1);">${sb.count} (${pct}%)</strong>
                    </div>`;
                }).join('')}
              </div>
            </div>
          </div>

          <div class="av2-glass-card av2-lift">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <div>
                <div style="font-size:13.5px;font-weight:800;color:var(--av-ink-1);">Jejak Audit &amp; Aktivitas Sistem</div>
                <div style="font-size:11px;color:var(--av-ink-3);">Catatan permanen perubahan status, mutasi jaminan &amp; verifikasi</div>
              </div>
              <button type="button" class="av2-pill-light" style="padding:5px 11px;font-size:11px;" onclick="MeridianApp.setAdminTab('audit')">Semua Log &rarr;</button>
            </div>
            ${state.auditLogs.length === 0
              ? `<div style="font-size:12px;color:var(--av-ink-3);padding:12px 0;">Belum ada riwayat aktivitas transaksi.</div>`
              : state.auditLogs.slice(0, 4).map(l => `
                  <div style="padding:8px 0;border-bottom:1px solid var(--av-card-border);display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;">
                    <div>
                      <strong style="color:var(--av-ink-1);">${esc(l.user?.name || 'Sistem')}</strong>
                      <span class="av2-top-code" style="margin-left:6px;">${esc(l.action)}</span>
                    </div>
                    <span class="mono" style="font-size:11px;color:var(--av-ink-3);">${fmtDateTime(l.created_at)}</span>
                  </div>`).join('')}
          </div>
        </div>
      `;
      setTimeout(() => {
        renderAdminOverviewCharts();
        loadAdminV2PortWeather(false);
        animateAdminV14Numbers();
      }, 25);
    } else if (state.adminTab === 'users') {
      const editU = state.editingUserId ? state.adminUsers.find(u => u.id === state.editingUserId) : null;
      const formCard = editU
        ? `
          <div class="surface-card card-pad" style="margin-bottom:18px;border-color:var(--primary);">
            <div class="section-bar">
              <div class="section-title">Edit Data &amp; Verifikasi: ${esc(editU.name)}</div>
              <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.editAdminUser(null)">Batal</button>
            </div>
            <form onsubmit="MeridianApp.handleAdminUpdateUser(event, ${editU.id})">
              <div class="form-grid-3">
                <div class="field"><label>Nama Lengkap</label><input id="adm-eu-name" class="input" required value="${esc(editU.name)}"></div>
                <div class="field"><label>Email</label><input id="adm-eu-email" type="email" class="input" required value="${esc(editU.email)}"></div>
                <div class="field"><label>No. Telepon / WA</label><input id="adm-eu-phone" class="input" value="${esc(editU.phone || '')}"></div>
              </div>
              <div class="form-grid-3">
                <div class="field"><label>Perusahaan / Koperasi</label><input id="adm-eu-company" class="input" value="${esc(editU.company_name || '')}"></div>
                <div class="field"><label>No. Identitas (NIB/NPWP)</label><input id="adm-eu-idnum" class="input mono" value="${esc(editU.identity_number || '')}"></div>
                <div class="field"><label>Kota / Negara</label><input id="adm-eu-city" class="input" value="${esc(editU.city || '')}"></div>
              </div>
              <div class="form-grid-3">
                <div class="field">
                  <label>Peran Akun</label>
                  <select id="adm-eu-role" class="select">
                    ${['shipper', 'buyer', 'operator', 'admin', 'surveyor'].map(r => `<option value="${r}" ${getEffectiveRole(editU) === r ? 'selected' : ''}>${esc(ROLE_ID[r] || r)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>Cabang Tugas Operator</label>
                  <select id="adm-eu-loc" class="select">
                    <option value="">Semua Cabang</option>
                    ${state.locations.map(l => `<option value="${l.id}" ${Number(editU.location_id) === l.id ? 'selected' : ''}>${esc(l.code)} · ${esc(l.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="field"><label>Ganti Kata Sandi (Opsional)</label><input id="adm-eu-pass" type="password" class="input" minlength="6" placeholder="Kosongkan jika tetap"></div>
              </div>
              <button type="submit" class="btn btn-primary">Simpan Perubahan Pengguna</button>
            </form>
          </div>`
        : `
          <div class="surface-card card-pad" style="margin-bottom:18px;">
            <div class="section-title" style="margin-bottom:12px;">Buat Akun Baru (Khusus Admin — Termasuk Operator Cabang)</div>
            <form onsubmit="MeridianApp.handleAdminAddUser(event)">
              <div class="form-grid-4">
                <div class="field"><label>Nama Lengkap <span class="req">*</span></label><input id="adm-u-name" class="input" required placeholder="Nama petugas / perusahaan"></div>
                <div class="field"><label>Email <span class="req">*</span></label><input id="adm-u-email" type="email" class="input" required placeholder="petugas@meridian.id"></div>
                <div class="field"><label>No. Telepon / WA</label><input id="adm-u-phone" class="input" placeholder="+62 812 xxxx"></div>
                <div class="field"><label>Kata Sandi <span class="req">*</span></label><input id="adm-u-pass" type="password" class="input" required minlength="6" placeholder="Min 6 karakter"></div>
              </div>
              <div class="form-grid-3">
                <div class="field"><label>Perusahaan / Kantor</label><input id="adm-u-company" class="input" placeholder="Cabang / Perusahaan"></div>
                <div class="field">
                  <label>Peran Akun</label>
                  <select id="adm-u-role" class="select">
                    <option value="operator">Operator Cabang</option>
                    <option value="shipper">Pengirim (Shipper / Eksportir)</option>
                    <option value="buyer">Pembeli (Buyer / Importir)</option>
                    <option value="admin">Administrator</option>
                    <option value="surveyor">Pemeriksa Mutu</option>
                  </select>
                </div>
                <div class="field">
                  <label>Cabang Pelabuhan / Bandara (Operator)</label>
                  <select id="adm-u-loc" class="select">
                    <option value="">Global / Semua Cabang</option>
                    ${state.locations.map(l => `<option value="${l.id}">${esc(l.code)} · ${esc(l.name)}</option>`).join('')}
                  </select>
                </div>
              </div>
              <button type="submit" class="btn btn-primary">+ Daftarkan Akun Baru</button>
            </form>
          </div>`;

      main.innerHTML = formCard + `
        <div class="surface-card table-card">
          <div class="card-pad" style="padding-bottom:12px;"><div class="section-title">Daftar Seluruh Akun &amp; Status Identitas (${state.adminUsers.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Nama &amp; Perusahaan</th>
                  <th>Kontak &amp; Identitas</th>
                  <th>Peran &amp; Cabang</th>
                  <th>Verifikasi</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${state.adminUsers.map(u => `
                  <tr>
                    <td>
                      <strong>${esc(u.name)}</strong>
                      <div class="muted-sm">${esc(u.company_name || '—')}</div>
                    </td>
                    <td>
                      <div class="mono" style="font-size:12.5px;">${esc(u.email)}</div>
                      <div class="muted-sm">${esc(u.phone || 'Belum isi telepon')} · ${esc(u.identity_number || 'Belum isi NIB')}</div>
                    </td>
                    <td>
                      ${userRoleBadge(u)}
                      <div class="muted-sm" style="margin-top:3px;">${u.branch_location ? esc(u.branch_location.name) : (u.country || 'Semua Wilayah')}</div>
                    </td>
                    <td>
                      ${u.is_verified ? '<span class="verified-badge">Terverifikasi</span>' : '<span class="badge badge-warn">Belum Diverifikasi</span>'}
                    </td>
                    <td>
                      <div class="btn-group">
                        <button type="button" class="btn btn-sm ${u.is_verified ? 'btn-outline' : 'btn-ok'}" onclick="MeridianApp.handleAdminToggleVerify(${u.id})">${u.is_verified ? 'Cabut' : 'Verifikasi'}</button>
                        <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.editAdminUser(${u.id})">Edit</button>
                      </div>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.adminTab === 'shipments') {
      main.innerHTML = renderShipmentsFullTable('admin', 'Seluruh Data Pengiriman di Sistem');
    } else if (state.adminTab === 'products') {
      main.innerHTML = `
        <div class="section-bar">
          <div class="section-title">Direktori Kopi Nusantara 5 Pulau (${state.exportProducts.length} Item · Non-Marketplace Tanpa Harga)</div>
        </div>
        <div class="surface-card table-card">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Produk Kopi</th>
                  <th>Pulau &amp; Daerah</th>
                  <th>Jenis Biji</th>
                  <th>Pelabuhan / Bandara Muat</th>
                  <th>Akun Pengirim (Shipper)</th>
                </tr>
              </thead>
              <tbody>
                ${state.exportProducts.map(p => {
                  const thumb = parseProductImages(p)[0] || '/assets/images/coffee/gayo-beans.jpg';
                  const shpCode = formatMemberCode(p.shipper);
                  return `
                  <tr>
                    <td>
                      <div style="display:flex;align-items:center;gap:10px;">
                        <img src="${esc(thumb)}" alt="${esc(p.name)}" style="width:48px;height:36px;object-fit:cover;border-radius:8px;border:1px solid rgba(255,255,255,0.18);flex-shrink:0;">
                        <div>
                          <strong>${esc(p.name)}</strong>
                          <div class="muted-sm">${esc(p.process_method || '')}</div>
                        </div>
                      </div>
                    </td>
                    <td><span class="badge badge-sky">Pulau ${esc(p.island)}</span><div class="muted-sm">${esc(p.region)}</div></td>
                    <td>${esc(p.bean_type)}</td>
                    <td class="mono" style="font-size:12.5px;">${esc(p.origin_location?.code || '—')} · ${esc(p.origin_location?.name || '—')}</td>
                    <td>
                      <div>
                        <a class="text-link" onclick="MeridianApp.openUserProfileModal(${p.shipper_id})">${esc(p.shipper?.company_name || p.shipper?.name || 'Pengirim')}</a>
                        ${p.shipper?.is_verified ? ' <span class="verified-badge">Terverifikasi</span>' : ''}
                      </div>
                      <div class="muted-sm mono" style="margin-top:2px;">${esc(shpCode)} · ${esc(p.shipper?.email || '')}</div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.adminTab === 'locations') {
      const editL = state.editingLocationId ? state.locations.find(l => l.id === state.editingLocationId) : null;
      const locForm = editL
        ? `
          <div class="surface-card card-pad" style="margin-bottom:18px;border-color:var(--primary);">
            <div class="section-bar"><div class="section-title">Edit Lokasi: ${esc(editL.code)}</div><button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.editAdminLocation(null)">Batal</button></div>
            <form onsubmit="MeridianApp.handleAdminUpdateLocation(event, ${editL.id})">
              <div class="form-grid-4">
                <div class="field"><label>Kode</label><input id="adm-el-code" class="input mono" required value="${esc(editL.code)}"></div>
                <div class="field"><label>Nama Pelabuhan / Bandara</label><input id="adm-el-name" class="input" required value="${esc(editL.name)}"></div>
                <div class="field"><label>Tipe</label><select id="adm-el-type" class="select">${['PORT', 'AIRPORT', 'HUB', 'WAREHOUSE'].map(t => `<option value="${t}" ${editL.type === t ? 'selected' : ''}>${t === 'AIRPORT' ? 'Bandara Pesawat' : 'Pelabuhan Kapal'}</option>`).join('')}</select></div>
                <div class="field"><label>Pulau / Wilayah</label><input id="adm-el-island" class="input" value="${esc(editL.island || '')}"></div>
              </div>
              <div class="form-grid-3">
                <div class="field"><label>Negara</label><input id="adm-el-country" class="input" required value="${esc(editL.country)}"></div>
                <div class="field"><label>Lintang (Latitude)</label><input id="adm-el-lat" type="number" step="0.0001" class="input mono" required value="${editL.latitude}"></div>
                <div class="field"><label>Bujur (Longitude)</label><input id="adm-el-lng" type="number" step="0.0001" class="input mono" required value="${editL.longitude}"></div>
              </div>
              <button type="submit" class="btn btn-primary">Simpan Perubahan Lokasi</button>
            </form>
          </div>`
        : `
          <div class="surface-card card-pad" style="margin-bottom:18px;">
            <div class="section-title" style="margin-bottom:12px;">Tambah Pelabuhan Kapal / Bandara Kargo Mitra</div>
            <form onsubmit="MeridianApp.handleAdminAddLocation(event)">
              <div class="form-grid-4">
                <div class="field"><label>Kode Resmi <span class="req">*</span></label><input id="adm-l-code" class="input mono" required maxlength="10" placeholder="IDSUB"></div>
                <div class="field"><label>Nama Lokasi <span class="req">*</span></label><input id="adm-l-name" class="input" required placeholder="Pelabuhan Tanjung Perak"></div>
                <div class="field"><label>Jalur</label><select id="adm-l-type" class="select"><option value="PORT">Pelabuhan Kapal (Laut)</option><option value="AIRPORT">Bandara Kargo (Udara)</option></select></div>
                <div class="field"><label>Pulau / Wilayah</label><input id="adm-l-island" class="input" placeholder="Sumatra / Jawa / Internasional"></div>
              </div>
              <div class="form-grid-3">
                <div class="field"><label>Negara <span class="req">*</span></label><input id="adm-l-country" class="input" required value="Indonesia"></div>
                <div class="field"><label>Lintang <span class="req">*</span></label><input id="adm-l-lat" type="number" step="0.0001" class="input mono" required placeholder="-7.2333"></div>
                <div class="field"><label>Bujur <span class="req">*</span></label><input id="adm-l-lng" type="number" step="0.0001" class="input mono" required placeholder="112.7500"></div>
              </div>
              <button type="submit" class="btn btn-primary">+ Tambah ke Jaringan Peta</button>
            </form>
          </div>`;

      main.innerHTML = locForm + `
        <div class="surface-card table-card">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Kode</th><th>Nama Pelabuhan / Bandara</th><th>Pulau / Wilayah</th><th>Jalur</th><th>Koordinat</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.locations.map(l => `
                  <tr>
                    <td class="mono" style="font-weight:700;color:var(--primary);">${esc(l.code)}</td>
                    <td><strong>${esc(l.name)}</strong><div class="muted-sm">${esc(l.country)}</div></td>
                    <td><span class="badge ${l.island === 'Internasional' ? 'badge-neutral' : 'badge-sky'}">${esc(l.island || '—')}</span></td>
                    <td><span class="badge ${l.type === 'AIRPORT' ? 'badge-indigo' : 'badge-ok'}">${l.type === 'AIRPORT' ? 'Bandara Pesawat' : 'Pelabuhan Kapal'}</span></td>
                    <td class="mono muted-sm">${Number(l.latitude).toFixed(3)}, ${Number(l.longitude).toFixed(3)}</td>
                    <td>
                      <div class="btn-group">
                        <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.openMapAtPort(${l.latitude}, ${l.longitude}, '${esc(l.name)}', '${esc(l.code)}')">Lihat Peta</button>
                        <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.editAdminLocation(${l.id})">Edit</button>
                      </div>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.adminTab === 'carriers') {
      const editC = state.editingCarrierId ? state.adminCarriers.find(c => c.id === state.editingCarrierId) : null;
      const carForm = editC
        ? `
          <div class="surface-card card-pad" style="margin-bottom:18px;border-color:var(--primary);">
            <div class="section-bar"><div class="section-title">Edit Mitra: ${esc(editC.code)}</div><button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.editAdminCarrier(null)">Batal</button></div>
            <form onsubmit="MeridianApp.handleAdminUpdateCarrier(event, ${editC.id})">
              <div class="form-grid-4">
                <div class="field"><label>Kode</label><input id="adm-ec-code" class="input mono" required value="${esc(editC.code)}"></div>
                <div class="field"><label>Nama Mitra</label><input id="adm-ec-name" class="input" required value="${esc(editC.name)}"></div>
                <div class="field"><label>Jalur</label><select id="adm-ec-mode" class="select">${['SEA', 'AIR', 'LAND'].map(m => `<option value="${m}" ${editC.transport_mode === m ? 'selected' : ''}>${esc(MODE_ID[m])}</option>`).join('')}</select></div>
                <div class="field"><label>Email Kontak</label><input id="adm-ec-email" type="email" class="input" value="${esc(editC.contact_email || '')}"></div>
              </div>
              <button type="submit" class="btn btn-primary">Simpan Perubahan</button>
            </form>
          </div>`
        : `
          <div class="surface-card card-pad" style="margin-bottom:18px;">
            <div class="section-title" style="margin-bottom:12px;">Tambah Mitra Kapal Laut / Pesawat Udara / Armada Truk</div>
            <form onsubmit="MeridianApp.handleAdminAddCarrier(event)">
              <div class="form-grid-4">
                <div class="field"><label>Kode <span class="req">*</span></label><input id="adm-c-code" class="input mono" required maxlength="10" placeholder="SPIL"></div>
                <div class="field"><label>Nama Perusahaan <span class="req">*</span></label><input id="adm-c-name" class="input" required placeholder="Salam Pacific Indonesia Lines"></div>
                <div class="field"><label>Jalur</label><select id="adm-c-mode" class="select"><option value="SEA">Kapal Laut (Mitra)</option><option value="AIR">Pesawat Kargo (Mitra)</option><option value="LAND">Truk Darat (Armada Sendiri)</option></select></div>
                <div class="field"><label>Email Kontak</label><input id="adm-c-email" type="email" class="input" placeholder="cargo@perusahaan.id"></div>
              </div>
              <button type="submit" class="btn btn-primary">+ Tambah Mitra</button>
            </form>
          </div>`;

      main.innerHTML = carForm + `
        <div class="surface-card table-card">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Kode</th><th>Nama Mitra Pengangkut</th><th>Jalur</th><th>Kontak</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.adminCarriers.map(c => `
                  <tr>
                    <td class="mono" style="font-weight:700;color:var(--primary);">${esc(c.code)}</td>
                    <td><strong>${esc(c.name)}</strong><div class="muted-sm">${c.shipments_count || 0} pengiriman tercatat</div></td>
                    <td>${modeBadge(c.transport_mode)}</td>
                    <td class="muted-sm">${esc(c.contact_email || '—')}</td>
                    <td><span class="badge ${c.is_active ? 'badge-ok' : 'badge-danger'}">${c.is_active ? 'Aktif' : 'Nonaktif'}</span></td>
                    <td>
                      <div class="btn-group">
                        <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.editAdminCarrier(${c.id})">Edit</button>
                        <button type="button" class="btn btn-sm ${c.is_active ? 'btn-danger-soft' : 'btn-ok'}" onclick="MeridianApp.handleAdminToggleCarrier(${c.id})">${c.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                      </div>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.adminTab === 'support') {
      main.innerHTML = `
        <div class="section-bar">
          <div class="section-title">Kotak Bantuan &amp; Pengaduan Masuk (${state.supportTickets.length})</div>
        </div>
        ${state.supportTickets.length === 0
          ? `<div class="empty-box"><div class="empty-title">Belum Ada Laporan Bantuan Masuk</div><div class="empty-desc">Pesan yang dikirim pengguna melalui tombol <strong>Bantuan Admin</strong> akan tampil di sini agar dapat Anda tanggapi langsung.</div></div>`
          : state.supportTickets.map(t => `
              <div class="surface-card card-pad" style="margin-bottom:14px;">
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
                  <div>
                    <span class="mono" style="font-weight:700;color:var(--primary);">${esc(t.ticket_code)}</span>
                    <span class="badge badge-neutral" style="margin-left:6px;">${esc(t.category)}</span>
                    <span class="badge ${t.status === 'RESOLVED' ? 'badge-ok' : 'badge-warn'}" style="margin-left:6px;">${t.status === 'RESOLVED' ? 'Selesai Dijawab' : 'Menunggu Balasan Admin'}</span>
                  </div>
                  <span class="mono muted-sm">${fmtDateTime(t.created_at)}</span>
                </div>
                <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${esc(t.subject)}</div>
                <div class="muted-sm" style="margin-bottom:8px;">Pengirim: <strong>${esc(t.guest_name)}</strong> (${esc(ROLE_ID[t.user_role] || t.user_role || 'Publik')}) &middot; Kontak: ${esc(t.guest_contact)}</div>
                <div style="background:var(--bg-subtle);padding:12px;border-radius:8px;border:1px solid var(--border);margin-bottom:12px;">${esc(t.message)}</div>
                ${t.admin_reply
                  ? `<div class="alert-box alert-ok" style="margin-bottom:0;"><strong>Balasan Admin (${fmtDateTime(t.replied_at)}):</strong><br>${esc(t.admin_reply)}</div>`
                  : `<form onsubmit="MeridianApp.handleAdminReplyTicket(event, ${t.id})" style="display:flex;gap:10px;flex-wrap:wrap;">
                       <input id="reply-ticket-${t.id}" class="input" style="flex:1;min-width:220px;" required placeholder="Tulis balasan bantuan untuk pengguna ini...">
                       <button type="submit" class="btn btn-primary">Kirim Balasan &amp; Selesaikan</button>
                     </form>`}
              </div>`).join('')}
      `;
    } else if (state.adminTab === 'audit') {
      const kasBal = Number(m.platform_revenue_usd ?? state.wallet.balance_usd ?? 0);
      const pendingFee = Number(m.pending_fee_usd ?? 0);
      const escrowVol = Number(m.escrow_volume_usd ?? 0);
      const feeRate = m.platform_fee_rate ?? state.platformFeePercent ?? 2;
      const totalProjected = Math.max(1, kasBal + pendingFee);
      const realizedPct = Math.min(100, Math.max(12, Math.round((kasBal / totalProjected) * 100)));

      main.innerHTML = `
        <div class="av14-program-grid">
          <div class="av14-hero-banner">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                <span class="av14-frosted-chip">&#9733; PROGRAM KOMISI PIHAK KETIGA &middot; ${feeRate}%</span>
                <span class="av14-frosted-chip">ESCROW AKTIF</span>
              </div>
              <div style="font-size:32px;font-weight:800;letter-spacing:-0.03em;margin:14px 0 4px;" class="av14-countup" data-target="${kasBal}" data-prefix="$" data-final="${fmtMoney(kasBal)}">${fmtMoney(kasBal)}</div>
              <div style="font-size:12.5px;opacity:0.92;">Pendapatan komisi terealisasi dari total volume kontrak <strong>${fmtMoney(escrowVol)}</strong> (antrean komisi berjalan: <strong>+${fmtMoney(pendingFee)}</strong>)</div>
            </div>

            <div>
              <div class="av14-hero-bar"><div style="width:${realizedPct}%;"></div></div>
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <span style="font-size:11.5px;font-weight:700;opacity:0.92;">Realisasi Kas Admin (${realizedPct}%)</span>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" onclick="MeridianApp.exportAdminReportCsv()" style="border:none;border-radius:999px;padding:8px 15px;background:#ffffff;color:#0f172a;font-size:12px;font-weight:800;cursor:pointer;">&darr; Export CSV</button>
                  <button type="button" onclick="MeridianApp.toggleUtilityDrawer('wallet', 'history')" style="border:1px solid rgba(255,255,255,0.45);border-radius:999px;padding:8px 15px;background:rgba(255,255,255,0.18);color:#ffffff;font-size:12px;font-weight:700;cursor:pointer;">&nearr; Mutasi Kas</button>
                </div>
              </div>
            </div>
          </div>

          <div class="av2-glass-card av2-lift" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="font-size:14px;font-weight:800;color:var(--av-ink-1);margin-bottom:4px;">Standar Pembagian Rekening Jaminan</div>
              <div style="font-size:11.5px;color:var(--av-ink-3);margin-bottom:12px;">Transparansi otomatis tiga pihak Meridian CargoTrace</div>
              <div style="display:flex;flex-direction:column;gap:9px;font-size:12px;">
                <div style="padding:10px 12px;border-radius:13px;background:var(--av-card-sub);border:1px solid var(--av-card-border);display:flex;justify-content:space-between;align-items:center;">
                  <span><strong>Setoran Pembeli (Buyer)</strong><div style="font-size:11px;color:var(--av-ink-3);">Ditahan aman selama pelayaran</div></span>
                  <strong class="mono" style="color:var(--av-ink-1);">100%</strong>
                </div>
                <div style="padding:10px 12px;border-radius:13px;background:var(--av-card-sub);border:1px solid var(--av-card-border);display:flex;justify-content:space-between;align-items:center;">
                  <span><strong>Cair Bersih Pengirim (Shipper)</strong><div style="font-size:11px;color:var(--av-ink-3);">Otomatis saat status Tiba di Tujuan</div></span>
                  <strong class="mono" style="color:#10b981;">98%</strong>
                </div>
                <div style="padding:10px 12px;border-radius:13px;background:var(--av-card-sub);border:1px solid var(--av-card-border);display:flex;justify-content:space-between;align-items:center;">
                  <span><strong>Komisi Layanan Meridian</strong><div style="font-size:11px;color:var(--av-ink-3);">Masuk Kas Admin (${esc(formatMemberCode(state.user))})</div></span>
                  <strong class="mono" style="color:#f97316;">${feeRate}%</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="surface-card table-card">
          <div class="card-pad" style="padding-bottom:12px;"><div class="section-title">Riwayat Aktivitas &amp; Keamanan Sistem (${state.auditLogs.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Objek</th><th>IP</th></tr></thead>
              <tbody>
                ${state.auditLogs.length === 0
                  ? `<tr><td colspan="5" style="text-align:center;color:var(--ink-3);padding:24px;">Belum ada catatan audit.</td></tr>`
                  : state.auditLogs.map(l => `
                      <tr>
                        <td class="mono muted-sm">${fmtDateTime(l.created_at)}</td>
                        <td><strong>${esc(l.user?.name || 'Sistem')}</strong><div class="muted-sm">${esc(formatUserRole(l.user))}</div></td>
                        <td><span class="badge badge-neutral">${esc(l.action)}</span></td>
                        <td class="mono muted-sm">${esc((l.model_type || '').split('\\').pop())} #${esc(l.model_id)}</td>
                        <td class="mono muted-sm">${esc(l.ip_address || '-')}</td>
                      </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      setTimeout(() => animateAdminV14Numbers(), 20);
    } else if (state.adminTab === 'wa-gateway') {
      const gw = state.adminWaStatus || { reachable: false, connected: false, status: 'offline', status_label: 'Memeriksa status gateway...' };
      const otps = state.adminWaOtps || [];
      const st = gw.status || 'disconnected';
      const isConnected = Boolean(gw.connected);
      const pillCls = isConnected ? 'badge-ok' : (st === 'qr' || st === 'connecting' ? 'badge-warn' : 'badge-danger');
      const qrBoxHtml = isConnected
        ? `
          <div style="padding:18px;border:1px solid rgba(16,185,129,0.32);background:rgba(16,185,129,0.08);border-radius:14px;text-align:center;">
            <div style="font-size:15px;font-weight:800;color:#10b981;margin-bottom:4px;">WhatsApp Web Aktif &amp; Terhubung</div>
            <div class="mono" style="font-size:14px;font-weight:700;">+${esc(gw.phone_number || '-')} &middot; ${esc(gw.push_name || 'Perangkat Admin')}</div>
            <div class="muted-sm" style="margin-top:6px;">Siap mengirim OTP otomatis ke pendaftar berawalan nomor Indonesia (+62 / 08).</div>
          </div>`
        : gw.qr_data_url
          ? `
            <div style="display:flex;flex-direction:column;align-items:center;padding:18px;background:rgba(255,255,255,0.96);border-radius:16px;color:#0f172a;text-align:center;">
              <img src="${gw.qr_data_url}" alt="QR Code WhatsApp Web Meridian" style="width:230px;height:230px;display:block;border-radius:8px;">
              <div style="font-weight:800;font-size:13px;margin-top:10px;">Scan QR ini dari WhatsApp di HP Admin</div>
              <div style="font-size:11.5px;color:#475569;margin-top:3px;">Buka WhatsApp &rarr; Menu &#8942; / Pengaturan &rarr; Perangkat Tertaut &rarr; Tautkan Perangkat</div>
            </div>`
          : !gw.reachable
            ? `
              <div style="padding:16px;border:1px dashed var(--border);border-radius:12px;">
                <div style="font-weight:700;color:var(--danger);margin-bottom:6px;">Worker WA Web Node.js Belum Berjalan</div>
                <div class="muted-sm" style="line-height:1.55;margin-bottom:10px;">
                  Karena PHP/XAMPP tidak menjalankan socket WA Web langsung, nyalakan worker lokal terlebih dahulu dengan menjalankan berkas <code class="mono">start-wa-gateway.bat</code> atau perintah terminal:
                </div>
                <pre class="mono" style="margin:0;padding:10px 12px;border-radius:8px;background:rgba(15,23,42,0.08);font-size:11.5px;overflow:auto;">npm --prefix wa-gateway start</pre>
              </div>`
            : `
              <div style="padding:18px;border:1px dashed var(--border);border-radius:12px;text-align:center;">
                <div style="font-weight:700;margin-bottom:4px;">${esc(gw.status_label || 'Menunggu Koneksi WA Web')}</div>
                <div class="muted-sm">Klik tombol <strong>Hubungkan &amp; Tampilkan QR</strong> di atas untuk memulai sesi tautan WhatsApp Web.</div>
              </div>`;

      main.innerHTML = `
        <div class="av2-head-bar">
          <div>
            <h2 class="av2-greeting">Gateway WhatsApp Web (OTP Pendaftaran)</h2>
            <div class="av2-greeting-sub">Tautkan 1 perangkat WhatsApp operasional via QR Code untuk mengirim kode OTP otomatis ke mitra Indonesia (+62).</div>
          </div>
          <div class="av2-seg-bar">
            <button type="button" class="av2-seg-btn" onclick="MeridianApp.loadAdminWaStatus()">Refresh Status</button>
            <button type="button" class="av2-seg-btn is-dark" onclick="MeridianApp.connectAdminWa(${st === 'error' || st === 'logged_out' ? 'true' : 'false'})">${isConnected ? 'Sinkron Ulang Sesi' : 'Hubungkan &amp; Tampilkan QR'}</button>
            ${isConnected || st === 'qr' ? `<button type="button" class="av2-seg-btn" style="color:var(--danger);" onclick="MeridianApp.disconnectAdminWa()">Putuskan Sesi WA</button>` : ''}
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:16px;">
          <div class="surface-card">
            <div class="card-pad">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
                <div class="section-title" style="margin:0;">Status Tautan Perangkat</div>
                <span class="badge ${pillCls}">${esc(gw.status_label || st)}</span>
              </div>
              ${qrBoxHtml}
              ${gw.last_error ? `<div class="muted-sm" style="margin-top:10px;color:var(--danger);">Catatan: ${esc(gw.last_error)}</div>` : ''}
            </div>
          </div>

          <div class="surface-card">
            <div class="card-pad">
              <div class="section-title" style="margin-bottom:8px;">Uji Kirim OTP WhatsApp &amp; Aturan Verifikasi</div>
              <div class="muted-sm" style="margin-bottom:12px;line-height:1.55;">
                <strong>Aturan Pintar Lintas Negara:</strong><br>
                1. Nomor <strong>Indonesia (+62 / 08xx)</strong> wajib verifikasi ganda: <strong>OTP WhatsApp + OTP Gmail</strong>.<br>
                2. Nomor <strong>Luar Negeri (+1, +44, +31, +65, dst.)</strong> otomatis diverifikasi lewat <strong>OTP Gmail saja</strong>.
              </div>
              <form onsubmit="MeridianApp.sendAdminWaTest(event)" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                <input id="admin-wa-test-phone" type="text" class="input" required placeholder="Cth: +6281234567890" style="flex:1;min-width:200px;">
                <button type="submit" id="btn-admin-wa-test" class="btn btn-primary" ${isConnected || gw.driver === 'log' ? '' : 'disabled'}>Kirim Uji OTP</button>
              </form>
              <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--ink-3);">
                <span>Driver: <strong class="mono">${esc(gw.driver || 'node')}</strong></span>
                <span>OTP Terkirim (sesi ini): <strong class="mono">${esc(gw.messages_sent ?? 0)}</strong></span>
              </div>
            </div>
          </div>
        </div>

        <div class="surface-card table-card">
          <div class="card-pad" style="padding-bottom:12px;"><div class="section-title">Riwayat Pengiriman OTP Pendaftaran Akun Terbaru (${otps.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Waktu</th><th>Pendaftar</th><th>Kontak (Disamarkan)</th><th>Jalur Verifikasi</th><th>Kirim Email</th><th>Kirim WA</th><th>Status</th></tr></thead>
              <tbody>
                ${otps.length === 0
                  ? `<tr><td colspan="7" style="text-align:center;color:var(--ink-3);padding:22px;">Belum ada aktivitas OTP pendaftaran.</td></tr>`
                  : otps.map(o => {
                      const stCls = o.status === 'VERIFIED' ? 'badge-ok' : (o.status === 'EXPIRED' ? 'badge-neutral' : 'badge-warn');
                      return `
                        <tr>
                          <td class="mono muted-sm">${fmtDateTime(o.created_at)}</td>
                          <td><strong>${esc(o.name)}</strong><div class="muted-sm">${esc(o.customer_type === 'buyer' ? 'Pembeli' : 'Pengirim')}</div></td>
                          <td class="mono muted-sm">${esc(o.email_masked)}<br>${esc(o.phone_masked || '-')}</td>
                          <td><span class="badge ${o.channel_mode === 'dual' ? 'badge-sky' : 'badge-neutral'}">${o.channel_mode === 'dual' ? 'Dual (Gmail + WA)' : 'Gmail Saja (LN)'}</span></td>
                          <td class="mono muted-sm">${esc(o.email_sent_status)}</td>
                          <td class="mono muted-sm">${esc(o.wa_sent_status)}</td>
                          <td><span class="badge ${stCls}">${esc(o.status)}</span></td>
                        </tr>`;
                    }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.adminTab === 'profile') {
      main.innerHTML = renderProfileEditorHtml();
    }
  }

  /* ========================================================================
     DASHBOARD 2: OPERATOR CABANG (/operator) — FULL-SCREEN WORKSPACE
     ======================================================================== */
  function renderOperatorConsole() {
    const main = document.getElementById('console-main');
    const branchInfo = state.user?.branch_location
      ? `Cabang Tugas: ${state.user.branch_location.name}`
      : 'Semua Pelabuhan & Bandara 5 Pulau';
    setHeader('Meja Kerja Operator Cabang (Layar Penuh)', branchInfo);

    if (state.operatorTab === 'pickups') {
      const pending = state.pickupRequests.filter(p => p.status !== 'CANCELLED');
      main.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Panggilan Cek Fisik Masuk</div>
            <div class="kpi-val" style="color:var(--warn);">${pending.filter(p => p.status === 'PENDING_INSPECTION').length}</div>
            <div class="kpi-sub">Dari tombol Buat Pengiriman Shipper</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Armada Truk Sedang Menjemput</div>
            <div class="kpi-val" style="color:var(--primary);">${pending.filter(p => p.status === 'OPERATOR_DISPATCHED').length}</div>
            <div class="kpi-sub">Mobil cabang menuju lokasi Pengirim</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Kargo Aktif</div>
            <div class="kpi-val">${state.stats.total_shipments ?? 0}</div>
            <div class="kpi-sub">${state.stats.in_transit ?? 0} sedang dalam perjalanan</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Gangguan Rute Aktif</div>
            <div class="kpi-val" style="color:${(state.stats.open_exceptions || 0) > 0 ? 'var(--danger)' : 'var(--ok)'};">${state.stats.open_exceptions ?? 0}</div>
            <div class="kpi-sub">Delay Rate: ${state.stats.delay_rate ?? 0}% &middot; Exception: ${state.stats.exception_rate ?? 0}%</div>
          </div>
        </div>

        <div class="section-bar">
          <div class="section-title">Panggilan Penjemputan &amp; Cek Fisik dari Pengirim (Shipper)</div>
          <div class="btn-group">
            ${state.user?.location_id ? `
              <button type="button" class="btn btn-sm ${!state.operatorBranchOnly ? 'btn-primary' : 'btn-outline'}" onclick="MeridianApp.setOperatorBranchFilter(false)">Semua Cabang</button>
              <button type="button" class="btn btn-sm ${state.operatorBranchOnly ? 'btn-primary' : 'btn-outline'}" onclick="MeridianApp.setOperatorBranchFilter(true)">Cabang Saya (${esc(state.user.branch_location?.code || '')})</button>` : ''}
            <button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.setOperatorTab('create')">+ Input Barang Langsung</button>
          </div>
        </div>

        ${pending.length === 0
          ? `<div class="empty-box">
               <div class="empty-title">Belum Ada Panggilan Cek Fisik dari Pengirim</div>
               <div class="empty-desc">Saat Pengirim (Shipper) menekan tombol <strong>Buat Pengiriman</strong>, lokasi penjemputan akan muncul di sini agar armada mobil cabang kita berangkat mengecek barang. Anda juga bisa langsung menginput barang baru.</div>
               <button type="button" class="btn btn-primary" onclick="MeridianApp.setOperatorTab('create')">+ Buka Formulir Input Barang Baru</button>
             </div>`
          : pending.map(p => {
              const pInfo = PICKUP_ID[p.status] || { text: p.status, cls: 'badge-neutral' };
              return `
                <div class="surface-card card-pad" style="margin-bottom:14px;">
                  <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
                    <div>
                      <span class="mono" style="font-weight:800;color:var(--primary);">${esc(p.request_code)}</span>
                      <span class="badge ${pInfo.cls}" style="margin-left:6px;">${esc(pInfo.text)}</span>
                      ${modeBadge(p.preferred_mode)}
                    </div>
                    <span class="mono muted-sm">${fmtDateTime(p.created_at)}</span>
                  </div>
                  <div class="form-grid-3" style="margin-bottom:12px;">
                    <div>
                      <div class="muted-sm">Pengirim &amp; Lokasi Jemput</div>
                      <strong><a class="text-link" onclick="MeridianApp.openUserProfileModal(${p.shipper_id})">${esc(p.shipper?.name || 'Pengirim')}</a></strong>
                      ${p.shipper ? `<span class="mono badge badge-neutral" style="margin-left:4px;">${esc(formatMemberCode(p.shipper))}</span>` : ''}
                      <div style="font-size:13px;">${esc(p.pickup_city)} — ${esc(p.pickup_address)}</div>
                    </div>
                    <div>
                      <div class="muted-sm">Barang &amp; Kesepakatan Jaminan</div>
                      <strong>${esc(formatPickupCargoLine(p))}</strong>
                      <div style="font-size:13px;">Pembeli: ${esc(p.buyer?.name || 'Belum dipilih')} ${p.buyer ? `<span class="mono" style="color:#7dd3fc;">(${esc(formatMemberCode(p.buyer))})</span>` : ''} &middot; Jaminan: <strong>${fmtMoney(p.agreed_escrow_usd)}</strong></div>
                    </div>
                    <div>
                      <div class="muted-sm">Cabang Muat &rarr; Tujuan &amp; Target</div>
                      <strong>${esc(p.branch_location?.name || '—')}</strong>
                      <div style="font-size:13px;">&rarr; ${esc(p.destination_location?.name || '—')} ${p.target_days ? `(Target ${p.target_days} hari)` : ''}</div>
                    </div>
                  </div>
                  ${p.scheduled_note ? `<div class="muted-sm" style="margin-bottom:10px;">Catatan janjian: "${esc(p.scheduled_note)}"</div>` : ''}
                  <div class="btn-group" style="flex-wrap:wrap;">
                    ${p.status === 'PENDING_INSPECTION' ? `<button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.handleDispatchTruck(${p.id})">Kirim Mobil Cabang ke Lokasi Shipper</button>` : ''}
                    ${p.status !== 'CONVERTED_TO_SHIPMENT' ? `<button type="button" class="btn btn-sm btn-ok" onclick="MeridianApp.prefillShipmentFromPickup(${p.id})">Selesai Cek Fisik &rarr; Input Manifest Resmi</button>` : `<span class="badge badge-ok">Resi Resmi: ${esc(p.shipment?.tracking_number || 'Tercatat')}</span>`}
                    <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.startChatWith(${p.shipper_id})">Chat Pengirim</button>
                  </div>
                </div>`;
            }).join('')}
      `;
    } else if (state.operatorTab === 'create') {
      const pkp = state.prefillPickupId ? state.pickupRequests.find(x => x.id === state.prefillPickupId) : null;
      const mode = resolvePickupTransportMode(pkp);
      const wantLocType = mode === 'AIR' ? 'AIRPORT' : 'PORT';
      const cargoSpecs = resolvePickupCargoSpecs(pkp);
      const today = new Date();
      const dep = new Date(today.getTime() + 86400000).toISOString().slice(0, 10);
      const arrDays = Number(pkp?.target_days) > 0 ? Number(pkp.target_days) : (mode === 'AIR' ? 5 : 18);
      const arr = new Date(today.getTime() + arrDays * 86400000).toISOString().slice(0, 10);
      const defaultIso = mode === 'AIR' ? '' : generateIso6346('MSKU');

      const modeLocations = state.locations.filter(l => l.type === wantLocType);
      const locPool = modeLocations.length > 0 ? modeLocations : state.locations;
      const rawOrigin = state.locations.find(l => l.id === Number(pkp?.branch_location_id || state.user?.location_id));
      const resolvedOrigin = (rawOrigin && rawOrigin.type === wantLocType)
        ? rawOrigin
        : (locPool.find(l => rawOrigin && l.island === rawOrigin.island) || locPool.find(l => l.island !== 'Internasional') || locPool[0]);
      const defaultOriginId = resolvedOrigin?.id;

      const rawDest = state.locations.find(l => l.id === Number(pkp?.destination_location_id));
      const resolvedDest = (rawDest && rawDest.type === wantLocType)
        ? rawDest
        : (locPool.find(l => rawDest && l.country === rawDest.country && l.id !== defaultOriginId)
          || locPool.find(l => l.code === (mode === 'AIR' ? 'USJFK' : 'USLAX'))
          || locPool.find(l => l.island === 'Internasional')
          || locPool[0]);
      const defaultDestId = resolvedDest?.id;

      const fullPickupAddr = pkp
        ? [pkp.pickup_address, pkp.pickup_city]
            .filter(Boolean)
            .reduce((acc, part) => (acc.toLowerCase().includes(String(part).toLowerCase()) ? acc : (acc ? `${acc}, ${part}` : part)), '')
        : (state.user?.city || '');
      const prefillNotes = pkp?.scheduled_note ? `Catatan Shipper: ${pkp.scheduled_note}` : '';
      const prefillShipper = pkp?.shipper || null;
      const prefillBuyer = pkp?.buyer || null;
      const pendingCalls = (state.pickupRequests || []).filter(p => !['CANCELLED', 'CONVERTED_TO_SHIPMENT'].includes(p.status));
      const recentInputs = (state.shipments || []).slice(0, 8);

      main.innerHTML = `
        <div class="op-counter-stats">
          <div class="op-stat-pill"><span>Panggilan Jemput</span><strong class="mono" style="color:var(--warn);">${pendingCalls.length}</strong></div>
          <div class="op-stat-pill"><span>Total Diinput</span><strong class="mono">${state.shipments.length}</strong></div>
          <div class="op-stat-pill"><span>Dalam Perjalanan</span><strong class="mono" style="color:var(--primary);">${state.stats.in_transit ?? state.shipments.filter(s => s.status === 'IN_TRANSIT').length}</strong></div>
          <div class="op-stat-pill"><span>Kendala Aktif</span><strong class="mono" style="color:${(state.stats.open_exceptions || 0) > 0 ? 'var(--danger)' : 'var(--ok)'};">${state.stats.open_exceptions ?? 0}</strong></div>
        </div>

        <div class="op-counter-shell">
        <div class="surface-card card-pad">
          <div class="section-bar">
            <div>
              <div class="section-title">Loket Input Barang &amp; Verifikasi Fisik Cabang</div>
              <div class="muted-sm">Catat hasil timbang, segel, dan manifest resmi — klik panggilan di kanan untuk auto-isi data Shipper.</div>
            </div>
            ${pkp ? `<span class="badge badge-sky">Dari Panggilan: ${esc(pkp.request_code)} &middot; ${mode === 'AIR' ? 'Jalur Udara' : 'Jalur Laut'} (${esc(pkp.pickup_city)})</span>` : ''}
          </div>

          <form id="op-create-form" onsubmit="MeridianApp.handleNewShipmentSubmit(event)">
            <input type="hidden" id="ns-pickup-req-id" value="${pkp ? pkp.id : ''}">
            <input type="hidden" id="ns-pickup-lat" value="${pkp?.pickup_latitude || ''}">
            <input type="hidden" id="ns-pickup-lng" value="${pkp?.pickup_longitude || ''}">

            <div class="form-grid-2" style="gap:20px;align-items:start;">
              <!-- KOLOM KIRI: SPESIFIKASI BARANG & VERIFIKASI FISIK -->
              <div style="background:var(--bg-subtle);padding:18px;border-radius:12px;border:1px solid var(--border);">
                <div style="font-weight:800;font-size:14px;color:var(--primary);margin-bottom:12px;">1. Hasil Penimbangan &amp; Spesifikasi Fisik Barang</div>
                <div class="form-grid-2">
                  <div class="field">
                    <label>Nama Komoditas / Barang <span class="req">*</span></label>
                    <input id="ns-item-name" class="input" required value="${esc(cargoSpecs.itemName)}" placeholder="Cth: Kopi Arabika Gayo Grade 1">
                    ${cargoSpecs.isLegacyNumericOnly ? `<span class="field-hint" style="color:var(--warn);">Angka ${Number(cargoSpecs.weightKg).toLocaleString('id-ID')} kg sudah dipindah ke Berat Sah — isi nama barang di sini.</span>` : ''}
                  </div>
                  <div class="field">
                    <label>Kategori Barang</label>
                    <select id="ns-category" class="select">
                      ${CARGO_CATEGORIES.map(cat => `<option value="${esc(cat)}" ${cargoSpecs.category === cat ? 'selected' : ''}>${esc(cat)}</option>`).join('')}
                    </select>
                  </div>
                </div>

                <div class="form-grid-3">
                  <div class="field">
                    <label>Jumlah Karung/Koli <span class="req">*</span></label>
                    <input id="ns-quantity" type="number" min="1" value="${cargoSpecs.quantity}" class="input mono" required>
                  </div>
                  <div class="field">
                    <label>Berat Sah (kg) <span class="req">*</span></label>
                    <input id="ns-weight" type="number" step="0.01" min="1" value="${cargoSpecs.weightKg}" class="input mono" required oninput="MeridianApp.syncOperatorWeightVolume(this.value)">
                    ${pkp && cargoSpecs.hasExplicitWeight ? `<span class="field-hint">Est. Shipper: ${Number(cargoSpecs.weightKg).toLocaleString('id-ID')} kg</span>` : ''}
                  </div>
                  <div class="field">
                    <label>Volume (m&sup3;)</label>
                    <input id="ns-volume" type="number" step="0.1" min="0.1" value="${cargoSpecs.volumeCbm}" class="input mono" oninput="this.dataset.manual='1'">
                  </div>
                </div>

                <div class="form-grid-2">
                  <div class="field">
                    <div class="field-label-bar">
                      <label for="ns-container" id="ns-container-label">${mode === 'AIR' ? 'Kontainer / ULD (ISO 6346)' : 'Nomor Kontainer (ISO 6346)'}</label>
                      <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.fillGeneratedIso()">Buat Otomatis</button>
                    </div>
                    <input id="ns-container" class="input mono" style="width:100%;" value="${defaultIso}" placeholder="${mode === 'AIR' ? 'Opsional untuk kargo udara' : 'Cth: MSKU1234565'}" oninput="MeridianApp.handleIsoLiveInput()">
                    <span class="field-hint" id="ns-iso-hint" style="color:${defaultIso ? 'var(--ok)' : 'var(--ink-3)'};">${defaultIso ? `Format ISO 6346 valid (${defaultIso})` : 'Opsional untuk pengiriman pesawat'}</span>
                  </div>
                  <div class="field">
                    <label for="ns-seal">Nomor Segel Pengaman</label>
                    <input id="ns-seal" class="input mono" value="SEAL-MRD-${Math.floor(1000 + Math.random() * 8999)}" placeholder="Cth: SEAL-BLW-8821">
                  </div>
                </div>

                <div class="field">
                  <label>Ceklis Verifikasi Fisik Pelabuhan (Anti-Penipuan)</label>
                  <div class="checklist-grid">
                    <label class="check-item"><input type="checkbox" id="chk-content" checked> Isi barang sesuai pesanan (bukan palsu)</label>
                    <label class="check-item"><input type="checkbox" id="chk-weight" checked> Berat tertimbang sah di timbangan</label>
                    <label class="check-item"><input type="checkbox" id="chk-dry" checked> Kemasan kering, bebas lembap/busuk</label>
                    <label class="check-item"><input type="checkbox" id="chk-seal" checked> Segel fisik terpasang utuh</label>
                    <label class="check-item"><input type="checkbox" id="chk-docs" checked> Surat izin ekspor awal lengkap</label>
                  </div>
                </div>
              </div>

              <!-- KOLOM KANAN: PIHAK TRANSAKSI, JALUR KAPAL/PESAWAT & RUTE -->
              <div style="background:var(--bg-subtle);padding:18px;border-radius:12px;border:1px solid var(--border);">
                <div style="font-weight:800;font-size:14px;color:var(--primary);margin-bottom:12px;">2. Pihak Transaksi, Jalur (Kapal/Pesawat) &amp; Jaminan</div>
                <div class="form-grid-2">
                  <div class="field">
                    <div class="field-label-bar">
                      <label for="ns-customer-code">ID Pengirim / Shipper <span class="req">*</span></label>
                      <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.lookupMemberInput('ns-customer', 'shipper', true)">Cek ID</button>
                    </div>
                    <input type="hidden" id="ns-customer" value="${prefillShipper?.id || ''}">
                    <input id="ns-customer-code" class="input mono" style="width:100%;" required value="${esc(prefillShipper ? formatMemberCode(prefillShipper) : '')}" placeholder="Cth: MRD-SHP-0008" oninput="MeridianApp.lookupMemberInput('ns-customer', 'shipper', false)">
                    <div id="ns-customer-preview">${renderMemberVerifiedCardHtml(prefillShipper, 'shipper')}</div>
                  </div>
                  <div class="field">
                    <div class="field-label-bar">
                      <label for="ns-buyer-code">ID Pembeli / Buyer <span class="req">*</span></label>
                      <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.lookupMemberInput('ns-buyer', 'buyer', true)">Cek ID</button>
                    </div>
                    <input type="hidden" id="ns-buyer" value="${prefillBuyer?.id || ''}">
                    <input id="ns-buyer-code" class="input mono" style="width:100%;" required value="${esc(prefillBuyer ? formatMemberCode(prefillBuyer) : '')}" placeholder="Cth: MRD-BYR-0013" oninput="MeridianApp.lookupMemberInput('ns-buyer', 'buyer', false)">
                    <div id="ns-buyer-preview">${renderMemberVerifiedCardHtml(prefillBuyer, 'buyer')}</div>
                  </div>
                </div>

                <div class="form-grid-2">
                  <div class="field">
                    <label>Jalur Pengiriman Utama <span class="req">*</span></label>
                    <select id="ns-mode" class="select" onchange="MeridianApp.handleModeChangeFilter(this.value)">
                      <option value="SEA" ${mode === 'SEA' ? 'selected' : ''}>Kapal Laut — Mitra Pelayaran (Reguler)</option>
                      <option value="AIR" ${mode === 'AIR' ? 'selected' : ''}>Pesawat Kargo — Mitra Udara (Cepat &le; 7 Hari)</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Perusahaan Kapal / Maskapai Mitra <span class="req">*</span></label>
                    <select id="ns-carrier" class="select" required>
                      ${(() => {
                        const filtered = state.carriers.filter(c => c.transport_mode === mode);
                        const list = filtered.length > 0 ? filtered : state.carriers.filter(c => c.transport_mode !== 'LAND');
                        const defCarrier = list[0];
                        return list.map(c => `<option value="${c.id}" ${defCarrier && c.id === defCarrier.id ? 'selected' : ''}>[${c.transport_mode === 'AIR' ? 'PESAWAT' : 'KAPAL'}] ${esc(c.name)}</option>`).join('');
                      })()}
                    </select>
                  </div>
                </div>

                <div class="field">
                  <label>Kota / Alamat Jemput Armada Truk Cabang (Opsional)</label>
                  <input id="ns-pickup-addr" class="input" value="${esc(fullPickupAddr)}" placeholder="Contoh: Takengon, Aceh atau Kawasan Pergudangan">
                </div>

                <div class="form-grid-2">
                  <div class="field">
                    <label id="ns-origin-label">${mode === 'AIR' ? 'Bandara Kargo Asal' : 'Pelabuhan Laut Asal'} <span class="req">*</span></label>
                    <select id="ns-origin" class="select" required>
                      ${locPool.map(l => `<option value="${l.id}" ${Number(defaultOriginId) === l.id ? 'selected' : ''}>${esc(l.code)} · ${esc(l.name)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field">
                    <label id="ns-dest-label">${mode === 'AIR' ? 'Bandara Kargo Tujuan' : 'Pelabuhan Laut Tujuan'} <span class="req">*</span></label>
                    <select id="ns-dest" class="select" required>
                      ${locPool.map(l => `<option value="${l.id}" ${Number(defaultDestId) === l.id ? 'selected' : ''}>${esc(l.code)} · ${esc(l.name)}</option>`).join('')}
                    </select>
                  </div>
                </div>

                <div class="form-grid-3">
                  <div class="field"><label>Tanggal Berangkat <span class="req">*</span></label><input id="ns-departure" type="date" value="${dep}" class="input mono" required></div>
                  <div class="field"><label>Perkiraan Tiba <span class="req">*</span></label><input id="ns-arrival" type="date" value="${arr}" class="input mono" required></div>
                  <div class="field">
                    <label>Nilai Rekening Jaminan ($ USD)</label>
                    <input id="ns-contract-usd" type="number" step="100" min="0" value="${pkp?.agreed_escrow_usd ?? 25000}" class="input mono" oninput="MeridianApp.updateEscrowBreakdownHint('ns-contract-usd', 'ns-escrow-hint')">
                  </div>
                </div>
                <div id="ns-escrow-hint" class="muted-sm" style="margin:-6px 0 12px;padding:8px 12px;border-radius:8px;background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.22);">
                  ${(() => { const b = calcEscrowBreakdown(pkp?.agreed_escrow_usd ?? 25000); return `Setor Buyer 100%: <strong>${fmtMoney(b.gross)}</strong> &middot; Komisi Meridian ${b.rate}%: <strong style="color:var(--warn);">-${fmtMoney(b.fee)}</strong> &middot; Cair Bersih Shipper (98%): <strong style="color:var(--ok);">${fmtMoney(b.net)}</strong>`; })()}
                </div>

                <div class="field">
                  <label>Catatan Pemeriksaan Lapangan</label>
                  <textarea id="ns-notes" class="textarea" rows="2" placeholder="Opsional: hasil cek fisik, kondisi segel, atau catatan dokumen ekspor">${esc(prefillNotes)}</textarea>
                </div>
              </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
              <button type="button" class="btn btn-outline" onclick="MeridianApp.clearPickupPrefill(); MeridianApp.setOperatorTab('fleet')">Batal</button>
              <button type="submit" id="btn-submit-shipment" class="btn btn-primary btn-lg">
                Simpan Manifest Resmi &amp; Kirim ke Pengirim untuk Disetujui
              </button>
            </div>
          </form>
        </div>

        <aside class="op-counter-aside">
          <div class="surface-card card-pad" style="margin-bottom:14px;">
            <div class="section-bar" style="margin-bottom:10px;">
              <div class="section-title" style="font-size:13.5px;">Panggilan Jemput Shipper (${pendingCalls.length})</div>
            </div>
            ${pendingCalls.length === 0
              ? `<div class="muted-sm">Belum ada panggilan jemput aktif. Anda bisa langsung input manual di formulir kiri.</div>`
              : pendingCalls.map(p => {
                  const pInfo = PICKUP_ID[p.status] || { text: p.status, cls: 'badge-neutral' };
                  const pMode = resolvePickupTransportMode(p);
                  return `
                    <div class="op-list-item">
                      <div class="op-list-top">
                        <span class="mono" style="font-weight:800;color:var(--primary);font-size:11.5px;">${esc(p.request_code)}</span>
                        <span class="badge ${pInfo.cls}" style="font-size:10px;">${esc(pInfo.text)}</span>
                      </div>
                      <div style="font-weight:700;font-size:12px;margin-top:3px;">${esc(formatPickupCargoLine(p))}</div>
                      <div class="muted-sm" style="font-size:11px;margin-top:2px;">
                        <span class="mono" style="color:#7dd3fc;">[${pMode === 'AIR' ? 'UDARA' : 'LAUT'}]</span>
                        ${esc(p.shipper?.name || 'Pengirim')} &middot; ${esc(p.pickup_city)}
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px;">
                        ${p.status === 'PENDING_INSPECTION' ? `<button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.handleDispatchTruck(${p.id})">Kirim Mobil</button>` : ''}
                        <button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.prefillShipmentFromPickup(${p.id})">Isi Form &rarr;</button>
                        <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.startChatWith(${p.shipper_id})">Chat</button>
                      </div>
                    </div>`;
                }).join('')}
          </div>

          <div class="surface-card card-pad">
            <div class="section-bar" style="margin-bottom:10px;">
              <div class="section-title" style="font-size:13.5px;">Sudah Diinput (${state.shipments.length})</div>
              <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.setOperatorTab('fleet')">Lihat Semua</button>
            </div>
            ${recentInputs.length === 0
              ? `<div class="muted-sm">Belum ada barang yang diinput.</div>`
              : recentInputs.map(s => `
                  <div class="op-list-item">
                    <div class="op-list-top">
                      <span class="mono" style="font-weight:800;color:var(--primary);font-size:11.5px;">${esc(s.tracking_number)}</span>
                      ${statusBadge(s.status, s.is_delayed)}
                    </div>
                    <div style="font-weight:700;font-size:12px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(s.cargo_description || 'Kargo')}</div>
                    <div class="op-list-foot">
                      <span class="mono muted-sm" style="font-size:11px;">${esc(s.origin_location?.code || 'ORIG')} &rarr; ${esc(s.destination_location?.code || 'DEST')}</span>
                      <div style="display:flex;gap:5px;">
                        <button type="button" class="ws-3z-detail-btn" onclick="MeridianApp.openShipmentDetailModal(${s.id})">Detail</button>
                        ${isReleaseDocReady(s) ? `<button type="button" class="ws-3z-detail-btn" onclick="MeridianApp.openReleaseDocModal(${s.id})">D/O</button>` : ''}
                      </div>
                    </div>
                  </div>`).join('')}
          </div>
        </aside>
        </div>
      `;
    } else if (state.operatorTab === 'fleet') {
      main.innerHTML = '';
      main.classList.add('is-empty-stage');
    } else if (state.operatorTab === 'ops') {
      const activeList = state.shipments.filter(s => s.status !== 'DELIVERED' && s.status !== 'CANCELLED');
      const selId = state.selectedShipment?.id || (activeList[0]?.id ?? '');

      if (activeList.length === 0) {
        main.innerHTML = `<div class="empty-box"><div class="empty-title">Belum Ada Pengiriman Aktif</div><div class="empty-desc">Input barang terlebih dahulu di menu <strong>Input Barang Baru</strong> agar Anda bisa mencatat progres perjalanan, kendala, dan mencoba simulasi tombol <strong>Besok (+1 Hari)</strong>.</div><button type="button" class="btn btn-primary" onclick="MeridianApp.setOperatorTab('create')">+ Input Barang Baru</button></div>`;
      } else {
        main.innerHTML = `
          ${state.demoToolsEnabled ? `
            <div class="surface-card card-pad" style="margin-bottom:18px;border-color:rgba(56,189,248,0.42);background:linear-gradient(135deg,rgba(2,132,199,0.20) 0%,rgba(8,18,36,0.72) 100%);">
              <div class="section-bar" style="margin-bottom:10px;">
                <div>
                  <div class="section-title" style="color:var(--primary-text);">Simulasi Percepat Hari untuk Demo ("Klik Sekali Jadi Besok")</div>
                  <div class="muted-sm">Setiap klik <strong>Besok (+1 Hari)</strong> akan memajukan jadwal perjalanan dan menggerakkan animasi Truk / Kapal / Pesawat langsung di Bola Dunia 3D di atas!</div>
                </div>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <select id="tt-shipment-id" class="select" style="flex:1;min-width:240px;" onchange="MeridianApp.focusShipmentOnGlobe(this.value, false)">
                  ${activeList.map(s => `<option value="${s.id}" ${s.id === selId ? 'selected' : ''}>${esc(s.tracking_number)} · ${esc(s.cargo_description).slice(0, 42)} (Progres ${s.travel_progress_pct || 0}%)</option>`).join('')}
                </select>
                <div class="ws-timetravel-arrows">
                  <button type="button" class="btn btn-outline ws-arrow-btn" onclick="MeridianApp.runTimeTravel(-24)" title="Kemarin (-1 Hari)" aria-label="Kemarin (-1 Hari)">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                  </button>
                  <span class="ws-day-pill">Kemarin / Besok</span>
                  <button type="button" class="btn btn-primary ws-arrow-btn" onclick="MeridianApp.runTimeTravel(24)" title="Besok (+1 Hari)" aria-label="Besok (+1 Hari)">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                  </button>
                </div>
              </div>
            </div>` : ''}

          <div class="form-grid-2" style="align-items:start;">
            <div class="surface-card card-pad">
              <div class="section-title" style="margin-bottom:14px;">Catat Progres Perjalanan (Checkpoint)</div>
              <form onsubmit="MeridianApp.handleCheckpointSubmit(event)">
                <div class="field">
                  <label>Pilih Pengiriman</label>
                  <select id="cp-shipment-id" class="select" required onchange="MeridianApp.focusShipmentOnGlobe(this.value, false)">
                    ${activeList.map(s => `<option value="${s.id}" ${s.id === selId ? 'selected' : ''}>${esc(s.tracking_number)} · ${esc(s.cargo_description).slice(0, 35)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>Tahap Perjalanan</label>
                  <select id="cp-event-type" class="select" required>
                    <option value="DEPARTURE">Berangkat dari Pelabuhan / Bandara</option>
                    <option value="IN_TRANSIT_CHECKPOINT">Singgah / Dalam Perjalanan</option>
                    <option value="CUSTOMS_INSPECTION">Pemeriksaan Bea Cukai</option>
                    <option value="ARRIVAL">Tiba di Pelabuhan / Bandara Tujuan</option>
                    <option value="OUT_FOR_DELIVERY">Diantar Truk ke Gudang Pembeli</option>
                    <option value="DELIVERED">Barang Diterima (Selesai)</option>
                  </select>
                </div>
                <div class="field">
                  <label>Lokasi Saat Ini</label>
                  <select id="cp-location" class="select" required>
                    ${state.locations.map(l => `<option value="${l.id}">${esc(l.code)} · ${esc(l.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="field"><label>Catatan Petugas</label><textarea id="cp-remarks" class="textarea" rows="2" placeholder="Keterangan kondisi barang atau posisi kendaraan..."></textarea></div>
                <button type="submit" class="btn btn-primary" style="width:100%;">Simpan Progres Perjalanan</button>
              </form>
            </div>

            <div class="surface-card card-pad">
              <div class="section-title" style="margin-bottom:14px;color:var(--danger);">Laporkan Kendala / Keterlambatan</div>
              <form onsubmit="MeridianApp.handleExceptionSubmit(event)">
                <div class="field">
                  <label>Pengiriman Terdampak</label>
                  <select id="ex-shipment-id" class="select" required onchange="MeridianApp.focusShipmentOnGlobe(this.value, false)">
                    ${activeList.map(s => `<option value="${s.id}" ${s.id === selId ? 'selected' : ''}>${esc(s.tracking_number)} · ${esc(s.cargo_description).slice(0, 35)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>Jenis Kendala</label>
                  <select id="ex-type" class="select" required>
                    <option value="CUSTOMS_HOLD">Ditahan Bea Cukai</option>
                    <option value="WEATHER_DELAY">Tunda Cuaca Buruk</option>
                    <option value="PORT_CONGESTION">Antrean Pelabuhan</option>
                    <option value="DAMAGED">Kerusakan Barang</option>
                    <option value="MISROUTED">Salah Rute</option>
                    <option value="DOCUMENTATION_ISSUE">Kendala Dokumen</option>
                  </select>
                </div>
                <div class="form-grid-2">
                  <div class="field"><label>Tingkat Kendala</label><select id="ex-severity" class="select"><option value="LOW">Ringan</option><option value="MEDIUM" selected>Sedang</option><option value="HIGH">Berat</option><option value="CRITICAL">Kritis</option></select></div>
                  <div class="field"><label>Perkiraan Tunda (Jam)</label><input id="ex-hours" type="number" min="1" max="720" value="18" class="input mono" required></div>
                </div>
                <div class="field"><label>Penjelasan Kendala</label><textarea id="ex-desc" class="textarea" rows="2" required placeholder="Alasan penahanan atau keterlambatan..."></textarea></div>
                <button type="submit" class="btn btn-danger" style="width:100%;">Catat Kendala &amp; Hitung Ulang Estimasi Tiba</button>
              </form>
            </div>
          </div>
        `;
      }
    } else if (state.operatorTab === 'chat') {
      main.innerHTML = renderChatWorkspaceHtml();
    } else if (state.operatorTab === 'profile') {
      main.innerHTML = renderProfileEditorHtml();
    }
  }

  /* ========================================================================
     DASHBOARD 3: PENGIRIM / SHIPPER (/shipper) — TOMBOL BUAT PENGIRIMAN & KONFIRMASI
     ======================================================================== */
  function renderShipperConsole() {
    const main = document.getElementById('console-main');
    main.classList.remove('is-empty-stage');
    setHeader('Portal Pengirim (Shipper)', 'Panggil Operator cabang untuk cek fisik, manifest resmi & kiriman antarpulau/antarnegara');

    if (state.shipperTab === 'shipments') {
      main.innerHTML = '';
      main.classList.add('is-empty-stage');
    } else if (state.shipperTab === 'products') {
      const myIsland = state.user?.branch_location?.island || 'Sumatra';
      const defaultImgs = defaultCoffeeImagesForIsland(myIsland).join(',\n');
      const myPorts = state.locations.filter(l => l.island !== 'Internasional');
      const portOptions = myPorts.length ? myPorts : state.locations;
      main.innerHTML = `
        <div class="surface-card card-pad" style="margin-bottom:18px;">
          <div class="section-title" style="margin-bottom:6px;">Tambah Komoditas Kopi Pulau Anda ke Direktori Pembeli (Tanpa Harga)</div>
          <div class="muted-sm" style="margin-bottom:14px;">Setiap produk yang Anda unggah otomatis membawa identitas akun Pengirim pulau Anda (<span class="mono">${esc(state.user?.email || '')}</span>). Masukkan lebih dari 1 URL foto agar galeri kartu otomatis bergeser (<em>auto-scroll carousel</em>).</div>
          <form onsubmit="MeridianApp.handleAddExportProduct(event)">
            <div class="form-grid-3">
              <div class="field"><label>Nama Kopi / Varietas <span class="req">*</span></label><input id="ep-name" class="input" required placeholder="Cth: Kopi Arabika Gayo Wine Reserve (Aceh)"></div>
              <div class="field">
                <label>Pulau Asal Kopi <span class="req">*</span></label>
                <select id="ep-island" class="select">
                  ${['Sumatra', 'Jawa', 'Kalimantan', 'Sulawesi', 'Papua'].map(isl => `
                    <option value="${isl}" ${myIsland === isl ? 'selected' : ''}>Pulau ${isl}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label>Daerah Sentra Kebun <span class="req">*</span></label><input id="ep-region" class="input" required placeholder="Cth: Takengon, Aceh Tengah / Tana Toraja"></div>
            </div>
            <div class="form-grid-4">
              <div class="field">
                <label>Jenis Biji Kopi <span class="req">*</span></label>
                <select id="ep-bean" class="select">
                  <option value="Arabika">Kopi Arabika</option>
                  <option value="Robusta">Kopi Robusta</option>
                  <option value="Liberika">Kopi Liberika</option>
                  <option value="Excelsa">Kopi Excelsa</option>
                </select>
              </div>
              <div class="field"><label>Metode Proses</label><input id="ep-process" class="input" placeholder="Cth: Full Washed / Semi-Washed / Honey"></div>
              <div class="field"><label>Ketinggian (mdpl)</label><input id="ep-alt" class="input" placeholder="Cth: 1.400 – 1.700 mdpl"></div>
              <div class="field">
                <label>Pelabuhan / Bandara Asal</label>
                <select id="ep-port" class="select">
                  ${portOptions.map(l => `<option value="${l.id}" ${Number(state.user?.location_id) === Number(l.id) ? 'selected' : ''}>${esc(l.island || l.country)} · ${esc(l.name)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-grid-3">
              <div class="field"><label>Kapasitas Pasok</label><input id="ep-cap" class="input" placeholder="Cth: 15 Ton / Bulan (Siap Ekspor)"></div>
              <div class="field"><label>Cita Rasa &amp; Aroma (Tasting Notes)</label><input id="ep-notes" class="input" placeholder="Cth: Rempah hangat, cokelat hitam, karamel, clean cup"></div>
              <div class="field"><label>Deskripsi Singkat</label><input id="ep-desc" class="input" placeholder="Kadar air 11–12%, karung GrainPro, negosiasi via Chat"></div>
            </div>
            <div class="field">
              <label>URL Foto Kopi (Lebih dari 1 URL = Slide Otomatis / Auto-Scroll)</label>
              <textarea id="ep-images" class="textarea mono" rows="2" placeholder="/assets/images/coffee/gayo-beans.jpg, https://...">${esc(defaultImgs)}</textarea>
              <div class="field-hint">Pisahkan setiap URL gambar dengan tanda koma atau baris baru. Foto pulau Anda sudah diisi sebagai contoh awal.</div>
            </div>
            <button type="submit" class="btn btn-primary">+ Pajang Kopi di Direktori Pembeli</button>
          </form>
        </div>

        <div class="coffee-grid">
          ${state.exportProducts.map(p => `
            <div class="surface-card coffee-card">
              ${renderCommodityCarouselHtml(p, 'shp-pc')}
              <div class="coffee-card-body">
                <div>
                  <div class="coffee-title">${esc(p.name)}</div>
                  <div class="muted-sm" style="margin:4px 0 8px;">${esc(p.region)}${p.altitude_mdpl ? ' · ' + esc(p.altitude_mdpl) : ''} · ${esc(p.supply_capacity || 'Siap Ekspor')}</div>
                  <div style="font-size:13px;color:var(--ink-2);">${esc(p.tasting_notes || p.description || '')}</div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid var(--border);">
                  <span class="muted-sm">${parseProductImages(p).length} Foto · Negosiasi via Chat</span>
                  <button type="button" class="btn btn-sm btn-danger-soft" onclick="MeridianApp.handleDeleteExportProduct(${p.id})">Hapus</button>
                </div>
              </div>
            </div>`).join('')}
        </div>
      `;
    } else if (state.shipperTab === 'chat') {
      main.innerHTML = renderChatWorkspaceHtml();
    } else if (state.shipperTab === 'branches') {
      main.innerHTML = `
        <div class="section-bar">
          <div>
            <div class="section-title">Kantor Cabang Operator 5 Pulau Indonesia (Armada Truk Darat Sendiri)</div>
            <div class="muted-sm">Hubungi langsung petugas cabang terdekat untuk koordinasi penjemputan &amp; pemeriksaan fisik barang.</div>
          </div>
          <button type="button" class="btn btn-primary" onclick="MeridianApp.openCreatePickupModal()">+ Buat Pengiriman Sekarang</button>
        </div>
        <div class="coffee-grid">
          ${state.operators.map(op => `
            <div class="surface-card card-pad card-hover">
              <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:8px;">
                <span class="badge badge-sky">Pulau ${esc(op.branch_location?.island || 'Indonesia')}</span>
                ${op.is_verified ? '<span class="verified-badge">Petugas Resmi</span>' : ''}
              </div>
              <div style="font-size:15.5px;font-weight:800;margin-bottom:4px;">${esc(op.name)}</div>
              <div class="muted-sm" style="margin-bottom:10px;">${esc(op.company_name || op.branch_location?.name || '')}</div>
              <div style="font-size:13px;color:var(--ink-2);margin-bottom:12px;">
                <div><strong>Cabang:</strong> ${esc(op.branch_location?.name || 'Semua Cabang')}</div>
                <div><strong>Telepon / WA:</strong> <span class="mono">${esc(op.phone || '—')}</span></div>
                <div><strong>Alamat:</strong> ${esc(op.address || op.city || '—')}</div>
              </div>
              <div class="btn-group" style="width:100%;">
                <button type="button" class="btn btn-outline btn-sm" style="flex:1;" onclick="MeridianApp.startChatWith(${op.id})">Chat Operator</button>
                <button type="button" class="btn btn-primary btn-sm" style="flex:1;" onclick="MeridianApp.openCreatePickupModal(${op.branch_location?.id || 'null'})">Panggil Cek Fisik</button>
              </div>
            </div>`).join('')}
        </div>
      `;
    } else if (state.shipperTab === 'profile') {
      main.innerHTML = renderProfileEditorHtml();
    }
  }

  let activeDirectoryIdx = 0;

  function resolveOriginBackdrop(p) {
    const region = String(p?.region || '').toLowerCase();
    const island = String(p?.island || '').toLowerCase();
    const name = String(p?.name || '').toLowerCase();
    if (region.includes('gayo') || region.includes('takengon') || region.includes('aceh') || island === 'sumatra') {
      return { url: '/assets/images/origins/takengon-gayo.jpg', tag: (region.includes('gayo') ? 'TAKENGON · GAYO' : 'SUMATRA · ARCHIPELAGO') };
    }
    if (island === 'jawa' || region.includes('priangan') || region.includes('ijen') || region.includes('bandung')) {
      return { url: '/assets/images/origins/java-priangan.jpg', tag: (region.includes('ijen') ? 'IJEN · JAWA TIMUR' : 'PRIANGAN · JAWA') };
    }
    if (island === 'papua' || region.includes('baliem') || region.includes('wamena') || region.includes('jayawijaya')) {
      return { url: '/assets/images/origins/papua-baliem.jpg', tag: 'LEMBAH BALIEM · PAPUA' };
    }
    if (island === 'sulawesi' || region.includes('toraja') || region.includes('kalosi') || region.includes('mamasa')) {
      return { url: '/assets/images/coffee/coffee-plantation-cherries.jpg', tag: 'LATIMOJONG · SULAWESI' };
    }
    if (island === 'kalimantan' || region.includes('kayong') || region.includes('kapuas')) {
      return { url: '/assets/images/coffee/indonesia-drying-racks.png', tag: 'KAPUAS · KALIMANTAN' };
    }
    if (!name.includes('kopi')) {
      return { url: '/assets/images/arena/slide-2-gantry-port.jpg', tag: 'HUB PELABUHAN UTAMA' };
    }
    return { url: '/assets/images/origins/takengon-gayo.jpg', tag: 'NUSANTARA ORIGIN' };
  }

  function selectDirectoryProduct(idx) {
    activeDirectoryIdx = Math.max(0, Number(idx || 0));
    renderBuyerConsole();
    initProductCarousels();
  }

  /* ========================================================================
     DASHBOARD 4: PEMBELI / BUYER (/buyer) — DIREKTORI KOMODITAS & ESCROW
     ======================================================================== */
  function renderBuyerConsole() {
    const main = document.getElementById('console-main');
    main.classList.remove('is-empty-stage');
    setHeader('Portal Pembeli (Buyer / Importir)', 'Temukan komoditas lintas 5 pulau beserta pengirim resminya tanpa harga toko, negosiasi di Chat, lalu amankan transaksi lewat Escrow 2%');

    if (state.buyerTab === 'directory') {
      const islands = ['ALL', 'Sumatra', 'Jawa', 'Kalimantan', 'Sulawesi', 'Papua'];
      if (!islands.includes(state.coffeeIslandFilter)) {
        state.coffeeIslandFilter = 'ALL';
      }
      const list = state.exportProducts || [];

      main.innerHTML = `
        <div class="section-bar" style="margin-bottom:16px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="filter-chips">
              ${islands.map(isl => `
                <button type="button" class="chip-btn ${state.coffeeIslandFilter === isl ? 'active' : ''}" onclick="MeridianApp.setCoffeeIslandFilter('${isl}')">
                  ${isl === 'ALL' ? 'Semua Wilayah (5 Pulau)' : 'Pulau ' + isl}
                </button>`).join('')}
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:nowrap;">
            <input type="text" class="input" style="width:220px;" value="${esc(state.coffeeSearch)}" placeholder="Cari komoditas atau daerah..." oninput="MeridianApp.handleCoffeeSearch(this.value)">
            <button type="button" class="btn btn-sm btn-outline" style="white-space:nowrap;" onclick="MeridianApp.openRoutePlannerModal()">Estimasi Laut vs Udara</button>
          </div>
        </div>

        ${list.length === 0
          ? `<div class="empty-box"><div class="empty-title">Komoditas Tidak Ditemukan</div><div class="empty-desc">Coba pilih wilayah lain atau hapus kata pencarian.</div></div>`
          : `<div class="ed-mkt-grid">
               ${list.map((p, idx) => {
                 const bg = resolveOriginBackdrop(p);
                 const shpCode = formatMemberCode(p.shipper);
                 const hubCode = p.origin_location?.code || 'HUB';
                 return `
                   <article class="ed-mkt-card">
                     <div class="ed-mkt-media">
                       ${renderCommodityCarouselHtml(p, 'byr-pc')}
                     </div>
                     <div class="ed-mkt-body-wrap">
                       <div class="ed-origin-bg" style="background-image:url('${esc(bg.url)}');"></div>
                       <div class="ed-origin-veil"></div>
                       <div class="ed-origin-watermark" aria-hidden="true">${esc(bg.tag)}</div>
                       <div class="ed-mkt-body">
                         <div class="ed-origin-kicker">
                           <span>${String(idx + 1).padStart(2, '0')} &middot; ETALASE KOMODITAS &middot; TANPA HARGA TOKO</span>
                           <span class="mono ed-hub-tag">${esc(hubCode)}</span>
                         </div>
                         <h3 class="ed-mkt-title">${esc(p.name)}</h3>
                         <p class="ed-mkt-desc">${esc(p.description || p.tasting_notes || 'Komoditas siap kirim standar ekspor–antarpulau terverifikasi fisik.')}</p>

                         <div class="ed-origin-stats">
                           <div class="ed-stat-box">
                             <strong>${esc(p.supply_capacity || 'Siap Kirim')}</strong>
                             <span>Kapasitas Pasok</span>
                           </div>
                           <div class="ed-stat-box">
                             <strong>${esc(p.altitude_mdpl || p.bean_type || 'Grade Ekspor')}</strong>
                             <span>Karakter / Asal</span>
                           </div>
                           <div class="ed-stat-box">
                             <strong>${esc(p.process_method || 'Standar Ekspor')}</strong>
                             <span>Metode Proses</span>
                           </div>
                         </div>

                         <div class="ed-origin-shipper">
                           <div style="min-width:0;flex:1;">
                             <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                               <span class="mono ed-shp-pill">${esc(shpCode || 'SHIPPER')}</span>
                               ${p.shipper?.is_verified ? '<span class="verified-badge">Terverifikasi</span>' : ''}
                             </div>
                             <div class="ed-shp-name">${esc(p.shipper?.company_name || p.shipper?.name || 'Pengirim Mitra')}</div>
                             <div class="ed-shp-sub">${esc(p.region || p.island || 'Indonesia')} &middot; Hub ${esc(hubCode)}</div>
                           </div>
                           <div class="btn-group" style="flex-shrink:0;">
                             <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.openUserProfileModal(${p.shipper_id})">Profil Shipper</button>
                             <button type="button" class="btn btn-primary btn-sm" onclick="MeridianApp.startChatWith(${p.shipper_id}, ${p.id}, '${esc(p.name)}')">Chat Negosiasi</button>
                           </div>
                         </div>
                       </div>
                     </div>
                   </article>`;
               }).join('')}
             </div>`}
      `;
    } else if (state.buyerTab === 'orders') {
      main.innerHTML = '';
      main.classList.add('is-empty-stage');
    } else if (state.buyerTab === 'documents') {
      const myBuyerCode = formatMemberCode(state.user);
      const readyCount = state.shipments.filter(s => isReleaseDocReady(s)).length;
      main.innerHTML = `
        <div class="surface-card card-pad" style="margin-bottom:18px;border-color:rgba(125,211,252,0.38);">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;">
            <div style="max-width:780px;">
              <div class="ws-accent-kicker" style="font-size:11.5px;font-weight:800;letter-spacing:0.08em;margin-bottom:4px;">PUSAT DOKUMEN RESMI TERMINAL PELABUHAN &amp; BANDARA (DELIVERY ORDER &amp; TELEX RELEASE)</div>
              <div class="section-title" style="font-size:18px;margin-bottom:6px;">Tempat Pengunduhan Surat Pengambilan Barang di Pelabuhan</div>
              <div class="muted-sm" style="line-height:1.55;">
                Unduh atau cetak <strong>Surat Perintah Penyerahan Barang (Delivery Order / D.O.) &amp; Electronic Telex Release B/L</strong> berstandar A4 di bawah ini untuk diserahkan kepada petugas Loket Terminal Petikemas Lini 1 / Gudang Kargo Bandara &amp; Bea Cukai saat mengeluarkan barang Anda. Setiap surat dilengkapi <strong>Kode QR Verifikasi Otoritas Pelabuhan</strong>, nomor segel fisik, dan stempel pengesahan kliring Meridian.
              </div>
            </div>
            <div style="text-align:right;">
              <div class="member-id-code-pill">${esc(myBuyerCode)}</div>
              <div class="muted-sm" style="margin-top:5px;"><strong>${readyCount}</strong> dari ${state.shipments.length} surat siap diunduh</div>
            </div>
          </div>
        </div>

        ${state.shipments.length === 0
          ? `<div class="empty-box">
               <div class="empty-title">Belum Ada Dokumen Pengambilan Barang</div>
               <div class="empty-desc">Saat pesanan ekspor/impor Anda tercatat menggunakan ID Buyer <strong>${esc(myBuyerCode)}</strong> dan jaminan diamankan, surat pengambilan resmi pelabuhan akan otomatis tersedia di halaman ini untuk diunduh.</div>
             </div>`
          : `<div class="port-doc-grid">
               ${state.shipments.map(s => {
                 const ready = isReleaseDocReady(s);
                 const isAir = (s.transport_mode || s.carrier?.transport_mode) === 'AIR';
                 const doCode = `DO-MRD-${String(s.id).padStart(4, '0')}`;
                 const docNum = s.release_document_number || (ready ? `${isAir ? 'AWB' : 'EBL'}-TERVERIFIKASI` : 'TERKUNCI');
                 const docUrl = `/shipments/${s.id}/release-document`;
                 return `
                   <div class="surface-card port-doc-card ${ready ? 'is-ready' : 'is-locked'}">
                     <div>
                       <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                         <span class="badge ${ready ? 'badge-ok' : 'badge-warn'}">
                           ${ready ? '&#10003; SAH &amp; SIAP DIUNDUH (GATE-OUT AUTHORIZED)' : '&#128274; MENUNGGU SETORAN REKENING JAMINAN'}
                         </span>
                         ${modeBadge(s.transport_mode || s.carrier?.transport_mode)}
                       </div>

                       <div style="font-size:16px;font-weight:800;color:#ffffff;margin-bottom:4px;">
                         ${isAir ? 'Surat Pengambilan Kargo Bandara (Air Release Order &amp; e-AWB)' : 'Surat Perintah Penyerahan Barang Pelabuhan (D/O &amp; Telex e-B/L)'}
                       </div>
                       <div class="mono" style="font-size:12.5px;color:#7dd3fc;margin-bottom:12px;">
                         No. D/O: <strong>${esc(doCode)}</strong> &middot; Dokumen: <strong>${esc(docNum)}</strong> &middot; Resi: <strong>${esc(s.tracking_number)}</strong>
                       </div>

                       <div style="padding:12px 14px;border-radius:12px;background:rgba(6,15,32,0.55);border:1px solid var(--border);font-size:12.8px;line-height:1.55;">
                         <div><strong>Muatan Sah:</strong> ${esc(s.cargo_description)} (${Number(s.weight_kg || 0).toLocaleString('id-ID')} kg)</div>
                         <div><strong>Kontainer &amp; Segel:</strong> <span class="mono">${esc(s.container_number || 'Kargo Umum')}</span> &middot; Segel: <span class="mono" style="color:#6ee7b7;">${esc(s.seal_number || 'Terverifikasi')}</span></div>
                         <div><strong>Terminal Pengambilan (POD):</strong> <span class="mono">${esc(s.destination_location?.code || '—')}</span> &middot; <strong>${esc(s.destination_location?.name || 'Pelabuhan Tujuan')}</strong></div>
                         <div><strong>Pengangkut:</strong> ${esc(s.carrier?.name || 'Mitra Pelayaran/Udara')} &middot; Pengirim: ${esc(s.customer?.company_name || s.customer?.name || '—')}</div>
                       </div>
                     </div>

                     <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:4px;">
                       ${ready
                         ? `
                           <a href="${docUrl}?download=1" class="btn btn-ok btn-sm" style="text-decoration:none;flex:1;justify-content:center;gap:6px;">
                             <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                             Unduh File Surat (.HTML)
                           </a>
                           <a href="${docUrl}?print=1" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="text-decoration:none;flex:1;justify-content:center;gap:6px;">
                             <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                             Cetak / Simpan PDF (A4)
                           </a>
                           <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.openReleaseDocModal(${s.id})">
                             Pratinjau
                           </button>
                         `
                         : `
                           <button type="button" class="btn btn-primary" style="width:100%;justify-content:center;" onclick="MeridianApp.openEscrowPaymentModal(${s.id})">
                             Bayar Rekening Jaminan (${fmtMoney(s.escrow?.amount_usd || 0)}) agar Surat Terbuka
                           </button>
                         `}
                     </div>
                   </div>`;
               }).join('')}
             </div>`}
      `;
    } else if (state.buyerTab === 'chat') {
      main.innerHTML = renderChatWorkspaceHtml();
    } else if (state.buyerTab === 'profile') {
      main.innerHTML = renderProfileEditorHtml();
    }
  }

  /* ========================================================================
     SHARED FULL-WIDTH SHIPMENTS TABLE + DETAIL INSPECTOR
     ======================================================================== */
  function renderShipmentsFullTable(role, title) {
    const hasActiveFilter = Boolean(
      state.searchQuery.trim() || state.filterStatus || state.filterCarrier || state.filterOrigin || state.filterDest || state.filterDelayed !== '' || state.filterDateFrom || state.filterDateTo || state.sortOption !== 'created_at:desc'
    );
    const totalCount = state.shipmentMeta?.total ?? state.shipments.length;
    const curPage = state.shipmentMeta?.current_page || 1;
    const lastPage = state.shipmentMeta?.last_page || 1;

    return `
      <div class="surface-card table-card">
        <div class="card-pad" style="padding-bottom:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
          <div class="section-title">${esc(title)} (${totalCount})</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input type="text" class="input" style="width:240px;" value="${esc(state.searchQuery)}" placeholder="Cari resi, kontainer, komoditas..." oninput="MeridianApp.handleSearchInput(this.value)">
            ${hasActiveFilter ? `<button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.resetShipmentFilters()">Reset Filter</button>` : ''}
            ${role === 'operator' ? `<button type="button" class="btn btn-primary btn-sm" onclick="MeridianApp.setOperatorTab('create')">+ Input Barang Baru</button>` : ''}
            ${role === 'shipper' ? `<button type="button" class="btn btn-primary btn-sm" onclick="MeridianApp.openCreatePickupModal()">+ Buat Pengiriman Baru</button>` : ''}
            ${role === 'buyer' ? `<button type="button" class="btn btn-soft-primary btn-sm" onclick="MeridianApp.setBuyerTab('documents')">Pusat Unduh Surat Pelabuhan</button>` : ''}
          </div>
        </div>

        <div class="shipment-filter-bar">
          <select class="select" aria-label="Filter Status" onchange="MeridianApp.handleShipmentFilterChange('filterStatus', this.value)">
            <option value="">Semua Status</option>
            ${Object.entries(STATUS_ID).map(([k, v]) => `<option value="${k}" ${state.filterStatus === k ? 'selected' : ''}>${esc(v.text)}</option>`).join('')}
          </select>
          <select class="select" aria-label="Filter Armada" onchange="MeridianApp.handleShipmentFilterChange('filterCarrier', this.value)">
            <option value="">Semua Armada</option>
            ${state.carriers.map(c => `<option value="${c.id}" ${String(state.filterCarrier) === String(c.id) ? 'selected' : ''}>[${c.code}] ${esc(c.name)}</option>`).join('')}
          </select>
          <select class="select" aria-label="Filter Pelabuhan Asal" onchange="MeridianApp.handleShipmentFilterChange('filterOrigin', this.value)">
            <option value="">Semua Asal</option>
            ${state.locations.map(l => `<option value="${l.id}" ${String(state.filterOrigin) === String(l.id) ? 'selected' : ''}>${esc(l.code)} &middot; ${esc(l.name)}</option>`).join('')}
          </select>
          <select class="select" aria-label="Filter Pelabuhan Tujuan" onchange="MeridianApp.handleShipmentFilterChange('filterDest', this.value)">
            <option value="">Semua Tujuan</option>
            ${state.locations.map(l => `<option value="${l.id}" ${String(state.filterDest) === String(l.id) ? 'selected' : ''}>${esc(l.code)} &middot; ${esc(l.name)}</option>`).join('')}
          </select>
          <select class="select" aria-label="Filter Keterlambatan" onchange="MeridianApp.handleShipmentFilterChange('filterDelayed', this.value)">
            <option value="" ${state.filterDelayed === '' ? 'selected' : ''}>Semua Ketepatan</option>
            <option value="true" ${state.filterDelayed === 'true' ? 'selected' : ''}>Hanya Terlambat (Delayed)</option>
            <option value="false" ${state.filterDelayed === 'false' ? 'selected' : ''}>Tepat Waktu (On-Time)</option>
          </select>
          <select class="select" aria-label="Urutkan Data" onchange="MeridianApp.handleShipmentFilterChange('sortOption', this.value)">
            <option value="created_at:desc" ${state.sortOption === 'created_at:desc' ? 'selected' : ''}>Urutkan: Terbaru</option>
            <option value="created_at:asc" ${state.sortOption === 'created_at:asc' ? 'selected' : ''}>Urutkan: Terlama</option>
            <option value="calculated_eta:asc" ${state.sortOption === 'calculated_eta:asc' ? 'selected' : ''}>ETA Tiba Terdekat</option>
            <option value="weight_kg:desc" ${state.sortOption === 'weight_kg:desc' ? 'selected' : ''}>Berat Kargo Terbesar</option>
          </select>
          <div class="shipment-filter-date-wrap">
            <label class="shipment-filter-date-label" for="flt-date-from">Dari Berangkat</label>
            <input type="date" id="flt-date-from" class="input" aria-label="Tanggal Berangkat Awal" value="${esc(state.filterDateFrom)}" onchange="MeridianApp.handleShipmentFilterChange('filterDateFrom', this.value)">
          </div>
          <div class="shipment-filter-date-wrap">
            <label class="shipment-filter-date-label" for="flt-date-to">Sampai Tiba</label>
            <input type="date" id="flt-date-to" class="input" aria-label="Tanggal Tiba Akhir" value="${esc(state.filterDateTo)}" onchange="MeridianApp.handleShipmentFilterChange('filterDateTo', this.value)">
          </div>
        </div>
        ${state.shipments.length === 0
          ? `<div style="padding:18px 16px;text-align:center;">
               <div class="empty-title">Belum Ada Data Pengiriman</div>
               <div class="empty-desc">Data pengiriman saat ini bersih (0) agar Anda bisa mengisi sendiri dari awal saat latihan atau presentasi demo.</div>
             </div>`
          : `<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Resi &amp; Kontainer</th>
                    <th>Komoditas &amp; Jalur</th>
                    <th>Asal &rarr; Tujuan</th>
                    <th>Status &amp; Progres</th>
                    <th>Rekening Jaminan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.shipments.map(s => {
                    const pct = s.travel_progress_pct ?? 10;
                    const needsShipperOk = role === 'shipper' && ['CREATED', 'BOOKED'].includes(s.status);
                    const needsBuyerPay = role === 'buyer' && s.escrow && s.escrow.status === 'PENDING_DEPOSIT';
                    const canBuyerReceive = role === 'buyer' && s.status !== 'DELIVERED' && s.status !== 'CREATED';
                    const isSelectedRow = state.selectedShipment && state.selectedShipment.id === s.id;
                    return `
                      <tr class="shipment-row-clickable ${isSelectedRow ? 'shipment-row-active' : ''}" onclick="MeridianApp.focusShipmentOnGlobe(${s.id})" title="Klik untuk menampilkan garis rute perjalanan di Bola Dunia">
                        <td>
                          <div class="mono" style="font-weight:800;color:var(--primary);">${esc(s.tracking_number)}</div>
                          <div class="mono muted-sm">${esc(s.container_number || 'Non-Kontainer')} ${s.seal_number ? '· ' + esc(s.seal_number) : ''}</div>
                        </td>
                        <td>
                          <strong style="display:block;max-width:240px;">${esc(s.cargo_description)}</strong>
                          <div style="margin-top:4px;display:flex;gap:5px;flex-wrap:wrap;">
                            ${modeBadge(s.transport_mode || s.carrier?.transport_mode)}
                            <span class="muted-sm">${Number(s.weight_kg || 0).toLocaleString('id-ID')} kg</span>
                          </div>
                        </td>
                        <td>
                          <div class="mono" style="font-weight:700;font-size:12.5px;">${esc(s.origin_location?.code || '—')} &rarr; ${esc(s.destination_location?.code || '—')}</div>
                          <div class="muted-sm">Tiba: ${fmtDate(s.calculated_eta || s.expected_arrival)}</div>
                        </td>
                        <td style="min-width:170px;">
                          ${statusBadge(s.status, s.is_delayed)}
                          <div class="progress-track" style="margin-top:6px;"><div class="progress-fill ${s.status === 'DELIVERED' ? 'ok' : (s.is_delayed ? 'danger' : '')}" style="width:${pct}%"></div></div>
                        </td>
                        <td>
                          ${escrowBadge(s.escrow)}
                          ${s.escrow ? (() => {
                            const eb = calcEscrowBreakdown(s.escrow);
                            return `<div class="mono" style="font-weight:700;font-size:12.5px;margin-top:4px;">${fmtMoney(eb.gross)}</div>
                                    <div class="muted-sm" style="font-size:10.5px;">Shipper 98%: ${fmtMoney(eb.net)} &middot; Fee ${eb.rate}%: ${fmtMoney(eb.fee)}</div>`;
                          })() : ''}
                        </td>
                        <td onclick="event.stopPropagation()">
                          <div class="btn-group" style="flex-wrap:wrap;">
                            <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.openShipmentDetailModal(${s.id})">Detail</button>
                            <button type="button" class="btn btn-sm ${isSelectedRow ? 'btn-primary' : 'btn-soft-primary'}" onclick="MeridianApp.focusShipmentOnGlobe(${s.id})">${isSelectedRow ? 'Tutup Rute' : 'Lacak Rute'}</button>
                            ${role === 'buyer' && isReleaseDocReady(s) ? `<button type="button" class="btn btn-sm btn-ok" onclick="MeridianApp.openReleaseDocModal(${s.id})">Surat Pelabuhan</button>` : ''}
                            ${needsShipperOk ? `<button type="button" class="btn btn-sm btn-ok" onclick="MeridianApp.handleShipperConfirm(${s.id})">Setujui Data</button>` : ''}
                            ${needsBuyerPay ? `<button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.openEscrowPaymentModal(${s.id})">Bayar Jaminan</button>` : ''}
                            ${canBuyerReceive ? `<button type="button" class="btn btn-sm btn-ok" onclick="MeridianApp.handleBuyerConfirm(${s.id})">Barang Diterima</button>` : ''}
                          </div>
                        </td>
                      </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
            <div class="pagination-bar">
              <span>Menampilkan <strong>${state.shipments.length}</strong> dari <strong>${totalCount}</strong> pengiriman &middot; Halaman <strong>${curPage}</strong> dari <strong>${lastPage}</strong></span>
              <div class="btn-group">
                <button type="button" class="btn btn-sm btn-outline" ${curPage <= 1 ? 'disabled' : ''} onclick="MeridianApp.goToShipmentPage(${curPage - 1})">&larr; Sebelumnya</button>
                <button type="button" class="btn btn-sm btn-outline" ${curPage >= lastPage ? 'disabled' : ''} onclick="MeridianApp.goToShipmentPage(${curPage + 1})">Berikutnya &rarr;</button>
              </div>
            </div>`}
      </div>
    `;
  }

  /* ========================================================================
     SHARED CHAT WORKSPACE (BUYER <-> SHIPPER <-> OPERATOR)
     ======================================================================== */
  function renderChatWorkspaceHtml() {
    const myId = state.user?.id;
    const activePeer = state.chatThreads.find(t => t.peer.id === state.activeChatPeerId)?.peer
      || state.chatContacts.find(c => c.id === state.activeChatPeerId)
      || null;
    const activeIsDraft = Boolean(
      activePeer && !state.chatThreads.some(t => Number(t.peer.id) === Number(activePeer.id))
    );

    return `
      <div class="chat-layout">
        <div class="surface-card chat-sidebar">
          <div style="padding:12px 14px;border-bottom:1px solid var(--border);">
            <div style="font-weight:800;font-size:14px;margin-bottom:8px;">Riwayat Percakapan</div>
            <form style="display:flex;gap:6px;" onsubmit="MeridianApp.startChatByCode(event)">
              <input id="chat-lookup-code" class="input mono" style="padding:6px 10px;font-size:12px;" placeholder="Cari ID (MRD-BYR-0005)...">
              <button type="submit" class="btn btn-sm btn-soft-primary">Hubungi</button>
            </form>
          </div>
          <div class="chat-list">
            ${activeIsDraft ? `
              <div class="chat-peer-row active" onclick="MeridianApp.selectChatPeer(${activePeer.id})">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <strong style="font-size:13px;">${esc(activePeer.name)}</strong>
                  ${userRoleBadge(activePeer)}
                </div>
                <div class="muted-sm">Percakapan baru (belum ada pesan)</div>
              </div>` : ''}

            ${state.chatThreads.length === 0 && !activeIsDraft
              ? `<div style="padding:28px 16px;text-align:center;color:var(--ink-3);font-size:12.5px;line-height:1.55;">
                   Belum ada riwayat percakapan.
                 </div>`
              : state.chatThreads.map(t => `
                  <div class="chat-peer-row ${state.activeChatPeerId === t.peer.id ? 'active' : ''}" onclick="MeridianApp.selectChatPeer(${t.peer.id})">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <strong style="font-size:13px;">${esc(t.peer.name)}</strong>
                      ${t.unread_count > 0 ? `<span class="notif-dot-badge">${t.unread_count}</span>` : userRoleBadge(t.peer)}
                    </div>
                    <div class="muted-sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(t.last_message)}</div>
                  </div>`).join('')}
          </div>
        </div>

        <div class="surface-card chat-window">
          ${activePeer
            ? `
              <div style="padding:14px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <div>
                  <div style="font-weight:800;font-size:14.5px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span>${esc(activePeer.name)}</span>
                    <span class="mono badge badge-sky" style="cursor:pointer;" onclick="MeridianApp.copyMemberCode('${esc(formatMemberCode(activePeer))}')" title="Klik untuk menyalin ID">${esc(formatMemberCode(activePeer))}</span>
                    ${activePeer.is_verified ? '<span class="verified-badge">Terverifikasi</span>' : ''}
                  </div>
                  <div class="muted-sm">${esc(formatUserRole(activePeer))} &middot; ${esc(activePeer.company_name || activePeer.city || '')} &middot; Telp: ${esc(activePeer.phone || '—')}</div>
                </div>
                <div class="btn-group" style="flex-wrap:wrap;">
                  ${state.page === 'shipper' && getUserCustomerType(activePeer) === 'buyer'
                    ? `<button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.openCreatePickupForPeer(${activePeer.id})">+ Buat Pengiriman ke Buyer Ini</button>`
                    : ''}
                  <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.openUserProfileModal(${activePeer.id})">Lihat Profil Lengkap</button>
                </div>
              </div>
              <div class="chat-messages" id="chat-messages-box">
                ${state.chatMessages.length === 0
                  ? `<div style="margin:auto;text-align:center;color:var(--ink-3);max-width:340px;">Belum ada pesan. Mulailah berdiskusi soal kualitas komoditas, negosiasi harga, atau jadwal penjemputan barang.</div>`
                  : state.chatMessages.map(m => {
                      const mine = Number(m.sender_id) === Number(myId);
                      return `
                        <div class="chat-bubble ${mine ? 'mine' : 'theirs'}">
                          ${m.export_product ? `<div style="font-size:11px;font-weight:700;opacity:0.85;margin-bottom:4px;">Topik Komoditas: ${esc(m.export_product.name)} (${esc(m.export_product.island)})</div>` : ''}
                          <div>${esc(m.message)}</div>
                          <div class="chat-bubble-meta">${esc(m.sender?.name || '')} &middot; ${fmtDateTime(m.created_at)}</div>
                        </div>`;
                    }).join('')}
              </div>
              <form class="chat-compose" onsubmit="MeridianApp.handleSendChatMessage(event)">
                <input id="chat-input-msg" class="input" required placeholder="Tulis pesan negosiasi atau koordinasi pengiriman..." autocomplete="off">
                <button type="submit" class="btn btn-primary">Kirim</button>
              </form>`
            : `<div style="margin:auto;padding:30px;text-align:center;color:var(--ink-3);">Belum ada percakapan yang dibuka. Cari ID pengguna di kolom kiri atau klik <strong>Chat Negosiasi</strong> dari Etalase Komoditas.</div>`}
        </div>
      </div>
    `;
  }

  /* ========================================================================
     SHARED COMPLETE USER IDENTITY PROFILE EDITOR
     ======================================================================== */
  function renderProfileEditorHtml() {
    const u = state.user || {};
    const myCode = formatMemberCode(u);
    const myLbl = formatMemberIdLabel(u);
    return `
      <div class="surface-card card-pad" style="max-width:860px;">
        <div class="member-id-banner" style="margin-bottom:18px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:#7dd3fc;letter-spacing:0.05em;">KODE IDENTITAS RESMI AKUN (${esc(myLbl.toUpperCase())})</div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:5px;flex-wrap:wrap;">
              <span class="member-id-code-pill">${esc(myCode)}</span>
              <span class="muted-sm">Gunakan kode unik ini saat bertransaksi dengan mitra di Meridian.</span>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.copyMyMemberId()">Salin ${esc(myLbl)}</button>
        </div>

        <div class="section-bar">
          <div>
            <div class="section-title">Profil &amp; Kelengkapan Identitas Akun</div>
            <div class="muted-sm">Identitas ini ditampilkan kepada Admin, Pembeli, Pengirim, dan Operator cabang untuk membangun kepercayaan transaksi.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${userRoleBadge(u)}
            ${u.is_verified
              ? '<span class="verified-badge" style="font-size:12.5px;padding:5px 12px;">Identitas Terverifikasi Admin</span>'
              : '<span class="badge badge-warn" style="font-size:12.5px;padding:5px 12px;">Menunggu Verifikasi Admin</span>'}
          </div>
        </div>

        <form onsubmit="MeridianApp.handleSaveProfile(event)">
          <div class="form-grid-2">
            <div class="field"><label>Nama Lengkap / Penanggung Jawab <span class="req">*</span></label><input id="pf-name" class="input" required value="${esc(u.name || '')}"></div>
            <div class="field"><label>Nama Perusahaan / Koperasi</label><input id="pf-company" class="input" value="${esc(u.company_name || '')}" placeholder="PT / CV / Koperasi"></div>
          </div>
          <div class="form-grid-2">
            <div class="field"><label>Nomor Telepon / WhatsApp Aktif</label><input id="pf-phone" class="input mono" value="${esc(u.phone || '')}" placeholder="+62 812 xxxx xxxx"></div>
            <div class="field"><label>Nomor Identitas / NIB / NPWP / Izin Usaha</label><input id="pf-idnum" class="input mono" value="${esc(u.identity_number || '')}" placeholder="NIB / NPWP / EIN"></div>
          </div>
          <div class="form-grid-2">
            <div class="field"><label>Kota / Kabupaten</label><input id="pf-city" class="input" value="${esc(u.city || '')}" placeholder="Cth: Lhokseumawe, Aceh"></div>
            <div class="field"><label>Negara</label><input id="pf-country" class="input" value="${esc(u.country || 'Indonesia')}"></div>
          </div>
          <div class="field"><label>Alamat Lengkap Gudang / Kantor</label><textarea id="pf-address" class="textarea" rows="2">${esc(u.address || '')}</textarea></div>
          <div class="field"><label>Deskripsi Singkat Usaha / Komoditas</label><textarea id="pf-bio" class="textarea" rows="2" placeholder="Ceritakan profil perusahaan atau komoditas kopi Anda...">${esc(u.bio || '')}</textarea></div>
          <button type="submit" class="btn btn-primary">Simpan Kelengkapan Profil</button>
        </form>
      </div>
    `;
  }

  /* ========================================================================
     PUBLIC TRACKING VIEW (/track/{number})
     ======================================================================== */
  function renderPublicTrackConsole() {
    const main = document.getElementById('console-main');
    setHeader('Pelacakan Resi Publik', 'Pantau perjalanan kargo antarpulau & antarnegara tanpa perlu masuk akun');
    const s = state.selectedShipment;

    main.innerHTML = `
      <div class="surface-card card-pad" style="margin-bottom:18px;">
        <form style="display:flex;gap:10px;flex-wrap:wrap;" onsubmit="MeridianApp.handlePublicTrackInline(event)">
          <input id="pub-track-inline" class="input mono" style="flex:1;min-width:220px;" value="${esc(s?.tracking_number || '')}" placeholder="Masukkan nomor resi atau nomor kontainer ISO 6346...">
          <button type="submit" class="btn btn-primary">Cari Pengiriman</button>
          <button type="button" class="btn btn-outline" onclick="MeridianApp.navigate('home', '/')">&larr; Beranda</button>
        </form>
      </div>

      ${!s
        ? `<div class="empty-box"><div class="empty-title">Masukkan Nomor Resi untuk Melacak</div><div class="empty-desc">Contoh: nomor resi yang dibuat Operator Cabang setelah pemeriksaan fisik barang.</div></div>`
        : `
          <div class="surface-card card-pad">
            <div class="section-bar">
              <div>
                <div class="mono" style="font-size:18px;font-weight:800;color:var(--primary);">${esc(s.tracking_number)}</div>
                <div style="font-size:15px;font-weight:700;margin-top:4px;">${esc(s.cargo_description)}</div>
              </div>
              <div class="btn-group">
                ${statusBadge(s.status, s.is_delayed)}
                ${modeBadge(s.transport_mode || s.carrier?.transport_mode)}
                <button type="button" class="btn btn-sm btn-soft-primary" onclick="MeridianApp.focusShipmentOnGlobe(${s.id}, false)">Fokus Rute di Bola Dunia</button>
              </div>
            </div>

            <div style="margin:14px 0 18px;">
              <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
                <span>Progres Perjalanan: <strong>${s.travel_progress_pct ?? 20}%</strong></span>
                <span>Perkiraan Tiba: <strong>${fmtDate(s.calculated_eta || s.expected_arrival)}</strong></span>
              </div>
              <div class="progress-track"><div class="progress-fill ${s.status === 'DELIVERED' ? 'ok' : (s.is_delayed ? 'danger' : '')}" style="width:${s.travel_progress_pct ?? 20}%"></div></div>
            </div>

            <div class="form-grid-3" style="margin-bottom:20px;">
              <div class="kpi-card"><div class="kpi-label">Asal</div><strong>${esc(s.origin_location?.name || '—')}</strong>${s.pickup_address ? `<div class="muted-sm">Jemput Truk: ${esc(s.pickup_address)}</div>` : ''}</div>
              <div class="kpi-card"><div class="kpi-label">Tujuan</div><strong>${esc(s.destination_location?.name || '—')}</strong></div>
              <div class="kpi-card"><div class="kpi-label">Cuaca Lokasi Saat Ini</div><strong>${s.live_weather?.current ? `${esc(s.live_weather.current.temperature_c)}°C · ${esc(s.live_weather.current.condition)}` : 'Cerah / Normal'}</strong></div>
            </div>

            ${s.escrow ? (() => {
          const eb = calcEscrowBreakdown(s.escrow);
          return `
            <div style="margin-bottom:14px;padding:12px 14px;border-radius:10px;background:rgba(56,189,248,0.07);border:1px solid rgba(56,189,248,0.26);">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
                <strong style="font-size:13px;color:#7dd3fc;">Rincian Rekening Jaminan &amp; Biaya Pihak Ketiga (${eb.rate}%)</strong>
                ${escrowBadge(s.escrow)}
              </div>
              <div class="form-grid-3" style="gap:8px;margin-bottom:0;">
                <div style="padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.08);">
                  <div class="muted-sm" style="font-size:11px;">Setoran Penuh Buyer (100%)</div>
                  <strong class="mono" style="font-size:14px;">${fmtMoney(eb.gross)} USD</strong>
                </div>
                <div style="padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.08);">
                  <div class="muted-sm" style="font-size:11px;">Biaya Layanan Meridian (${eb.rate}%)</div>
                  <strong class="mono" style="font-size:14px;color:var(--warn);">-${fmtMoney(eb.fee)} USD</strong>
                </div>
                <div style="padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.08);">
                  <div class="muted-sm" style="font-size:11px;">Cair Bersih ke Shipper (98%)</div>
                  <strong class="mono" style="font-size:14px;color:var(--ok);">${fmtMoney(eb.net)} USD</strong>
                </div>
              </div>
            </div>`;
        })() : ''}

        ${renderDelayExplanationHtml(s)}

            <div class="section-title" style="margin-bottom:12px;">Riwayat Perjalanan Kargo</div>
            <div class="timeline">
              ${(s.tracking_events || []).length === 0
                ? `<div class="muted-sm">Menunggu pembaruan titik perjalanan pertama dari Operator Cabang.</div>`
                : (s.tracking_events || []).map(ev => `
                    <div class="timeline-item">
                      <div style="font-weight:700;font-size:13.5px;">${esc(EVENT_ID[ev.event_type] || ev.event_type)}</div>
                      <div class="muted-sm">${esc(ev.location?.name || '—')} &middot; ${fmtDateTime(ev.event_time)}</div>
                      ${ev.remarks ? `<div style="font-size:13px;margin-top:2px;">${esc(ev.remarks)}</div>` : ''}
                    </div>`).join('')}
            </div>
          </div>`}
    `;
  }

  /* ========================================================================
     MODALS: DETAIL SHIPMENT, BUAT PENGIRIMAN (SHIPPER), PROFIL, SURAT RILIS,
     KALKULATOR KAPAL VS PESAWAT, BANTUAN ADMIN & PETA 3D MULTIMODA
     ======================================================================== */
  let qrisCountdownInterval = null;
  function stopQrisCountdown() {
    if (qrisCountdownInterval) {
      clearInterval(qrisCountdownInterval);
      qrisCountdownInterval = null;
    }
  }

  function openModal(title, sub, bodyHtml) {
    stopQrisCountdown();
    document.getElementById('app-modal-title').textContent = title;
    document.getElementById('app-modal-sub').textContent = sub || '';
    document.getElementById('app-modal-body').innerHTML = bodyHtml;
    document.getElementById('app-modal-overlay')?.classList.remove('hidden');
  }

  function closeModal() {
    stopQrisCountdown();
    document.getElementById('app-modal-overlay')?.classList.add('hidden');
  }

  async function openShipmentDetailModal(id) {
    try {
      const res = await api(`/api/v1/shipments/${id}`);
      const s = res.data;
      state.selectedShipment = s;
      const role = state.page;
      const chk = s.verification_checklist || null;
      const canIssueDoc = ['operator', 'admin', 'shipper'].includes(role);
      const canResolve = ['operator', 'admin'].includes(role);

      const body = `
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${statusBadge(s.status, s.is_delayed)}
            ${modeBadge(s.transport_mode || s.carrier?.transport_mode)}
            ${escrowBadge(s.escrow)}
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.closeModal(); MeridianApp.openMapModal(${s.id})">Lihat Peta 3D</button>
            <button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.openReleaseDocModal(${s.id})">${s.release_document_number ? 'Lihat / Cetak Surat Rilis' : (canIssueDoc ? 'Terbitkan Surat Rilis' : 'Surat Rilis')}</button>
          </div>
        </div>

        <div class="form-grid-2" style="margin-bottom:14px;">
          <div style="padding:12px;border:1px solid var(--border);border-radius:10px;">
            <div class="muted-sm">Pengirim (Shipper)</div>
            <strong><a class="text-link" onclick="MeridianApp.openUserProfileModal(${s.customer_id})">${esc(s.customer?.name || '—')}</a></strong>
            <div class="muted-sm">Asal: ${esc(s.origin_location?.name || '—')}</div>
            ${s.pickup_address ? `<div class="muted-sm">Penjemputan Truk: ${esc(s.pickup_address)}</div>` : ''}
          </div>
          <div style="padding:12px;border:1px solid var(--border);border-radius:10px;">
            <div class="muted-sm">Pembeli (Buyer)</div>
            <strong>${s.buyer_id ? `<a class="text-link" onclick="MeridianApp.openUserProfileModal(${s.buyer_id})">${esc(s.buyer?.name || '—')}</a>` : '—'}</strong>
            <div class="muted-sm">Tujuan: ${esc(s.destination_location?.name || '—')}</div>
            <div class="muted-sm">Perkiraan Tiba: <strong>${fmtDate(s.calculated_eta || s.expected_arrival)}</strong></div>
          </div>
        </div>

        ${s.escrow ? (() => {
          const eb = calcEscrowBreakdown(s.escrow);
          return `
            <div style="margin-bottom:14px;padding:12px 14px;border-radius:10px;background:rgba(56,189,248,0.07);border:1px solid rgba(56,189,248,0.26);">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
                <strong style="font-size:13px;color:#7dd3fc;">Rincian Rekening Jaminan &amp; Biaya Pihak Ketiga (${eb.rate}%)</strong>
                ${escrowBadge(s.escrow)}
              </div>
              <div class="form-grid-3" style="gap:8px;margin-bottom:0;">
                <div style="padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.08);">
                  <div class="muted-sm" style="font-size:11px;">Setoran Penuh Buyer (100%)</div>
                  <strong class="mono" style="font-size:14px;">${fmtMoney(eb.gross)} USD</strong>
                </div>
                <div style="padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.08);">
                  <div class="muted-sm" style="font-size:11px;">Biaya Layanan Meridian (${eb.rate}%)</div>
                  <strong class="mono" style="font-size:14px;color:var(--warn);">-${fmtMoney(eb.fee)} USD</strong>
                </div>
                <div style="padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.08);">
                  <div class="muted-sm" style="font-size:11px;">Cair Bersih ke Shipper (98%)</div>
                  <strong class="mono" style="font-size:14px;color:var(--ok);">${fmtMoney(eb.net)} USD</strong>
                </div>
              </div>
            </div>`;
        })() : ''}

        ${renderDelayExplanationHtml(s)}

        ${chk ? `
          <div class="alert-box alert-ok">
            <strong>Terverifikasi Fisik oleh Operator (${esc(chk.verified_by || 'Petugas Cabang')}):</strong>
            Isi sesuai · Berat ${Number(s.weight_kg || 0).toLocaleString('id-ID')} kg sah · Segel <span class="mono">${esc(s.seal_number || 'Utuh')}</span> · Kemasan kering &amp; aman.
          </div>` : ''}

        ${(s.exceptions || []).length > 0 ? `
          <div style="margin-bottom:14px;">
            <div style="font-weight:700;margin-bottom:8px;">Catatan Kendala (${s.exceptions.length})</div>
            ${s.exceptions.map(ex => `
              <div class="alert-box ${ex.status === 'RESOLVED' ? 'alert-ok' : 'alert-danger'}" style="margin-bottom:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <strong>${esc(EXCEPTION_ID[ex.exception_type] || ex.exception_type)} (+${ex.impact_hours} Jam)</strong>
                  <span class="badge ${ex.status === 'RESOLVED' ? 'badge-ok' : 'badge-danger'}">${ex.status === 'RESOLVED' ? 'Selesai' : (ex.status === 'INVESTIGATING' ? 'Sedang Ditangani' : 'Aktif')}</span>
                </div>
                <div style="margin-top:4px;">${esc(ex.description)}</div>
                ${canResolve && ex.status !== 'RESOLVED' ? `
                  <div class="btn-group" style="margin-top:8px;">
                    ${ex.status === 'OPEN' ? `<button type="button" class="btn btn-sm btn-warn" onclick="MeridianApp.handleInvestigateException(${ex.id}, ${s.id})">Tandai Ditangani</button>` : ''}
                    <button type="button" class="btn btn-sm btn-ok" onclick="MeridianApp.handleResolveException(${ex.id}, ${s.id})">Selesaikan Kendala</button>
                  </div>` : ''}
              </div>`).join('')}
          </div>` : ''}

        <div style="font-weight:700;margin-bottom:8px;">Rute &amp; Daftar Titik Transit Lengkap</div>
        <div style="margin-bottom:16px;padding:12px 14px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);">
          ${renderTransitStopsHtml(s, false)}
        </div>

        ${state.demoToolsEnabled && state.user && !['DELIVERED', 'CANCELLED'].includes(s.status) ? `
          <div class="ws-timetravel-box" style="margin-bottom:16px;">
            <div>
              <strong class="ws-accent-kicker" style="font-size:12.5px;">Simulasi Lompat Hari</strong>
              <div class="muted-sm" style="font-size:11px;">Panah kiri: Kemarin &middot; Panah kanan: Besok</div>
            </div>
            <div class="ws-timetravel-arrows">
              <button type="button" class="btn btn-outline ws-arrow-btn" onclick="MeridianApp.runTimeTravel(-24, ${s.id}, true)" title="Kemarin (-1 Hari)" aria-label="Kemarin (-1 Hari)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
              </button>
              <span class="ws-day-pill">${s.simulated_days_elapsed > 0 ? `Hari +${s.simulated_days_elapsed}` : 'Hari Ini'}</span>
              <button type="button" class="btn btn-primary ws-arrow-btn" onclick="MeridianApp.runTimeTravel(24, ${s.id}, true)" title="Besok (+1 Hari)" aria-label="Besok (+1 Hari)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>
          </div>` : ''}

        <div style="font-weight:700;margin-bottom:8px;">Riwayat Checkpoint Operator (${(s.tracking_events || []).length})</div>
        <div class="timeline" style="margin-bottom:14px;">
          ${(s.tracking_events || []).length === 0
            ? `<div class="muted-sm">Belum ada catatan titik perjalanan.</div>`
            : s.tracking_events.map(ev => `
                <div class="timeline-item">
                  <strong>${esc(EVENT_ID[ev.event_type] || ev.event_type)}</strong>
                  <div class="muted-sm">${esc(ev.location?.name || '—')} &middot; ${fmtDateTime(ev.event_time)}</div>
                  ${ev.remarks ? `<div style="font-size:13px;">${esc(ev.remarks)}</div>` : ''}
                </div>`).join('')}
        </div>

        <div class="btn-group" style="flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--border);">
          ${isReleaseDocReady(s) ? `<button type="button" class="btn btn-soft-primary" onclick="MeridianApp.openReleaseDocModal(${s.id});">Surat Rilis Pelabuhan A4</button>` : ''}
          ${role === 'shipper' && ['CREATED', 'BOOKED'].includes(s.status) ? `<button type="button" class="btn btn-ok" onclick="MeridianApp.handleShipperConfirm(${s.id}); MeridianApp.closeModal();">Setujui &amp; Konfirmasi Data Operator</button>` : ''}
          ${role === 'buyer' && s.escrow?.status === 'PENDING_DEPOSIT' ? `<button type="button" class="btn btn-primary" onclick="MeridianApp.openEscrowPaymentModal(${s.id});">Bayar Rekening Jaminan (${fmtMoney(s.escrow.amount_usd)})</button>` : ''}
          ${role === 'buyer' && s.status !== 'DELIVERED' && s.status !== 'CREATED' ? `<button type="button" class="btn btn-ok" onclick="MeridianApp.handleBuyerConfirm(${s.id}); MeridianApp.closeModal();">Konfirmasi Barang Diterima (Cairkan Dana)</button>` : ''}
          ${role === 'buyer' && s.escrow && ['HELD_IN_ESCROW', 'FROZEN_ON_EXCEPTION'].includes(s.escrow.status) ? `<button type="button" class="btn btn-danger-soft" onclick="MeridianApp.handleEscrowDispute(${s.id})">Ajukan Sengketa ke Admin</button>` : ''}
          ${role === 'admin' ? `<button type="button" class="btn btn-danger-soft" onclick="MeridianApp.handleAdminDeleteShipment(${s.id})">Hapus Pengiriman</button>` : ''}
        </div>
      `;
      openModal(`Detail Pengiriman · ${s.tracking_number}`, s.cargo_description, body);
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  function populatePickupHubSelectsForMode(mode, preferredBranchId = null, preferredDestId = null) {
    const val = mode === 'SEA' ? 'SEA' : 'AIR';
    const wantType = val === 'AIR' ? 'AIRPORT' : 'PORT';
    const bEl = document.getElementById('pk-branch');
    const dEl = document.getElementById('pk-dest');
    const bLbl = document.getElementById('pk-branch-label');
    const dLbl = document.getElementById('pk-dest-label');
    if (bLbl) bLbl.innerHTML = `${val === 'AIR' ? 'Bandara Kargo Asal' : 'Pelabuhan Laut Asal'} <span class="req">*</span>`;
    if (dLbl) dLbl.textContent = val === 'AIR' ? 'Bandara Kargo Tujuan' : 'Pelabuhan Laut Tujuan';

    const typedLocs = state.locations.filter(l => l.type === wantType);
    const pool = typedLocs.length > 0 ? typedLocs : state.locations;
    const idLocs = pool.filter(l => l.island !== 'Internasional');
    const worldLocs = pool.filter(l => l.island === 'Internasional');

    if (bEl) {
      const curId = Number(preferredBranchId || bEl.value || 0);
      const prevLoc = state.locations.find(l => l.id === curId);
      const targetBranch = (prevLoc && prevLoc.type === wantType)
        ? prevLoc
        : (idLocs.find(l => prevLoc && l.island === prevLoc.island)
          || idLocs.find(l => state.user?.branch_location?.island && l.island === state.user.branch_location.island)
          || idLocs[0] || pool[0]);
      bEl.innerHTML = `
        <optgroup label="${val === 'AIR' ? 'Bandara Kargo 5 Pulau Indonesia' : 'Pelabuhan Laut 5 Pulau Indonesia'}">
          ${idLocs.map(l => `<option value="${l.id}" ${targetBranch && l.id === targetBranch.id ? 'selected' : ''}>${esc(l.island)} · ${esc(l.name)}</option>`).join('')}
        </optgroup>
        <optgroup label="${val === 'AIR' ? 'Bandara Kargo Internasional' : 'Pelabuhan Laut Internasional'}">
          ${worldLocs.map(l => `<option value="${l.id}" ${targetBranch && l.id === targetBranch.id ? 'selected' : ''}>${esc(l.country)} · ${esc(l.name)}</option>`).join('')}
        </optgroup>
      `;
    }

    if (dEl) {
      const curId = Number(preferredDestId || dEl.value || 0);
      const prevDest = state.locations.find(l => l.id === curId);
      const targetDest = (prevDest && prevDest.type === wantType)
        ? prevDest
        : (worldLocs.find(l => prevDest && l.country === prevDest.country)
          || worldLocs.find(l => l.code === (val === 'AIR' ? 'USJFK' : 'USLAX'))
          || worldLocs[0] || pool[0]);
      dEl.innerHTML = `
        <optgroup label="${val === 'AIR' ? 'Bandara Kargo Internasional' : 'Pelabuhan Laut Internasional'}">
          ${worldLocs.map(l => `<option value="${l.id}" ${targetDest && l.id === targetDest.id ? 'selected' : ''}>${esc(l.country)} · ${esc(l.name)}</option>`).join('')}
        </optgroup>
        <optgroup label="${val === 'AIR' ? 'Bandara Kargo 5 Pulau Indonesia' : 'Pelabuhan Laut 5 Pulau Indonesia'}">
          ${idLocs.map(l => `<option value="${l.id}" ${targetDest && l.id === targetDest.id ? 'selected' : ''}>${esc(l.island)} · ${esc(l.name)}</option>`).join('')}
        </optgroup>
      `;
    }
  }

  function setPickupModeChoice(mode, syncHubs = false, preferredBranchId = null) {
    const val = mode === 'SEA' ? 'SEA' : 'AIR';
    const sel = document.getElementById('pk-mode');
    if (sel) sel.value = val;
    document.getElementById('pk-pill-air')?.classList.toggle('active', val === 'AIR');
    document.getElementById('pk-pill-sea')?.classList.toggle('active', val === 'SEA');
    const daysEl = document.getElementById('pk-days');
    if (syncHubs && daysEl) {
      const curDays = Number(daysEl.value || 0);
      if (val === 'AIR' && (curDays <= 0 || curDays > 7)) daysEl.value = 5;
      if (val === 'SEA' && curDays <= 7) daysEl.value = 18;
    }
    populatePickupHubSelectsForMode(val, preferredBranchId, null);
    syncPickupSummary();
  }

  function syncPickupCategoryFromName(val) {
    const catEl = document.getElementById('pk-category');
    if (catEl && !catEl.dataset.manual && String(val || '').trim().length >= 3) {
      catEl.value = inferCargoCategory(val);
    }
    syncPickupSummary();
  }

  function syncPickupSummary() {
    const escrow = Math.max(0, Number(document.getElementById('pk-escrow')?.value || 0));
    const fee = Math.round(escrow * 0.02 * 100) / 100;
    const net = Math.round((escrow - fee) * 100) / 100;
    const isSea = document.getElementById('pk-mode')?.value === 'SEA';
    const mode = isSea ? 'Kapal Laut (FCL / LCL)' : 'Pesawat Kargo (Udara Ekspres)';
    const days = Number(document.getElementById('pk-days')?.value || (isSea ? 18 : 5));
    const bSel = document.getElementById('pk-branch');
    const dSel = document.getElementById('pk-dest');
    const bText = bSel?.options[bSel.selectedIndex]?.text || 'Hub Asal';
    const dText = dSel?.options[dSel.selectedIndex]?.text || 'Hub Tujuan';
    const commodity = (document.getElementById('pk-commodity')?.value || '').trim() || 'Belum diisi';
    const category = document.getElementById('pk-category')?.value || CARGO_CATEGORIES[0];
    const weight = Math.max(0, Number(document.getElementById('pk-weight')?.value || 0));
    const qty = Math.max(0, Number(document.getElementById('pk-quantity')?.value || 0));

    const routeEl = document.getElementById('pk-summary-route');
    const cargoEl = document.getElementById('pk-summary-cargo');
    const escEl = document.getElementById('pk-summary-escrow');
    if (routeEl) {
      routeEl.innerHTML = `
        <div class="mono" style="font-weight:700;color:#7dd3fc;">${esc(mode)} &middot; Target ${days} Hari</div>
        <div class="muted-sm" style="margin-top:3px;">${esc(bText)} &rarr; ${esc(dText)}</div>
      `;
    }
    if (cargoEl) {
      cargoEl.innerHTML = `
        <div style="font-weight:700;">${esc(commodity)}</div>
        <div class="muted-sm" style="margin-top:2px;">${esc(category)}</div>
        <div class="pk-sum-row" style="margin-top:4px;border-top:1px solid var(--border);padding-top:5px;">
          <span>Estimasi Berat &amp; Kemasan</span>
          <strong class="mono">${weight > 0 ? weight.toLocaleString('id-ID') + ' kg' : '—'}${qty > 0 ? ' · ' + qty.toLocaleString('id-ID') + ' Koli' : ''}</strong>
        </div>
      `;
    }
    if (escEl) {
      escEl.innerHTML = `
        <div class="pk-sum-row"><span>Setoran Buyer (100%)</span><strong class="mono">${fmtMoney(escrow)}</strong></div>
        <div class="pk-sum-row"><span>Cair ke Shipper (98%)</span><strong class="mono" style="color:var(--ok);">${fmtMoney(net)}</strong></div>
        <div class="pk-sum-row"><span>Biaya Layanan Meridian (2%)</span><strong class="mono">${fmtMoney(fee)}</strong></div>
      `;
    }
  }

  /* Shipper "Buat Pengiriman" Modal -> Clean 2-Column Split Layout (Sea & Air Focus) */
  function openCreatePickupModal(preselectBranchId = null, prefillBuyer = null) {
    const preBranch = preselectBranchId ? state.locations.find(l => l.id === Number(preselectBranchId)) : null;

    const recentChatBuyers = (state.chatThreads || [])
      .map(t => t.peer)
      .filter(p => p && p.id !== state.user?.id && getUserCustomerType(p) === 'buyer')
      .slice(0, 4);

    const initialBuyer = prefillBuyer && prefillBuyer.id ? prefillBuyer : null;
    const initialBuyerCode = initialBuyer ? formatMemberCode(initialBuyer) : '';
    const defaultCategory = inferCargoCategory(`${state.user?.company_name || ''} ${state.user?.name || ''}`);

    const body = `
      <form onsubmit="MeridianApp.handleCreatePickupSubmit(event)">
        <div class="pk-split-shell">
          <!-- KOLOM KIRI (60%): FORM BERTAHAP & MODA LAUT / UDARA -->
          <div class="pk-split-left">
            <div class="pk-step-strip">
              <span class="pk-step-pill active">1. Pihak &amp; Moda</span>
              <span>&rarr;</span>
              <span class="pk-step-pill">2. Rute &amp; Spesifikasi Muatan</span>
              <span>&rarr;</span>
              <span class="pk-step-pill">3. Rekening Jaminan 2%</span>
            </div>

            <div class="field">
              <label>Moda Pengiriman Utama <span class="req">*</span></label>
              <select id="pk-mode" class="hidden" onchange="MeridianApp.setPickupModeChoice(this.value, true)">
                <option value="AIR">Pesawat Kargo (Udara Ekspres)</option>
                <option value="SEA">Kapal Laut (Laut FCL/LCL)</option>
              </select>
              <div class="pk-mode-pills">
                <button type="button" id="pk-pill-air" class="pk-mode-pill active" onclick="MeridianApp.setPickupModeChoice('AIR', true)">Udara Ekspres (&le; 7 Hari)</button>
                <button type="button" id="pk-pill-sea" class="pk-mode-pill" onclick="MeridianApp.setPickupModeChoice('SEA', true)">Laut FCL / LCL (&gt; 7 Hari)</button>
              </div>
            </div>

            <div class="field">
              <div class="field-label-bar">
                <label for="pk-buyer-code">Kode Unik Pembeli (ID Buyer) <span class="req">*</span></label>
                <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.lookupMemberInput('pk-buyer', 'buyer', true)">Cek ID</button>
              </div>
              <input type="hidden" id="pk-buyer" value="${initialBuyer ? initialBuyer.id : ''}">
              <input id="pk-buyer-code" class="input mono" required value="${esc(initialBuyerCode)}" placeholder="Contoh: MRD-BYR-0013" autocomplete="off" oninput="MeridianApp.lookupMemberInput('pk-buyer', 'buyer', false)">
              ${recentChatBuyers.length > 0 ? `
                <div class="member-chat-chips">
                  ${recentChatBuyers.map(b => {
                    const bCode = formatMemberCode(b);
                    return `<button type="button" class="member-quick-chip" onclick="MeridianApp.selectMemberQuickChip('pk-buyer', '${esc(bCode)}', 'buyer')">${esc(bCode)} &middot; ${esc(b.name)}</button>`;
                  }).join('')}
                </div>` : ''}
              <div id="pk-buyer-preview">${renderMemberVerifiedCardHtml(initialBuyer, 'buyer')}</div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label id="pk-branch-label">Bandara Kargo Asal <span class="req">*</span></label>
                <select id="pk-branch" class="select" required onchange="MeridianApp.syncPickupSummary()"></select>
              </div>
              <div class="field">
                <label id="pk-dest-label">Bandara Kargo Tujuan</label>
                <select id="pk-dest" class="select" onchange="MeridianApp.syncPickupSummary()"></select>
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label for="pk-commodity">Nama Komoditas / Barang <span class="req">*</span></label>
                <input id="pk-commodity" class="input" required placeholder="Cth: Kopi Arabika Gayo Grade 1" oninput="MeridianApp.syncPickupCategoryFromName(this.value)">
              </div>
              <div class="field">
                <label for="pk-category">Kategori Barang</label>
                <select id="pk-category" class="select" onchange="this.dataset.manual='1'; MeridianApp.syncPickupSummary()">
                  ${CARGO_CATEGORIES.map(cat => `<option value="${esc(cat)}" ${defaultCategory === cat ? 'selected' : ''}>${esc(cat)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="form-grid-3">
              <div class="field">
                <label for="pk-weight">Estimasi Berat (kg) <span class="req">*</span></label>
                <input id="pk-weight" type="number" min="1" step="0.01" value="18000" class="input mono" required oninput="MeridianApp.syncPickupSummary()">
              </div>
              <div class="field">
                <label for="pk-quantity">Jumlah Karung / Koli <span class="req">*</span></label>
                <input id="pk-quantity" type="number" min="1" step="1" value="300" class="input mono" required oninput="MeridianApp.syncPickupSummary()">
              </div>
              <div class="field">
                <label for="pk-escrow">Nilai Escrow ($ USD)</label>
                <input id="pk-escrow" type="number" min="0" step="100" value="25000" class="input mono" oninput="MeridianApp.syncPickupSummary()">
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label for="pk-city">Kota Asal Muatan <span class="req">*</span></label>
                <input id="pk-city" class="input" required value="${esc(state.user?.city || 'Jakarta Utara')}" placeholder="Kota pengiriman">
              </div>
              <div class="field">
                <label for="pk-days">Target Lama Tiba (Hari)</label>
                <input id="pk-days" type="number" min="1" max="90" value="5" class="input mono" oninput="MeridianApp.syncPickupModeHint(this.value)">
              </div>
            </div>

            <details class="pk-extra-details">
              <summary>Catatan Gudang &amp; Jadwal Inspeksi Operator</summary>
              <div class="form-grid-2" style="margin-top:8px;">
                <div class="field">
                  <label>Alamat Lokasi Barang</label>
                  <input id="pk-address" class="input" required value="${esc(state.user?.address || 'Kawasan Pergudangan Pelabuhan, Indonesia')}">
                </div>
                <div class="field">
                  <label>Jadwal / Catatan</label>
                  <input id="pk-note" class="input" placeholder="Siap diperiksa pagi jam 09.00 WIB">
                </div>
              </div>
            </details>

            <button type="submit" class="btn btn-primary" style="width:100%;">Ajukan Verifikasi &amp; Buat Pengiriman</button>
          </div>

          <!-- KOLOM KANAN (40%): RINGKASAN LANGSUNG & ISO 6346 -->
          <div class="pk-split-right">
            <div class="pk-summary-card">
              <div class="pk-sum-title">Ringkasan Rute &amp; Moda</div>
              <div id="pk-summary-route" class="pk-summary-box"></div>
              <div class="pk-sum-title" style="margin-top:10px;">Spesifikasi Muatan</div>
              <div id="pk-summary-cargo" class="pk-summary-box"></div>
              <div class="pk-sum-title" style="margin-top:10px;">Estimasi Rekening Jaminan</div>
              <div id="pk-summary-escrow" class="pk-summary-box"></div>
              <div class="pk-sum-title" style="margin-top:10px;">Standar Keamanan Pihak Ketiga</div>
              <div class="pk-summary-checks">
                <div>&#10003; Cek Fisik &amp; Timbang Sah Operator Cabang</div>
                <div>&#10003; Validasi Segel &amp; Kontainer / AWB Resmi</div>
                <div>&#10003; Dana Aman Ditahan Escrow 2%</div>
              </div>
            </div>
          </div>
        </div>
      </form>
    `;
    openModal('Buat Pengiriman Baru', 'Pilih rute pelabuhan/bandara, spesifikasi komoditas, ID Buyer & Rekening Jaminan 2%', body);
    const initialMode = preBranch ? (preBranch.type === 'PORT' ? 'SEA' : 'AIR') : 'SEA';
    setPickupModeChoice(initialMode, true, preBranch?.id || null);
  }

  function syncPickupModeHint(val) {
    const days = Number(val || 0);
    if (days <= 0) return;
    const targetMode = days <= 7 ? 'AIR' : 'SEA';
    const curMode = document.getElementById('pk-mode')?.value;
    if (curMode !== targetMode) {
      setPickupModeChoice(targetMode, false);
    } else {
      syncPickupSummary();
    }
  }

  /* Route Calculator Modal for Buyer (Kapal vs Pesawat <= 7 Hari) */
  function openRoutePlannerModal() {
    const body = `
      <div class="field">
        <label>Dalam berapa hari kargo ekspor/impor harus tiba di lokasi tujuan?</label>
        <input id="calc-days" type="number" min="1" max="90" value="7" class="input mono" oninput="MeridianApp.updateRouteCalc(this.value)">
      </div>
      <div id="calc-result" class="alert-box alert-info">
        <strong>Rekomendasi Sistem: JALUR PESAWAT KARGO (Bandara Mitra)</strong><br>
        Untuk target tiba &le; 7 hari (misal pengiriman ekspor/impor mendesak Indonesia &harr; Amerika/Asia/Eropa), armada darat kami mengantar ke Bandara Mitra terdekat lalu terbang ke Bandara Tujuan dalam 3–6 hari.
      </div>
      <div class="muted-sm">Anda tetap bebas mendiskusikan pilihan Kapal atau Pesawat dengan Pengirim lewat fitur Chat sebelum Pengirim menekan tombol <strong>Buat Pengiriman</strong>.</div>
    `;
    openModal('Panduan Pilih Jalur: Pesawat vs Kapal Laut', 'Sistem otomatis membantu menentukan jalur terbaik sesuai kecepatan yang dibutuhkan Pembeli', body);
  }

  function updateRouteCalc(val) {
    const d = Number(val || 0);
    const box = document.getElementById('calc-result');
    if (!box) return;
    if (d > 0 && d <= 7) {
      box.className = 'alert-box alert-info';
      box.innerHTML = `<strong>Rekomendasi: JALUR PESAWAT KARGO (Bandara Mitra)</strong><br>Target ${d} hari tidak mungkin ditempuh kapal laut (3–6 minggu). Sistem mengarahkan lewat Bandara Kargo mitra 5 pulau menuju Bandara Tujuan (misal USJFK / USLAX).`;
    } else {
      box.className = 'alert-box alert-ok';
      box.innerHTML = `<strong>Rekomendasi: JALUR KAPAL LAUT (Pelabuhan Mitra)</strong><br>Dengan waktu ${d} hari, kontainer kapal laut jauh lebih efisien untuk volume besar dari Pelabuhan Utama 5 Pulau (Belawan, Priok, Pontianak, Makassar, Jayapura).`;
    }
  }

  /* Transparent Public Identity Card Modal */
  async function openUserProfileModal(userId) {
    try {
      const res = await api(`/api/v1/users/${userId}/public-profile`);
      const u = res.data;
      const uCode = formatMemberCode(u);
      const uCodeLbl = formatMemberIdLabel(u);
      const body = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <div style="font-size:17px;font-weight:800;">${esc(u.name)}</div>
            <div class="muted-sm">${esc(u.company_name || 'Perusahaan / Perorangan')}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-soft-primary mono" onclick="MeridianApp.copyMemberCode('${esc(uCode)}')">${esc(uCodeLbl)}: ${esc(uCode)} &middot; Salin</button>
            ${u.is_verified ? '<span class="verified-badge" style="padding:5px 12px;font-size:12px;">Terverifikasi Admin</span>' : '<span class="badge badge-warn">Belum Diverifikasi</span>'}
          </div>
        </div>
        <div class="form-grid-2" style="margin-bottom:14px;">
          <div style="padding:10px 12px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--border);"><div class="muted-sm">Peran</div><strong>${esc(formatUserRole(u))}</strong></div>
          <div style="padding:10px 12px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--border);"><div class="muted-sm">Telepon / WhatsApp</div><strong class="mono">${esc(u.phone || 'Belum dilengkapi')}</strong></div>
          <div style="padding:10px 12px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--border);"><div class="muted-sm">Email</div><strong class="mono">${esc(u.email)}</strong></div>
          <div style="padding:10px 12px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--border);"><div class="muted-sm">No. Identitas / NIB / Izin</div><strong class="mono">${esc(u.identity_number || 'Belum dilengkapi')}</strong></div>
        </div>
        <div style="padding:12px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--border);margin-bottom:14px;">
          <div class="muted-sm">Alamat &amp; Wilayah</div>
          <div>${esc(u.address || '—')} (${esc(u.city || '—')}, ${esc(u.country || '—')})</div>
          ${u.bio ? `<div class="muted-sm" style="margin-top:6px;">${esc(u.bio)}</div>` : ''}
        </div>
        ${state.user && state.user.id !== u.id ? `<button type="button" class="btn btn-primary" style="width:100%;" onclick="MeridianApp.closeModal(); MeridianApp.startChatWith(${u.id})">Mulai Chat Langsung</button>` : ''}
      `;
      openModal('Kartu Identitas Pengguna', 'Transparansi profil untuk mencegah penipuan transaksi', body);
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  /* Digital Release / Pickup Document Modal (Official Port Delivery Order & e-B/L / Air Waybill) */
  async function openReleaseDocModal(shipmentId) {
    try {
      const res = await api(`/api/v1/shipments/${shipmentId}`);
      const s = res.data;
      const isAir = (s.transport_mode || s.carrier?.transport_mode) === 'AIR';
      const canIssue = ['operator', 'admin', 'shipper'].includes(state.page);
      const ready = isReleaseDocReady(s);
      const docUrl = `/shipments/${s.id}/release-document`;

      if (s.release_document_number || ready) {
        const doCode = `DO-MRD-${String(s.id).padStart(4, '0')}`;
        const docNumberDisplay = s.release_document_number || `${isAir ? 'AWB' : 'EBL'}-TERVERIFIKASI`;
        const docLabel = (s.release_document_type === 'AIR_WAYBILL' || (!s.release_document_type && isAir))
          ? 'SURAT PERINTAH PENGAMBILAN KARGO BANDARA (AIR RELEASE ORDER & e-AWB)'
          : (s.release_document_type === 'PHYSICAL_COURIER'
            ? 'DELIVERY ORDER PELABUHAN & BILL OF LADING ASLI (KURIR DOKUMEN)'
            : 'SURAT PERINTAH PENYERAHAN BARANG PELABUHAN (DELIVERY ORDER & TELEX e-B/L)');
        const buyerCode = s.buyer ? formatMemberCode(s.buyer) : '—';
        const shipperCode = s.customer ? formatMemberCode(s.customer) : '—';

        const body = `
          <div class="port-doc-mini-paper">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:2px solid #0c2340;padding-bottom:10px;margin-bottom:12px;">
              <div>
                <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;color:#0369a1;">OTORITAS KLIRING &amp; TERMINAL PELABUHAN MERIDIAN</div>
                <div style="font-size:14.5px;font-weight:800;color:#0c2340;margin-top:2px;">${docLabel}</div>
                <div class="muted-paper" style="margin-top:2px;">Kepada Yth. Kepala Terminal ${esc(s.destination_location?.name || 'Pelabuhan Tujuan')} (${esc(s.destination_location?.code || 'POD')}) &amp; Bea Cukai</div>
              </div>
              <div style="text-align:right;background:#f1f5f9;border:1px solid #0c2340;padding:6px 10px;border-radius:4px;">
                <div class="mono" style="font-weight:800;font-size:13px;color:#0c2340;">${esc(doCode)}</div>
                <div class="mono" style="font-size:11.5px;color:#0369a1;">${esc(docNumberDisplay)}</div>
                <div style="font-size:10px;font-weight:800;color:#047857;margin-top:2px;">&#10003; GATE-OUT AUTHORIZED</div>
              </div>
            </div>

            <div class="form-grid-2" style="gap:10px;margin-bottom:10px;font-size:12.5px;">
              <div style="border:1px solid #cbd5e1;padding:8px 10px;border-radius:4px;background:#f8fafc;">
                <div style="font-size:10px;font-weight:800;color:#0369a1;">1. PENGIRIM / SHIPPER (${esc(shipperCode)})</div>
                <strong style="color:#0f172a;">${esc(s.customer?.company_name || s.customer?.name || '—')}</strong>
                <div class="muted-paper">${esc(s.customer?.name || '')} &middot; ${esc(s.customer?.city || 'Indonesia')}</div>
              </div>
              <div style="border:1px solid #cbd5e1;padding:8px 10px;border-radius:4px;background:#f8fafc;">
                <div style="font-size:10px;font-weight:800;color:#0369a1;">2. PENERIMA SAH / BUYER (${esc(buyerCode)})</div>
                <strong style="color:#0f172a;">${esc(s.buyer?.company_name || s.buyer?.name || '—')}</strong>
                <div class="muted-paper">${esc(s.buyer?.name || '')} &middot; ${esc(s.buyer?.country || s.destination_location?.country || '')}</div>
              </div>
            </div>

            <div style="border:1px solid #0c2340;padding:9px 11px;border-radius:4px;background:#ffffff;font-size:12.5px;margin-bottom:10px;">
              <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:5px;">
                <span><strong>No. Manifest:</strong> <span class="mono">${esc(s.tracking_number)}</span></span>
                <span><strong>Kontainer ISO 6346:</strong> <span class="mono">${esc(s.container_number || 'LCL/ULD')}</span></span>
                <span><strong>Segel Resmi:</strong> <span class="mono" style="color:#047857;font-weight:700;">${esc(s.seal_number || 'TERVERIFIKASI')}</span></span>
              </div>
              <div><strong>Rincian Muatan Disahkan:</strong> ${esc(s.cargo_description)} &middot; Berat Kotor: <strong>${Number(s.weight_kg || 0).toLocaleString('id-ID')} kg</strong>${s.volume_cbm ? ` &middot; ${s.volume_cbm} m³` : ''}</div>
              <div class="muted-paper" style="margin-top:3px;">Pelabuhan Muat: ${esc(s.origin_location?.code || '')} (${esc(s.origin_location?.name || '—')}) &rarr; Terminal Bongkar: <strong>${esc(s.destination_location?.code || '')} (${esc(s.destination_location?.name || '—')})</strong> &middot; Pengangkut: ${esc(s.carrier?.name || '—')}</div>
              ${s.release_courier_tracking ? `<div style="margin-top:4px;color:#0369a1;"><strong>Resi Dokumen Fisik (DHL/FedEx):</strong> <span class="mono">${esc(s.release_courier_tracking)}</span></div>` : ''}
            </div>

            <div class="muted-paper" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <span>Dokumen A4 lengkap memuat Kop Resmi Pelabuhan, Tabel Manifest, QR Verifikasi ISO 18004 &amp; Stempel Kliring.</span>
              <span class="mono" style="font-weight:700;color:#047857;">SIGNED &amp; SEALED</span>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:14px;">
            <a href="${docUrl}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="text-decoration:none;">
              Buka Dokumen Penuh A4 &nearr;
            </a>
            <div class="btn-group" style="flex-wrap:wrap;">
              <a href="${docUrl}?download=1" class="btn btn-ok" style="text-decoration:none;gap:6px;">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Unduh File Surat Resmi (.HTML)
              </a>
              <a href="${docUrl}?print=1" target="_blank" rel="noopener" class="btn btn-primary" style="text-decoration:none;gap:6px;">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                Cetak / Simpan PDF Resmi (A4)
              </a>
            </div>
          </div>

          ${canIssue ? `
            <details style="margin-top:14px;padding-top:10px;border-top:1px solid var(--border);">
              <summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:var(--ink-3);">Pengaturan Jenis Rilis / Tambah Resi Kurir Fisik (Operator &amp; Shipper)</summary>
              <form style="margin-top:10px;" onsubmit="MeridianApp.handleIssueReleaseDoc(event, ${s.id})">
                <div class="form-grid-2">
                  <div class="field">
                    <label>Jenis Surat Rilis</label>
                    <select id="rd-type" class="select">
                      <option value="TELEX_RELEASE" ${!isAir ? 'selected' : ''}>Telex Release e-B/L (Kapal Laut)</option>
                      <option value="AIR_WAYBILL" ${isAir ? 'selected' : ''}>Master e-Air Waybill (Pesawat Kargo)</option>
                      <option value="PHYSICAL_COURIER" ${s.release_document_type === 'PHYSICAL_COURIER' ? 'selected' : ''}>Dokumen Fisik via Kurir (DHL/FedEx)</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>No. Resi Kurir Dokumen (Opsional)</label>
                    <input id="rd-courier" class="input mono" value="${esc(s.release_courier_tracking || '')}" placeholder="Cth: DHL-8829104421">
                  </div>
                </div>
                <button type="submit" class="btn btn-sm btn-soft-primary">Perbarui Pengesahan Dokumen</button>
              </form>
            </details>` : ''}
        `;
        openModal('Surat Perintah Pengambilan Barang Pelabuhan', `Dokumen Resmi · ${s.tracking_number}`, body);
      } else if (canIssue) {
        const body = `
          <div class="alert-box alert-info">Terbitkan Surat Pengambilan Barang Pelabuhan (Delivery Order &amp; Telex Release) agar Pembeli dapat mengunduh dan mencetak surat resmi A4 di pelabuhan tujuan.</div>
          <form onsubmit="MeridianApp.handleIssueReleaseDoc(event, ${s.id})">
            <div class="field">
              <label>Jenis Surat Rilis Pengambilan</label>
              <select id="rd-type" class="select">
                <option value="TELEX_RELEASE" ${!isAir ? 'selected' : ''}>Rilis Elektronik Pelabuhan (Delivery Order &amp; Telex e-B/L)</option>
                <option value="AIR_WAYBILL" ${isAir ? 'selected' : ''}>Surat Pengambilan Kargo Bandara (Air Waybill Resmi)</option>
                <option value="PHYSICAL_COURIER">Dokumen Kertas Asli via Kurir Udara (DHL / FedEx)</option>
              </select>
            </div>
            <div class="field">
              <label>Nomor Resi Kurir Dokumen Fisik (Opsional jika pakai DHL/FedEx)</label>
              <input id="rd-courier" class="input mono" placeholder="Opsional: Cth DHL-8829104421">
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Terbitkan Surat Pengambilan Pelabuhan Sekarang</button>
          </form>
        `;
        openModal('Terbitkan Surat Pengambilan Barang Pelabuhan', `Resi: ${s.tracking_number}`, body);
      } else {
        const needPay = s.escrow && s.escrow.status === 'PENDING_DEPOSIT';
        openModal(
          'Surat Pengambilan Barang Pelabuhan',
          `Resi: ${s.tracking_number}`,
          `<div class="empty-box">
             <div class="empty-title">Surat Pengambilan Masih Terkunci</div>
             <div class="empty-desc">Sesuai standar keamanan pelabuhan internasional Meridian, <strong>Delivery Order (D/O) &amp; Telex Release B/L</strong> otomatis terbuka untuk diunduh segera setelah pembayaran <strong>Rekening Jaminan (Escrow)</strong> diselesaikan.</div>
             ${needPay ? `<button type="button" class="btn btn-primary" onclick="MeridianApp.openEscrowPaymentModal(${s.id})">Bayar Rekening Jaminan Sekarang (${fmtMoney(s.escrow.amount_usd)})</button>` : ''}
           </div>`
        );
      }
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  /* "Syarat & Ketentuan + Kebijakan Privasi" Modal (Kepatuhan Hukum RI) */
  function openLegalModal(initialTab = 'terms', activeChoice = null) {
    const tab = activeChoice || (initialTab === 'privacy' ? 'privacy' : 'terms');
    const isTerms = tab === 'terms';

    const termsHtml = `
      <div style="font-size:12.5px;line-height:1.65;color:var(--ink-2);display:flex;flex-direction:column;gap:12px;">
        <div class="alert-box" style="margin:0;padding:10px 12px;border:1px solid var(--border);border-radius:10px;">
          <strong>Dasar Hukum:</strong> Syarat &amp; Ketentuan ini mengacu pada <strong>UU ITE</strong> (UU No. 11/2008 jo. UU No. 1/2024), <strong>PP No. 71/2019 (PSTE)</strong>, <strong>UU Kepabeanan No. 17/2006</strong>, dan <strong>UU No. 8/2010 (TPPU)</strong>.
        </div>
        <div>
          <strong>Pasal 1 &mdash; Pendaftaran, Kode ID &amp; Keabsahan Verifikasi OTP</strong>
          <p style="margin:4px 0 0;">Pengguna menjamin kebenaran identitas penanggung jawab, badan usaha (NIB/NPWP/Tax ID), alamat email, dan nomor telepon aktif. Verifikasi kode OTP melalui Gmail maupun WhatsApp serta centang persetujuan elektronik memiliki kekuatan pembuktian transaksi elektronik yang sah sesuai Pasal 5 UU ITE.</p>
        </div>
        <div>
          <strong>Pasal 2 &mdash; Peran Platform, Inspeksi Fisik &amp; Komisi 2%</strong>
          <p style="margin:4px 0 0;">Meridian bertindak sebagai pihak ketiga fasilitator perdagangan lintas negara (bukan pemilik komoditas maupun pihak penyelundup bea cukai). Atas setiap transaksi pengiriman yang selesai dan dikonfirmasi penerimaannya, platform memotong biaya layanan sebesar <strong>2%</strong> dan menyalurkan hak bersih <strong>98%</strong> kepada Pengirim (Shipper).</p>
        </div>
        <div>
          <strong>Pasal 3 &mdash; Rekening Jaminan (Escrow) &amp; Pembekuan Sengketa</strong>
          <p style="margin:4px 0 0;">Dana pembeli ditahan pada status pengamanan hingga konfirmasi penerimaan barang atau hasil investigasi kendala selesai. Apabila terjadi sengketa (<em>dispute</em>), kerusakan, atau indikasi penipuan/pencucian uang (UU TPPU), dana dibekukan sementara sampai Administrator menerbitkan putusan berdasarkan bukti manifes ISO 6346 dan laporan Operator Cabang.</p>
        </div>
        <div>
          <strong>Pasal 4 &mdash; Kepatuhan Kepabeanan &amp; Barang Terlarang</strong>
          <p style="margin:4px 0 0;">Pengirim dan Pembeli bertanggung jawab penuh atas legalitas barang, pemenuhan dokumen ekspor-impor (PEB/PIB/karantina), serta dilarang memperdagangkan barang narkotika, senjata, atau komoditas ilegal sesuai ketentuan Kepabeanan Republik Indonesia dan negara tujuan.</p>
        </div>
        <div>
          <strong>Pasal 5 &mdash; Penyelesaian Sengketa &amp; Kepatuhan Sistem Pembayaran</strong>
          <p style="margin:4px 0 0;">Perselisihan diselesaikan terlebih dahulu melalui musyawarah &amp; tiket investigasi resmi platform, dan tunduk pada hukum Republik Indonesia. Untuk pengoperasian komersial penuh di Indonesia, penyimpanan dan penyaluran dana riil diselenggarakan melalui mitra Penyelenggara Jasa Pembayaran (PJP) berizin Bank Indonesia/OJK.</p>
        </div>
      </div>`;

    const privacyHtml = `
      <div style="font-size:12.5px;line-height:1.65;color:var(--ink-2);display:flex;flex-direction:column;gap:12px;">
        <div class="alert-box" style="margin:0;padding:10px 12px;border:1px solid var(--border);border-radius:10px;">
          <strong>Pelindungan Data Pribadi:</strong> Diproses berdasarkan <strong>UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)</strong> secara transparan dan atas persetujuan eksplisit Pengguna.
        </div>
        <div>
          <strong>1. Data yang Dikumpulkan</strong>
          <p style="margin:4px 0 0;">Nama penanggung jawab, email Gmail, nomor telepon/WhatsApp, nama perusahaan, nomor identitas usaha (NIB/NPWP/EIN opsional), riwayat IP/audit keamanan, serta data kota/negara atau koordinat lokasi jika Pengguna mengizinkan deteksi lokasi.</p>
        </div>
        <div>
          <strong>2. Tujuan Pemrosesan Data</strong>
          <p style="margin:4px 0 0;">Pengiriman OTP keamanan akun, penugasan inspeksi fisik Operator Cabang terdekat, penerbitan Surat Pengambilan Pelabuhan (D/O &amp; e-B/L), pencairan Rekening Jaminan ke bank terverifikasi, serta pencegahan penyalahgunaan sistem.</p>
        </div>
        <div>
          <strong>3. Hak Subjek Data Pribadi</strong>
          <p style="margin:4px 0 0;">Sesuai UU PDP, Pengguna berhak mengakses, memperbaiki data profil yang tidak akurat, membatasi pemrosesan lokasi, maupun mengajukan penghapusan akun melalui menu Bantuan Admin sepanjang tidak terikat transaksi jaminan yang masih aktif atau kewajiban hukum yang berlaku.</p>
        </div>
      </div>`;

    const inRegisterFlow = document.getElementById('page-auth') && !document.getElementById('page-auth').classList.contains('hidden');
    const html = `
      <div style="display:flex;gap:8px;margin-bottom:14px;">
        <button type="button" class="btn btn-sm ${isTerms ? 'btn-primary' : 'btn-outline'}" onclick="MeridianApp.openLegalModal('terms')">Syarat &amp; Ketentuan</button>
        <button type="button" class="btn btn-sm ${!isTerms ? 'btn-primary' : 'btn-outline'}" onclick="MeridianApp.openLegalModal('privacy')">Kebijakan Privasi (UU PDP)</button>
      </div>
      ${isTerms ? termsHtml : privacyHtml}
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;padding-top:12px;border-top:1px solid var(--border);">
        ${inRegisterFlow ? `<button type="button" class="btn btn-primary btn-sm" onclick="const cb=document.getElementById('reg-terms-accepted'); if(cb) cb.checked=true; MeridianApp.closeModal();">Saya Mengerti &amp; Setujui</button>` : ''}
        <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.closeModal()">Tutup</button>
      </div>
    `;
    openModal(
      isTerms ? 'Syarat & Ketentuan Layanan Meridian' : 'Kebijakan Privasi Data (UU PDP No. 27/2022)',
      'Versi Hukum 2026-12-06 · Yurisdiksi Republik Indonesia',
      html
    );
  }

  /* "Bantuan Admin" Modal (Public & Authenticated) */
  async function openHelpModal() {
    if (state.user) {
      try { await loadSupportTickets(); } catch {}
    }
    const u = state.user;
    const myTicketsHtml = u && state.supportTickets.length > 0
      ? `
        <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border);">
          <div style="font-weight:700;font-size:13.5px;margin-bottom:8px;">Riwayat Pesan Bantuan Anda (${state.supportTickets.length})</div>
          ${state.supportTickets.slice(0, 5).map(t => `
            <div style="padding:10px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px;font-size:12.5px;">
              <div style="display:flex;justify-content:space-between;gap:6px;">
                <strong>${esc(t.subject)}</strong>
                <span class="badge ${t.status === 'RESOLVED' ? 'badge-ok' : 'badge-warn'}">${t.status === 'RESOLVED' ? 'Dibalas Admin' : 'Menunggu'}</span>
              </div>
              <div class="muted-sm" style="margin-top:3px;">${esc(t.message)}</div>
              ${t.admin_reply ? `<div class="alert-box alert-ok" style="margin:8px 0 0;padding:8px 10px;"><strong>Admin:</strong> ${esc(t.admin_reply)}</div>` : ''}
            </div>`).join('')}
        </div>` : '';

    const body = `
      <form onsubmit="MeridianApp.handleSubmitSupportTicket(event)">
        ${!u ? `
          <div class="form-grid-2">
            <div class="field"><label>Nama Anda <span class="req">*</span></label><input id="hlp-name" class="input" required placeholder="Nama lengkap"></div>
            <div class="field"><label>Email / Nomor WhatsApp <span class="req">*</span></label><input id="hlp-contact" class="input" required placeholder="Kontak yang bisa dihubungi"></div>
          </div>` : ''}
        <div class="form-grid-2">
          <div class="field">
            <label>Kategori Bantuan</label>
            <select id="hlp-cat" class="select">
              <option value="PENGIRIMAN">Kendala Pengiriman / Penjemputan</option>
              <option value="REKENING_JAMINAN">Rekening Jaminan / Pencairan Dana</option>
              <option value="AKUN_VERIFIKASI">Verifikasi Identitas Akun</option>
              <option value="SENGKETA">Laporan Sengketa / Penipuan</option>
              <option value="UMUM">Pertanyaan Umum</option>
            </select>
          </div>
          <div class="field"><label>Judul Singkat <span class="req">*</span></label><input id="hlp-subj" class="input" required placeholder="Cth: Mohon verifikasi NIB perusahaan kami"></div>
        </div>
        <div class="field"><label>Jelaskan Kendala Anda <span class="req">*</span></label><textarea id="hlp-msg" class="textarea" rows="3" required placeholder="Tuliskan detail kendala atau pertanyaan agar Admin dapat segera membantu..."></textarea></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Kirim Pesan ke Administrator</button>
      </form>
      ${myTicketsHtml}
    `;
    openModal('Bantuan Admin — Pusat Layanan Meridian', 'Hubungi Administrator langsung jika terjadi kendala akun, pengiriman, atau sengketa dana', body);
  }

  function clearFocusedShipment() {
    state.selectedShipment = null;
    wsMobilePane = 'list';
    renderWorkspace();
    window.MeridianGlobe.focusShipment(null);
    setTimeout(() => window.MeridianGlobe.resizeAll(), 60);
  }

  function focusShipmentOnGlobe(shipmentId, allowToggle = true) {
    const found = state.shipments.find(s => s.id === Number(shipmentId))
      || (state.selectedShipment && state.selectedShipment.id === Number(shipmentId) ? state.selectedShipment : null);
    if (!found) return;

    if (allowToggle && state.selectedShipment && state.selectedShipment.id === found.id && shouldShowInlineGlobe()) {
      clearFocusedShipment();
      return;
    }

    state.selectedShipment = found;

    if (shouldShowInlineGlobe()) {
      if (state.inlineGlobeCollapsed) {
        state.inlineGlobeCollapsed = false;
      }
      renderWorkspace();
      document.getElementById('ws-inline-globe-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        window.MeridianGlobe.resizeAll();
        window.MeridianGlobe.focusShipment(found);
      }, 80);
    } else {
      openMapModal(shipmentId);
    }
  }

  /* Multimodal 3D Earth Map Modal */
  function openMapModal(shipmentId = null) {
    document.getElementById('map-modal-overlay')?.classList.remove('hidden');
    if (shipmentId) {
      const found = state.shipments.find(s => s.id === Number(shipmentId));
      if (found) state.selectedShipment = found;
    }

    setTimeout(() => {
      window.MeridianGlobe.initWorkspaceGlobe('workspace-globe-map', id => {
        const found = state.shipments.find(s => s.id === id);
        if (found) {
          state.selectedShipment = found;
          renderMapModalHud();
        }
      });
      window.MeridianGlobe.syncWorkspaceData(state.locations, state.shipments, state.selectedShipment);
      if (state.selectedShipment) {
        window.MeridianGlobe.focusShipment(state.selectedShipment);
      }
      renderMapModalHud();
    }, 60);
  }

  function openMapAtPort(lat, lng, name, code) {
    if (shouldShowInlineGlobe()) {
      if (state.inlineGlobeCollapsed) {
        state.inlineGlobeCollapsed = false;
        syncWorkspaceInlineGlobe();
      }
      document.getElementById('ws-inline-globe-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        window.MeridianGlobe.resizeAll();
        window.MeridianGlobe.zoomToPort(lat, lng, name, code);
      }, 90);
      return;
    }
    openMapModal();
    setTimeout(() => window.MeridianGlobe.zoomToPort(lat, lng, name, code), 350);
  }

  function closeMapModal() {
    document.getElementById('map-modal-overlay')?.classList.add('hidden');
  }

  function renderMapModalHud() {
    const hud = document.getElementById('map-modal-hud');
    if (!hud) return;
    const s = state.selectedShipment || null;
    if (!s) {
      hud.innerHTML = '';
      return;
    }
    const canAdvance = state.demoToolsEnabled && state.user && s && !['DELIVERED', 'CANCELLED'].includes(s.status);

    hud.innerHTML = `
      <div class="map-hud-card">
        <div style="font-size:12px;font-weight:800;margin-bottom:4px;">Legenda Jalur Multimoda:</div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--ink-2);">
          <span><strong style="color:#fb923c;">---</strong> Truk Darat Cabang</span>
          <span><strong style="color:#38bdf8;">&mdash;&mdash;</strong> Kapal Laut Mitra</span>
          <span><strong style="color:#818cf8;">- - -</strong> Pesawat Kargo Mitra</span>
        </div>
      </div>

      ${s ? `
        <div class="map-hud-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px;">
            <span class="mono" style="font-weight:800;color:var(--primary);">${esc(s.tracking_number)}</span>
            ${modeBadge(s.transport_mode || s.carrier?.transport_mode)}
          </div>
          <div style="font-size:13px;font-weight:700;">${esc(s.cargo_description)}</div>
          <div class="muted-sm" style="margin:3px 0 8px;">Progres: <strong>${s.travel_progress_pct ?? 20}%</strong> ${s.simulated_days_elapsed > 0 ? `· Simulasi Hari ke-+${s.simulated_days_elapsed}` : ''}</div>
          ${canAdvance ? `
            <div class="ws-timetravel-arrows">
              <button type="button" class="btn btn-outline ws-arrow-btn" onclick="MeridianApp.runTimeTravel(-24, ${s.id})" title="Kemarin (-1 Hari)" aria-label="Kemarin (-1 Hari)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
              </button>
              <span class="ws-day-pill">${s.simulated_days_elapsed > 0 ? `Hari +${s.simulated_days_elapsed}` : 'Hari Ini'}</span>
              <button type="button" class="btn btn-primary ws-arrow-btn" onclick="MeridianApp.runTimeTravel(24, ${s.id})" title="Besok (+1 Hari)" aria-label="Besok (+1 Hari)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>` : ''}
        </div>` : ''}
    `;
  }

  /* ========================================================================
     UTILITY DRAWER (NOTIFICATIONS, BANK TRANSFER TOP-UP, BANK ACCOUNTS & WITHDRAWAL)
     ======================================================================== */
  const MUTATION_LABEL_ID = {
    TOPUP: { text: 'TRANSFER BANK', cls: 'badge-ok' },
    WITHDRAWAL: { text: 'PENCAIRAN BANK', cls: 'badge-warn' },
    ESCROW_DEPOSIT: { text: 'SETOR JAMINAN 100%', cls: 'badge-sky' },
    ESCROW_RELEASE: { text: 'CAIR BERSIH 98%', cls: 'badge-ok' },
    PLATFORM_FEE: { text: 'KOMISI MERIDIAN 2%', cls: 'badge-indigo' },
  };

  const TOPUP_BANK_CHANNELS = {
    domestic: [
      { id: 'MANDIRI_VA', label: 'Bank Mandiri', prefix: '8801', swift: 'BMRIIDJA', currency: 'IDR' },
      { id: 'BCA_VA', label: 'Bank BCA', prefix: '3901', swift: 'CENAIDJA', currency: 'IDR' },
      { id: 'BNI_VA', label: 'Bank BNI', prefix: '8810', swift: 'BNINIDJA', currency: 'IDR' },
      { id: 'BRI_VA', label: 'Bank BRI', prefix: '2621', swift: 'BRINIDJA', currency: 'IDR' },
    ],
    international: [
      { id: 'MANDIRI_USD', label: 'Bank Mandiri Internasional (USD)', prefix: '1040', swift: 'BMRIIDJA', currency: 'USD' },
      { id: 'HSBC_USD', label: 'HSBC Internasional (USD)', prefix: '0410', swift: 'HSBCIDJA', currency: 'USD' },
      { id: 'CITI_USD', label: 'Citibank Internasional (USD)', prefix: '0310', swift: 'CITIIDJX', currency: 'USD' },
    ],
  };

  function getSelectedTopupRail() {
    return state.topupRail === 'international' ? 'international' : 'domestic';
  }

  function getSelectedTopupBank() {
    const rail = getSelectedTopupRail();
    const list = TOPUP_BANK_CHANNELS[rail] || TOPUP_BANK_CHANNELS.domestic;
    return list.find(b => b.id === state.topupBankId) || list[0];
  }

  function formatTransferRef(code) {
    return String(code || '').replace(/^QRIS-/i, 'TRF-');
  }

  function buildVirtualAccountNumber(invoiceCode, prefix = '8801') {
    const raw = String(invoiceCode || '20261206-0001');
    const digits = raw.replace(/\D/g, '');
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = ((hash * 31) + raw.charCodeAt(i)) % 10000;
    }
    const datePart = (digits + '20261206').slice(0, 8);
    const tailPart = String(Math.abs(hash)).padStart(4, '0');
    const full = `${prefix}${datePart}${tailPart}`;
    return full.replace(/(\d{4})(?=\d)/g, '$1 ');
  }

  function setTopupRail(rail) {
    state.topupRail = rail === 'international' ? 'international' : 'domestic';
    const first = (TOPUP_BANK_CHANNELS[state.topupRail] || [])[0];
    if (first) state.topupBankId = first.id;
    renderUtilityDrawer();
  }

  function setTopupBank(bankId) {
    state.topupBankId = bankId;
    updateTopupPreview();
  }

  const DEFAULT_SUPPORTED_BANKS = [
    { code: 'BCA', name: 'Bank Central Asia (BCA)', rail: 'BI-FAST' },
    { code: 'MANDIRI', name: 'Bank Mandiri', rail: 'BI-FAST' },
    { code: 'BRI', name: 'Bank Rakyat Indonesia (BRI)', rail: 'BI-FAST' },
    { code: 'BNI', name: 'Bank Negara Indonesia (BNI)', rail: 'BI-FAST' },
    { code: 'BSI', name: 'Bank Syariah Indonesia (BSI)', rail: 'BI-FAST' },
    { code: 'CIMB', name: 'CIMB Niaga', rail: 'BI-FAST' },
    { code: 'PERMATA', name: 'Permata Bank', rail: 'BI-FAST' },
    { code: 'DANAMON', name: 'Bank Danamon', rail: 'BI-FAST' },
    { code: 'OCBC', name: 'OCBC Indonesia', rail: 'BI-FAST' },
    { code: 'JAGO', name: 'Bank Jago', rail: 'BI-FAST' },
    { code: 'SEABANK', name: 'SeaBank Indonesia', rail: 'BI-FAST' },
    { code: 'CITIBANK', name: 'Citibank N.A. (Valas / SWIFT)', rail: 'SWIFT' },
    { code: 'HSBC', name: 'HSBC International (Valas / SWIFT)', rail: 'SWIFT' },
  ];

  function fmtIdr(n) {
    return 'Rp ' + Math.round(Number(n || 0)).toLocaleString('id-ID');
  }

  function getWalletRateIdr() {
    return Number(state.wallet?.exchange_rate_idr || 16200);
  }

  function resolveDefaultWalletTab() {
    if (state.page === 'admin') return 'history';
    return state.page === 'buyer' ? 'topup' : 'withdraw';
  }

  function ensureUtilityBackdrop() {
    let bd = document.getElementById('ws-utility-backdrop');
    if (!bd) {
      const drawer = document.getElementById('ws-utility-drawer');
      if (drawer && drawer.parentNode) {
        bd = document.createElement('div');
        bd.id = 'ws-utility-backdrop';
        bd.className = 'utility-drawer-backdrop hidden';
        bd.setAttribute('title', 'Klik di luar panel untuk menutup');
        bd.addEventListener('click', closeUtilityDrawer);
        drawer.parentNode.insertBefore(bd, drawer);
      }
    }
    return bd;
  }

  function toggleUtilityDrawer(mode, initialWalletTab = null) {
    const drawer = document.getElementById('ws-utility-drawer');
    if (!drawer) return;
    const isSameOpen = state.utilityDrawer === mode
      && !drawer.classList.contains('hidden')
      && (!initialWalletTab || (mode === 'wallet' && state.walletTab === initialWalletTab));
    if (isSameOpen) {
      closeUtilityDrawer();
      return;
    }
    state.utilityDrawer = mode;
    if (mode === 'wallet') {
      if (initialWalletTab) state.walletTab = initialWalletTab;
      else if (!state.walletTab) state.walletTab = resolveDefaultWalletTab();
    }
    ensureUtilityBackdrop()?.classList.remove('hidden');
    drawer.classList.remove('hidden');
    renderUtilityDrawer();
  }

  function setWalletTab(tab) {
    state.walletTab = tab;
    renderUtilityDrawer();
  }

  function closeUtilityDrawer() {
    state.utilityDrawer = null;
    document.getElementById('ws-utility-drawer')?.classList.add('hidden');
    document.getElementById('ws-utility-backdrop')?.classList.add('hidden');
  }

  function renderUtilityDrawer() {
    const title = document.getElementById('drawer-title');
    const sub = document.getElementById('drawer-sub');
    const body = document.getElementById('drawer-body');
    if (!body) return;

    if (state.utilityDrawer === 'notifications') {
      title.textContent = `Notifikasi (${state.unreadNotifications} belum dibaca)`;
      sub.textContent = 'Pemberitahuan panggilan jemput, chat, kendala & jaminan';
      const items = state.notifications || [];
      body.innerHTML = `
        ${items.length > 0 ? `<button type="button" class="btn btn-outline btn-sm" style="width:100%;margin-bottom:12px;" onclick="MeridianApp.markAllNotificationsRead()">Tandai Semua Sudah Dibaca</button>` : ''}
        ${items.length === 0
          ? `<div class="empty-box"><div class="empty-title">Belum Ada Notifikasi</div><div class="empty-desc">Pemberitahuan penting akan tampil otomatis di sini.</div></div>`
          : items.map(n => `
              <div class="notif-item ${n.is_read ? '' : 'unread'}" onclick="MeridianApp.clickNotification(${n.id})">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
                  <strong style="font-size:13px;">${esc(n.title)}</strong>
                  <span class="mono muted-sm" style="font-size:11px;">${fmtDateTime(n.created_at)}</span>
                </div>
                <div style="font-size:12.5px;color:var(--ink-2);">${esc(n.message)}</div>
              </div>`).join('')}
      `;
    } else if (state.utilityDrawer === 'wallet') {
      const bal = Number(state.wallet.balance_usd ?? state.user?.wallet_balance_usd ?? 0);
      const rate = getWalletRateIdr();
      const bankAccounts = state.wallet.bank_accounts || [];
      const supportedBanks = (state.wallet.supported_banks && state.wallet.supported_banks.length > 0)
        ? state.wallet.supported_banks
        : DEFAULT_SUPPORTED_BANKS;
      const pendingTopups = state.wallet.pending_topups || [];
      const muts = state.wallet.mutations || [];
      const activeTab = state.walletTab || resolveDefaultWalletTab();

      title.textContent = 'Dompet & Rekening Jaminan';
      sub.textContent = 'Isi saldo via Transfer Bank & pencairan ke rekening';

      let tabContentHtml = '';

      if (activeTab === 'withdraw') {
        if (bankAccounts.length === 0) {
          tabContentHtml = `
            <div class="wallet-empty-bank">
              <div style="font-weight:800;font-size:14px;margin-bottom:6px;color:#ffffff;">Belum Ada Rekening Bank Tujuan</div>
              <div class="muted-sm" style="margin-bottom:14px;line-height:1.5;">
                Untuk menarik saldo secara aman melalui jaringan <strong>BI-FAST / RTGS / SWIFT</strong>, daftarkan nomor rekening dan nama pemilik rekening Anda terlebih dahulu.
              </div>
              <button type="button" class="btn btn-primary" style="width:100%;" onclick="MeridianApp.setWalletTab('banks')">
                + Tambah Rekening Bank Tujuan
              </button>
            </div>
          `;
        } else {
          const defAmt = bal >= 1000 ? 1000 : (bal >= 10 ? Math.floor(bal) : 100);
          const primaryAcc = bankAccounts.find(b => b.is_primary) || bankAccounts[0];
          const initIdr = Math.round(defAmt * rate);
          const initRail = primaryAcc.bank_code === 'CITIBANK' || primaryAcc.bank_code === 'HSBC'
            ? 'SWIFT'
            : (initIdr >= 250000000 ? 'RTGS' : 'BI-FAST');

          tabContentHtml = `
            <form onsubmit="MeridianApp.handleWalletWithdraw(event)">
              <div class="field" style="margin-bottom:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                  <label style="margin:0;">Pilih Rekening Tujuan <span class="req">*</span></label>
                  <a class="text-link" style="font-size:11.5px;" onclick="MeridianApp.setWalletTab('banks')">+ Kelola Rekening</a>
                </div>
                <select id="w-withdraw-bank-id" class="select" required onchange="MeridianApp.updateWithdrawPreview()">
                  ${bankAccounts.map(b => `
                    <option value="${b.id}" data-code="${esc(b.bank_code)}" data-name="${esc(b.bank_name)}" data-num="${esc(b.account_number)}" data-holder="${esc(b.account_holder_name)}" ${b.id === primaryAcc.id ? 'selected' : ''}>
                      ${b.is_primary ? '★ ' : ''}[${esc(b.bank_code)}] ${esc(b.account_number)} · a.n. ${esc(b.account_holder_name)}
                    </option>
                  `).join('')}
                </select>
              </div>

              <div class="field" style="margin-bottom:10px;">
                <label>Nominal Penarikan ($ USD) <span class="req">*</span></label>
                <input id="w-withdraw-amt" type="number" min="10" max="${Math.max(10, bal)}" step="any" value="${defAmt}" class="input mono" required oninput="MeridianApp.updateWithdrawPreview()">
                <div class="wallet-quick-chips">
                  <button type="button" class="wallet-chip" onclick="MeridianApp.fillWithdrawQuickAmt(100)">$100</button>
                  <button type="button" class="wallet-chip" onclick="MeridianApp.fillWithdrawQuickAmt(500)">$500</button>
                  <button type="button" class="wallet-chip" onclick="MeridianApp.fillWithdrawQuickAmt(1000)">$1,000</button>
                  <button type="button" class="wallet-chip" onclick="MeridianApp.fillWithdrawQuickAmt(${Math.max(10, Math.floor(bal * 0.5))})">50%</button>
                  <button type="button" class="wallet-chip" onclick="MeridianApp.fillWithdrawQuickAmt(${Math.max(10, Math.floor(bal * 100) / 100)})">Semua</button>
                </div>
              </div>

              <div class="wallet-summary-box" id="w-withdraw-preview">
                <div class="wsb-row"><span>Penerima</span><strong id="wp-holder">${esc(primaryAcc.account_holder_name)}</strong></div>
                <div class="wsb-row"><span>Bank &amp; No. Rek</span><span class="mono" id="wp-bank">${esc(primaryAcc.bank_code)} · ${esc(primaryAcc.account_number)}</span></div>
                <div class="wsb-row"><span>Kurs Pencairan</span><span class="mono">1 USD = ${fmtIdr(rate)}</span></div>
                <div class="wsb-row"><span>Jalur &amp; Biaya Kliring</span><span><strong id="wp-rail">${initRail}</strong> · Gratis</span></div>
                <div class="wsb-row wsb-total"><span>Total Cair ke Rekening</span><strong class="mono" id="wp-net-idr">${fmtIdr(initIdr)}</strong></div>
              </div>

              <div class="field" style="margin:10px 0 12px;">
                <label>Catatan Pencairan (Opsional)</label>
                <input id="w-withdraw-notes" class="input" maxlength="160" placeholder="Cth: Pencairan hasil ekspor kontainer">
              </div>

              <button type="submit" class="btn btn-primary" style="width:100%;" ${bal < 10 ? 'disabled' : ''}>
                Tarik Dana ke Rekening Bank
              </button>
              ${bal < 10 ? `<div class="muted-sm" style="text-align:center;margin-top:6px;color:var(--warn);">Minimal saldo penarikan adalah $10 USD.</div>` : ''}
            </form>
          `;
        }
      } else if (activeTab === 'topup') {
        const defTopup = 5000;
        const rail = getSelectedTopupRail();
        const bankList = TOPUP_BANK_CHANNELS[rail] || TOPUP_BANK_CHANNELS.domestic;
        const selectedBank = getSelectedTopupBank();
        const isIntl = rail === 'international';
        tabContentHtml = `
          ${pendingTopups.length > 0 ? `
            <div class="wallet-pending-qris">
              <div style="font-size:11.5px;font-weight:800;color:#7dd3fc;margin-bottom:6px;">TAGIHAN TRANSFER BANK MENUNGGU (${pendingTopups.length})</div>
              ${pendingTopups.map(pt => `
                <div class="wpq-item">
                  <div>
                    <div class="mono" style="font-weight:800;font-size:12px;">${esc(formatTransferRef(pt.invoice_code))}</div>
                    <div style="font-size:12px;"><strong>+${fmtMoney(pt.amount_usd)}</strong> &middot; <span class="mono">${fmtIdr(pt.gross_amount_idr)}</span></div>
                  </div>
                  <div class="btn-group">
                    <button type="button" class="btn btn-sm btn-primary" onclick="MeridianApp.openQrisInvoiceModalByCode('${esc(pt.invoice_code)}')">Lihat Rekening</button>
                    <button type="button" class="btn btn-sm btn-danger-soft" onclick="MeridianApp.handleCancelQrisPayment('${esc(pt.invoice_code)}', false)">&times;</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}

          <form onsubmit="MeridianApp.handleCreateQrisTopUp(event)">
            <div class="field" style="margin-bottom:10px;">
              <label>Pilih Jalur Transfer Bank <span class="req">*</span></label>
              <div class="bank-rail-toggle">
                <button type="button" class="bank-rail-btn ${!isIntl ? 'active' : ''}" onclick="MeridianApp.setTopupRail('domestic')">
                  <strong>Bank Dalam Negeri</strong>
                  <span>Transfer Rupiah (Mandiri, BCA, BNI, BRI)</span>
                </button>
                <button type="button" class="bank-rail-btn ${isIntl ? 'active' : ''}" onclick="MeridianApp.setTopupRail('international')">
                  <strong>Bank Luar Negeri</strong>
                  <span>Transfer Dolar (USD) antarnegara</span>
                </button>
              </div>
            </div>

            <div class="field" style="margin-bottom:10px;">
              <label>Pilih Bank Tujuan Meridian <span class="req">*</span></label>
              <select id="w-topup-bank" class="select" onchange="MeridianApp.setTopupBank(this.value)">
                ${bankList.map(bk => `<option value="${esc(bk.id)}" ${bk.id === selectedBank.id ? 'selected' : ''}>${esc(bk.label)}</option>`).join('')}
              </select>
            </div>

            <div class="field" style="margin-bottom:10px;">
              <label>Nominal Setoran ($ USD) <span class="req">*</span></label>
              <input id="w-topup-amt" type="number" min="10" max="5000000" step="any" value="${defTopup}" class="input mono" required oninput="MeridianApp.updateTopupPreview()">
              <div class="wallet-quick-chips">
                <button type="button" class="wallet-chip" onclick="MeridianApp.fillTopupQuickAmt(500)">$500</button>
                <button type="button" class="wallet-chip" onclick="MeridianApp.fillTopupQuickAmt(1000)">$1,000</button>
                <button type="button" class="wallet-chip" onclick="MeridianApp.fillTopupQuickAmt(5000)">$5,000</button>
                <button type="button" class="wallet-chip" onclick="MeridianApp.fillTopupQuickAmt(25000)">$25,000</button>
                <button type="button" class="wallet-chip" onclick="MeridianApp.fillTopupQuickAmt(50000)">$50,000</button>
              </div>
            </div>

            <div class="wallet-summary-box" id="w-topup-preview" style="margin-bottom:12px;">
              <div class="wsb-row"><span>Jalur Transfer</span><strong id="tp-rail">${isIntl ? 'Bank Luar Negeri (USD)' : 'Bank Dalam Negeri (Rupiah)'}</strong></div>
              <div class="wsb-row"><span>Bank Tujuan</span><strong id="tp-bank">${esc(selectedBank.label)}</strong></div>
              <div class="wsb-row"><span>Saldo Masuk Dompet</span><strong class="mono" style="color:var(--ok);" id="tp-usd">+${fmtMoney(defTopup)} USD</strong></div>
              ${isIntl
                ? `<div class="wsb-row"><span>Kode Bank Tujuan</span><span class="mono" id="tp-swift">${esc(selectedBank.swift)}</span></div>
                   <div class="wsb-row wsb-total"><span>Total Transfer (USD)</span><strong class="mono" id="tp-idr">${fmtMoney(defTopup)} USD</strong></div>`
                : `<div class="wsb-row"><span>Kurs Konversi</span><span class="mono">1 USD = ${fmtIdr(rate)}</span></div>
                   <div class="wsb-row"><span>Kode Unik Verifikasi</span><span class="mono">+3 digit otomatis (Rp 101–899)</span></div>
                   <div class="wsb-row wsb-total"><span>Estimasi Transfer (Rupiah)</span><strong class="mono" id="tp-idr">&approx; ${fmtIdr(defTopup * rate)}</strong></div>`
              }
            </div>

            <div class="muted-sm" style="margin-bottom:12px;line-height:1.45;">
              ${isIntl
                ? 'Cocok untuk pembayaran kargo ekspor antarnegara dalam mata uang Dolar AS. Sistem akan membuatkan nomor rekening penampung khusus untuk transaksi ini.'
                : 'Cocok untuk pembayaran nilai kargo besar tanpa batas nominal kecil. Sistem akan membuatkan nomor rekening khusus tujuan transfer dari M-Banking atau kantor cabang bank Anda.'}
            </div>

            <button type="submit" id="btn-create-qris" class="btn btn-ok" style="width:100%;">
              Buat Nomor Rekening Transfer
            </button>
          </form>
        `;
      } else if (activeTab === 'banks') {
        tabContentHtml = `
          ${bankAccounts.length > 0 ? `
            <div style="font-weight:700;font-size:12.5px;margin-bottom:8px;">Rekening Terdaftar (${bankAccounts.length})</div>
            <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
              ${bankAccounts.map(b => `
                <div class="bank-account-card ${b.is_primary ? 'is-primary' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div>
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span class="badge badge-sky">${esc(b.bank_code)}</span>
                        <strong style="font-size:12.5px;">${esc(b.bank_name)}</strong>
                        ${b.is_primary ? '<span class="badge badge-ok">Utama</span>' : ''}
                      </div>
                      <div class="mono" style="font-size:13.5px;font-weight:800;margin-top:5px;letter-spacing:0.04em;">${esc(b.account_number)}</div>
                      <div class="muted-sm" style="margin-top:2px;">a.n. <strong style="color:var(--ink-2);">${esc(b.account_holder_name)}</strong>${b.branch_or_swift ? ' · ' + esc(b.branch_or_swift) : ''}</div>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;">
                      ${!b.is_primary ? `<button type="button" class="btn btn-sm btn-outline" onclick="MeridianApp.handleSetPrimaryBankAccount(${b.id})">Utamakan</button>` : ''}
                      <button type="button" class="btn btn-sm btn-danger-soft" onclick="MeridianApp.handleDeleteBankAccount(${b.id})">Hapus</button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}

          <div class="wallet-summary-box" style="padding:13px;">
            <div style="font-weight:800;font-size:13px;margin-bottom:10px;color:#ffffff;">+ Tambah Rekening Bank Baru</div>
            <form onsubmit="MeridianApp.handleAddBankAccount(event)">
              <div class="field" style="margin-bottom:9px;">
                <label>Nama Bank <span class="req">*</span></label>
                <select id="ba-bank-code" class="select" required>
                  ${supportedBanks.map(bk => `<option value="${esc(bk.code)}">${esc(bk.name)} (${esc(bk.rail)})</option>`).join('')}
                </select>
              </div>
              <div class="field" style="margin-bottom:9px;">
                <label>Nomor Rekening <span class="req">*</span></label>
                <input id="ba-acc-number" class="input mono" inputmode="numeric" minlength="6" maxlength="30" required placeholder="Contoh: 108008821990">
              </div>
              <div class="field" style="margin-bottom:9px;">
                <label>Nama Pemilik Rekening <span class="req">*</span></label>
                <input id="ba-holder-name" class="input" minlength="3" maxlength="120" required value="${esc((state.user?.name || '').toUpperCase())}" placeholder="Sesuai nama di buku tabungan">
              </div>
              <div class="field" style="margin-bottom:9px;">
                <label>Kantor Cabang / Kode SWIFT (Opsional)</label>
                <input id="ba-branch" class="input" maxlength="80" placeholder="Opsional: KCP Medan / BMRIIDJA">
              </div>
              <label class="check-item" style="margin-bottom:11px;font-size:12px;">
                <input type="checkbox" id="ba-is-primary" checked> Jadikan rekening utama penarikan dana
              </label>
              <button type="submit" class="btn btn-primary" style="width:100%;">Simpan Rekening Bank</button>
            </form>
          </div>
        `;
      } else {
        tabContentHtml = `
          <div style="font-weight:700;font-size:12.5px;margin-bottom:8px;">Riwayat Mutasi &amp; Bukti Transaksi (${muts.length})</div>
          ${muts.length === 0
            ? `<div class="empty-box" style="padding:20px 14px;"><div class="empty-title" style="font-size:13px;">Belum Ada Mutasi Saldo</div><div class="empty-desc" style="font-size:11.5px;">Seluruh transaksi Transfer Bank, Rekening Jaminan, dan pencairan bank akan tercatat di sini.</div></div>`
            : muts.map(m => {
                const mMeta = MUTATION_LABEL_ID[m.type] || { text: m.type, cls: 'badge-neutral' };
                const ref = m.reference_code || '';
                const isWd = m.type === 'WITHDRAWAL' && ref.startsWith('WD-');
                const isQr = m.type === 'TOPUP' && ref.startsWith('QRIS-');
                return `
                  <div class="wallet-mut-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <span class="badge ${mMeta.cls}">${esc(mMeta.text)}</span>
                      <strong class="mono" style="font-size:13px;color:${m.amount_usd >= 0 ? 'var(--ok)' : 'var(--warn)'};">${m.amount_usd >= 0 ? '+' : ''}${fmtMoney(m.amount_usd)}</strong>
                    </div>
                    <div style="margin-top:5px;font-size:12px;line-height:1.4;">${esc((m.description || '').replace(/simulasi/gi, '').replace(/QRIS/gi, 'Transfer Bank').replace(/\s+/g, ' ').trim())}</div>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.08);">
                      <span class="mono muted-sm" style="font-size:10.5px;">Saldo: ${fmtMoney(m.balance_after_usd)}${ref ? ' · ' + esc(formatTransferRef(ref)) : ''}</span>
                      ${isWd ? `<a class="text-link" style="font-size:11px;" onclick="MeridianApp.openWithdrawalReceiptByCode('${esc(ref)}')">Bukti Transfer &rarr;</a>` : ''}
                      ${isQr ? `<a class="text-link" style="font-size:11px;" onclick="MeridianApp.openTopupReceiptByCode('${esc(ref)}')">Bukti Transfer &rarr;</a>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
        `;
      }

      body.innerHTML = `
        <div class="kpi-card" style="margin-bottom:12px;padding:14px 16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div class="kpi-label" style="margin:0;">Saldo Tersedia</div>
            <span class="mono muted-sm" style="font-size:10.5px;">Kurs ${fmtIdr(rate)}</span>
          </div>
          <div class="kpi-val" style="color:var(--ok);margin-top:4px;">${fmtMoney(bal)} <span style="font-size:14px;font-weight:700;">USD</span></div>
          <div class="mono muted-sm" style="margin-top:3px;font-size:11.5px;">&approx; ${fmtIdr(bal * rate)}</div>
        </div>

        <div class="wallet-seg-tabs">
          <button type="button" class="wallet-seg-tab ${activeTab === 'withdraw' ? 'active' : ''}" onclick="MeridianApp.setWalletTab('withdraw')">Tarik Dana</button>
          <button type="button" class="wallet-seg-tab ${activeTab === 'topup' ? 'active' : ''}" onclick="MeridianApp.setWalletTab('topup')">
            Transfer Bank${pendingTopups.length > 0 ? ` <span class="notif-dot-badge">${pendingTopups.length}</span>` : ''}
          </button>
          <button type="button" class="wallet-seg-tab ${activeTab === 'banks' ? 'active' : ''}" onclick="MeridianApp.setWalletTab('banks')">Rekening (${bankAccounts.length})</button>
          <button type="button" class="wallet-seg-tab ${activeTab === 'history' ? 'active' : ''}" onclick="MeridianApp.setWalletTab('history')">Mutasi (${muts.length})</button>
        </div>

        <div style="margin-top:12px;">
          ${tabContentHtml}
        </div>
      `;
    }
  }

  /* ========================================================================
     ACTION HANDLERS (ALL ENDPOINTS CONNECTED)
     ======================================================================== */
  async function handleSaveProfile(e) {
    e.preventDefault();
    try {
      const res = await api('/api/v1/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: document.getElementById('pf-name').value.trim(),
          company_name: document.getElementById('pf-company').value.trim(),
          phone: document.getElementById('pf-phone').value.trim(),
          identity_number: document.getElementById('pf-idnum').value.trim(),
          city: document.getElementById('pf-city').value.trim(),
          country: document.getElementById('pf-country').value.trim(),
          address: document.getElementById('pf-address').value.trim(),
          bio: document.getElementById('pf-bio').value.trim(),
        }),
      });
      state.user = res.data;
      toast('Profil dan identitas Anda berhasil disimpan.', 'ok');
      renderWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAddExportProduct(e) {
    e.preventDefault();
    const rawImgs = (document.getElementById('ep-images')?.value || '')
      .split(/[\n,]+/)
      .map(s => s.trim())
      .filter(Boolean);
    try {
      await api('/api/v1/export-products', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('ep-name').value.trim(),
          island: document.getElementById('ep-island').value,
          region: document.getElementById('ep-region').value.trim(),
          bean_type: document.getElementById('ep-bean').value,
          process_method: document.getElementById('ep-process').value.trim(),
          altitude_mdpl: document.getElementById('ep-alt')?.value.trim() || null,
          supply_capacity: document.getElementById('ep-cap').value.trim(),
          origin_location_id: Number(document.getElementById('ep-port').value) || null,
          tasting_notes: document.getElementById('ep-notes').value.trim(),
          description: document.getElementById('ep-desc').value.trim(),
          images: rawImgs.length ? rawImgs : defaultCoffeeImagesForIsland(document.getElementById('ep-island').value),
        }),
      });
      toast('Produk kopi berhasil dipajang ke Direktori Pembeli.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleDeleteExportProduct(id) {
    if (!confirm('Hapus item komoditas ini dari direktori?')) return;
    try {
      await api(`/api/v1/export-products/${id}`, { method: 'DELETE' });
      toast('Komoditas dihapus.', 'info');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleCreatePickupSubmit(e) {
    e.preventDefault();
    const buyerCode = (document.getElementById('pk-buyer-code')?.value || '').trim();
    const buyerIdVal = Number(document.getElementById('pk-buyer')?.value || 0) || null;
    if (!buyerCode && !buyerIdVal) {
      toast('Masukkan Kode ID Buyer resmi terlebih dahulu (contoh: MRD-BYR-0005).', 'err');
      return;
    }
    const commodityVal = (document.getElementById('pk-commodity')?.value || '').trim();
    if (/^\d+(?:[.,]\d+)?\s*(kg|ton)?$/i.test(commodityVal)) {
      toast('Isi Nama Komoditas / Barang (contoh: Kopi Arabika Gayo), bukan angka berat. Masukkan berat di kolom Estimasi Berat (kg).', 'err');
      document.getElementById('pk-commodity')?.focus();
      return;
    }
    const estWeight = Number(document.getElementById('pk-weight')?.value || 0) || null;
    const estQty = Number(document.getElementById('pk-quantity')?.value || 0) || null;
    const cargoCategory = (document.getElementById('pk-category')?.value || '').trim() || null;
    try {
      const res = await api('/api/v1/pickup-requests', {
        method: 'POST',
        body: JSON.stringify({
          buyer_id: buyerIdVal,
          buyer_code: buyerCode || null,
          agreed_escrow_usd: Number(document.getElementById('pk-escrow').value) || 0,
          pickup_city: document.getElementById('pk-city').value.trim(),
          pickup_address: document.getElementById('pk-address').value.trim(),
          commodity_summary: commodityVal,
          cargo_category: cargoCategory,
          estimated_weight_kg: estWeight,
          estimated_quantity: estQty,
          target_days: Number(document.getElementById('pk-days').value) || null,
          preferred_mode: document.getElementById('pk-mode').value,
          branch_location_id: Number(document.getElementById('pk-branch').value),
          destination_location_id: Number(document.getElementById('pk-dest').value) || null,
          scheduled_note: document.getElementById('pk-note').value.trim(),
        }),
      });
      closeModal();
      toast(res.message || 'Panggilan terkirim ke Operator Cabang.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleDispatchTruck(pickupId) {
    try {
      const res = await api(`/api/v1/pickup-requests/${pickupId}/dispatch`, { method: 'PATCH' });
      toast(res.message, 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleCancelPickup(pickupId) {
    try {
      await api(`/api/v1/pickup-requests/${pickupId}/cancel`, { method: 'PATCH' });
      toast('Panggilan dibatalkan.', 'info');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  function prefillShipmentFromPickup(pickupId) {
    state.prefillPickupId = pickupId;
    state.operatorTab = 'create';
    renderWorkspace();
  }

  function clearPickupPrefill() {
    state.prefillPickupId = null;
  }

  function syncOperatorWeightVolume(weightVal) {
    const volEl = document.getElementById('ns-volume');
    if (!volEl || volEl.dataset.manual === '1') return;
    const kg = Number(weightVal || 0);
    if (kg > 0) {
      volEl.value = String(Math.max(0.5, Math.round((kg / 320) * 10) / 10));
    }
  }

  function handleModeChangeFilter(mode) {
    const val = mode === 'AIR' ? 'AIR' : 'SEA';
    const wantType = val === 'AIR' ? 'AIRPORT' : 'PORT';
    const sel = document.getElementById('ns-carrier');
    if (sel) {
      const filtered = state.carriers.filter(c => c.transport_mode === val);
      const list = filtered.length > 0 ? filtered : state.carriers.filter(c => c.transport_mode !== 'LAND');
      sel.innerHTML = list.map((c, idx) => `<option value="${c.id}" ${idx === 0 ? 'selected' : ''}>[${c.transport_mode === 'AIR' ? 'PESAWAT' : 'KAPAL'}] ${esc(c.name)}</option>`).join('');
    }

    const origEl = document.getElementById('ns-origin');
    const destEl = document.getElementById('ns-dest');
    const origLbl = document.getElementById('ns-origin-label');
    const destLbl = document.getElementById('ns-dest-label');
    if (origLbl) origLbl.innerHTML = `${val === 'AIR' ? 'Bandara Kargo Asal' : 'Pelabuhan Laut Asal'} <span class="req">*</span>`;
    if (destLbl) destLbl.innerHTML = `${val === 'AIR' ? 'Bandara Kargo Tujuan' : 'Pelabuhan Laut Tujuan'} <span class="req">*</span>`;

    const typed = state.locations.filter(l => l.type === wantType);
    const pool = typed.length > 0 ? typed : state.locations;
    if (origEl) {
      const prevO = state.locations.find(l => l.id === Number(origEl.value));
      const matchO = (prevO && prevO.type === wantType)
        ? prevO
        : (pool.find(l => prevO && l.island === prevO.island) || pool.find(l => l.island !== 'Internasional') || pool[0]);
      origEl.innerHTML = pool.map(l => `<option value="${l.id}" ${matchO && l.id === matchO.id ? 'selected' : ''}>${esc(l.code)} · ${esc(l.name)}</option>`).join('');
    }
    if (destEl) {
      const prevD = state.locations.find(l => l.id === Number(destEl.value));
      const matchD = (prevD && prevD.type === wantType)
        ? prevD
        : (pool.find(l => prevD && l.country === prevD.country) || pool.find(l => l.code === (val === 'AIR' ? 'USJFK' : 'USLAX')) || pool.find(l => l.island === 'Internasional') || pool[0]);
      destEl.innerHTML = pool.map(l => `<option value="${l.id}" ${matchD && l.id === matchD.id ? 'selected' : ''}>${esc(l.code)} · ${esc(l.name)}</option>`).join('');
    }

    const contLbl = document.getElementById('ns-container-label');
    const contInp = document.getElementById('ns-container');
    if (contLbl) contLbl.textContent = val === 'AIR' ? 'Kontainer / ULD (ISO 6346)' : 'Nomor Kontainer (ISO 6346)';
    if (contInp) {
      contInp.placeholder = val === 'AIR' ? 'Opsional untuk kargo udara' : 'Cth: MSKU1234565';
      if (val === 'SEA' && !contInp.value.trim()) {
        contInp.value = generateIso6346('MSKU');
      }
      handleIsoLiveInput();
    }

    const depEl = document.getElementById('ns-departure');
    const arrEl = document.getElementById('ns-arrival');
    if (depEl && arrEl && depEl.value) {
      const depDate = new Date(depEl.value);
      if (!isNaN(depDate.getTime())) {
        const days = val === 'AIR' ? 5 : 18;
        arrEl.value = new Date(depDate.getTime() + days * 86400000).toISOString().slice(0, 10);
      }
    }
  }

  function handleIsoLiveInput() {
    const val = document.getElementById('ns-container')?.value || '';
    const hint = document.getElementById('ns-iso-hint');
    if (!hint) return;
    if (!val.trim()) { hint.textContent = 'Opsional'; return; }
    const r = validateIso6346(val);
    hint.textContent = r.valid ? `Format ISO 6346 valid (${r.clean})` : `Digit pemeriksa belum cocok (seharusnya ${r.expected ?? '?'})`;
    hint.style.color = r.valid ? 'var(--ok)' : 'var(--danger)';
  }

  function fillGeneratedIso() {
    const inp = document.getElementById('ns-container');
    if (!inp) return;
    inp.value = generateIso6346('MSKU');
    handleIsoLiveInput();
  }

  async function handleNewShipmentSubmit(e) {
    e.preventDefault();
    const itemName = document.getElementById('ns-item-name').value.trim();
    const qty = Number(document.getElementById('ns-quantity').value || 1);
    const weight = Number(document.getElementById('ns-weight').value || 0);
    const vol = Number(document.getElementById('ns-volume').value || 0) || null;
    const container = document.getElementById('ns-container').value.trim();
    const pickupAddr = document.getElementById('ns-pickup-addr').value.trim();
    const pLat = document.getElementById('ns-pickup-lat').value;
    const pLng = document.getElementById('ns-pickup-lng').value;
    const pReqId = document.getElementById('ns-pickup-req-id').value;

    const customerIdVal = Number(document.getElementById('ns-customer')?.value || 0) || null;
    const customerCodeVal = (document.getElementById('ns-customer-code')?.value || '').trim();
    const buyerIdVal = Number(document.getElementById('ns-buyer')?.value || 0) || null;
    const buyerCodeVal = (document.getElementById('ns-buyer-code')?.value || '').trim();

    if (!customerIdVal && !customerCodeVal) {
      toast('Masukkan Kode ID Pengirim (Shipper) terlebih dahulu.', 'err');
      return;
    }

    const payload = {
      pickup_request_id: pReqId ? Number(pReqId) : null,
      customer_id: customerIdVal || undefined,
      customer_code: customerCodeVal || null,
      buyer_id: buyerIdVal || undefined,
      buyer_code: buyerCodeVal || null,
      carrier_id: Number(document.getElementById('ns-carrier').value),
      origin_location_id: Number(document.getElementById('ns-origin').value),
      destination_location_id: Number(document.getElementById('ns-dest').value),
      transport_mode: document.getElementById('ns-mode').value,
      pickup_address: pickupAddr || null,
      pickup_latitude: pLat ? Number(pLat) : (pickupAddr.toLowerCase().includes('lhokseumawe') ? 5.1801 : null),
      pickup_longitude: pLng ? Number(pLng) : (pickupAddr.toLowerCase().includes('lhokseumawe') ? 97.1507 : null),
      seal_number: document.getElementById('ns-seal').value.trim() || null,
      verification_checklist: {
        content_matched: !!document.getElementById('chk-content')?.checked,
        weight_verified: !!document.getElementById('chk-weight')?.checked,
        packaging_dry: !!document.getElementById('chk-dry')?.checked,
        seal_intact: !!document.getElementById('chk-seal')?.checked,
        documents_complete: !!document.getElementById('chk-docs')?.checked,
      },
      container_number: container || null,
      cargo_description: `${itemName} (${qty} Koli)`,
      weight_kg: weight,
      volume_cbm: vol,
      contract_amount_usd: Number(document.getElementById('ns-contract-usd').value || 0),
      expected_departure: document.getElementById('ns-departure').value,
      expected_arrival: document.getElementById('ns-arrival').value,
      notes: document.getElementById('ns-notes').value.trim() || null,
      items: [{ item_name: itemName, category: document.getElementById('ns-category').value, quantity: qty, weight_kg: weight, condition: 'TERVERIFIKASI FISIK & SEGEL UTUH' }],
    };

    try {
      const res = await api('/api/v1/shipments', { method: 'POST', body: JSON.stringify(payload) });
      state.selectedShipment = res.data;
      state.prefillPickupId = null;
      state.operatorTab = 'fleet';
      toast(`Manifest resmi ${res.data.tracking_number} berhasil dicatat & dikirim ke Pengirim.`, 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleCheckpointSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('cp-shipment-id').value;
    try {
      await api(`/api/v1/shipments/${id}/tracking`, {
        method: 'POST',
        body: JSON.stringify({
          event_type: document.getElementById('cp-event-type').value,
          location_id: Number(document.getElementById('cp-location').value),
          remarks: document.getElementById('cp-remarks').value.trim() || 'Pembaruan lokasi oleh Operator Cabang.',
        }),
      });
      const target = state.shipments.find(s => s.id === Number(id));
      if (target) state.selectedShipment = target;
      toast('Progres perjalanan berhasil disimpan.', 'ok');
      await refreshCurrentWorkspace();
      if (state.selectedShipment) window.MeridianGlobe.focusShipment(state.selectedShipment);
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleExceptionSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('ex-shipment-id').value;
    try {
      await api(`/api/v1/shipments/${id}/exceptions`, {
        method: 'POST',
        body: JSON.stringify({
          exception_type: document.getElementById('ex-type').value,
          severity: document.getElementById('ex-severity').value,
          impact_hours: Number(document.getElementById('ex-hours').value),
          description: document.getElementById('ex-desc').value.trim(),
        }),
      });
      const target = state.shipments.find(s => s.id === Number(id));
      if (target) state.selectedShipment = target;
      toast('Kendala tercatat dan estimasi tiba dihitung ulang.', 'ok');
      await refreshCurrentWorkspace();
      if (state.selectedShipment) window.MeridianGlobe.focusShipment(state.selectedShipment);
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleInvestigateException(exId, shipmentId) {
    try {
      await api(`/api/v1/exceptions/${exId}/investigate`, { method: 'POST' });
      toast('Status kendala diperbarui ke Sedang Ditangani.', 'ok');
      await refreshCurrentWorkspace();
      openShipmentDetailModal(shipmentId);
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleResolveException(exId, shipmentId) {
    const notes = prompt(
      'Masukkan catatan penyelesaian kendala:',
      'Kendala telah diverifikasi dan diselesaikan oleh Operator Cabang.'
    );
    if (!notes || !notes.trim()) return;
    try {
      await api(`/api/v1/exceptions/${exId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ resolution_notes: notes.trim() }),
      });
      toast('Kendala selesai ditangani & estimasi tiba diperbarui.', 'ok');
      await refreshCurrentWorkspace();
      openShipmentDetailModal(shipmentId);
    } catch (err) { toast(err.message, 'err'); }
  }

  async function runTimeTravel(hours, explicitId = null, reopenDetail = false) {
    const id = explicitId || document.getElementById('tt-shipment-id')?.value || state.selectedShipment?.id;
    if (!id) return toast('Pilih pengiriman terlebih dahulu.', 'err');
    try {
      const res = await api('/api/v1/demo/time-travel', {
        method: 'POST',
        body: JSON.stringify({ shipment_id: Number(id), hours: Number(hours) }),
      });
      state.selectedShipment = res.data.shipment;
      const label = hours < 0 ? 'Kemarin (-1 Hari)' : 'Besok (+1 Hari)';
      toast(`Simulasi lompat ke ${label} berhasil! Posisi kendaraan & transit diperbarui.`, 'ok');
      await refreshCurrentWorkspace();
      if (state.selectedShipment) {
        renderInlineGlobeSidePanel();
        window.MeridianGlobe.focusShipment(state.selectedShipment);
      }
      if (!document.getElementById('map-modal-overlay')?.classList.contains('hidden')) {
        renderMapModalHud();
      }
      if (reopenDetail) {
        await openShipmentDetailModal(Number(id));
      }
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleShipperConfirm(id) {
    try {
      const res = await api(`/api/v1/shipments/${id}/confirm-shipper`, { method: 'POST' });
      toast(res.message || 'Data disetujui Pengirim.', 'ok');
      await refreshCurrentWorkspace();
      if (state.selectedShipment && Number(state.selectedShipment.id) === Number(id)) {
        window.MeridianGlobe?.focusShipment?.(state.selectedShipment);
      }
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleBuyerConfirm(id) {
    try {
      const res = await api(`/api/v1/shipments/${id}/confirm-buyer`, { method: 'POST' });
      toast(res.message || 'Barang dikonfirmasi diterima & dana cair ke Pengirim.', 'ok');
      await refreshCurrentWorkspace();
      const updated = state.shipments.find(s => Number(s.id) === Number(id));
      if (updated) {
        state.selectedShipment = updated;
        renderInlineGlobeSidePanel();
        window.MeridianGlobe?.focusShipment?.(updated);
      }
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleIssueReleaseDoc(e, shipmentId) {
    e.preventDefault();
    try {
      const res = await api(`/api/v1/shipments/${shipmentId}/release-document`, {
        method: 'POST',
        body: JSON.stringify({
          release_document_type: document.getElementById('rd-type').value,
          release_courier_tracking: document.getElementById('rd-courier').value.trim() || null,
        }),
      });
      toast(res.message, 'ok');
      await refreshCurrentWorkspace();
      openReleaseDocModal(shipmentId);
    } catch (err) { toast(err.message, 'err'); }
  }

  function openEscrowPaymentModal(shipmentId) {
    const s = state.shipments.find(x => Number(x.id) === Number(shipmentId));
    if (!s || !s.escrow) {
      toast('Data tagihan Rekening Jaminan tidak ditemukan.', 'err');
      return;
    }

    const eb = calcEscrowBreakdown(s.escrow);
    const amount = eb.gross;
    const bal = Number(state.wallet.balance_usd ?? state.user?.wallet_balance_usd ?? 0);
    const shortfall = Math.max(0, Math.round((amount - bal) * 100) / 100);
    const remaining = Math.max(0, Math.round((bal - amount) * 100) / 100);
    const topUpStep = shortfall > 0 ? Math.min(shortfall, 5000000) : 0;

    const body = `
      <div class="alert-box alert-info" style="margin-bottom:14px;">
        <strong>Perlindungan Rekening Jaminan &amp; Skema Pihak Ketiga (${eb.rate}%):</strong> Anda cukup menyetor <strong>100% sesuai harga kesepakatan</strong> tanpa biaya tambahan di sisi Pembeli. Saat barang tiba dan Anda konfirmasi diterima, Meridian menyalurkan <strong>98% (${fmtMoney(eb.net)})</strong> ke Shipper dan memotong otomatis <strong>${eb.rate}% (${fmtMoney(eb.fee)})</strong> sebagai biaya layanan pihak ketiga.
      </div>

      <div class="surface-card card-pad" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <span class="mono" style="font-size:15px;font-weight:800;color:var(--primary);">${esc(s.tracking_number)}</span>
          ${statusBadge(s.status, s.is_delayed)}
        </div>
        <div style="font-weight:700;font-size:14.5px;margin-bottom:4px;">${esc(s.cargo_description)}</div>
        <div class="muted-sm">Pengirim: <strong>${esc(s.customer?.name || 'Pengirim')}</strong> &middot; Rute: <span class="mono">${esc(s.origin_location?.code || '—')} &rarr; ${esc(s.destination_location?.code || '—')}</span></div>
        ${s.seal_number ? `<div class="muted-sm" style="margin-top:2px;">Segel Fisik Operator: <span class="mono">${esc(s.seal_number)}</span> &middot; Berat Sah: ${Number(s.weight_kg || 0).toLocaleString('id-ID')} kg</div>` : ''}
      </div>

      <div class="wallet-summary-box" style="margin-bottom:14px;">
        <div class="wsb-row"><span>Setoran Penuh Pembeli (100% Kontrak)</span><strong class="mono">${fmtMoney(eb.gross)} USD</strong></div>
        <div class="wsb-row"><span>Biaya Layanan Pihak Ketiga Meridian (${eb.rate}%)</span><span class="mono" style="color:var(--warn);">-${fmtMoney(eb.fee)} USD (dari sisi Shipper)</span></div>
        <div class="wsb-row wsb-total"><span>Pencairan Bersih ke Shipper saat Tiba (98%)</span><strong class="mono" style="color:var(--ok);">${fmtMoney(eb.net)} USD</strong></div>
      </div>

      <div class="form-grid-2" style="margin-bottom:14px;">
        <div class="kpi-card">
          <div class="kpi-label">Total Tagihan Jaminan</div>
          <div class="kpi-val" style="color:var(--warn);">${fmtMoney(amount)}</div>
          <div class="kpi-sub">Nilai kontrak kesepakatan</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Saldo Dompet Anda</div>
          <div class="kpi-val" style="color:${shortfall > 0 ? 'var(--danger)' : 'var(--ok)'};">${fmtMoney(bal)}</div>
          <div class="kpi-sub">${shortfall > 0 ? `Kurang ${fmtMoney(shortfall)}` : `Sisa setelah bayar: ${fmtMoney(remaining)}`}</div>
        </div>
      </div>

      ${shortfall > 0 ? `
        <div class="alert-box alert-danger" style="margin-bottom:14px;">
          <strong>Saldo Dompet Belum Mencukupi:</strong> Anda membutuhkan tambahan minimal <strong>${fmtMoney(shortfall)}</strong> agar bisa menyetor ke Rekening Jaminan. Klik tombol di bawah untuk membuat nomor rekening <strong>Transfer Bank</strong>.
        </div>
        <div class="btn-group" style="width:100%;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-lg" style="flex:1;" onclick="MeridianApp.quickTopUpAndRefreshPayment(${s.id}, ${Math.max(10, topUpStep)})">
            + Transfer Bank Kekurangan (${fmtMoney(Math.max(10, topUpStep))})
          </button>
          <button type="button" class="btn btn-outline" onclick="MeridianApp.closeModal()">Tutup</button>
        </div>
      ` : `
        <div class="alert-box alert-ok" style="margin-bottom:14px;">
          <strong>Saldo Mencukupi:</strong> Dana <strong>${fmtMoney(amount)}</strong> siap dikunci ke Rekening Jaminan Meridian untuk resi <span class="mono">${esc(s.tracking_number)}</span>.
        </div>
        <div class="btn-group" style="width:100%;flex-wrap:wrap;">
          <button type="button" class="btn btn-ok btn-lg" style="flex:1;" onclick="MeridianApp.handleEscrowDeposit(${s.id}, true)">
            Konfirmasi &amp; Bayar ke Rekening Jaminan (${fmtMoney(amount)})
          </button>
          <button type="button" class="btn btn-outline" onclick="MeridianApp.closeModal()">Batal</button>
        </div>
      `}
    `;

    openModal(`Pembayaran Rekening Jaminan · ${s.tracking_number}`, 'Setor dana aman ke rekening bersama Meridian', body);
  }

  async function quickTopUpAndRefreshPayment(shipmentId, amountUsd) {
    try {
      const amt = Math.max(10, Math.min(5000000, Math.ceil(Number(amountUsd || 10) * 100) / 100));
      state.afterQrisEscrowShipmentId = Number(shipmentId);
      const res = await api('/api/v1/wallet/topup/qris', {
        method: 'POST',
        body: JSON.stringify({ amount_usd: amt }),
      });
      await loadUtilityData();
      openQrisInvoiceModal(res.data, Number(shipmentId));
    } catch (err) {
      toast(err.message || 'Gagal membuat nomor rekening transfer bank.', 'err');
    }
  }

  async function handleEscrowDeposit(id, closeAfter = false) {
    try {
      const res = await api(`/api/v1/shipments/${id}/escrow/deposit`, { method: 'POST' });
      toast(res.message || 'Dana berhasil diamankan di Rekening Jaminan.', 'ok');
      if (closeAfter) closeModal();
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleEscrowDispute(id) {
    const reason = prompt('Tuliskan alasan pengajuan sengketa untuk ditinjau Admin:');
    if (!reason || reason.trim().length < 5) return;
    try {
      await api(`/api/v1/shipments/${id}/escrow/dispute`, { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) });
      toast('Sengketa diajukan. Pencairan dana dibekukan untuk pemeriksaan Admin.', 'info');
      closeModal();
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  function fillTopupQuickAmt(val) {
    const inp = document.getElementById('w-topup-amt');
    if (!inp) return;
    inp.value = String(val);
    updateTopupPreview();
  }

  function updateTopupPreview() {
    const amt = Math.max(0, Number(document.getElementById('w-topup-amt')?.value || 0));
    const rate = getWalletRateIdr();
    const isIntl = getSelectedTopupRail() === 'international';
    const bank = getSelectedTopupBank();
    const usdEl = document.getElementById('tp-usd');
    const idrEl = document.getElementById('tp-idr');
    const bankEl = document.getElementById('tp-bank');
    const swiftEl = document.getElementById('tp-swift');
    if (usdEl) usdEl.textContent = `+${fmtMoney(amt)} USD`;
    if (idrEl) idrEl.textContent = isIntl ? `${fmtMoney(amt)} USD` : `≈ ${fmtIdr(amt * rate)}`;
    if (bankEl && bank) bankEl.textContent = bank.label;
    if (swiftEl && bank) swiftEl.textContent = bank.swift;
  }

  function fillWithdrawQuickAmt(val) {
    const inp = document.getElementById('w-withdraw-amt');
    if (!inp) return;
    inp.value = String(val);
    updateWithdrawPreview();
  }

  function updateWithdrawPreview() {
    const amt = Math.max(0, Number(document.getElementById('w-withdraw-amt')?.value || 0));
    const sel = document.getElementById('w-withdraw-bank-id');
    const opt = sel ? sel.options[sel.selectedIndex] : null;
    const rate = getWalletRateIdr();
    const netIdr = Math.round(amt * rate);
    const code = opt?.getAttribute('data-code') || 'BANK';
    const num = opt?.getAttribute('data-num') || '';
    const holder = opt?.getAttribute('data-holder') || '';
    const rail = (code === 'CITIBANK' || code === 'HSBC') ? 'SWIFT' : (netIdr >= 250000000 ? 'RTGS' : 'BI-FAST');

    const holderEl = document.getElementById('wp-holder');
    const bankEl = document.getElementById('wp-bank');
    const railEl = document.getElementById('wp-rail');
    const netEl = document.getElementById('wp-net-idr');
    if (holderEl && holder) holderEl.textContent = holder;
    if (bankEl && num) bankEl.textContent = `${code} · ${num}`;
    if (railEl) railEl.textContent = rail;
    if (netEl) netEl.textContent = fmtIdr(netIdr);
  }

  async function handleAddBankAccount(e) {
    e.preventDefault();
    const payload = {
      bank_code: document.getElementById('ba-bank-code')?.value || 'BCA',
      account_number: (document.getElementById('ba-acc-number')?.value || '').trim(),
      account_holder_name: (document.getElementById('ba-holder-name')?.value || '').trim(),
      branch_or_swift: (document.getElementById('ba-branch')?.value || '').trim() || null,
      is_primary: Boolean(document.getElementById('ba-is-primary')?.checked),
    };
    try {
      const res = await api('/api/v1/wallet/bank-accounts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast(res.message || 'Rekening bank berhasil disimpan.', 'ok');
      await loadUtilityData();
      state.walletTab = 'withdraw';
      renderUtilityDrawer();
    } catch (err) {
      toast(err.message || 'Gagal menyimpan rekening bank.', 'err');
    }
  }

  async function handleSetPrimaryBankAccount(id) {
    try {
      const res = await api(`/api/v1/wallet/bank-accounts/${id}/primary`, { method: 'PATCH' });
      toast(res.message || 'Rekening utama diperbarui.', 'ok');
      await loadUtilityData();
      renderUtilityDrawer();
    } catch (err) {
      toast(err.message || 'Gagal mengubah rekening utama.', 'err');
    }
  }

  async function handleDeleteBankAccount(id) {
    if (!confirm('Hapus rekening bank ini dari daftar pencairan Anda?')) return;
    try {
      const res = await api(`/api/v1/wallet/bank-accounts/${id}`, { method: 'DELETE' });
      toast(res.message || 'Rekening bank dihapus.', 'info');
      await loadUtilityData();
      renderUtilityDrawer();
    } catch (err) {
      toast(err.message || 'Gagal menghapus rekening bank.', 'err');
    }
  }

  async function handleCreateQrisTopUp(e) {
    e.preventDefault();
    const amt = Number(document.getElementById('w-topup-amt')?.value || 0);
    if (amt < 10) return toast('Nominal transfer minimal $10 USD.', 'err');
    const btn = document.getElementById('btn-create-qris');
    if (btn) btn.disabled = true;
    try {
      state.afterQrisEscrowShipmentId = null;
      const res = await api('/api/v1/wallet/topup/qris', {
        method: 'POST',
        body: JSON.stringify({ amount_usd: amt }),
      });
      await loadUtilityData();
      renderUtilityDrawer();
      openQrisInvoiceModal(res.data);
    } catch (err) {
      toast(err.message || 'Gagal membuat nomor rekening transfer bank.', 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function openQrisInvoiceModalByCode(code) {
    try {
      const res = await api(`/api/v1/wallet/topup/qris/${encodeURIComponent(code)}`);
      if (res.data?.status === 'PAID') {
        openTopupReceiptModal(res.data);
      } else {
        openQrisInvoiceModal(res.data);
      }
    } catch (err) {
      toast(err.message || 'Tagihan transfer bank tidak ditemukan.', 'err');
    }
  }

  function copyBankField(val, label = 'Teks') {
    const str = String(val || '').trim();
    if (!str) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(str).then(() => toast(`${label} berhasil disalin.`, 'ok'));
    } else {
      toast(`${label}: ${str}`, 'info');
    }
  }

  function openQrisInvoiceModal(topup, escrowShipmentId = null) {
    if (!topup) return;
    if (escrowShipmentId) state.afterQrisEscrowShipmentId = Number(escrowShipmentId);
    const baseIdr = Math.round(Number(topup.amount_usd || 0) * Number(topup.exchange_rate_idr || 16200));
    const rail = getSelectedTopupRail();
    const isIntl = rail === 'international';
    const bank = getSelectedTopupBank();
    const vaFormatted = buildVirtualAccountNumber(topup.invoice_code, bank.prefix);
    const vaRaw = vaFormatted.replace(/\s+/g, '');

    const body = `
      <div class="qris-payment-wrap">
        <div class="qris-payment-sheet bank-transfer-sheet release-doc-sheet">
          <div class="bank-sheet-header">
            <div>
              <div class="bank-brand-logo">${esc(bank.label)}</div>
              <div class="bank-brand-sub">${isIntl ? 'Rekening Penampung Luar Negeri (USD)' : 'Rekening Khusus Transfer Bank Dalam Negeri'}</div>
            </div>
            <div class="bank-rail-pill">${isIntl ? 'LUAR NEGERI &middot; USD' : 'DALAM NEGERI &middot; IDR'}</div>
          </div>

          <div class="bank-va-box">
            <div class="bank-va-label">Nomor Rekening Tujuan (Khusus Transaksi Ini)</div>
            <div class="bank-va-row">
              <span class="mono bank-va-number">${esc(vaFormatted)}</span>
              <button type="button" class="btn btn-sm btn-outline bank-copy-btn" onclick="MeridianApp.copyBankField('${esc(vaRaw)}', 'Nomor Rekening')">Salin</button>
            </div>
            <div class="bank-va-holder">Penerima: <strong>PT Meridian Escrow Nusantara</strong></div>
          </div>

          <div class="bank-meta-grid">
            <div class="bank-meta-row">
              <span>Nomor Referensi</span>
              <strong class="mono">${esc(formatTransferRef(topup.invoice_code))}</strong>
            </div>
            ${isIntl ? `
              <div class="bank-meta-row">
                <span>Kode Bank Tujuan</span>
                <span style="display:inline-flex;align-items:center;gap:6px;">
                  <strong class="mono">${esc(bank.swift)}</strong>
                  <button type="button" class="btn btn-sm btn-outline bank-copy-btn" onclick="MeridianApp.copyBankField('${esc(bank.swift)}', 'Kode Bank')">Salin</button>
                </span>
              </div>
            ` : ''}
            <div class="bank-meta-row">
              <span>Saldo Masuk Dompet</span>
              <strong class="mono" style="color:#059669;">+${fmtMoney(topup.amount_usd)} USD</strong>
            </div>
          </div>

          <div class="qris-amount-box">
            <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.06em;">
              ${isIntl ? 'Total Transfer Tepat (Dolar AS)' : 'Total Transfer Tepat (Termasuk Kode Unik)'}
            </div>
            <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-top:4px;flex-wrap:wrap;">
              <span class="mono qris-amount-idr">${isIntl ? `${fmtMoney(topup.amount_usd)} USD` : fmtIdr(topup.gross_amount_idr)}</span>
              <button type="button" class="btn btn-sm btn-outline bank-copy-btn" onclick="${isIntl ? `MeridianApp.copyBankField('${Number(topup.amount_usd).toFixed(2)}', 'Nominal USD')` : `MeridianApp.copyQrisAmount(${Math.round(topup.gross_amount_idr)})`}">Salin</button>
            </div>
            <div style="font-size:11.5px;color:#475569;margin-top:4px;">
              ${isIntl
                ? `Setara &approx; ${fmtIdr(baseIdr)} (Kurs 1 USD = ${fmtIdr(topup.exchange_rate_idr || 16200)})`
                : `Rincian: ${fmtIdr(baseIdr)} + Kode Unik <span class="mono">Rp ${Number(topup.unique_code_idr || 0)}</span>`}
            </div>
          </div>

          <div class="qris-timer-bar">
            <span>Batas Waktu Transfer:</span>
            <strong class="mono" id="qris-countdown-lbl">--:--</strong>
          </div>
        </div>

        <div class="surface-card card-pad" style="margin-top:14px;">
          <div class="field" style="margin-bottom:10px;">
            <label>Pilih Bank Pengirim Anda</label>
            <select id="qris-payer-channel" class="select">
              ${isIntl ? `
                <option value="Transfer Bank Luar Negeri (USD) - Mandiri">Transfer Bank Luar Negeri (USD) — Mandiri</option>
                <option value="Transfer Bank Luar Negeri (USD) - HSBC">Transfer Bank Luar Negeri (USD) — HSBC</option>
                <option value="Transfer Bank Luar Negeri (USD) - Citibank">Transfer Bank Luar Negeri (USD) — Citibank</option>
                <option value="Transfer Bank Luar Negeri (USD) - Bank Lainnya">Transfer Bank Luar Negeri (USD) — Bank Lainnya</option>
              ` : `
                <option value="Transfer Bank Mandiri">Transfer Bank Mandiri (Livin' / Kopra)</option>
                <option value="Transfer Bank BCA">Transfer Bank BCA (myBCA / KlikBCA)</option>
                <option value="Transfer Bank BNI">Transfer Bank BNI (BNI Direct / Wondr)</option>
                <option value="Transfer Bank BRI">Transfer Bank BRI (BRImo / Qlola)</option>
                <option value="Transfer Bank BSI">Transfer Bank BSI (BSI Mobile)</option>
                <option value="Transfer Bank Dalam Negeri Lainnya">Transfer Bank Dalam Negeri Lainnya</option>
              `}
            </select>
          </div>

          <div class="btn-group" style="width:100%;flex-wrap:wrap;">
            <button type="button" id="btn-confirm-qris" class="btn btn-ok btn-lg" style="flex:1;" onclick="MeridianApp.handleConfirmQrisPayment('${esc(topup.invoice_code)}')">
              Saya Sudah Transfer (Konfirmasi)
            </button>
            <button type="button" class="btn btn-outline" onclick="window.print()">Cetak Instruksi</button>
            <button type="button" class="btn btn-danger-soft" onclick="MeridianApp.handleCancelQrisPayment('${esc(topup.invoice_code)}', true)">Batalkan</button>
          </div>
        </div>
      </div>
    `;

    openModal(`Instruksi Transfer Bank · ${formatTransferRef(topup.invoice_code)}`, 'Transfer sesuai nominal tepat ke rekening penampung khusus Meridian', body);

    const expMs = topup.expires_at ? new Date(topup.expires_at).getTime() : (Date.now() + 15 * 60 * 1000);
    const tick = () => {
      const el = document.getElementById('qris-countdown-lbl');
      if (!el) {
        stopQrisCountdown();
        return;
      }
      const diffSec = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      const mm = String(Math.floor(diffSec / 60)).padStart(2, '0');
      const ss = String(diffSec % 60).padStart(2, '0');
      el.textContent = diffSec > 0 ? `${mm}:${ss}` : 'KEDALUWARSA';
      if (diffSec === 0) {
        el.style.color = '#dc2626';
        stopQrisCountdown();
      }
    };
    tick();
    qrisCountdownInterval = setInterval(tick, 1000);
  }

  function copyQrisAmount(amountIdr) {
    const str = String(Math.round(Number(amountIdr || 0)));
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(str).then(() => toast(`Nominal Rp ${Number(str).toLocaleString('id-ID')} disalin.`, 'ok'));
    } else {
      toast(`Nominal tepat: Rp ${Number(str).toLocaleString('id-ID')}`, 'info');
    }
  }

  async function handleConfirmQrisPayment(invoiceCode) {
    const btn = document.getElementById('btn-confirm-qris');
    const channel = document.getElementById('qris-payer-channel')?.value || 'Transfer Bank';
    if (btn) btn.disabled = true;
    try {
      const res = await api(`/api/v1/wallet/topup/qris/${encodeURIComponent(invoiceCode)}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ payer_channel: channel }),
      });
      toast('Transfer bank berhasil diverifikasi! Saldo dompet Anda sudah bertambah.', 'ok');
      const resumeShipmentId = state.afterQrisEscrowShipmentId;
      state.afterQrisEscrowShipmentId = null;
      await refreshCurrentWorkspace();
      if (!document.getElementById('ws-utility-drawer')?.classList.contains('hidden')) {
        state.walletTab = 'history';
        renderUtilityDrawer();
      }
      if (resumeShipmentId) {
        openEscrowPaymentModal(resumeShipmentId);
      } else {
        openTopupReceiptModal(res.data?.topup);
      }
    } catch (err) {
      toast(err.message || 'Verifikasi transfer bank gagal.', 'err');
      if (btn) btn.disabled = false;
    }
  }

  async function handleCancelQrisPayment(invoiceCode, closeAfter = false) {
    try {
      await api(`/api/v1/wallet/topup/qris/${encodeURIComponent(invoiceCode)}/cancel`, { method: 'POST' });
      toast('Tagihan transfer bank dibatalkan.', 'info');
      state.afterQrisEscrowShipmentId = null;
      if (closeAfter) closeModal();
      await loadUtilityData();
      renderUtilityDrawer();
    } catch (err) {
      toast(err.message || 'Gagal membatalkan tagihan transfer bank.', 'err');
    }
  }

  async function handleWalletTopUp(e) {
    return handleCreateQrisTopUp(e);
  }

  async function handleWalletWithdraw(e) {
    e.preventDefault();
    const bankAccountId = Number(document.getElementById('w-withdraw-bank-id')?.value || 0);
    const amountUsd = Number(document.getElementById('w-withdraw-amt')?.value || 0);
    const notes = (document.getElementById('w-withdraw-notes')?.value || '').trim();

    if (!bankAccountId) {
      toast('Silakan pilih atau tambahkan rekening bank tujuan terlebih dahulu.', 'err');
      setWalletTab('banks');
      return;
    }
    if (amountUsd < 10) {
      toast('Nominal penarikan minimal $10 USD.', 'err');
      return;
    }

    try {
      const res = await api('/api/v1/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({
          amount_usd: amountUsd,
          bank_account_id: bankAccountId,
          notes: notes || null,
        }),
      });
      toast(res.message || 'Penarikan dana ke rekening bank berhasil diproses.', 'ok');
      await refreshCurrentWorkspace();
      state.walletTab = 'history';
      renderUtilityDrawer();
      if (res.data?.withdrawal) {
        openWithdrawalReceiptModal(res.data.withdrawal);
      }
    } catch (err) {
      toast(err.message || 'Penarikan dana gagal diproses.', 'err');
    }
  }

  async function openWithdrawalReceiptByCode(code) {
    const cached = (state.wallet?.withdrawals || []).find(w => w.withdrawal_code === code);
    if (cached) {
      openWithdrawalReceiptModal(cached);
      return;
    }
    try {
      const res = await api(`/api/v1/wallet/withdrawals/${encodeURIComponent(code)}`);
      openWithdrawalReceiptModal(res.data);
    } catch (err) {
      toast(err.message || 'Bukti penarikan tidak ditemukan.', 'err');
    }
  }

  async function openTopupReceiptByCode(code) {
    const cached = (state.wallet?.topups || []).find(t => t.invoice_code === code);
    if (cached && cached.status === 'PAID') {
      openTopupReceiptModal(cached);
      return;
    }
    try {
      const res = await api(`/api/v1/wallet/topup/qris/${encodeURIComponent(code)}`);
      openTopupReceiptModal(res.data);
    } catch (err) {
      toast(err.message || 'Bukti transfer bank tidak ditemukan.', 'err');
    }
  }

  function openWithdrawalReceiptModal(w) {
    if (!w) return;
    const body = `
      <div class="release-doc-sheet">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:1px solid var(--border);padding-bottom:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:#7dd3fc;">MERIDIAN SETTLEMENT &amp; DISBURSEMENT</div>
            <div style="font-size:17px;font-weight:800;margin-top:2px;">Bukti Pencairan Dana ke Rekening Bank</div>
          </div>
          <span class="badge badge-ok">BERHASIL DICAIRKAN</span>
        </div>

        <div class="wallet-summary-box" style="margin-bottom:14px;">
          <div class="wsb-row"><span>Nomor Referensi Penarikan</span><strong class="mono">${esc(w.withdrawal_code)}</strong></div>
          <div class="wsb-row"><span>Referensi Kliring (${esc(w.payout_rail)})</span><span class="mono">${esc(w.settlement_ref)}</span></div>
          <div class="wsb-row"><span>Waktu Pencairan</span><span>${fmtDateTime(w.completed_at || w.created_at)}</span></div>
          <div class="wsb-row"><span>Bank Tujuan</span><strong>${esc(w.bank_name)} (${esc(w.bank_code)})</strong></div>
          <div class="wsb-row"><span>Nomor Rekening Tujuan</span><strong class="mono">${esc(w.account_number)}</strong></div>
          <div class="wsb-row"><span>Nama Pemilik Rekening</span><strong>${esc(w.account_holder_name)}</strong></div>
          ${w.branch_or_swift ? `<div class="wsb-row"><span>Cabang / Kode SWIFT</span><span>${esc(w.branch_or_swift)}</span></div>` : ''}
          <div class="wsb-row"><span>Nominal Ditarik (USD)</span><strong class="mono">${fmtMoney(w.amount_usd)} USD</strong></div>
          <div class="wsb-row"><span>Kurs Konversi Bank</span><span class="mono">1 USD = ${fmtIdr(w.exchange_rate_idr)}</span></div>
          <div class="wsb-row"><span>Biaya Transfer</span><span>Gratis ($0)</span></div>
          <div class="wsb-row wsb-total"><span>Total Diterima di Rekening</span><strong class="mono" style="color:var(--ok);">${fmtIdr(w.net_amount_idr)}</strong></div>
          ${w.notes ? `<div class="wsb-row"><span>Catatan</span><span>${esc(w.notes)}</span></div>` : ''}
        </div>

        <div class="btn-group" style="justify-content:flex-end;">
          <button type="button" class="btn btn-outline" onclick="window.print()">Cetak Bukti Transfer</button>
          <button type="button" class="btn btn-primary" onclick="MeridianApp.closeModal()">Selesai</button>
        </div>
      </div>
    `;
    openModal(`Bukti Pencairan Bank · ${w.withdrawal_code}`, `${w.bank_name} — a.n. ${w.account_holder_name}`, body);
  }

  function openTopupReceiptModal(t) {
    if (!t) return;
    const channelLabel = String(t.payer_channel || 'Transfer Bank').replace(/QRIS/gi, 'Transfer Bank');
    const body = `
      <div class="release-doc-sheet">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:1px solid var(--border);padding-bottom:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:#7dd3fc;">BUKTI TRANSFER BANK MERIDIAN</div>
            <div style="font-size:17px;font-weight:800;margin-top:2px;">Bukti Setoran Saldo Dompet Berhasil</div>
          </div>
          <span class="badge badge-ok">LUNAS TERVERIFIKASI</span>
        </div>

        <div class="wallet-summary-box" style="margin-bottom:14px;">
          <div class="wsb-row"><span>Nomor Referensi</span><strong class="mono">${esc(formatTransferRef(t.invoice_code))}</strong></div>
          <div class="wsb-row"><span>Kode Verifikasi Bank</span><span class="mono">${esc(t.issuer_rrn || '—')}</span></div>
          <div class="wsb-row"><span>Bank Pengirim</span><strong>${esc(channelLabel)}</strong></div>
          <div class="wsb-row"><span>Rekening Penerima</span><span>PT Meridian Escrow Nusantara</span></div>
          <div class="wsb-row"><span>Waktu Verifikasi</span><span>${fmtDateTime(t.paid_at || t.updated_at)}</span></div>
          <div class="wsb-row"><span>Total Transfer (IDR)</span><strong class="mono">${fmtIdr(t.gross_amount_idr)}</strong></div>
          <div class="wsb-row wsb-total"><span>Saldo Masuk ke Dompet</span><strong class="mono" style="color:var(--ok);">+${fmtMoney(t.amount_usd)} USD</strong></div>
        </div>

        <div class="btn-group" style="justify-content:flex-end;">
          <button type="button" class="btn btn-outline" onclick="window.print()">Cetak Bukti Transfer</button>
          <button type="button" class="btn btn-primary" onclick="MeridianApp.closeModal()">Selesai</button>
        </div>
      </div>
    `;
    openModal(`Bukti Transfer Bank · ${formatTransferRef(t.invoice_code)}`, 'Saldo telah aktif di Dompet Meridian Anda', body);
  }

  /* Chat Actions */
  async function startChatWith(peerId, productId = null, productName = '') {
    state.activeChatPeerId = Number(peerId);
    state.activeChatProductId = productId ? Number(productId) : null;
    if (state.page === 'buyer') state.buyerTab = 'chat';
    else if (state.page === 'shipper') state.shipperTab = 'chat';
    else if (state.page === 'operator') state.operatorTab = 'chat';
    await loadChatData();
    renderWorkspace();
    if (productName) {
      const inp = document.getElementById('chat-input-msg');
      if (inp) {
        inp.value = `Halo, saya tertarik berdiskusi mengenai ${productName}. Bagaimana ketersediaan stok dan penawaran harganya?`;
        inp.focus();
      }
    }
  }

  async function selectChatPeer(peerId) {
    state.activeChatPeerId = Number(peerId);
    state.activeChatProductId = null;
    await loadChatData();
    renderWorkspace();
    const box = document.getElementById('chat-messages-box');
    if (box) box.scrollTop = box.scrollHeight;
  }

  async function handleSendChatMessage(e) {
    e.preventDefault();
    const inp = document.getElementById('chat-input-msg');
    const msg = (inp?.value || '').trim();
    if (!msg || !state.activeChatPeerId) return;
    try {
      await api('/api/v1/chats/messages', {
        method: 'POST',
        body: JSON.stringify({
          recipient_id: state.activeChatPeerId,
          export_product_id: state.activeChatProductId,
          message: msg,
        }),
      });
      state.activeChatProductId = null;
      if (inp) inp.value = '';
      await loadChatData();
      renderWorkspace();
      const box = document.getElementById('chat-messages-box');
      if (box) box.scrollTop = box.scrollHeight;
    } catch (err) { toast(err.message, 'err'); }
  }

  /* Support Ticket ("Bantuan Admin") Actions */
  async function handleSubmitSupportTicket(e) {
    e.preventDefault();
    try {
      const payload = {
        category: document.getElementById('hlp-cat').value,
        subject: document.getElementById('hlp-subj').value.trim(),
        message: document.getElementById('hlp-msg').value.trim(),
      };
      if (!state.user) {
        payload.guest_name = document.getElementById('hlp-name').value.trim();
        payload.guest_contact = document.getElementById('hlp-contact').value.trim();
      }
      const res = await api('/api/v1/support-tickets', { method: 'POST', body: JSON.stringify(payload) });
      toast(res.message || 'Pesan berhasil dikirim ke Admin.', 'ok');
      closeModal();
      if (state.user) await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminReplyTicket(e, ticketId) {
    e.preventDefault();
    const val = (document.getElementById(`reply-ticket-${ticketId}`)?.value || '').trim();
    if (!val) return;
    try {
      await api(`/api/v1/admin/support-tickets/${ticketId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ admin_reply: val, status: 'RESOLVED' }),
      });
      toast('Balasan Admin terkirim ke pengguna.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  /* Admin CRUD Handlers */
  async function handleAdminToggleVerify(id) {
    try {
      const res = await api(`/api/v1/admin/users/${id}/verify`, { method: 'PATCH' });
      toast(res.message, 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminAddUser(e) {
    e.preventDefault();
    const rawRole = document.getElementById('adm-u-role').value;
    const isCust = rawRole === 'shipper' || rawRole === 'buyer';
    try {
      await api('/api/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('adm-u-name').value.trim(),
          email: document.getElementById('adm-u-email').value.trim(),
          phone: document.getElementById('adm-u-phone').value.trim(),
          company_name: document.getElementById('adm-u-company').value.trim(),
          password: document.getElementById('adm-u-pass').value,
          role: isCust ? 'customer' : rawRole,
          customer_type: isCust ? rawRole : null,
          location_id: document.getElementById('adm-u-loc').value ? Number(document.getElementById('adm-u-loc').value) : null,
        }),
      });
      toast('Akun baru berhasil dibuat oleh Admin.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminUpdateUser(e, id) {
    e.preventDefault();
    const rawRole = document.getElementById('adm-eu-role').value;
    const isCust = rawRole === 'shipper' || rawRole === 'buyer';
    const payload = {
      name: document.getElementById('adm-eu-name').value.trim(),
      email: document.getElementById('adm-eu-email').value.trim(),
      phone: document.getElementById('adm-eu-phone').value.trim(),
      company_name: document.getElementById('adm-eu-company').value.trim(),
      identity_number: document.getElementById('adm-eu-idnum').value.trim(),
      city: document.getElementById('adm-eu-city').value.trim(),
      role: isCust ? 'customer' : rawRole,
      customer_type: isCust ? rawRole : null,
      location_id: document.getElementById('adm-eu-loc').value ? Number(document.getElementById('adm-eu-loc').value) : null,
    };
    const pass = document.getElementById('adm-eu-pass').value;
    if (pass) payload.password = pass;
    try {
      await api(`/api/v1/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      state.editingUserId = null;
      toast('Data pengguna diperbarui.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminAddCarrier(e) {
    e.preventDefault();
    try {
      await api('/api/v1/admin/carriers', {
        method: 'POST',
        body: JSON.stringify({
          code: document.getElementById('adm-c-code').value.trim(),
          name: document.getElementById('adm-c-name').value.trim(),
          transport_mode: document.getElementById('adm-c-mode').value,
          contact_email: document.getElementById('adm-c-email').value.trim() || null,
        }),
      });
      toast('Mitra baru ditambahkan.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminUpdateCarrier(e, id) {
    e.preventDefault();
    try {
      await api(`/api/v1/admin/carriers/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          code: document.getElementById('adm-ec-code').value.trim(),
          name: document.getElementById('adm-ec-name').value.trim(),
          transport_mode: document.getElementById('adm-ec-mode').value,
          contact_email: document.getElementById('adm-ec-email').value.trim() || null,
        }),
      });
      state.editingCarrierId = null;
      toast('Data mitra diperbarui.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminToggleCarrier(id) {
    try {
      await api(`/api/v1/admin/carriers/${id}/toggle`, { method: 'PATCH' });
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminAddLocation(e) {
    e.preventDefault();
    try {
      await api('/api/v1/admin/locations', {
        method: 'POST',
        body: JSON.stringify({
          code: document.getElementById('adm-l-code').value.trim(),
          name: document.getElementById('adm-l-name').value.trim(),
          type: document.getElementById('adm-l-type').value,
          island: document.getElementById('adm-l-island').value.trim() || null,
          country: document.getElementById('adm-l-country').value.trim(),
          latitude: Number(document.getElementById('adm-l-lat').value),
          longitude: Number(document.getElementById('adm-l-lng').value),
        }),
      });
      toast('Lokasi baru ditambahkan ke jaringan.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminUpdateLocation(e, id) {
    e.preventDefault();
    try {
      await api(`/api/v1/admin/locations/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          code: document.getElementById('adm-el-code').value.trim(),
          name: document.getElementById('adm-el-name').value.trim(),
          type: document.getElementById('adm-el-type').value,
          island: document.getElementById('adm-el-island').value.trim() || null,
          country: document.getElementById('adm-el-country').value.trim(),
          latitude: Number(document.getElementById('adm-el-lat').value),
          longitude: Number(document.getElementById('adm-el-lng').value),
        }),
      });
      state.editingLocationId = null;
      toast('Lokasi diperbarui.', 'ok');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function handleAdminDeleteShipment(id) {
    if (!confirm('Hapus pengiriman ini dari database?')) return;
    try {
      await api(`/api/v1/shipments/${id}`, { method: 'DELETE' });
      state.selectedShipment = null;
      closeModal();
      toast('Pengiriman berhasil dihapus.', 'info');
      await refreshCurrentWorkspace();
    } catch (err) { toast(err.message, 'err'); }
  }

  async function markAllNotificationsRead() {
    await api('/api/v1/notifications/read-all', { method: 'POST' });
    await loadUtilityData();
    renderWorkspace();
    renderUtilityDrawer();
  }

  async function clickNotification(id) {
    try { await api(`/api/v1/notifications/${id}/read`, { method: 'PATCH' }); } catch {}
    await loadUtilityData();
    renderWorkspace();
    renderUtilityDrawer();
  }

  /* Tab & Filter Switchers */
  let searchTimer = null;
  function handleSearchInput(val) {
    state.searchQuery = val;
    state.shipmentPage = 1;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => { await loadRoleShipments(); renderWorkspace(); }, 250);
  }
  async function handleShipmentFilterChange(field, val) {
    state[field] = val;
    state.shipmentPage = 1;
    await loadRoleShipments();
    renderWorkspace();
  }
  async function resetShipmentFilters() {
    state.searchQuery = '';
    state.filterStatus = '';
    state.filterCarrier = '';
    state.filterOrigin = '';
    state.filterDest = '';
    state.filterDelayed = '';
    state.filterDateFrom = '';
    state.filterDateTo = '';
    state.sortOption = 'created_at:desc';
    state.shipmentPage = 1;
    await loadRoleShipments();
    renderWorkspace();
  }
  async function goToShipmentPage(pageNum) {
    const last = state.shipmentMeta?.last_page || 1;
    state.shipmentPage = Math.max(1, Math.min(last, Number(pageNum || 1)));
    await loadRoleShipments();
    renderWorkspace();
  }
  function handleCoffeeSearch(val) {
    state.coffeeSearch = val;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => { await loadExportProducts(); renderWorkspace(); }, 220);
  }
  async function setCoffeeIslandFilter(island) {
    state.coffeeIslandFilter = island;
    await loadExportProducts();
    renderWorkspace();
  }
  async function setOperatorBranchFilter(flag) {
    state.operatorBranchOnly = flag;
    await Promise.all([loadRoleShipments(), loadPickupRequests()]);
    renderWorkspace();
  }
  function handlePublicTrackInline(e) {
    e.preventDefault();
    const val = (document.getElementById('pub-track-inline')?.value || '').trim();
    if (val) performPublicTrackLookup(val);
  }

  async function loadAdminWaStatus(opts = {}) {
    if (!state.user || state.user.role !== 'admin') return;
    try {
      const res = await api('/api/v1/admin/wa/status');
      state.adminWaStatus = res.data?.gateway || null;
      state.adminWaOtps = res.data?.recent_otps || [];
      if (state.page === 'admin' && state.adminTab === 'wa-gateway') {
        renderAdminConsole();
        syncAdminWaPolling();
      }
      if (!opts.silent) toast('Status WhatsApp Web diperbarui.', 'info');
    } catch (e) {
      if (!opts.silent) toast(e.message || 'Gagal memuat status WA Web.', 'err');
    }
  }

  async function connectAdminWa(fresh = false) {
    try {
      const res = await api('/api/v1/admin/wa/connect', {
        method: 'POST',
        body: JSON.stringify({ fresh: Boolean(fresh) }),
      });
      state.adminWaStatus = res.data || state.adminWaStatus;
      toast(res.message || 'Menghubungkan WA Web...', 'info');
      renderAdminConsole();
      syncAdminWaPolling();
      setTimeout(() => loadAdminWaStatus({ silent: true }), 1400);
    } catch (e) {
      if (e.errors) state.adminWaStatus = e.errors;
      toast(e.message || 'Gagal menginisialisasi WA Web.', 'err');
      renderAdminConsole();
    }
  }

  async function disconnectAdminWa() {
    if (!window.confirm('Putuskan tautan perangkat WhatsApp Web saat ini?')) return;
    try {
      const res = await api('/api/v1/admin/wa/disconnect', { method: 'POST' });
      state.adminWaStatus = res.data || null;
      clearAdminWaPolling();
      toast(res.message || 'Sesi WhatsApp Web diputus.', 'ok');
      renderAdminConsole();
    } catch (e) {
      toast(e.message || 'Gagal memutus sesi WA Web.', 'err');
    }
  }

  async function sendAdminWaTest(e) {
    e.preventDefault();
    const phone = (document.getElementById('admin-wa-test-phone')?.value || '').trim();
    if (!phone) return;
    const btn = document.getElementById('btn-admin-wa-test');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/v1/admin/wa/test-send', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      toast(res.message || 'Pesan uji WhatsApp terkirim!', 'ok');
      await loadAdminWaStatus({ silent: true });
    } catch (err) {
      toast(err.message || 'Gagal mengirim pesan uji WhatsApp.', 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function setAdminTab(t) {
    state.adminTab = t;
    state.editingUserId = null;
    state.editingCarrierId = null;
    state.editingLocationId = null;
    renderWorkspace();
    if (t === 'wa-gateway') {
      loadAdminWaStatus({ silent: true });
    } else {
      clearAdminWaPolling();
    }
  }
  function setOperatorTab(t) { state.operatorTab = t; renderWorkspace(); }
  function setShipperTab(t) { state.shipperTab = t; renderWorkspace(); }
  function setBuyerTab(t) { state.buyerTab = t; renderWorkspace(); }
  function openProfileTab() {
    if (state.page === 'admin') setAdminTab('profile');
    else if (state.page === 'operator') setOperatorTab('profile');
    else if (state.page === 'shipper') setShipperTab('profile');
    else if (state.page === 'buyer') setBuyerTab('profile');
  }
  function editAdminUser(id) { state.editingUserId = id; renderWorkspace(); }
  function editAdminCarrier(id) { state.editingCarrierId = id; renderWorkspace(); }
  function editAdminLocation(id) { state.editingLocationId = id; renderWorkspace(); }

  /* ========================================================================
     APP INITIALIZATION
     ======================================================================== */
  async function init() {
    await loadBootstrap();
    if (window.MeridianGlobe?.initStarfield) {
      window.MeridianGlobe.initStarfield('cosmic-starfield');
    }
    const initCfg = window.__MERIDIAN_INIT__ || { page: 'home', trackingNumber: null };

    window.addEventListener('popstate', () => {
      const p = window.location.pathname;
      const qs = new URLSearchParams(window.location.search);
      if (p === '/login') navigate('login');
      else if (p === '/register') navigate('register');
      else if (p === '/forgot-password') navigate('forgot-password');
      else if (p === '/reset-password') navigate('reset-password', null, { token: qs.get('token') || '', email: qs.get('email') || '' });
      else if (p === '/admin') navigate('admin');
      else if (p === '/operator') navigate('operator');
      else if (p === '/shipper') navigate('shipper');
      else if (p === '/buyer') navigate('buyer');
      else if (p.startsWith('/track')) navigate('track', null, { trackingNumber: p.split('/')[2] || null });
      else navigate('home');
    });

    if (initCfg.page === 'track') {
      await navigate('track', null, { trackingNumber: initCfg.trackingNumber });
    } else if (initCfg.page === 'reset-password') {
      const qs = new URLSearchParams(window.location.search);
      await navigate('reset-password', null, { token: qs.get('token') || '', email: qs.get('email') || '' });
    } else if (['dashboard', 'admin', 'operator', 'shipper', 'buyer'].includes(initCfg.page)) {
      if (!state.user) {
        await navigate('login', '/login');
      } else {
        const dest = initCfg.page === 'dashboard' ? resolveHomeWorkspaceForUser(state.user) : initCfg.page;
        await navigate(dest, '/' + dest);
      }
    } else if (['login', 'register', 'forgot-password'].includes(initCfg.page)) {
      if (state.user) {
        const dest = resolveHomeWorkspaceForUser(state.user);
        await navigate(dest, '/' + dest);
      } else {
        await navigate(initCfg.page);
      }
    } else {
      await navigate('home');
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!document.getElementById('app-modal-overlay')?.classList.contains('hidden')) {
      closeModal();
    } else if (!document.getElementById('map-modal-overlay')?.classList.contains('hidden')) {
      closeMapModal();
    } else if (!document.getElementById('ws-utility-drawer')?.classList.contains('hidden')) {
      closeUtilityDrawer();
    } else if (adminV14SearchOpen) {
      toggleAdminQuickSearch(false);
    }
  });

  /* Lightweight passive pointer reflection for Liquid Glass specular sheen */
  document.addEventListener('pointermove', (e) => {
    const card = e.target?.closest?.('.surface-card, .kpi-card, .role-showcase-card, .trust-card, .feature-card, .hero-track-card, .home-cta-banner');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--lg-x', `${Math.round(e.clientX - rect.left)}px`);
    card.style.setProperty('--lg-y', `${Math.round(e.clientY - rect.top)}px`);
  }, { passive: true });

  return {
    navigate,
    openUserDashboard,
    switchAuthTab,
    selectRegisterRole,
    syncPhoneVerificationHint,
    detectRegistrationLocation,
    handleLoginSubmit,
    handleRegisterSubmit,
    handleVerifyRegisterOtpSubmit,
    resendRegistrationOtp,
    cancelRegistrationOtp,
    handleForgotPasswordSubmit,
    handleResetPasswordSubmit,
    handleLogout,
    handlePublicTrackSubmit,
    handlePublicTrackInline,
    toggleUtilityDrawer,
    toggleInlineGlobeCollapse,
    closeUtilityDrawer,
    markAllNotificationsRead,
    clickNotification,
    openModal,
    closeModal,
    openLegalModal,
    openHelpModal,
    openMapModal,
    focusShipmentOnGlobe,
    clearFocusedShipment,
    openMapAtPort,
    closeMapModal,
    openShipmentDetailModal,
    openCreatePickupModal,
    openCreatePickupForPeer,
    copyMyMemberId,
    copyMemberCode,
    lookupMemberInput,
    updateEscrowBreakdownHint,
    selectMemberQuickChip,
    startChatByCode,
    syncPickupModeHint,
    openRoutePlannerModal,
    updateRouteCalc,
    openUserProfileModal,
    openReleaseDocModal,
    openProfileTab,
    handleSaveProfile,
    moveProductCarousel,
    handleAddExportProduct,
    handleDeleteExportProduct,
    togglePasswordVisibility,
    handleCreatePickupSubmit,
    handleDispatchTruck,
    handleCancelPickup,
    prefillShipmentFromPickup,
    clearPickupPrefill,
    handleModeChangeFilter,
    handleIsoLiveInput,
    fillGeneratedIso,
    handleNewShipmentSubmit,
    handleCheckpointSubmit,
    handleExceptionSubmit,
    handleInvestigateException,
    handleResolveException,
    runTimeTravel,
    handleShipperConfirm,
    handleBuyerConfirm,
    handleIssueReleaseDoc,
    openEscrowPaymentModal,
    quickTopUpAndRefreshPayment,
    handleEscrowDeposit,
    handleEscrowDispute,
    setWalletTab,
    fillTopupQuickAmt,
    updateTopupPreview,
    setTopupRail,
    setTopupBank,
    copyBankField,
    fillWithdrawQuickAmt,
    updateWithdrawPreview,
    handleAddBankAccount,
    handleSetPrimaryBankAccount,
    handleDeleteBankAccount,
    handleCreateQrisTopUp,
    openQrisInvoiceModalByCode,
    handleConfirmQrisPayment,
    handleCancelQrisPayment,
    copyQrisAmount,
    openWithdrawalReceiptByCode,
    openTopupReceiptByCode,
    handleWalletTopUp,
    handleWalletWithdraw,
    startChatWith,
    selectChatPeer,
    handleSendChatMessage,
    handleSubmitSupportTicket,
    handleAdminReplyTicket,
    handleAdminToggleVerify,
    handleAdminAddUser,
    handleAdminUpdateUser,
    handleAdminAddCarrier,
    handleAdminUpdateCarrier,
    handleAdminToggleCarrier,
    handleAdminAddLocation,
    handleAdminUpdateLocation,
    handleAdminDeleteShipment,
    handleSearchInput,
    handleShipmentFilterChange,
    resetShipmentFilters,
    goToShipmentPage,
    handleCoffeeSearch,
    setCoffeeIslandFilter,
    setOperatorBranchFilter,
    setAdminTab,
    loadAdminWaStatus,
    connectAdminWa,
    disconnectAdminWa,
    sendAdminWaTest,
    setAdminTheme,
    toggleAdminQuickSearch,
    handleAdminQuickCommand,
    filterAdminV2Activities,
    cycleAdminWeatherPort,
    exportAdminReportCsv,
    setOperatorTab,
    setShipperTab,
    setBuyerTab,
    setWorkspaceTheme,
    toggleSettingsMenu,
    setMobileThreeZonePane,
    setRightPanelModeFilter,
    setRightPanelSearch,
    selectThreeZoneShipment,
    selectDirectoryProduct,
    setPickupModeChoice,
    syncPickupModeHint,
    syncPickupCategoryFromName,
    syncPickupSummary,
    syncOperatorWeightVolume,
    editAdminUser,
    editAdminCarrier,
    editAdminLocation,
  };
})();
