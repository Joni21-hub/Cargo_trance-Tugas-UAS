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
          <span class="ws-topnav-brand">@include('partials.brand-logo')</span>
          <button type="button" id="ws-btn-member-id" class="btn btn-outline btn-sm mono hidden" onclick="MeridianApp.copyMyMemberId()" title="Klik untuk menyalin Kode ID Resmi Anda">
            ID: —
          </button>
          <div class="header-titles">
            <h1 class="header-page-title" id="header-page-title">Ruang Kerja</h1>
            <p class="header-page-sub" id="header-page-sub">Memuat data sistem...</p>
          </div>
        </div>

        <nav id="ws-top-nav" class="ws-topnav-pillbar" aria-label="Navigasi Utama"></nav>

        <div class="console-header-right">
          <div id="ws-theme-toggle" class="ws-theme-pill" role="group" aria-label="Tema Tampilan">
            <button type="button" id="ws-btn-theme-light" class="ws-theme-btn" onclick="MeridianApp.setWorkspaceTheme('light')" title="Mode Terang (Siang Berawan)" aria-label="Mode Terang">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
            </button>
            <button type="button" id="ws-btn-theme-dark" class="ws-theme-btn active" onclick="MeridianApp.setWorkspaceTheme('dark')" title="Mode Gelap (Malam Berbintang)" aria-label="Mode Gelap">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
            </button>
          </div>

          <button type="button" id="ws-top-primary-cta" class="btn btn-primary btn-sm hidden"></button>

          <div id="ws-user-dock" class="ws-user-dock">
            <button type="button" id="ws-btn-profile-pill" class="user-chip hidden" onclick="MeridianApp.openProfileTab()" title="Profil &amp; Identitas Akun">
              <span class="user-avatar" id="ws-user-avatar">U</span>
              <span class="ws-dock-meta">
                <span class="user-chip-name" id="ws-user-name">Pengguna</span>
                <span class="ws-dock-sub mono" id="ws-dock-role-sub">Akun Meridian</span>
              </span>
            </button>

            <div class="ws-settings-wrap">
              <button type="button" id="ws-btn-settings" class="ws-icon-circle-btn hidden" onclick="MeridianApp.toggleSettingsMenu(null, event)" title="Pengaturan, Dompet & Bantuan Admin" aria-label="Pengaturan">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              </button>
              <div id="ws-settings-popover" class="ws-settings-popover hidden" role="menu">
                <div class="ws-pop-user">
                  <div id="ws-pop-user-name" class="ws-pop-name">Pengguna</div>
                  <div id="ws-pop-role-text" class="ws-pop-sub">AKUN MERIDIAN</div>
                </div>
                <button type="button" class="ws-pop-item" onclick="MeridianApp.copyMyMemberId(); MeridianApp.toggleSettingsMenu(false);">
                  <span>Salin Kode ID Resmi</span>
                </button>
                <button type="button" id="ws-btn-wallet" class="ws-pop-item mono hidden" onclick="MeridianApp.toggleUtilityDrawer('wallet'); MeridianApp.toggleSettingsMenu(false);">
                  Saldo: $0
                </button>
                <button type="button" class="ws-pop-item" onclick="MeridianApp.openProfileTab(); MeridianApp.toggleSettingsMenu(false);">
                  <span>Profil &amp; Identitas</span>
                </button>
                <button type="button" id="ws-btn-help-top" class="ws-pop-item" onclick="MeridianApp.openHelpModal(); MeridianApp.toggleSettingsMenu(false);">
                  <span>Bantuan Admin</span>
                </button>
                <div class="ws-pop-divider"></div>
                <button type="button" id="ws-btn-logout" class="ws-pop-item is-danger hidden" onclick="MeridianApp.handleLogout(); MeridianApp.toggleSettingsMenu(false);">
                  <span>Keluar Akun</span>
                </button>
              </div>
            </div>

            <button type="button" id="ws-btn-notif" class="ws-icon-circle-btn hidden" onclick="MeridianApp.toggleUtilityDrawer('notifications')" title="Notifikasi" aria-label="Notifikasi">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              <span class="ws-notif-badge" id="ws-notif-count">0</span>
            </button>
          </div>

          <button type="button" id="ws-btn-login" class="btn btn-primary btn-sm hidden" onclick="MeridianApp.navigate('login', '/login')">
            Masuk
          </button>
        </div>
      </header>

      <!-- PANGGUNG DASHBOARD 3 ZONA & BOLA DUNIA 3D HIDUP (KIRI INFO · TENGAH GLOBE · KANAN DALAM PERJALANAN) -->
      <section id="ws-inline-globe-wrap" class="ws-inline-globe-wrap hidden" data-mob-pane="list">
        <div id="ws-inline-globe-card" class="ws-inline-globe-card">
          <div class="ws-globe-floating-top">
            <div class="ws-inline-globe-kicker">
              <span class="ws-globe-dot"></span>
              <span id="ws-globe-kicker-text">PANTAUAN RUTE 3D</span>
            </div>
            <div class="ws-inline-globe-actions">
              <button type="button" id="btn-toggle-inline-globe" class="btn btn-sm btn-dark-glass" onclick="MeridianApp.toggleInlineGlobeCollapse()">Ringkas Peta</button>
            </div>
          </div>

          <div id="ws-inline-globe-stage" class="ws-inline-globe-stage">
            <div class="ws-globe-night-atmosphere" aria-hidden="true"></div>
            <div class="ws-globe-day-clouds" aria-hidden="true">
              <span class="ws-cloud c1"></span>
              <span class="ws-cloud c2"></span>
              <span class="ws-cloud c3"></span>
            </div>
            <div id="ws-inline-globe-map" class="ws-inline-globe-canvas"></div>
          </div>

          <div id="ws-mobile-3z-tabs" class="ws-mobile-3z-tabs" role="tablist" aria-label="Mode Panel Mobile">
            <button type="button" id="ws-mob-tab-list" class="ws-mob-3z-btn active" onclick="MeridianApp.setMobileThreeZonePane('list')">Daftar Kargo</button>
            <button type="button" id="ws-mob-tab-info" class="ws-mob-3z-btn" onclick="MeridianApp.setMobileThreeZonePane('info')">Info Rute &amp; Cuaca</button>
          </div>

          <div id="ws-inline-globe-body" class="ws-globe-split">
            <!-- ZONA KIRI: CUACA OPEN-METEO, ETA, ESCROW 2% & TIMELINE (SAAT PENGIRIMAN DIKLIK) -->
            <aside id="ws-globe-side-panel" class="ws-globe-side-panel surface-card hidden"></aside>
            <!-- ZONA KANAN: DAFTAR KARGO DALAM PERJALANAN (LAUT & UDARA) -->
            <aside id="ws-globe-right-panel" class="ws-globe-right-panel surface-card hidden"></aside>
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
