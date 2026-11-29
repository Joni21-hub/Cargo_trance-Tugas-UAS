<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ShipmentAlertMailNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $alertTitle,
        public string $alertBody,
        public ?string $trackingNumber = null,
        public string $alertType = 'INFO'
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = $this->trackingNumber
            ? url('/track/' . urlencode($this->trackingNumber))
            : url('/dashboard');

        return (new MailMessage)
            ->subject('[MERIDIAN CargoTrace] ' . $this->alertTitle)
            ->greeting('Halo ' . ($notifiable->name ?? 'Mitra Meridian') . ',')
            ->line($this->alertBody)
            ->action('Pantau Status Pengiriman', $url)
            ->line('Pesan otomatis ini dikirim oleh sistem kliring ekspor-impor & pelacakan kargo Meridian.');
    }
}
