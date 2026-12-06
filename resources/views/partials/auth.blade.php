<div id="page-auth" class="hidden">
  <!-- LATAR FOTOGRAFI SINEMATIK BERGERAK SENYAP (SLIDE 1 TRUCK HIGHWAY) -->
  <div class="arena-auth-photo-bg" aria-hidden="true">
    <div class="arena-slide-bg is-glide" style="background-image:url('/assets/images/arena/slide-1-hero-truck.jpg');"></div>
    <div class="arena-auth-photo-veil"></div>
  </div>

  <div class="auth-shell auth-glass-shell glass-surface">
    <!-- KIRI: FORM MASUK & DAFTAR AKUN (ARENA STEEL-BLUE GLASS INTERFACE) -->
    <div class="auth-left">
      <div class="auth-top-row">
        @include('partials.brand-logo')
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-glass btn-sm" onclick="MeridianApp.openHelpModal()">Bantuan Admin</button>
          <button type="button" class="btn btn-glass btn-sm" onclick="MeridianApp.navigate('home', '/')">&larr; Beranda</button>
        </div>
      </div>

      <h1 class="auth-heading" id="auth-page-title">Masuk ke Meridian</h1>
      <p class="auth-sub" id="auth-page-sub">Masukkan email dan kata sandi akun Anda untuk membuka ruang kerja sesuai peran.</p>

      <div id="auth-main-tabs" class="seg-tabs auth-tabs">
        <button type="button" id="tab-auth-login" class="seg-tab auth-tab active" onclick="MeridianApp.switchAuthTab('login')">Masuk</button>
        <button type="button" id="tab-auth-register" class="seg-tab auth-tab" onclick="MeridianApp.switchAuthTab('register')">Daftar Akun Baru</button>
      </div>

      <div id="auth-error-box" class="alert-box alert-danger auth-alert hidden"></div>
      <div id="auth-success-box" class="alert-box alert-ok auth-success hidden"></div>

      <!-- FORM LOGIN -->
      <form id="form-login" onsubmit="MeridianApp.handleLoginSubmit(event)">
        <div class="field">
          <label for="login-email">Alamat Email</label>
          <input type="email" id="login-email" class="input" required placeholder="nama@email.com">
        </div>

        <div class="field">
          <div class="field-label-row">
            <label for="login-password">Kata Sandi</label>
            <button type="button" id="btn-link-forgot-password" class="auth-inline-link" onclick="MeridianApp.switchAuthTab('forgot')">
              Lupa kata sandi?
            </button>
          </div>
          <div class="password-input-wrap">
            <input type="password" id="login-password" class="input input-with-toggle" required placeholder="Masukkan kata sandi">
            @include('partials.password-toggle', ['target' => 'login-password', 'title' => 'Lihat Kata Sandi'])
          </div>
        </div>

        <button type="submit" id="btn-login-submit" class="btn btn-accent btn-lg" style="width:100%;margin-top:8px;">
          Masuk ke Ruang Kerja
        </button>
      </form>

      <!-- FORM REGISTRASI PELANGGAN (PILIH PERAN PENGIRIM ATAU PEMBELI + IDENTITAS) -->
      <form id="form-register" class="hidden" onsubmit="MeridianApp.handleRegisterSubmit(event)">
        <div class="field" id="reg-role-field">
          <label class="field-label-strong">Daftar Sebagai <span class="req">*</span></label>
          <input type="hidden" id="reg-customer-type" value="">
          <div class="role-choice-grid" role="radiogroup" aria-label="Pilih Peran Pendaftaran">
            <button
              type="button"
              id="role-card-shipper"
              class="role-choice-card"
              role="radio"
              aria-checked="false"
              onclick="MeridianApp.selectRegisterRole('shipper')"
            >
              <div class="role-choice-top">
                <span class="role-choice-icon role-icon-shipper" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/>
                    <path d="m3.3 7 8.7 5 8.7-5"/>
                    <path d="M12 22V12"/>
                  </svg>
                </span>
                <span class="role-choice-check" id="role-check-shipper">Pilih</span>
              </div>
              <div class="role-choice-title">Pengirim (Shipper)</div>
              <div class="role-choice-tag">Eksportir · Supplier · Produsen</div>
            </button>

            <button
              type="button"
              id="role-card-buyer"
              class="role-choice-card"
              role="radio"
              aria-checked="false"
              onclick="MeridianApp.selectRegisterRole('buyer')"
            >
              <div class="role-choice-top">
                <span class="role-choice-icon role-icon-buyer" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/>
                    <path d="M2 12h20"/>
                  </svg>
                </span>
                <span class="role-choice-check" id="role-check-buyer">Pilih</span>
              </div>
              <div class="role-choice-title">Pembeli (Buyer)</div>
              <div class="role-choice-tag">Importir · Distributor · Mitra Global</div>
            </button>
          </div>
          <div id="reg-role-hint" class="role-choice-hint hidden"></div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label for="reg-name">Nama Lengkap <span class="req">*</span></label>
            <input type="text" id="reg-name" class="input" required placeholder="Nama penanggung jawab">
          </div>
          <div class="field">
            <label for="reg-company" id="lbl-reg-company">Nama Perusahaan / Koperasi</label>
            <input type="text" id="reg-company" class="input" placeholder="PT / CV / Koperasi / Roastery">
          </div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label for="reg-email">Email Aktif <span class="req">*</span></label>
            <input type="email" id="reg-email" class="input" required placeholder="nama@perusahaan.com">
          </div>
          <div class="field">
            <div class="field-label-row">
              <label for="reg-phone">No. Telepon / WhatsApp <span class="req">*</span></label>
              <span id="reg-phone-mode-hint" class="auth-mode-pill">OTP WA &amp; Gmail</span>
            </div>
            <input type="text" id="reg-phone" class="input" required placeholder="+62 812xxxx / +1 415xxxx" oninput="MeridianApp.syncPhoneVerificationHint()">
          </div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <div class="field-label-row">
              <label for="reg-city">Kota / Daerah</label>
              <button type="button" id="btn-detect-reg-location" class="auth-inline-link auth-loc-btn" onclick="MeridianApp.detectRegistrationLocation({ silent: false })">
                Deteksi Lokasi
              </button>
            </div>
            <input type="text" id="reg-city" class="input" placeholder="Cth: Lhokseumawe / Los Angeles" oninput="this.dataset.autofilled='0'">
          </div>
          <div class="field">
            <label for="reg-country">Negara</label>
            <input type="text" id="reg-country" class="input" placeholder="Cth: Indonesia / Amerika Serikat" data-autofilled="1" oninput="this.dataset.autofilled='0'; MeridianApp.syncPhoneVerificationHint()">
          </div>
        </div>
        <input type="hidden" id="reg-lat" value="">
        <input type="hidden" id="reg-lng" value="">
        <input type="hidden" id="reg-location-source" value="">
        <div id="reg-loc-status" class="auth-loc-status hidden"></div>

        <div class="field">
          <label for="reg-identity" id="lbl-reg-identity">NIB / NPWP (Opsional)</label>
          <input type="text" id="reg-identity" class="input mono" placeholder="NIB / NPWP / Izin Usaha">
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label for="reg-password">Kata Sandi <span class="req">*</span></label>
            <div class="password-input-wrap">
              <input type="password" id="reg-password" class="input input-with-toggle" required minlength="6" placeholder="Minimal 6 karakter">
              @include('partials.password-toggle', ['target' => 'reg-password', 'title' => 'Lihat Kata Sandi'])
            </div>
          </div>

          <div class="field">
            <label for="reg-password-confirmation">Konfirmasi Kata Sandi <span class="req">*</span></label>
            <div class="password-input-wrap">
              <input type="password" id="reg-password-confirmation" class="input input-with-toggle" required minlength="6" placeholder="Ulangi kata sandi">
              @include('partials.password-toggle', ['target' => 'reg-password-confirmation', 'title' => 'Lihat Konfirmasi Kata Sandi'])
            </div>
          </div>
        </div>

        <label class="auth-terms-row" for="reg-terms-accepted">
          <input type="checkbox" id="reg-terms-accepted" required>
          <span>
            Saya menyetujui
            <button type="button" class="auth-inline-link" onclick="MeridianApp.openLegalModal('terms')">Syarat &amp; Ketentuan</button>
            serta
            <button type="button" class="auth-inline-link" onclick="MeridianApp.openLegalModal('privacy')">Kebijakan Privasi</button>
            Meridian.
          </span>
        </label>

        <button type="submit" id="btn-register-submit" class="btn btn-accent btn-lg" style="width:100%;margin-top:6px;">
          Daftar Sekarang
        </button>
      </form>

      <!-- FORM VERIFIKASI OTP PENDAFTARAN (GMAIL + WHATSAPP / GMAIL SAJA UNTUK NO. LUAR NEGERI) -->
      <form id="form-register-otp" class="hidden" onsubmit="MeridianApp.handleVerifyRegisterOtpSubmit(event)">
        <div id="otp-mode-banner" class="auth-otp-banner"></div>

        <div id="otp-inputs-grid" class="auth-otp-grid">
          <div class="field">
            <label for="otp-email-code">Kode OTP Gmail <span class="req">*</span></label>
            <input type="text" id="otp-email-code" class="input mono auth-otp-input" inputmode="numeric" maxlength="6" pattern="\d{6}" required placeholder="6 digit kode email">
            <div id="otp-email-target" class="field-hint"></div>
          </div>

          <div class="field" id="otp-wa-group">
            <label for="otp-wa-code">Kode OTP WhatsApp <span class="req">*</span></label>
            <input type="text" id="otp-wa-code" class="input mono auth-otp-input" inputmode="numeric" maxlength="6" pattern="\d{6}" placeholder="6 digit kode WA">
            <div id="otp-wa-target" class="field-hint"></div>
          </div>
        </div>

        <div id="otp-dev-preview" class="auth-dev-preview hidden"></div>

        <button type="submit" id="btn-verify-otp-submit" class="btn btn-accent btn-lg auth-submit-btn" style="width:100%;margin-top:6px;">
          Verifikasi &amp; Aktifkan Akun
        </button>

        <div class="auth-recovery-footer" style="margin-top:14px;">
          <button type="button" class="auth-inline-link" onclick="MeridianApp.cancelRegistrationOtp()">
            &larr; Ubah Data Daftar
          </button>
          <button type="button" id="btn-resend-reg-otp" class="auth-inline-link" onclick="MeridianApp.resendRegistrationOtp()">
            Kirim Ulang OTP
          </button>
        </div>
      </form>

      <!-- FORM LUPA KATA SANDI -->
      <form id="form-forgot-password" class="hidden" onsubmit="MeridianApp.handleForgotPasswordSubmit(event)">
        <div class="field">
          <label for="forgot-email">Alamat Email Terdaftar <span class="req">*</span></label>
          <input type="email" id="forgot-email" class="input" required placeholder="nama@perusahaan.com">
          <div class="field-hint">
            Masukkan email akun Anda untuk menerima tautan dan token pemulihan kata sandi (berlaku 60 menit).
          </div>
        </div>

        <button type="submit" id="btn-forgot-submit" class="btn btn-accent btn-lg auth-submit-btn" style="width:100%;margin-top:6px;">
          Kirim Tautan Pemulihan
        </button>

        <div id="forgot-dev-preview" class="auth-dev-preview hidden"></div>

        <div class="auth-recovery-footer">
          <button type="button" class="auth-inline-link" onclick="MeridianApp.switchAuthTab('login')">
            &larr; Kembali ke Masuk
          </button>
          <button type="button" class="auth-inline-link" onclick="MeridianApp.switchAuthTab('reset')">
            Sudah punya token pemulihan? &rarr;
          </button>
        </div>
      </form>

      <!-- FORM ATUR ULANG KATA SANDI -->
      <form id="form-reset-password" class="hidden" onsubmit="MeridianApp.handleResetPasswordSubmit(event)">
        <div class="field">
          <label for="reset-email">Alamat Email <span class="req">*</span></label>
          <input type="email" id="reset-email" class="input" required placeholder="nama@perusahaan.com">
        </div>

        <div class="field">
          <label for="reset-token">Token Pemulihan <span class="req">*</span></label>
          <input type="text" id="reset-token" class="input mono" required placeholder="Tempel token reset dari email Anda">
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label for="reset-password">Kata Sandi Baru <span class="req">*</span></label>
            <div class="password-input-wrap">
              <input type="password" id="reset-password" class="input input-with-toggle" required minlength="6" placeholder="Minimal 6 karakter">
              @include('partials.password-toggle', ['target' => 'reset-password', 'title' => 'Lihat Kata Sandi Baru'])
            </div>
          </div>

          <div class="field">
            <label for="reset-password-confirmation">Konfirmasi Kata Sandi <span class="req">*</span></label>
            <div class="password-input-wrap">
              <input type="password" id="reset-password-confirmation" class="input input-with-toggle" required minlength="6" placeholder="Ulangi kata sandi baru">
              @include('partials.password-toggle', ['target' => 'reset-password-confirmation', 'title' => 'Lihat Konfirmasi Kata Sandi Baru'])
            </div>
          </div>
        </div>

        <button type="submit" id="btn-reset-submit" class="btn btn-accent btn-lg auth-submit-btn" style="width:100%;margin-top:6px;">
          Simpan Kata Sandi Baru
        </button>

        <div class="auth-recovery-footer">
          <button type="button" class="auth-inline-link" onclick="MeridianApp.switchAuthTab('forgot')">
            &larr; Minta token baru
          </button>
          <button type="button" class="auth-inline-link" onclick="MeridianApp.switchAuthTab('login')">
            Kembali ke Masuk
          </button>
        </div>
      </form>
    </div>

    <!-- KANAN: RINGKASAN MINIMALIS BERLATAR TERMINAL SENJA (SLIDE 6 ARENA) -->
    <div class="auth-right arena-auth-right-photo">
      <div class="arena-slide-bg is-zoom" style="background-image:url('/assets/images/arena/slide-6-terminal-dusk.jpg');"></div>
      <div class="arena-auth-right-veil"></div>

      <div class="arena-auth-right-content">
        <div class="arena-auth-top-strip">
          <div class="hero-eyebrow" style="margin-bottom:0;">
            <span class="hero-eyebrow-dot"></span>
            <span>TRANSPORT &amp; ESCROW 2%</span>
          </div>
          <span class="tag-mono tag-mode-sea">5 Pulau</span>
        </div>

        <div class="arena-auth-right-mid">
          <h2 class="auth-right-title">
            Kargo Anda,<br><span class="arena-blue-lead">tanggung jawab kami.</span>
          </h2>

          <div class="arena-auth-mini-list">
            <div class="arena-auth-mini-row">
              <span>01</span>
              <p><strong>Rekening Jaminan 2%</strong> &middot; Shipper terima bersih 98%.</p>
            </div>
            <div class="arena-auth-mini-row">
              <span>02</span>
              <p><strong>Cek Fisik &amp; Segel ISO 6346</strong> &middot; Di 5 pulau utama.</p>
            </div>
            <div class="arena-auth-mini-row">
              <span>03</span>
              <p><strong>Peta 3D &amp; Surat Rilis</strong> &middot; e-B/L &amp; Air Waybill digital.</p>
            </div>
          </div>
        </div>

        <div class="auth-right-footer">
          <span class="tag-mono">ISO 6346</span>
          <span class="tag-mono">Open-Meteo Live</span>
        </div>
      </div>
    </div>
  </div>
</div>
