<?php

namespace App\Http\Controllers;

use App\Models\Shipment;
use App\Models\User;
use App\Support\QrisGenerator;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ReleaseDocumentController extends Controller
{
    /**
     * GET /shipments/{id}/release-document
     * Render or download the Official Port Cargo Pickup Letter (Delivery Order & Telex Release B/L / AWB).
     */
    public function show(Request $request, string $id): Response
    {
        $user = $request->user();
        if (!$user) {
            return redirect('/login');
        }

        $shipment = Shipment::with([
            'carrier',
            'customer',
            'buyer',
            'originLocation',
            'destinationLocation',
            'currentLocation',
            'items',
            'escrow',
        ])
            ->where('id', $id)
            ->orWhere('tracking_number', $id)
            ->first();

        if (!$shipment) {
            abort(404, 'Data pengiriman tidak ditemukan.');
        }

        if ($user->role === 'customer') {
            $canonicalMe = User::resolveCanonicalUserId($user->id) ?? $user->id;
            $shipperId = User::resolveCanonicalUserId($shipment->customer_id) ?? (int) $shipment->customer_id;
            $buyerId = User::resolveCanonicalUserId($shipment->buyer_id) ?? (int) $shipment->buyer_id;

            if ((int) $canonicalMe !== (int) $shipperId && (int) $canonicalMe !== (int) $buyerId) {
                abort(403, 'Akses ditolak: Surat pengambilan barang ini hanya dapat diakses oleh Pembeli atau Pengirim resmi.');
            }
        }

        // Operator or Admin opening the document can auto-issue; Customer must meet eligibility (e.g., Escrow paid)
        if (!$shipment->isEligibleForReleaseDocument()) {
            if (in_array($user->role, ['admin', 'operator'], true)) {
                $shipment->ensureReleaseDocumentIssued();
            } else {
                return response()->view('documents.port-release-locked', [
                    'shipment' => $shipment,
                    'user' => $user,
                ], 403);
            }
        } else {
            $shipment->ensureReleaseDocumentIssued();
        }

        $shipment->refresh()->load([
            'carrier',
            'customer',
            'buyer',
            'originLocation',
            'destinationLocation',
            'currentLocation',
            'items',
            'escrow',
        ]);

        $mode = $shipment->transport_mode ?: ($shipment->carrier?->transport_mode ?: 'SEA');
        $isAir = $mode === 'AIR';
        $doNumber = 'DO-MRD-' . ($shipment->release_issued_at?->format('Ymd') ?: date('Ymd')) . '-' . str_pad((string) $shipment->id, 4, '0', STR_PAD_LEFT);

        // Keep QR payload compact (<= 140 bytes) so ISO/IEC 18004 Level-L QR renders crisply
        $verifyPayload = url('/track/' . $shipment->tracking_number)
            . '?doc=' . urlencode((string) $shipment->release_document_number);
        if (strlen($verifyPayload) > 180) {
            $verifyPayload = 'MRD|' . $shipment->tracking_number . '|' . $shipment->release_document_number;
        }
        $qrSvg = QrisGenerator::renderSvg($verifyPayload, 2);

        $securityHash = strtoupper(substr(hash(
            'sha256',
            $shipment->id . '|' . $shipment->tracking_number . '|' . $shipment->release_document_number . '|' . ($shipment->seal_number ?? 'SEAL')
        ), 0, 24));

        $isDownload = $request->boolean('download');
        $autoPrint = $request->boolean('print') && !$isDownload;

        $html = view('documents.port-release', [
            'shipment' => $shipment,
            'user' => $user,
            'isAir' => $isAir,
            'mode' => $mode,
            'doNumber' => $doNumber,
            'qrSvg' => $qrSvg,
            'verifyUrl' => url('/track/' . $shipment->tracking_number),
            'securityHash' => $securityHash,
            'isDownload' => $isDownload,
            'autoPrint' => $autoPrint,
        ])->render();

        if ($isDownload) {
            $safeTrack = preg_replace('/[^A-Za-z0-9\-]/', '_', (string) $shipment->tracking_number);
            $filename = "Surat-Pengambilan-Pelabuhan-{$safeTrack}.html";

            return response($html, 200, [
                'Content-Type' => 'text/html; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="' . $filename . '"',
                'X-Content-Type-Options' => 'nosniff',
            ]);
        }

        return response($html, 200, [
            'Content-Type' => 'text/html; charset=UTF-8',
        ]);
    }
}
