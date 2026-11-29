<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Mail;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('meridian:mail-test {email : Alamat email tujuan uji coba}', function (string $email) {
    $mailer = config('mail.default');
    $this->info("Mailer aktif : {$mailer}");
    $this->info('Host/Port    : ' . config('mail.mailers.smtp.host') . ':' . config('mail.mailers.smtp.port'));
    $this->info('Pengirim     : ' . (config('mail.from.address') ?: '(kosong)'));

    if ($mailer === 'smtp' && blank(config('mail.mailers.smtp.username'))) {
        $this->error('MAIL_USERNAME / MAIL_PASSWORD belum diisi di .env. Isi lalu jalankan: php artisan config:clear');
        return 1;
    }

    try {
        Mail::raw(
            "Halo,\n\nIni adalah email uji coba dari Meridian Cargo.\nJika Anda menerima email ini, konfigurasi Gmail SMTP untuk fitur Lupa Kata Sandi sudah berfungsi.\n\nSalam,\nTim Meridian",
            fn ($message) => $message->to($email)->subject('[MERIDIAN] Uji Coba Pengiriman Email')
        );
    } catch (\Throwable $e) {
        $this->error('Gagal mengirim email: ' . $e->getMessage());
        $this->line('Periksa: Verifikasi 2 Langkah aktif, App Password benar (16 karakter tanpa spasi), port 587 tidak diblokir.');
        return 1;
    }

    $this->info("Email uji coba berhasil dikirim ke {$email}. Periksa kotak masuk / folder Spam.");
    return 0;
})->purpose('Uji pengiriman email (Gmail SMTP) untuk fitur Lupa Kata Sandi');
