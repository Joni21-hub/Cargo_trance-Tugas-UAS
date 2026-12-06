<div id="page-home">
  <!-- NAVIGASI PUBLIK MINIMALIS BERGARIS TIPIS -->
  <header class="pub-nav">
    <div class="pub-nav-inner">
      <div class="pub-nav-brand">
        @include('partials.brand-logo')
        <span class="brand-divider"></span>
        <span class="brand-sub">Transport &amp; Logistics</span>
      </div>

      <nav class="pub-nav-links">
        <a class="pub-nav-link" href="#beranda-lacak">Beranda</a>
        <a class="pub-nav-link" href="#beranda-biaya">Tentang</a>
        <a class="pub-nav-link" href="#beranda-keamanan">Keunggulan</a>
        <a class="pub-nav-link" href="#beranda-sistem-kerja">Jangkauan</a>
        <a class="pub-nav-link" href="#beranda-jaringan">Kargo</a>
        <a class="pub-nav-link" href="#beranda-kontak">Kontak</a>
      </nav>

      <div class="pub-nav-actions">
        <button type="button" class="btn btn-glass btn-sm" onclick="MeridianApp.openHelpModal()">
          Bantuan<span class="hide-xs">&nbsp;Admin</span>
        </button>
        <button type="button" id="nav-btn-signin" class="btn btn-primary btn-sm" onclick="MeridianApp.navigate('login', '/login')">
          Masuk
        </button>
        <button type="button" id="nav-btn-console" class="btn btn-primary btn-sm hidden" onclick="MeridianApp.openUserDashboard()">
          Dashboard
        </button>
      </div>
    </div>
    <div class="arena-header-beam" aria-hidden="true"></div>
  </header>

  <div class="arena-slides-stack">
    <!-- SLIDE 1: SEAMLESS FULL-SCREEN MULTIMODAL HERO (PESAWAT + KAPAL + TRUK + BOLA BUMI 3D + PELACAKAN RINGKAS) -->
    <section class="arena-slide arena-slide-hero-mm" id="beranda-lacak">
      <div class="hero-mm-bg" style="background-image:url('/assets/images/arena/hero-multimodal-stage.jpg?v={{ filemtime(public_path('assets/images/arena/hero-multimodal-stage.jpg')) }}');"></div>
      <div class="hero-mm-veil"></div>

      <!-- Titik Lokasi & Lencana Escrow Mengambang Senyap -->
      <div class="hero-mm-hud-layer" aria-hidden="true">
        <span class="hero-mm-pin pin-left">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        </span>
        <span class="hero-mm-badge badge-shield">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
          <small>Escrow 2%</small>
        </span>
        <span class="hero-mm-pin pin-right">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        </span>
      </div>

      <!-- Panggung Tengah: Bola Bumi 3D -->
      <div class="hero-mm-globe-cradle">
        <div class="hero-mm-orbit orbit-outer" aria-hidden="true"></div>
        <div class="hero-mm-orbit orbit-inner" aria-hidden="true"></div>
        <div id="hero-globe-map"></div>
      </div>

      <!-- Konten Atas (Judul Terpusat) & Bawah (Bilah Lacak Resi Ringkas) -->
      <div class="hero-mm-content">
        <div class="hero-mm-top">
          <h1 class="hero-mm-brand-title"><span class="arena-blue-lead">M</span>ERIDIAN</h1>
          <p class="hero-mm-brand-sub">SOLUSI PIHAK KETIGA LOGISTIK ANTARPULAU, ANTARNEGARA &amp; REKENING JAMINAN 2%</p>
        </div>

        <!-- FLOATING INTERACTIVE GLASS COMMAND TABLET -->
        <div class="hero-mm-tablet-bezel">
          <span class="tablet-cam-dot" aria-hidden="true"></span>
          <div class="hero-mm-tablet-screen">
            <div class="tablet-os-bar">
              <span class="tablet-os-status"><i class="hero-eyebrow-dot"></i> LACAK RESI</span>
              <a class="tablet-os-link" onclick="MeridianApp.navigate('register', '/register')">Daftar Buyer / Shipper &rarr;</a>
            </div>

            <form class="hero-track-form tablet-track-form" onsubmit="MeridianApp.handlePublicTrackSubmit(event)">
              <div class="hero-track-input-wrap">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <circle cx="9" cy="9" r="6"/>
                  <path d="M13.6 13.6L17.5 17.5" stroke-linecap="round"/>
                </svg>
                <input
                  type="text"
                  id="home-track-input"
                  class="hero-track-input"
                  placeholder="Lacak No. Resi atau Kontainer ISO 6346 (cth: CTG-20261101-0001)..."
                  autocomplete="off"
                >
              </div>
              <button type="submit" class="btn btn-accent">Lacak Kargo</button>
            </form>

            <div class="tablet-telemetry-grid">
              <div class="tablet-stat-chip"><strong id="home-stat-ports">17</strong><span>Hub Pelabuhan</span></div>
              <div class="tablet-stat-chip"><strong id="home-stat-carriers">11</strong><span>Armada Mitra</span></div>
              <div class="tablet-stat-chip"><strong id="home-stat-coffee">11</strong><span>Komoditas 5 Pulau</span></div>
              <div class="tablet-stat-chip"><strong id="home-stat-shipments">0</strong><span>Kargo Aktif</span></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- SLIDE 2: TENTANG MERIDIAN & SKEMA BIAYA 2% (CONTAINER GANTRY CRANE) -->
    <section class="arena-slide arena-slide-about" id="beranda-biaya">
      <div class="arena-slide-bg is-zoom" style="background-image:url('/assets/images/arena/slide-2-gantry-port.jpg');"></div>
      <div class="arena-slide-veil veil-left"></div>

      <div class="arena-slide-inner">
        <div class="arena-slide-top-rule">
          <span>TENTANG KAMI</span>
          <span class="hide-xs">REKENING JAMINAN TRANSPARAN</span>
        </div>

        <div class="arena-about-body">
          <h2 class="arena-slide-h2">Tentang Meridian</h2>
          <p class="arena-clean-p">
            Meridian hadir sebagai pihak ketiga netral yang menjamin keamanan pengiriman logistik domestik antarpulau di 5 pulau Indonesia hingga ekspor–impor antarnegara.
          </p>
          <p class="arena-clean-p">
            Petugas cabang memeriksa fisik barang, menimbang berat sah, dan memasang segel ISO 6346 sebelum muatan diberangkatkan via laut atau udara.
          </p>
          <p class="arena-clean-p">
            Tanpa mark-up harga barang: Pembeli setor 100% ke Rekening Jaminan, Pengirim terima bersih 98%, dan biaya layanan Meridian hanya 2% saat tiba.
          </p>

          <div class="arena-fee-strip">
            <span class="arena-fee-chip"><strong>100%</strong> Setoran Buyer</span>
            <span class="arena-fee-arrow">&rarr;</span>
            <span class="arena-fee-chip is-silver"><strong>98%</strong> Cair ke Shipper</span>
            <span class="arena-fee-chip is-blue"><strong>2%</strong> Biaya Meridian</span>
          </div>
        </div>
      </div>
    </section>

    <!-- SLIDE 3: KEUNGGULAN MERIDIAN (AERIAL PORT + THIN STEPPED BLUE CONNECTORS) -->
    <section class="arena-slide arena-slide-trust" id="beranda-keamanan">
      <div class="arena-slide-bg is-pan" style="background-image:url('/assets/images/arena/slide-3-aerial-port.jpg');"></div>
      <div class="arena-slide-veil veil-right"></div>

      <div class="arena-slide-inner">
        <div class="arena-slide-top-rule">
          <span>KEUNGGULAN PIHAK KETIGA</span>
          <span class="hide-xs">KEAMANAN BUYER &amp; SHIPPER</span>
        </div>

        <div class="arena-trust-layout">
          <div class="arena-trust-title-col">
            <h2 class="arena-slide-h2">Mengapa klien mempercayakan kargonya kepada kami</h2>
          </div>

          <div class="arena-thin-tree">
            <div class="arena-thin-node">
              <h4>Cek Fisik &amp; Segel ISO 6346</h4>
              <p>Operator cabang memverifikasi muatan nyata sebelum berangkat.</p>
            </div>
            <div class="arena-thin-node is-step">
              <h4>Biaya Transparan 2%</h4>
              <p>Gratis daftar &amp; negosiasi; komisi hanya saat kargo tiba.</p>
            </div>
            <div class="arena-thin-node">
              <h4>Rute Cepat Multimoda</h4>
              <p>Pesawat kargo &le; 7 hari atau kontainer kapal laut hemat biaya.</p>
            </div>
            <div class="arena-thin-node is-step">
              <h4>Proteksi Rekening Jaminan</h4>
              <p>Dana terkunci aman dengan fitur mediasi sengketa Admin.</p>
            </div>
            <div class="arena-thin-node">
              <h4>Dokumen &amp; Audit Digital</h4>
              <p>Surat rilis e-B/L, Air Waybill, dan riwayat chat permanen.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- SLIDE 4: JANGKAUAN & LAYANAN (NIGHT CONVOY + 5 PULAU + 2x2 BLUE CARDS TANPA GLOBE GANDA) -->
    <section class="arena-slide arena-slide-network" id="beranda-sistem-kerja">
      <div class="arena-slide-bg is-drift" style="background-image:url('/assets/images/arena/slide-4-night-convoy.jpg');"></div>
      <div class="arena-slide-veil veil-left"></div>

      <div class="arena-slide-inner">
        <div class="arena-slide-top-rule">
          <span>JANGKAUAN &amp; LAYANAN</span>
          <span class="hide-xs">SUMATRA &middot; JAWA &middot; KALIMANTAN &middot; SULAWESI &middot; PAPUA</span>
        </div>

        <div class="arena-network-split">
          <div class="arena-globe-showcase">
            <h2 class="arena-slide-h2" style="margin-bottom:10px;">Kami Beroperasi di<br>5 Pulau &amp; Hub Dunia</h2>
            <p class="arena-clean-sub" style="margin-bottom:18px;max-width:420px;">
              Setiap pulau utama Indonesia terhubung langsung ke pelabuhan kapal laut &amp; bandara kargo internasional.
            </p>
            <div class="arena-island-mini-pills">
              <span>Sumatra &middot; IDBLW</span>
              <span>Jawa &middot; IDTPR</span>
              <span>Kalimantan &middot; IDPNK</span>
              <span>Sulawesi &middot; IDMAK</span>
              <span>Papua &middot; IDDJJ</span>
              <span>Global &middot; EU / US / Asia</span>
            </div>
          </div>

          <div class="arena-blue-2x2">
            <div class="arena-blue-card">
              <div class="arena-blue-card-ico" aria-hidden="true">
                <svg width="42" height="24" viewBox="0 0 44 26" fill="none">
                  <rect x="2" y="4" width="24" height="14" rx="2" stroke="#FFFFFF" stroke-width="1.7"/>
                  <path d="M26 8H35L40 13V18H26V8Z" stroke="#FFFFFF" stroke-width="1.7"/>
                  <circle cx="10" cy="20" r="2.8" fill="#60A5FA" stroke="#FFFFFF" stroke-width="1.2"/>
                  <circle cx="33" cy="20" r="2.8" fill="#60A5FA" stroke="#FFFFFF" stroke-width="1.2"/>
                </svg>
              </div>
              <h4>Truk Darat Cabang</h4>
              <p>Jemput gudang &amp; cek fisik 5 pulau</p>
            </div>

            <div class="arena-blue-card">
              <div class="arena-blue-card-ico" aria-hidden="true">
                <svg width="42" height="24" viewBox="0 0 44 26" fill="none">
                  <path d="M4 17H36L40 12H10L4 17Z" stroke="#FFFFFF" stroke-width="1.7"/>
                  <rect x="13" y="6" width="8" height="6" stroke="#FFFFFF" stroke-width="1.5"/>
                  <rect x="23" y="8" width="9" height="4" stroke="#FFFFFF" stroke-width="1.5"/>
                  <path d="M3 22C8 20 13 24 18 22C23 20 28 24 33 22C37 20 39 22 41 22" stroke="#60A5FA" stroke-width="1.5" stroke-linecap="round"/>
                </svg>
              </div>
              <h4>Kargo Laut FCL / LCL</h4>
              <p>Kontainer 20ft &amp; 40ft antar-benua</p>
            </div>

            <div class="arena-blue-card">
              <div class="arena-blue-card-ico" aria-hidden="true">
                <svg width="42" height="24" viewBox="0 0 44 26" fill="none">
                  <path d="M40 13C35 13 27 11 19 11L11 3H7L11 11L4 12L2 9H0L2 13L0 17H2L4 14L11 15L7 23H11L19 15C27 15 35 13 40 13Z" stroke="#FFFFFF" stroke-width="1.5"/>
                </svg>
              </div>
              <h4>Udara Ekspres &le; 7 Hari</h4>
              <p>Pengiriman kilat + Air Waybill</p>
            </div>

            <div class="arena-blue-card">
              <div class="arena-blue-card-ico" aria-hidden="true">
                <svg width="36" height="24" viewBox="0 0 36 26" fill="none">
                  <circle cx="8" cy="13" r="3.8" stroke="#FFFFFF" stroke-width="1.7"/>
                  <circle cx="28" cy="7" r="3.2" stroke="#60A5FA" stroke-width="1.7"/>
                  <circle cx="28" cy="19" r="3.2" stroke="#93C5FD" stroke-width="1.7"/>
                  <path d="M12 13H20V7H24.5M20 13V19H24.5" stroke="#E0F2FE" stroke-width="1.5" stroke-linecap="round"/>
                </svg>
              </div>
              <h4>Rekening Jaminan 2%</h4>
              <p>Escrow aman &amp; surat rilis digital</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- SLIDE 5: 99% JENIS KARGO (WAREHOUSE DOCK + 3x2 SQUARE BLUE ICON TILES) -->
    <section class="arena-slide arena-slide-cargo" id="beranda-jaringan">
      <div class="arena-slide-bg is-zoom" style="background-image:url('/assets/images/arena/slide-5-warehouse-dock.jpg');"></div>
      <div class="arena-slide-veil veil-cargo"></div>

      <div class="arena-slide-inner">
        <div class="arena-slide-top-rule">
          <span>KOMODITAS &amp; PELABUHAN</span>
          <span class="hide-xs">17 PELABUHAN &amp; BANDARA MITRA</span>
        </div>

        <div class="arena-cargo-split">
          <div>
            <h2 class="arena-cargo-big">Mengirim <span>99%</span><br>Jenis Kargo</h2>
            <p class="arena-clean-sub" style="margin-bottom:18px;">Hasil bumi, kopi 5 pulau, elektronik, hingga mesin industri.</p>
            <button type="button" class="btn btn-glass btn-sm" onclick="document.getElementById('home-ports-drawer').classList.toggle('hidden')">
              Daftar 17 Pelabuhan &amp; Bandara &#9662;
            </button>
          </div>

          <div class="arena-square-3x2">
            <div class="arena-sq-item">
              <div class="arena-sq-box">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/></svg>
              </div>
              <span>Kopi 5 Pulau</span>
            </div>
            <div class="arena-sq-item">
              <div class="arena-sq-box">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </div>
              <span>Segel ISO</span>
            </div>
            <div class="arena-sq-item">
              <div class="arena-sq-box">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1"/></svg>
              </div>
              <span>Kargo Dingin</span>
            </div>
            <div class="arena-sq-item">
              <div class="arena-sq-box">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
              </div>
              <span>Alat &amp; Berat</span>
            </div>
            <div class="arena-sq-item">
              <div class="arena-sq-box">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              </div>
              <span>e-B/L &amp; AWB</span>
            </div>
            <div class="arena-sq-item">
              <div class="arena-sq-box">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M2 12h20M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>
              </div>
              <span>Cuaca Live</span>
            </div>
          </div>
        </div>

        <!-- DRAWER TABEL PELABUHAN (TERSEMBUNYI DEFAULT AGAR HALAMAN BERSIH, BISA DIBUKA 1 KLIK) -->
        <div id="home-ports-drawer" class="arena-ports-drawer hidden">
          <div class="glass-surface ch-table-card">
            <div class="ch-table-wrap">
              <table class="ch-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama Pelabuhan / Bandara</th>
                    <th>Pulau / Wilayah</th>
                    <th>Jalur</th>
                    <th>Negara</th>
                    <th>Koordinat</th>
                  </tr>
                </thead>
                <tbody id="home-ports-tbody"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- SLIDE 6: KONTAK & PORTAL (DUSK MULTIMODAL HUB + TRUCK + TRAIN) -->
    <section class="arena-slide arena-slide-contact" id="beranda-kontak">
      <div class="arena-slide-bg is-glide" style="background-image:url('/assets/images/arena/slide-6-terminal-dusk.jpg');"></div>
      <div class="arena-slide-veil veil-left"></div>

      <div class="arena-slide-inner">
        <div class="arena-slide-top-rule">
          <span>KONTAK &amp; PORTAL</span>
          <span class="hide-xs">MERIDIAN LOGISTICS INDONESIA</span>
        </div>

        <div class="arena-contact-body">
          <h2 class="arena-slide-h2">Mulai &amp; Kontak</h2>

          <div class="arena-contact-list">
            <div class="arena-contact-row">
              <span class="arena-contact-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              </span>
              <div>
                <small>Jaringan Cabang</small>
                <strong>Sumatra &middot; Jawa &middot; Kalimantan &middot; Sulawesi &middot; Papua</strong>
              </div>
            </div>

            <div class="arena-contact-row is-click" onclick="MeridianApp.openHelpModal()">
              <span class="arena-contact-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              </span>
              <div>
                <small>Layanan Mediasi &amp; Bantuan</small>
                <strong>Hubungi Bantuan Admin 24/7 &rarr;</strong>
              </div>
            </div>

            <div class="arena-contact-row">
              <span class="arena-contact-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/></svg>
              </span>
              <div>
                <small>Portal Resmi</small>
                <strong>mymeridian.my.id</strong>
              </div>
            </div>
          </div>

          <div class="arena-contact-actions">
            <button type="button" class="btn btn-primary" onclick="MeridianApp.navigate('login', '/login')">Masuk ke Portal</button>
            <button type="button" class="btn btn-accent" onclick="MeridianApp.navigate('register', '/register')">Daftar Akun</button>
          </div>
        </div>
      </div>
    </section>
  </div>

  <footer class="pub-footer">
    <div class="pub-footer-inner">
      <div class="pub-footer-brand">
        @include('partials.brand-logo')
        <span>&copy; {{ date('Y') }} Meridian Global &mdash; Transport, Export-Import &amp; Escrow 2%</span>
      </div>
      <div class="pub-footer-tech" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <button type="button" class="auth-inline-link" onclick="MeridianApp.openLegalModal('terms')" style="font-size:11.5px;color:#93c5fd;">Syarat &amp; Ketentuan</button>
        <span aria-hidden="true">&middot;</span>
        <button type="button" class="auth-inline-link" onclick="MeridianApp.openLegalModal('privacy')" style="font-size:11.5px;color:#93c5fd;">Kebijakan Privasi</button>
        <span aria-hidden="true" class="hide-xs">&middot;</span>
        <span class="hide-xs">ISO 6346 &middot; Escrow 2%</span>
      </div>
    </div>
  </footer>
</div>
