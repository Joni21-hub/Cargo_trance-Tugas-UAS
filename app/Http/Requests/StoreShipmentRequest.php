<?php

namespace App\Http\Requests;

use App\Models\User;
use App\Rules\Iso6346Rule;

class StoreShipmentRequest extends BaseApiRequest
{
    protected function prepareForValidation(): void
    {
        $merge = [];

        if ($this->filled('customer_code') && !$this->filled('customer_id')) {
            $shipper = User::findMemberByCode((string) $this->input('customer_code'), 'shipper');
            if ($shipper) {
                $merge['customer_id'] = $shipper->id;
            }
        }

        if ($this->filled('buyer_code') && !$this->filled('buyer_id')) {
            $buyer = User::findMemberByCode((string) $this->input('buyer_code'), 'buyer');
            if ($buyer) {
                $merge['buyer_id'] = $buyer->id;
            }
        }

        if (!empty($merge)) {
            $this->merge($merge);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'tracking_number' => [
                'nullable',
                'string',
                'max:50',
                'unique:shipments,tracking_number',
                function (string $attribute, mixed $value, \Closure $fail) {
                    if (is_string($value)) {
                        $clean = strtoupper(trim(str_replace([' ', '-'], '', $value)));
                        if (preg_match('/^[A-Z]{4}\d{7}$/', $clean)) {
                            $rule = new Iso6346Rule();
                            $rule->validate($attribute, $clean, $fail);
                        }
                    }
                },
            ],
            'container_number' => ['nullable', 'string', 'max:20', new Iso6346Rule()],
            'customer_code' => [
                'nullable',
                'string',
                'max:120',
                function (string $attribute, mixed $value, \Closure $fail) {
                    if (is_string($value) && trim($value) !== '' && !$this->filled('customer_id')) {
                        if (!User::findMemberByCode($value, 'shipper')) {
                            $fail("ID Pengirim '{$value}' tidak ditemukan di sistem.");
                        }
                    }
                },
            ],
            'buyer_code' => [
                'nullable',
                'string',
                'max:120',
                function (string $attribute, mixed $value, \Closure $fail) {
                    if (is_string($value) && trim($value) !== '' && !$this->filled('buyer_id')) {
                        if (!User::findMemberByCode($value, 'buyer')) {
                            $fail("ID Buyer '{$value}' tidak ditemukan di sistem.");
                        }
                    }
                },
            ],
            'customer_id' => ['required', 'exists:users,id'],
            'buyer_id' => ['nullable', 'exists:users,id'],
            'carrier_id' => ['required', 'exists:carriers,id'],
            'origin_location_id' => ['required', 'exists:locations,id'],
            'destination_location_id' => ['required', 'different:origin_location_id', 'exists:locations,id'],
            'cargo_description' => ['required', 'string', 'max:255'],
            'weight_kg' => ['required', 'numeric', 'min:1'],
            'volume_cbm' => ['nullable', 'numeric', 'min:0.1'],
            'expected_departure' => ['required', 'date'],
            'expected_arrival' => ['required', 'date', 'after:expected_departure'],
            'notes' => ['nullable', 'string'],
            'contract_amount_usd' => ['nullable', 'numeric', 'min:0', 'max:100000000'],
            'transport_mode' => ['nullable', 'in:SEA,AIR,LAND'],
            'pickup_address' => ['nullable', 'string', 'max:255'],
            'pickup_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'pickup_longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'seal_number' => ['nullable', 'string', 'max:60'],
            'verification_checklist' => ['nullable', 'array'],
            'pickup_request_id' => ['nullable', 'exists:pickup_requests,id'],
            'items' => ['nullable', 'array'],
            'items.*.item_name' => ['required_with:items', 'string'],
            'items.*.category' => ['nullable', 'string', 'max:100'],
            'items.*.quantity' => ['nullable', 'integer', 'min:1'],
            'items.*.weight_kg' => ['nullable', 'numeric', 'min:0'],
            'items.*.condition' => ['nullable', 'string', 'max:120'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
