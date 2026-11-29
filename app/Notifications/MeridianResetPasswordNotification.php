<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class MeridianResetPasswordNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly string $token,
        public readonly string $resetUrl
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $expireMinutes = (int) config('auth.passwords.users.expire', 60);

        return (new MailMessage)
            ->subject('[MERIDIAN] Permintaan Atur Ulang Kata Sandi')
            ->greeting('Halo ' . ($notifiable->name ?: 'Pengguna Meridian') . ',')
            ->line('Kami menerima permintaan untuk mengatur ulang kata sandi akun Meridian Anda (' . $notifiable->email . ').')
            ->action('Atur Ulang Kata Sandi', $this->resetUrl)
            ->line('Jika tombol di atas tidak berfungsi, salin token pemulihan berikut ke halaman Atur Ulang Kata Sandi:')
            ->line($this->token)
            ->line("Tautan dan token ini hanya berlaku selama {$expireMinutes} menit untuk satu kali penggunaan.")
            ->line('Jika Anda tidak mengajukan permintaan ini, abaikan email ini atau hubungi Administrator melalui menu Bantuan Admin.')
            ->salutation('Salam hormat, Tim Keamanan Meridian');
    }
}
