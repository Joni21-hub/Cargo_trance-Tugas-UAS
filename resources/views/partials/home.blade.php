<div id="page-home">
  <!-- NAVIGASI PUBLIK -->
  <header class="pub-nav">
    <div class="pub-nav-inner">
      <div class="pub-nav-brand">
        @include('partials.brand-logo')
        <span class="brand-divider"></span>
        <span class="brand-sub">Solusi Pihak Ketiga Ekspor &amp; Impor</span>
      </div>

      <nav class="pub-nav-links">
        <a class="pub-nav-link" href="#beranda-lacak">Lacak Resi</a>
        <a class="pub-nav-link" href="#beranda-sistem-kerja">Sistem Kerja</a>
        <a class="pub-nav-link" href="#beranda-biaya">Skema Biaya 2%</a>
        <a class="pub-nav-link" href="#beranda-keamanan">Keamanan &amp; Fitur</a>
        <a class="pub-nav-link" href="#beranda-jaringan">Jaringan &amp; Tujuan</a>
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
  </header>

  <!-- HERO + LACAK PUBLIK + BOLA BUMI 3D TERPADU -->
  <section class="hero-section" id="beranda-lacak">
    <div>
      <div class="hero-eyebrow">
        <span class="hero-eyebrow-dot"></span>
        <span>PIHAK KETIGA TEPERCAYA &middot; SEMUA SOLUSI EKSPOR &amp; IMPOR TANPA RIBET</span>
      </div>

      <h1 class="hero-title">Satu pihak ketiga untuk menyelesaikan ekspor &amp; impor Anda tanpa ribet.</h1>
      <p class="hero-desc">
        Apapun komoditasnya&mdash;hasil bumi, rempah, manufaktur, mesin, elektronik, tekstil, hingga bahan baku industri&mdash;Buyer dan Shipper cukup sepakat langsung di Chat. Meridian hadir sebagai pihak ketiga netral yang mengecek fisik barang di lokasi, mengatur armada darat&ndash;laut&ndash;udara, menerbitkan dokumen rilis, dan menjaga dana di Rekening Jaminan hingga barang tiba.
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
              placeholder="Contoh: MRD-20261125-XXXX atau CSQU3054383"
              autocomplete="off"
            >
          </div>
          <button type="submit" class="btn btn-accent">Lacak</button>
        </form>
        <div class="hero-track-foot">
          <span>Akses publik · Ekspor &amp; Impor terpantau · Tanpa login</span>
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
          <div class="hero-metric-val" id="home-stat-coffee">09</div>
          <div class="hero-metric-lbl">Katalog Komoditas Aktif</div>
        </div>
        <div>
          <div class="hero-metric-val" id="home-stat-shipments">0</div>
          <div class="hero-metric-lbl">Pengiriman Aktif</div>
        </div>
      </div>
    </div>

    <!-- BOLA BUMI 3D INTERAKTIF DI HERO (TANPA BINGKAI) -->
    <div class="hero-globe-stage">
      <div id="hero-globe-map"></div>
      <div class="hero-globe-caption">
        <span>BOLA BUMI SATELIT INTERAKTIF · JARINGAN EKSPOR &amp; IMPOR GLOBAL</span>
        <span>GESER &amp; PERBESAR BEBAS</span>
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
      <div class="band-kicker">SKEMA BIAYA PIHAK KETIGA TRANSPARAN · HANYA 2% SAAT TRANSAKSI SELESAI</div>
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

  <!-- BAGIAN 2: JAMINAN KEAMANAN & FITUR UNGGULAN UNTUK BUYER & SHIPPER -->
  <section class="home-band" id="beranda-keamanan" style="padding-top:0;">
    <div class="band-header">
      <div class="band-kicker">KEAMANAN &amp; FITUR UNGGULAN</div>
      <h2 class="band-title">Mengapa Buyer dan Shipper mempercayakan ekspor&ndash;impor ke Meridian.</h2>
      <p class="band-desc">
        Berperan sebagai pihak ketiga netral, Meridian menutup seluruh celah penipuan perdagangan lintas negara sekaligus memangkas kerumitan koordinasi logistik.
      </p>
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

    <!-- 6 FITUR KEAMANAN & OPERASIONAL INTI -->
    <div class="security-features-grid">
      <div class="feature-card glass-surface">
        <div class="feature-tag">KEAMANAN 01</div>
        <h4>Anti-Input Sepihak &amp; Validasi ISO 6346</h4>
        <p>Manifest resmi, timbangan, dan nomor segel hanya dapat diterbitkan oleh Operator cabang setelah pemeriksaan nyata dengan validasi kontainer standar internasional ISO 6346.</p>
      </div>

      <div class="feature-card glass-surface">
        <div class="feature-tag">KEAMANAN 02</div>
        <h4>Verifikasi Identitas &amp; Layanan Bantuan Admin</h4>
        <p>Administrator memeriksa legalitas usaha tiap pengguna dan siap menengahi pertanyaan maupun sengketa melalui kotak layanan <strong>Bantuan Admin</strong> dari halaman mana pun.</p>
      </div>

      <div class="feature-card glass-surface">
        <div class="feature-tag">SOLUSI 03 · MULTIMODA</div>
        <h4>Pilihan Cerdas Pesawat (&le; 7 Hari) &amp; Kapal Laut</h4>
        <p>Kirim barang mendesak lewat jalur udara cepat (&le; 7 hari) atau kargo volume besar via kapal laut hemat biaya—tinggal pilih target waktu, sistem merekomendasikan modanya otomatis.</p>
      </div>

      <div class="feature-card glass-surface">
        <div class="feature-tag">FITUR 04 · VISIBILITAS</div>
        <h4>Peta 3D Real-Time, ETA &amp; Cuaca Open-Meteo</h4>
        <p>Pantau pergerakan truk darat, kapal laut, dan pesawat di bola bumi 3D beserta prakiraan cuaca pelabuhan/bandara serta kalkulator keterlambatan ETA otomatis.</p>
      </div>

      <div class="feature-card glass-surface">
        <div class="feature-tag">FITUR 05 · DOKUMEN</div>
        <h4>Surat Rilis Digital (e-B/L &amp; Air Waybill PDF)</h4>
        <p>Tidak perlu urus dokumen berbelit: terbitkan dan cetak Telex Release e-B/L, Air Waybill digital, atau catat nomor resi kurir dokumen fisik dalam satu portal.</p>
      </div>

      <div class="feature-card glass-surface">
        <div class="feature-tag">KEAMANAN 06</div>
        <h4>Chat Langsung &amp; Jejak Audit Permanen</h4>
        <p>Seluruh negosiasi antara Buyer, Shipper, dan Operator tersimpan rapi dalam sistem, lengkap dengan log audit permanen atas setiap mutasi dana dan status perjalanan.</p>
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

    <!-- AJAKAN AKSI AKHIR -->
    <div class="home-cta-banner glass-surface">
      <div>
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
        REST API v1 · ISO 6346 · Peta 3D Multimoda · Rekening Jaminan · Open-Meteo
      </div>
    </div>
  </footer>
</div>
