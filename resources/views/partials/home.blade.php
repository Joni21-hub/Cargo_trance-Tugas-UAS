<div id="page-home">
  <!-- NAVIGASI PUBLIK BERGAYA ARENA ARCHITECTURAL STRIP -->
  <header class="pub-nav">
    <div class="pub-nav-inner">
      <div class="pub-nav-brand">
        @include('partials.brand-logo')
        <span class="brand-divider"></span>
        <span class="brand-sub">Transport, Export-Import &amp; Escrow 2%</span>
      </div>

      <nav class="pub-nav-links">
        <a class="pub-nav-link" href="#beranda-lacak">Lacak Resi</a>
        <a class="pub-nav-link" href="#beranda-peta-jaringan">Peta Rute Live</a>
        <a class="pub-nav-link" href="#beranda-sistem-kerja">Sistem Kerja</a>
        <a class="pub-nav-link" href="#beranda-biaya">Skema 2%</a>
        <a class="pub-nav-link" href="#beranda-keamanan">Keamanan</a>
        <a class="pub-nav-link" href="#beranda-jaringan">Pelabuhan</a>
      </nav>

      <div class="pub-nav-actions">
        <button type="button" class="btn btn-glass btn-sm" onclick="MeridianApp.openHelpModal()">
          Bantuan<span class="hide-xs">&nbsp;Admin</span>
        </button>
        <button type="button" id="nav-btn-signin" class="btn btn-primary btn-sm" onclick="MeridianApp.navigate('login', '/login')">
          Masuk
        </button>
        <button type="button" id="nav-btn-console" class="btn btn-primary btn-sm hidden" onclick="MeridianApp.openUserDashboard()">
          Buka Dashboard
        </button>
      </div>
    </div>
    <div class="arena-header-beam" aria-hidden="true"></div>
  </header>

  <!-- HERO + ANIMATED HIGHWAY TRUCK SCENE + LACAK PUBLIK + BOLA BUMI 3D -->
  <section class="hero-section arena-hero-wrap" id="beranda-lacak">
    <!-- Lapisan Animasi Jalan Raya & Truk Kargo Bergerak di Latar Hero -->
    <div class="arena-hero-motion-stage" aria-hidden="true">
      <div class="arena-hero-sky-glow"></div>
      <div class="arena-speed-streaks">
        <span></span><span></span><span></span><span></span><span></span>
      </div>

      <!-- Pesawat & Kapal Latar Jauh -->
      <div class="arena-plane-glide">
        <svg width="46" height="20" viewBox="0 0 64 28" fill="none">
          <path d="M58 14C52 14 40 12 28 11L16 2H11L17 11L7 12L3 8H0L2 14L0 20H3L7 16L17 17L11 26H16L28 17C40 16 52 14 58 14Z" fill="rgba(96, 165, 250, 0.72)"/>
          <path d="M-28 14H4" stroke="rgba(56, 189, 248, 0.35)" stroke-width="1.5" stroke-dasharray="4 3"/>
        </svg>
      </div>

      <div class="arena-highway-bed">
        <div class="arena-highway-lines"></div>
      </div>

      <!-- Truk Kargo Biru Melaju Halus (Referensi Slide 1 Arena) -->
      <div class="arena-truck-rig">
        @include('partials.arena-truck', ['uid' => 'home'])
      </div>
    </div>

    <div class="arena-hero-copy">
      <div class="hero-eyebrow">
        <span class="hero-eyebrow-dot"></span>
        <span>PIHAK KETIGA TEPERCAYA &middot; TRANSPORT &amp; LOGISTICS ESCROW 2%</span>
      </div>

      <h1 class="hero-title">Satu pihak ketiga untuk menyelesaikan <span class="arena-blue-lead">ekspor &amp; impor</span> Anda tanpa ribet.</h1>
      <p class="hero-desc">
        Apapun komoditasnya&mdash;hasil bumi, kopi 5 pulau, mesin, elektronik, hingga manufaktur&mdash;Pembeli dan Pengirim cukup sepakat langsung di Chat. Meridian memeriksa fisik barang via truk cabang, mengawal rute 3D darat&ndash;laut&ndash;udara, menerbitkan dokumen rilis, dan menjaga dana Rekening Jaminan hingga tiba.
      </p>

      <!-- KOLOM LACAK PUBLIK INSTAN -->
      <div class="hero-track-card glass-surface">
        <label class="hero-track-label" for="home-track-input">Lacak Nomor Resi atau Kontainer (ISO 6346)</label>
        <form class="hero-track-form" onsubmit="MeridianApp.handlePublicTrackSubmit(event)">
          <div class="hero-track-input-wrap">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="9" cy="9" r="6"/>
              <path d="M13.6 13.6L17.5 17.5" stroke-linecap="round"/>
            </svg>
            <input
              type="text"
              id="home-track-input"
              class="hero-track-input"
              placeholder="Contoh: CTG-20261101-0001 atau MSKU7829101"
              autocomplete="off"
            >
          </div>
          <button type="submit" class="btn btn-accent">Lacak</button>
        </form>
        <div class="hero-track-foot">
          <span>Akses publik &middot; Ekspor &amp; Impor terpantau &middot; Tanpa login</span>
          <a onclick="MeridianApp.navigate('register', '/register')">Daftar Akun Buyer / Shipper &rarr;</a>
        </div>
      </div>

      <!-- STATISTIK JARINGAN REAL-TIME -->
      <div class="hero-metrics-strip">
        <div>
          <div class="hero-metric-val" id="home-stat-ports">17</div>
          <div class="hero-metric-lbl">Pelabuhan &amp; Bandara Mitra</div>
        </div>
        <div>
          <div class="hero-metric-val" id="home-stat-carriers">11</div>
          <div class="hero-metric-lbl">Armada Darat, Laut, Udara</div>
        </div>
        <div>
          <div class="hero-metric-val" id="home-stat-coffee">11</div>
          <div class="hero-metric-lbl">Katalog Komoditas Aktif</div>
        </div>
        <div>
          <div class="hero-metric-val" id="home-stat-shipments">0</div>
          <div class="hero-metric-lbl">Pengiriman Aktif</div>
        </div>
      </div>
    </div>

    <!-- BOLA BUMI 3D INTERAKTIF DI HERO DENGAN KORIDOR BERCAHAYA -->
    <div class="hero-globe-stage">
      <div class="arena-radar-ring" aria-hidden="true"></div>
      <div id="hero-globe-map"></div>
      <div class="hero-globe-caption">
        <span>BOLA BUMI SATELIT INTERAKTIF &middot; KORIDOR 5 PULAU &amp; DUNIA</span>
        <span>GESER &amp; PERBESAR BEBAS</span>
      </div>
    </div>
  </section>

  <!-- BAGIAN BARU (INSPIRASI SLIDE 4 ARENA): PETA BESAR JARINGAN BERGERAK + KARTU LAYANAN 2x2 -->
  <section class="home-band arena-network-band" id="beranda-peta-jaringan">
    <div class="arena-network-card glass-surface">
      <div class="arena-network-grid">
        <div class="arena-big-map-pane">
          <div class="arena-map-head">
            <div>
              <div class="band-kicker" style="margin-bottom:4px;">KAMI BEROPERASI DI 5 PULAU &amp; HUB GLOBAL</div>
              <h2 class="band-title" style="margin-bottom:4px;">Pergerakan kargo langsung di jalur laut, darat &amp; udara.</h2>
              <p class="band-desc" style="font-size:12.5px;">Sorot rute di bawah untuk meninjau pergerakan koridor Nusantara hingga Eropa, Asia &amp; Amerika.</p>
            </div>
            <span class="arena-live-pill"><i class="hero-eyebrow-dot"></i> RADAR KORIDOR AKTIF</span>
          </div>

          <div class="arena-big-map-canvas-wrap">
            <canvas id="arena-big-map-canvas"></canvas>
            <div class="arena-map-overlay-hud">
              <button type="button" class="arena-corridor-btn active" onclick="MeridianGlobe.setArenaCorridorFocus('all', this)">Semua Koridor</button>
              <button type="button" class="arena-corridor-btn" onclick="MeridianGlobe.setArenaCorridorFocus('europe', this)">Sumatra &rarr; Rotterdam</button>
              <button type="button" class="arena-corridor-btn" onclick="MeridianGlobe.setArenaCorridorFocus('us', this)">Jawa &rarr; Los Angeles / NY</button>
              <button type="button" class="arena-corridor-btn" onclick="MeridianGlobe.setArenaCorridorFocus('asia', this)">Sulawesi &rarr; Tokyo / SG</button>
            </div>
          </div>
        </div>

        <div class="arena-services-2x2">
          <div class="arena-service-tile">
            <div class="arena-svc-icon" aria-hidden="true">
              <svg width="38" height="24" viewBox="0 0 44 26" fill="none">
                <rect x="2" y="4" width="24" height="14" rx="2" stroke="#E0F2FE" stroke-width="1.8" fill="rgba(56,189,248,0.18)"/>
                <path d="M26 8H35L40 13V18H26V8Z" stroke="#E0F2FE" stroke-width="1.8" fill="rgba(56,189,248,0.28)"/>
                <circle cx="10" cy="20" r="3" fill="#38BDF8" stroke="#FFFFFF" stroke-width="1.2"/>
                <circle cx="33" cy="20" r="3" fill="#38BDF8" stroke="#FFFFFF" stroke-width="1.2"/>
              </svg>
            </div>
            <h3>Truk Darat Cabang (5 Pulau)</h3>
            <p>Penjemputan gudang pengirim, cek fisik 5 poin, timbang sah, dan pemasangan segel ISO oleh Operator cabang.</p>
          </div>

          <div class="arena-service-tile">
            <div class="arena-svc-icon" aria-hidden="true">
              <svg width="38" height="24" viewBox="0 0 44 26" fill="none">
                <path d="M4 17H36L40 12H10L4 17Z" stroke="#E0F2FE" stroke-width="1.8" fill="rgba(56,189,248,0.24)"/>
                <rect x="13" y="6" width="8" height="6" stroke="#E0F2FE" stroke-width="1.6"/>
                <rect x="23" y="8" width="9" height="4" stroke="#E0F2FE" stroke-width="1.6"/>
                <path d="M2 22C7 20 11 24 16 22C21 20 26 24 31 22C36 20 39 22 42 22" stroke="#38BDF8" stroke-width="1.6" stroke-linecap="round"/>
              </svg>
            </div>
            <h3>Kargo Kapal Laut (FCL / LCL)</h3>
            <p>Pengapalan kontainer 20ft &amp; 40ft antar-pelabuhan utama Nusantara menuju pelabuhan hub Eropa, Asia &amp; AS.</p>
          </div>

          <div class="arena-service-tile">
            <div class="arena-svc-icon" aria-hidden="true">
              <svg width="38" height="24" viewBox="0 0 44 26" fill="none">
                <path d="M40 13C35 13 27 11 19 11L11 3H7L11 11L4 12L2 9H0L2 13L0 17H2L4 14L11 15L7 23H11L19 15C27 15 35 13 40 13Z" stroke="#E0F2FE" stroke-width="1.6" fill="rgba(56,189,248,0.24)"/>
              </svg>
            </div>
            <h3>Pengiriman Udara (&le; 7 Hari)</h3>
            <p>Prioritas kargo cepat via bandara CGK, KNO, UPG &amp; hub Changi/Dubai/Tokyo lengkap dengan Air Waybill digital.</p>
          </div>

          <div class="arena-service-tile">
            <div class="arena-svc-icon" aria-hidden="true">
              <svg width="34" height="26" viewBox="0 0 34 26" fill="none">
                <circle cx="8" cy="13" r="4" stroke="#E0F2FE" stroke-width="1.8" fill="rgba(56,189,248,0.22)"/>
                <circle cx="26" cy="7" r="3.5" stroke="#38BDF8" stroke-width="1.8"/>
                <circle cx="26" cy="19" r="3.5" stroke="#34D399" stroke-width="1.8"/>
                <path d="M12 13H19V7H22.5M19 13V19H22.5" stroke="#BAE6FD" stroke-width="1.7" stroke-linecap="round"/>
              </svg>
            </div>
            <h3>Rekening Jaminan &amp; Fee 2%</h3>
            <p>Pembeli setor 100% aman di Escrow; pengirim terima bersih 98% instan setelah barang dikonfirmasi tiba.</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- BAGIAN 1: SISTEM KERJA MERIDIAN (DARI SEPAKAT HINGGA DANA CAIR) -->
  <section class="home-band" id="beranda-sistem-kerja">
    <div class="band-header">
      <div class="band-kicker">SISTEM KERJA PIHAK KETIGA TANPA RIBET</div>
      <h2 class="band-title">Empat langkah menyelesaikan semua urusan ekspor &amp; impor dalam satu alur aman.</h2>
      <p class="band-desc">
        Tanpa perantara harga yang rumit. Pembeli dan Pengirim bernegosiasi langsung, lalu Meridian menangani pemeriksaan fisik, pengiriman multimoda, dokumen pengambilan, dan Rekening Jaminan.
      </p>
    </div>

    <div class="roles-showcase">
      <div class="role-showcase-card glass-surface">
        <div class="role-showcase-idx">LANGKAH 01 &middot; SEPAKAT LANGSUNG</div>
        <h3>Cek Profil &amp; Negosiasi Semua Komoditas</h3>
        <p>Pembeli dan Pengirim menemukan mitra untuk komoditas apa saja (hasil bumi, manufaktur, elektronik, furnitur, bahan baku), mengecek izin &amp; profil terverifikasi Admin, lalu menyepakati harga lewat Chat.</p>
      </div>

      <div class="role-showcase-card glass-surface">
        <div class="role-showcase-idx">LANGKAH 02 &middot; PANGGIL PETUGAS</div>
        <h3>Truk Cabang Datang &amp; Cek Fisik Nyata</h3>
        <p>Pengirim cukup klik <strong>Buat Pengiriman</strong> tanpa menginput data rumit sendiri. Operator cabang datang memakai truk kami, melakukan cek fisik 5 poin, menimbang berat sah, dan menyegel muatan resmi.</p>
      </div>

      <div class="role-showcase-card glass-surface">
        <div class="role-showcase-idx">LANGKAH 03 &middot; JAMINAN &amp; RUTE 3D</div>
        <h3>Rekening Jaminan &amp; Pantau Darat&ndash;Laut&ndash;Udara</h3>
        <p>Pembeli menyetor dana aman ke Rekening Jaminan (Escrow). Sistem mengarahkan Pesawat Kargo untuk target mendesak (&le; 7 hari) atau Kapal Laut untuk kontainer besar, terpantau langsung di Peta 3D.</p>
      </div>

      <div class="role-showcase-card glass-surface">
        <div class="role-showcase-idx">LANGKAH 04 &middot; RILIS &amp; DANA CAIR</div>
        <h3>Surat Rilis Digital &amp; Pencairan Bersih 98%</h3>
        <p>Dokumen pengambilan resmi (D/O &amp; e-B/L / Air Waybill) diterbitkan satu klik. Saat Pembeli konfirmasi barang tiba, Shipper menerima bersih <strong>98%</strong> setelah potongan otomatis biaya layanan pihak ketiga Meridian <strong>2%</strong>.</p>
      </div>
    </div>
  </section>

  <!-- BAGIAN 1B: TRANSPARANSI SKEMA BIAYA LAYANAN PIHAK KETIGA MERIDIAN (2%) -->
  <section class="home-band" id="beranda-biaya" style="padding-top:0;">
    <div class="band-header">
      <div class="band-kicker">SKEMA BIAYA PIHAK KETIGA TRANSPARAN &middot; HANYA 2% SAAT TRANSAKSI SELESAI</div>
      <h2 class="band-title">Bagaimana sistem pembagian Rekening Jaminan &amp; biaya layanan 2% bekerja.</h2>
      <p class="band-desc">
        Pendaftaran akun, direktori komoditas, dan negosiasi Chat 100% gratis. Meridian hanya mengenakan biaya layanan pihak ketiga sebesar <strong>2%</strong> dari nilai kontrak yang dipotong otomatis saat dana berhasil dicairkan ke Shipper.
      </p>
    </div>

    <div class="roles-showcase" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-bottom:18px;">
      <div class="role-showcase-card glass-surface">
        <div class="role-showcase-idx">TAHAP 1 &middot; SETORAN PEMBELI (100%)</div>
        <h3>Buyer Transfer 100% Sesuai Kontrak</h3>
        <p>Pembeli menyetor penuh nilai kesepakatan ke Rekening Jaminan Meridian tanpa biaya tambahan di atas harga kontrak. Contoh kontrak <strong>$25,000 USD</strong> &rarr; Buyer setor tepat <strong>$25,000 USD</strong>.</p>
      </div>

      <div class="role-showcase-card glass-surface">
        <div class="role-showcase-idx">TAHAP 2 &middot; PENGAWALAN PIHAK KETIGA</div>
        <h3>Dana Dijaga &amp; Barang Dicek Fisik</h3>
        <p>Selama barang dijemput truk cabang, disegel ISO 6346, hingga berlayar/terbang di rute 3D, dana 100% dikunci aman di Meridian (otomatis dibekukan bila terjadi kendala <em>Customs Hold</em> atau kerusakan).</p>
      </div>

      <div class="role-showcase-card glass-surface">
        <div class="role-showcase-idx">TAHAP 3 &middot; POTONGAN OTOMATIS 2%</div>
        <h3>Biaya Layanan Meridian 2%</h3>
        <p>Begitu Buyer menekan <strong>Barang Diterima</strong>, sistem memotong otomatis <strong>2%</strong> (contoh: <strong>$500 USD</strong> dari $25,000) sebagai pendapatan jasa inspeksi fisik, segel resmi, dokumen D/O pelabuhan, dan proteksi Escrow.</p>
      </div>

      <div class="role-showcase-card glass-surface">
        <div class="role-showcase-idx">TAHAP 4 &middot; HAK BERSIH SHIPPER (98%)</div>
        <h3>Shipper Terima Bersih 98% Instan</h3>
        <p>Sisa bersih <strong>98%</strong> (contoh: <strong>$24,500 USD</strong>) langsung masuk ke dompet Shipper detik itu juga dan siap ditarik ke rekening bank lokal (BI-FAST / RTGS) maupun valas (SWIFT) tanpa biaya admin penarikan.</p>
      </div>
    </div>
  </section>

  <!-- BAGIAN 2: JAMINAN KEAMANAN (INSPIRASI SLIDE 3 STEPPED CONNECTOR + SLIDE 5 CARGO GRID 3x2) -->
  <section class="home-band" id="beranda-keamanan" style="padding-top:0;">
    <!-- BLOK ALUR GARIS PENGHUBUNG (SLIDE 3 ARENA STYLE) -->
    <div class="arena-connector-panel glass-surface">
      <div class="arena-connector-left">
        <div class="band-kicker">KEAMANAN &amp; KEUNGGULAN MERIDIAN</div>
        <h2 class="band-title">Mengapa Buyer &amp; Shipper mempercayakan ekspor&ndash;impor ke Meridian.</h2>
        <p class="band-desc">
          Sebagai pihak ketiga netral, Meridian menutup celah penipuan lintas negara sekaligus memangkas kerumitan koordinasi logistik dari gudang ke pelabuhan tujuan.
        </p>
      </div>

      <div class="arena-connector-tree">
        <div class="arena-conn-item">
          <span class="arena-conn-node"></span>
          <div class="arena-conn-body">
            <h4>Keandalan Pengiriman Terjaga</h4>
            <p>Cek fisik 5 poin, timbangan sah, dan penyegelan resmi oleh Operator cabang sebelum berangkat.</p>
          </div>
        </div>
        <div class="arena-conn-item is-offset">
          <span class="arena-conn-node"></span>
          <div class="arena-conn-body">
            <h4>Biaya Layanan Jelas 2%</h4>
            <p>Tanpa mark-up harga barang; komisi hanya 2% ketika kargo selesai dikirim dan diterima Buyer.</p>
          </div>
        </div>
        <div class="arena-conn-item">
          <span class="arena-conn-node"></span>
          <div class="arena-conn-body">
            <h4>Kecepatan Rute Multimoda</h4>
            <p>Rekomendasi cerdas Pesawat (&le; 7 hari) atau Kapal Laut besar lengkap dengan pemantauan ETA.</p>
          </div>
        </div>
        <div class="arena-conn-item is-offset">
          <span class="arena-conn-node"></span>
          <div class="arena-conn-body">
            <h4>Rekening Jaminan &amp; Sengketa</h4>
            <p>Dana 100% dikunci di Escrow dan dibekukan otomatis jika terjadi kendala hingga dimediasi Admin.</p>
          </div>
        </div>
        <div class="arena-conn-item">
          <span class="arena-conn-node"></span>
          <div class="arena-conn-body">
            <h4>Fleksibel 5 Pulau &amp; Semua Komoditas</h4>
            <p>Melayani Sumatra, Jawa, Kalimantan, Sulawesi, Papua hingga jalur ekspor-impor global.</p>
          </div>
        </div>
      </div>
    </div>

    <!-- JAMINAN KHUSUS MASING-MASING PIHAK (BUYER vs SHIPPER) -->
    <div class="trust-split-grid">
      <div class="trust-card glass-surface">
        <div class="trust-card-badge trust-badge-sky">PERLINDUNGAN PEMBELI (BUYER / IMPORTIR)</div>
        <h3>Impor &amp; beli barang lintas negara tanpa takut penipuan fiktif</h3>
        <ul class="trust-list">
          <li><strong>Identitas Pengirim Terverifikasi Admin:</strong> Periksa nama perusahaan, telepon/WhatsApp, alamat gudang, dan legalitas NIB/NPWP/Tax ID sebelum transaksi dimulai.</li>
          <li><strong>Verifikasi Fisik oleh Pihak Ketiga:</strong> Petugas cabang independen memeriksa spesifikasi barang, isi kemasan, jumlah koli, berat sah, dan segel sebelum muatan diberangkatkan.</li>
          <li><strong>Rekening Jaminan &amp; Fitur Sengketa:</strong> Uang ditahan aman (bukan langsung dikirim ke pemasok), otomatis dibekukan bila ada kendala berat, dan Anda dapat mengajukan <em>Sengketa</em> ke Admin.</li>
        </ul>
      </div>

      <div class="trust-card glass-surface">
        <div class="trust-card-badge trust-badge-ok">PERLINDUNGAN PENGIRIM (SHIPPER / EKSPORTIR)</div>
        <h3>Kirim produk apa saja keluar/dalam negeri tanpa ribet &amp; pasti terbayar</h3>
        <ul class="trust-list">
          <li><strong>Harga Bebas Dinegosiasikan &amp; Biaya Layanan Jelas 2%:</strong> Anda bebas menentukan harga langsung bersama Buyer di Chat. Buyer menyetor 100% kontrak, dan biaya layanan pihak ketiga Meridian sebesar 2% hanya dipotong otomatis saat dana cair (98% bersih masuk ke dompet Anda).</li>
          <li><strong>Kepastian Dana Pembeli Sebelum Rilis Barang:</strong> Anda dapat melihat status dana Pembeli yang sudah masuk di Rekening Jaminan sebelum menerbitkan Surat Rilis Digital.</li>
          <li><strong>Penjemputan Cabang &amp; Pencairan Otomatis:</strong> Tinggal panggil Operator lewat satu tombol; truk cabang membantu proses muat dan dana otomatis cair ke dompet saat Buyer konfirmasi terima.</li>
        </ul>
      </div>
    </div>

    <!-- SLIDE 5 ARENA: MELAYANI 99% KOMODITAS & 6 FITUR KEAMANAN (GRID 3x2 KOTAK BIRU) -->
    <div class="arena-cargo99-panel glass-surface">
      <div class="arena-cargo99-left">
        <div class="band-kicker">KLASIFIKASI &amp; KEAMANAN 6 LAPIS</div>
        <h2 class="arena-cargo99-stat">Melayani <span>99%</span> Jenis Kargo</h2>
        <p class="band-desc">
          Dari biji kopi specialty Nusantara 5 pulau, hasil bumi, bahan segar hingga mesin industri&mdash;seluruhnya dikawal validasi ISO 6346, cuaca Open-Meteo, dokumen digital e-B/L &amp; AWB, serta jejak audit permanen.
        </p>
      </div>

      <div class="arena-cargo99-grid">
        <div class="arena-square-tile">
          <div class="arena-square-ico" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/></svg>
          </div>
          <h4>Kopi &amp; Hasil Bumi</h4>
          <span>Katalog 5 Pulau Terverifikasi</span>
        </div>

        <div class="arena-square-tile">
          <div class="arena-square-ico" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <h4>Validasi ISO 6346</h4>
          <span>Anti-Input Sepihak &amp; Segel</span>
        </div>

        <div class="arena-square-tile">
          <div class="arena-square-ico" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1"/></svg>
          </div>
          <h4>Cuaca Open-Meteo</h4>
          <span>Pantau Pelabuhan &amp; ETA</span>
        </div>

        <div class="arena-square-tile">
          <div class="arena-square-ico" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          </div>
          <h4>Surat Rilis Digital</h4>
          <span>Telex e-B/L &amp; Air Waybill</span>
        </div>

        <div class="arena-square-tile">
          <div class="arena-square-ico" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>
          </div>
          <h4>Kargo Udara Kilat</h4>
          <span>Target Tiba &le; 7 Hari</span>
        </div>

        <div class="arena-square-tile">
          <div class="arena-square-ico" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          </div>
          <h4>Chat &amp; Log Audit</h4>
          <span>Negosiasi &amp; Mutasi Tercatat</span>
        </div>
      </div>
    </div>
  </section>

  <!-- BAGIAN 3: JARINGAN EKSPOR & IMPOR (5 PULAU INDONESIA + HUB DUNIA) -->
  <section class="home-band" id="beranda-jaringan" style="padding-top:0;">
    <div class="band-header">
      <div class="band-kicker">JARINGAN EKSPOR &amp; IMPOR DUA ARAH</div>
      <h2 class="band-title">Menghubungkan 5 pulau utama Indonesia dengan pusat perdagangan Amerika, Eropa &amp; Asia.</h2>
      <p class="band-desc">Berfungsi untuk pengiriman ekspor maupun penerimaan barang impor: setiap pulau memiliki minimal 1 Pelabuhan Kapal Laut dan 1 Bandara Kargo mitra yang siap melayani penjemputan dan pemeriksaan.</p>
    </div>

    <div class="island-pills-row">
      <span class="island-chip glass-surface"><strong>Sumatra</strong> &middot; Belawan (IDBLW) &amp; Kualanamu (IDKNO)</span>
      <span class="island-chip glass-surface"><strong>Jawa</strong> &middot; Tj. Priok (IDTPR) &amp; Soetta (IDCGK)</span>
      <span class="island-chip glass-surface"><strong>Kalimantan</strong> &middot; Pontianak (IDPNK) &amp; Supadio (WIOO)</span>
      <span class="island-chip glass-surface"><strong>Sulawesi</strong> &middot; Makassar (IDMAK) &amp; Hasanuddin (IDUPG)</span>
      <span class="island-chip glass-surface"><strong>Papua</strong> &middot; Jayapura (IDDJJ) &amp; Sentani (WAJJ)</span>
      <span class="island-chip glass-surface"><strong>Hub Dunia</strong> &middot; Amerika Serikat (LAX/JFK), Eropa &amp; Asia</span>
    </div>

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

    <!-- AJAKAN AKSI AKHIR (SLIDE 6 TERMINAL TRUCK HORIZON) -->
    <div class="home-cta-banner arena-cta-terminal glass-surface">
      <div class="arena-cta-truck-lane" aria-hidden="true">
        <div class="arena-cta-mini-truck"></div>
      </div>
      <div>
        <div class="band-kicker" style="margin-bottom:4px;">MULAI EKSPOR &amp; IMPOR BERSAMA MERIDIAN</div>
        <h3>Ingin ekspor atau impor lebih praktis dengan perlindungan penuh pihak ketiga?</h3>
        <p>Masuk ke portal Pembeli atau Pengirim untuk mulai berkoordinasi, atau hubungi Admin kapan saja.</p>
      </div>
      <div class="home-cta-actions">
        <button type="button" class="btn btn-primary" onclick="MeridianApp.navigate('login', '/login')">Masuk ke Portal</button>
        <button type="button" class="btn btn-accent" onclick="MeridianApp.navigate('register', '/register')">Daftar Akun Baru</button>
        <button type="button" class="btn btn-glass" onclick="MeridianApp.openHelpModal()">Bantuan Admin</button>
      </div>
    </div>
  </section>

  <footer class="pub-footer">
    <div class="pub-footer-inner">
      <div class="pub-footer-brand">
        @include('partials.brand-logo')
        <span>&copy; {{ date('Y') }} Meridian Global &mdash; Solusi Pihak Ketiga Ekspor, Impor &amp; Rekening Jaminan</span>
      </div>
      <div class="pub-footer-tech">
        REST API v1 &middot; ISO 6346 &middot; Peta 3D Multimoda &middot; Rekening Jaminan &middot; Open-Meteo
      </div>
    </div>
  </footer>
</div>
