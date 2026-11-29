<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\Shipment;
use App\Models\User;
use App\Notifications\ShipmentAlertMailNotification;
use Illuminate\Support\Facades\Log;

class NotificationService
{
    /**
     * Create an in-app notification for a specific user, and dispatch transactional email
     * for critical shipment alerts (DELIVERED & EXCEPTION_ALERT).
     */
    public function notify(
        ?int $userId,
        ?int $shipmentId,
        string $type,
        string $title,
        string $message
    ): ?AppNotification {
        if (!$userId) {
            return null;
        }

        $notif = AppNotification::create([
            'user_id' => $userId,
            'shipment_id' => $shipmentId,
            'type' => $type,
            'title' => $title,
            'message' => $message,
            'is_read' => false,
        ]);

        if (in_array($type, ['DELIVERED', 'EXCEPTION_ALERT'], true)) {
            try {
                $recipient = User::find($userId);
                if ($recipient && $recipient->email) {
                    $trackingNumber = $shipmentId ? Shipment::where('id', $shipmentId)->value('tracking_number') : null;
                    $recipient->notify(new ShipmentAlertMailNotification($title, $message, $trackingNumber, $type));
                }
            } catch (\Throwable $e) {
                Log::warning('Transactional email notification skipped: ' . $e->getMessage());
            }
        }

        return $notif;
    }

    /**
     * Notify both shipper (customer) and buyer (consignee) if distinct users.
     */
    public function notifyParties(Shipment $shipment, string $type, string $title, string $message): void
    {
        $ids = array_unique(array_filter([
            $shipment->customer_id,
            $shipment->buyer_id,
        ]));

        foreach ($ids as $uid) {
            $this->notify((int) $uid, $shipment->id, $type, $title, $message);
        }
    }
}
