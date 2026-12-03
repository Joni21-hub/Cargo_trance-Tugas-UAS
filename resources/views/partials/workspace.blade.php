<div id="page-workspace" class="hidden">
  <div id="app-console" class="app-console">
    <!-- GLASSY DASHBOARD V2 SPATIAL SHELL (ACTIVE ON /admin) -->
    <header id="admin-v2-topbar" class="av2-topbar hidden"></header>
    <aside id="admin-v2-rail" class="av2-rail hidden" aria-label="Navigasi Cepat Admin"></aside>
    <nav id="admin-v2-dock" class="av2-dock hidden" aria-label="Dock Modul Admin"></nav>

    <!-- SIDEBAR NAVIGASI KIRI (DESKTOP / LAPTOP LAYAR PENUH) -->
    <aside class="console-sidebar" id="console-sidebar">
      <div class="sidebar-top">
        @include('partials.brand-logo')
        <div class="sidebar-role-wrap">
          <span class="role-pill" id="ws-role-badge">PELACAKAN PUBLIK</span>
          <span class="branch-pill hidden" id="ws-branch-badge"></span>
        </div>
      </div>

      <nav class="sidebar-nav" id="sidebar-nav"></nav>

      <div class="sidebar-footer">
        <button type="button" class="btn btn-soft-primary btn-sm" style="width:100%;justify-content:center;" onclick="MeridianApp.openHelpModal()">
          Bantuan Admin
        </button>
      </div>
    </aside>

    <!-- KOLOM KANAN UTAMA -->
    <div class="console-body">
      <header class="console-header">
        <div class="console-header-left">
          <span class="mobile-brand-only">@include('partials.brand-logo')</span>
          <div class="header-titles">
            <h1 class="header-page-title" id="header-page-title">Ruang Kerja</h1>
            <p class="header-page-sub" id="header-page-sub">Memuat data sistem...</p>
          </div>
        </div>

        <div class="console-header-right">
          <button type="button" id="ws-btn-member-id" class="btn btn-outline btn-sm mono hidden" onclick="MeridianApp.copyMyMemberId()" title="Klik untuk menyalin Kode ID Resmi Anda">
            ID: —
          </button>
          <button type="button" id="ws-btn-help-top" class="btn btn-soft-primary btn-sm" onclick="MeridianApp.openHelpModal()">
            Bantuan Admin
          </button>
          <button type="button" id="ws-btn-wallet" class="btn btn-outline btn-sm mono hidden" onclick="MeridianApp.toggleUtilityDrawer('wallet')">
            Saldo: $0
          </button>
          <button type="button" id="ws-btn-notif" class="btn btn-outline btn-sm hidden" onclick="MeridianApp.toggleUtilityDrawer('notifications')">
            <span class="hide-xs">Notifikasi</span> <span class="notif-dot-badge" id="ws-notif-count">0</span>
          </button>
          <button type="button" id="ws-btn-profile-pill" class="user-chip hidden" onclick="MeridianApp.openProfileTab()">
            <span class="user-avatar" id="ws-user-avatar">U</span>
            <span class="user-chip-name" id="ws-user-name">Pengguna</span>
          </button>
          <button type="button" id="ws-btn-logout" class="btn btn-outline btn-sm hidden" onclick="MeridianApp.handleLogout()">
            Keluar
          </button>
          <button type="button" id="ws-btn-login" class="btn btn-primary btn-sm hidden" onclick="MeridianApp.navigate('login', '/login')">
            Masuk
          </button>
        </div>
      </header>

      <!-- BOLA DUNIA 3D KOTAK TANPA BINGKAI + PANEL RUTE DI PINGGIR SAAT PENGIRIMAN DIKLIK -->
      <section id="ws-inline-globe-wrap" class="ws-inline-globe-wrap hidden">
        <div id="ws-inline-globe-card" class="ws-inline-globe-card">
          <div class="ws-globe-floating-top">
            <div class="ws-inline-globe-kicker">
              <span class="ws-globe-dot"></span>
              <span id="ws-globe-kicker-text">BOLA DUNIA 3D</span>
            </div>
            <div class="ws-inline-globe-actions">
              <div class="btn-group">
                <button type="button" id="btn-inline-layer-sat" class="btn btn-sm btn-dark-accent" onclick="MeridianGlobe.setLayerMode('satellite')">Satelit Bumi</button>
                <button type="button" id="btn-inline-layer-osm" class="btn btn-sm btn-dark-glass" onclick="MeridianGlobe.setLayerMode('osm')">Peta Terang</button>
              </div>
              <button type="button" id="btn-toggle-inline-globe" class="btn btn-sm btn-dark-glass" onclick="MeridianApp.toggleInlineGlobeCollapse()">Sembunyikan</button>
            </div>
          </div>

          <div id="ws-inline-globe-stage" class="ws-inline-globe-stage">
            <div id="ws-inline-globe-map" class="ws-inline-globe-canvas"></div>
          </div>

          <div id="ws-inline-globe-body" class="ws-globe-split">
            <!-- PANEL RUTE & ARTI GARIS DI PINGGIR (HANYA MUNCUL SAAT PENGIRIMAN DIKLIK) -->
            <aside id="ws-globe-side-panel" class="ws-globe-side-panel surface-card hidden"></aside>
          </div>
        </div>
      </section>

      <!-- KONTEN UTAMA FULL-SCREEN (DINAMIS PER PERAN & TAB) -->
      <main class="console-main" id="console-main"></main>
    </div>

    <!-- DRAWER UTILITAS KANAN (NOTIFIKASI & DOMPET REKENING JAMINAN) -->
    <aside class="utility-drawer hidden" id="ws-utility-drawer">
      <div class="drawer-head">
        <div>
          <div class="modal-title" id="drawer-title">Notifikasi</div>
          <div class="modal-sub" id="drawer-sub">Pembaruan langsung sistem</div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" onclick="MeridianApp.closeUtilityDrawer()">Tutup</button>
      </div>
      <div class="drawer-body" id="drawer-body"></div>
    </aside>

    <!-- NAVIGASI BAWAH KHUSUS LAYAR HP / MOBILE (< 960px) -->
    <nav class="mobile-bottom-nav" id="mobile-bottom-nav"></nav>
  </div>
</div>
