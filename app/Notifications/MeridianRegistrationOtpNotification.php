<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class MeridianRegistrationOtpNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly string $otpCode,
        public readonly string $recipientName,
        public readonly string $customerType,
        public readonly int $expireMinutes = 10
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $roleLabel = $this->customerType === 'buyer' ? 'Pembeli (Buyer)' : 'Pengirim (Shipper)';

        return (new MailMessage)
            ->subject("[MERIDIAN] Kode Verifikasi Akun: {$this->otpCode}")
            ->greeting('Halo ' . ($this->recipientName ?: 'Calon Mitra Meridian') . ',')
            ->line("Anda mengajukan pendaftaran akun Meridian sebagai **{$roleLabel}**.")
            ->line("Masukkan kode OTP 6 digit berikut pada halaman verifikasi pendaftaran:")
            ->line("**{$this->otpCode}**")
            ->line("Kode ini berlaku selama {$this->expireMinutes} menit. Jangan pernah membagikan kode OTP ini kepada siapa pun termasuk pihak yang mengaku staf Meridian.")
            ->salutation('Hormat kami, Tim Keamanan Meridian');
    }
}
