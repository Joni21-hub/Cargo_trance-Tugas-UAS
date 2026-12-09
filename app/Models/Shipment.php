<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Shipment extends Model
{
    use HasFactory;

    protected $fillable = [
        'tracking_number',
        'container_number',
        'customer_id',
        'buyer_id',
        'carrier_id',
        'origin_location_id',
        'destination_location_id',
        'current_location_id',
        'status',
        'transport_mode',
        'pickup_address',
        'pickup_latitude',
        'pickup_longitude',
        'seal_number',
        'verification_checklist',
        'release_document_number',
        'release_document_type',
        'release_courier_tracking',
        'release_issued_at',
        'simulated_days_elapsed',
        'cargo_description',
        'weight_kg',
        'volume_cbm',
        'expected_departure',
        'expected_arrival',
        'calculated_eta',
        'is_delayed',
        'delay_hours',
        'notes',
    ];

    protected $casts = [
        'expected_departure' => 'datetime',
        'expected_arrival' => 'datetime',
        'calculated_eta' => 'datetime',
        'release_issued_at' => 'datetime',
        'is_delayed' => 'boolean',
        'delay_hours' => 'integer',
        'simulated_days_elapsed' => 'integer',
        'weight_kg' => 'float',
        'volume_cbm' => 'float',
        'pickup_latitude' => 'float',
        'pickup_longitude' => 'float',
        'verification_checklist' => 'array',
    ];

    public function customer()
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function buyer()
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    public function items()
    {
        return $this->hasMany(ShipmentItem::class);
    }

    public function carrier()
    {
        return $this->belongsTo(Carrier::class);
    }

    public function originLocation()
    {
        return $this->belongsTo(Location::class, 'origin_location_id');
    }

    public function destinationLocation()
    {
        return $this->belongsTo(Location::class, 'destination_location_id');
    }

    public function currentLocation()
    {
        return $this->belongsTo(Location::class, 'current_location_id');
    }

    public function trackingEvents()
    {
        return $this->hasMany(TrackingEvent::class)->orderBy('event_time', 'asc');
    }

    public function exceptions()
    {
        return $this->hasMany(ShipmentException::class)->orderBy('created_at', 'desc');
    }

    protected $appends = [
        'delay_severity',
        'travel_progress_pct',
        'delay_explanation',
    ];

    public function getTravelProgressPctAttribute(): int
    {
        if ($this->status === 'DELIVERED') {
            return 100;
        }
        if (in_array($this->status, ['CREATED', 'BOOKED'], true)) {
            return 8;
        }
        if ($this->status === 'CONFIRMED') {
            return 18;
        }
        if ($this->status === 'PICKED_UP') {
            return 30;
        }

        $hasActiveBlocking = $this->relationLoaded('exceptions')
            ? $this->exceptions->whereIn('status', ['OPEN', 'INVESTIGATING', 'UNDER_INVESTIGATION'])->isNotEmpty()
            : $this->activeExceptions()->exists();

        if (!$hasActiveBlocking && $this->destination_location_id && (int) $this->current_location_id === (int) $this->destination_location_id) {
            return 100;
        }

        $dep = $this->expected_departure;
        $arr = $this->expected_arrival;
        if ($dep && $arr && $arr->gt($dep)) {
            $totalHours = max(1, $dep->diffInHours($arr));
            $elapsedHours = max(0, $dep->diffInHours(now(), false));
            $pct = (int) round(($elapsedHours / $totalHours) * 100);
            if ($pct >= 100 && !$hasActiveBlocking) {
                return 100;
            }
            return max(25, min(95, $pct));
        }

        return 50;
    }

    public function getDelaySeverityAttribute(): string
    {
        $hours = (int) ($this->delay_hours ?? 0);
        if ($hours <= 0) {
            return 'NONE';
        }
        if ($hours <= 6) {
            return 'LOW';
        }
        if ($hours <= 24) {
            return 'MEDIUM';
        }
        return 'HIGH';
    }

    /**
     * Deterministic explanation and numerical inputs used to evaluate ETA delay (Slide 08).
     */
    public function getDelayExplanationAttribute(): array
    {
        $thresholdHours = (int) config('cargotrace.delay_threshold_hours', 12);
        $delayHours = max(0, (int) ($this->delay_hours ?? 0));
        $severity = $this->delay_severity;
        $isDelayed = (bool) $this->is_delayed;

        $exceptions = $this->relationLoaded('exceptions')
            ? $this->exceptions->whereIn('status', ['OPEN', 'INVESTIGATING', 'UNDER_INVESTIGATION'])->values()
            : $this->activeExceptions()->get();

        $breakdown = $exceptions->map(fn ($ex) => [
            'exception_type' => $ex->exception_type,
            'severity' => $ex->severity,
            'impact_hours' => (int) ($ex->impact_hours ?? 0),
            'status' => $ex->status,
        ])->values()->all();

        $activeImpactSum = (int) $exceptions->sum('impact_hours');

        if ($delayHours <= 0) {
            $reason = "Tepat waktu: belum ada akumulasi keterlambatan terhadap jadwal tiba rencana (ambang batas kelompok {$thresholdHours} jam).";
        } elseif (!$isDelayed) {
            $reason = "Deviasi ETA +{$delayHours} jam masih di bawah ambang batas keterlambatan {$thresholdHours} jam (tingkat {$severity}).";
        } else {
            $reason = "Terlambat +{$delayHours} jam (>= ambang batas {$thresholdHours} jam; tingkat keparahan {$severity}) akibat akumulasi dampak kendala aktif +{$activeImpactSum} jam.";
        }

        return [
            'formula' => 'calculated_eta = expected_arrival + sum(active_exceptions.impact_hours)',
            'expected_arrival' => $this->expected_arrival?->toIso8601String(),
            'calculated_eta' => ($this->calculated_eta ?: $this->expected_arrival)?->toIso8601String(),
            'delay_hours' => $delayHours,
            'threshold_hours' => $thresholdHours,
            'is_delayed' => $isDelayed,
            'severity' => $severity,
            'active_exception_impact_hours' => $activeImpactSum,
            'active_exceptions' => $breakdown,
            'reason' => $reason,
        ];
    }

    public function escrow()
    {
        return $this->hasOne(EscrowTransaction::class);
    }

    public function activeExceptions()
    {
        return $this->hasMany(ShipmentException::class)->whereIn('status', ['OPEN', 'INVESTIGATING', 'UNDER_INVESTIGATION']);
    }

    /**
     * Determine if this shipment is eligible to generate/download the Official Port Release Document.
     */
    public function isEligibleForReleaseDocument(): bool
    {
        if ($this->status === 'CANCELLED') {
            return false;
        }

        if (!empty($this->release_document_number)) {
            return true;
        }

        $escrow = $this->relationLoaded('escrow') ? $this->escrow : $this->escrow()->first();
        if ($escrow && (float) $escrow->amount_usd > 0) {
            return in_array($escrow->status, ['HELD_IN_ESCROW', 'RELEASED'], true);
        }

        return in_array($this->status, ['CONFIRMED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'], true);
    }

    /**
     * Automatically stamp an official Release Document number & issue timestamp if eligible and not yet issued.
     */
    public function ensureReleaseDocumentIssued(): self
    {
        if (empty($this->release_document_number)) {
            $mode = $this->transport_mode ?: ($this->carrier?->transport_mode ?: 'SEA');
            $type = $mode === 'AIR' ? 'AIR_WAYBILL' : 'TELEX_RELEASE';
            $prefix = $type === 'AIR_WAYBILL' ? 'AWB' : 'EBL';
            $datePart = $this->created_at ? $this->created_at->format('Ymd') : date('Ymd');
            $hashPart = strtoupper(substr(md5($this->id . '|' . $this->tracking_number), 0, 5));

            $this->update([
                'release_document_number' => "{$prefix}-{$datePart}-{$hashPart}",
                'release_document_type' => $this->release_document_type ?: $type,
                'release_issued_at' => $this->release_issued_at ?: now(),
            ]);
        }

        return $this;
    }
}
