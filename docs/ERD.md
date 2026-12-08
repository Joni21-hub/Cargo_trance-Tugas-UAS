# Meridian (CargoTrace) — Entity Relationship Diagram & Data Dictionary

## 1. Entity Relationship Diagram (Mermaid — 20 Tables)

```mermaid
erDiagram
    USERS ||--o{ SHIPMENTS : "ships (customer_id)"
    USERS ||--o{ SHIPMENTS : "receives (buyer_id)"
    USERS }o--|| LOCATIONS : "assigned island branch (location_id)"
    USERS ||--o{ PERSONAL_ACCESS_TOKENS : "authenticates API"
    USERS ||--o{ EXPORT_PRODUCTS : "lists commodities (shipper_id)"
    USERS ||--o{ PICKUP_REQUESTS : "calls operator (shipper_id / buyer_id / assigned_operator_id)"
    USERS ||--o{ CHAT_MESSAGES : "sends & receives"
    USERS ||--o{ SUPPORT_TICKETS : "submits / replies"
    USERS ||--o{ TRACKING_EVENTS : "records (created_by)"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ USER_BANK_ACCOUNTS : "registers payout accounts"
    USERS ||--o{ WALLET_TOPUPS : "creates bank transfer deposit invoices"
    USERS ||--o{ WALLET_WITHDRAWALS : "withdraws funds"
    USERS ||--o{ WALLET_MUTATIONS : "ledger entries"
    USERS ||--o{ AUDIT_LOGS : "performs"
    REGISTRATION_OTPS ||--o| USERS : "verifies pending onboarding"

    CARRIERS ||--o{ SHIPMENTS : "transports (SEA / AIR / LAND)"
    LOCATIONS ||--o{ SHIPMENTS : "origin / destination / current"
    LOCATIONS ||--o{ EXPORT_PRODUCTS : "origin hub"
    LOCATIONS ||--o{ PICKUP_REQUESTS : "branch & destination"
    LOCATIONS ||--o{ TRACKING_EVENTS : "occurs at"

    SHIPMENTS ||--o{ SHIPMENT_ITEMS : "contains"
    SHIPMENTS ||--o{ TRACKING_EVENTS : "logs chronological history"
    SHIPMENTS ||--o{ SHIPMENT_EXCEPTIONS : "experiences disruptions"
    SHIPMENTS ||--o| ESCROW_TRANSACTIONS : "secured by"
    SHIPMENTS ||--o| PICKUP_REQUESTS : "converted from"
    SHIPMENTS ||--o{ CHAT_MESSAGES : "context"
    SHIPMENTS ||--o{ NOTIFICATIONS : "triggers"
    SHIPMENTS ||--o{ WALLET_MUTATIONS : "settles"
    TRACKING_EVENTS ||--o{ SHIPMENT_EXCEPTIONS : "contextualizes"
    EXPORT_PRODUCTS ||--o{ CHAT_MESSAGES : "negotiated via"
    USER_BANK_ACCOUNTS ||--o{ WALLET_WITHDRAWALS : "receives payout"
```

---

## 2. Schema Design & Cardinality Rationale (Slide 11)

1. **`Shipment` → `TrackingEvent` (`1:N` / `hasMany`)**: Voyage checkpoints are immutable append-only historical facts. Each checkpoint stores its own `event_time`, `location_id`, and `latitude`/`longitude` snapshot, validated chronologically so past history is never overwritten.
2. **`Shipment` → `ShipmentException` (`1:N` / `hasMany`)**: A single voyage may encounter multiple sequential or concurrent disruptions (`CUSTOMS_HOLD`, `WEATHER_DELAY`, `PORT_CONGESTION`). Storing them `1:N` lets `EtaCalculationService` sum `impact_hours` across all active (`OPEN` / `INVESTIGATING`) exceptions and restore the ETA once resolved.
3. **`Shipment` → `ShipmentItem` (`1:N` / `hasMany`)**: Allows one container/manifest to itemize multiple verified cargo lots, packaging counts (*Koli*), weights, and physical inspection conditions.
4. **`Shipment` → `EscrowTransaction` (`1:1` / `hasOne` with `UNIQUE(shipment_id)`)**: Enforces a single authoritative commercial escrow contract per shipment so buyer funds cannot be double-charged or released twice.
5. **`PickupRequest` → `Shipment` (`1:1` nullable FK)**: Separates the Shipper's inspection request from the Operator's verified manifest—preventing self-reported cargo fraud.
6. **`User` → `UserBankAccount` (`1:N`) & `WalletTopup` / `WalletWithdrawal` / `WalletMutation` (`1:N`)**: Separates payment instruments and invoice lifecycles (`QRIS` expiry, `BI-FAST/RTGS/SWIFT` clearing receipts) from the immutable double-checked `wallet_mutations` balance ledger.

---

## 3. Complete Data Dictionary

| # | Table | Purpose | Primary / Foreign Keys & Key Indexes |
| :--- | :--- | :--- | :--- |
| 1 | `users` | RBAC accounts (`admin`, `operator`, `customer`, `surveyor`), `customer_type` (`shipper`, `buyer`), unique `member_code` (`MRD-BYR-XXXX`), verified identity & wallet balance | `id` PK, `email` UNIQUE, `location_id` FK → `locations.id` |
| 2 | `personal_access_tokens` | Laravel Sanctum API bearer tokens | `id` PK, `tokenable_type` + `tokenable_id` INDEX, `token` UNIQUE |
| 3 | `carriers` | Ocean lines, cargo airlines & internal branch truck fleet | `id` PK, `code` UNIQUE, `transport_mode` (`SEA\|AIR\|LAND`), `is_active` |
| 4 | `locations` | 17+ UN/LOCODE seaports & cargo airports across 5 Indonesian islands & global hubs | `id` PK, `code` UNIQUE, `type` (`PORT\|AIRPORT\|HUB\|WAREHOUSE`), `island`, `latitude`, `longitude` |
| 5 | `shipments` | Official verified cargo manifests, ISO 6346 container, seal, release document (`D/O & e-B/L`), deterministic ETA & delay flags | `id` PK, `tracking_number` UNIQUE, `customer_id` FK, `buyer_id` FK, `carrier_id` FK, `origin_location_id` FK, `destination_location_id` FK, `current_location_id` FK, `status` INDEX, `is_delayed` INDEX |
| 6 | `shipment_items` | Verified physical cargo line items | `id` PK, `shipment_id` FK CASCADE |
| 7 | `tracking_events` | Chronological voyage milestones & coordinate history | `id` PK, `shipment_id` FK CASCADE, `location_id` FK, `created_by` FK → `users.id`, `event_time` INDEX |
| 8 | `shipment_exceptions` | Operational disruptions (`CUSTOMS_HOLD`, `WEATHER_DELAY`, etc.) & resolution workflow | `id` PK, `shipment_id` FK CASCADE, `tracking_event_id` FK NULLABLE, `status` (`OPEN\|INVESTIGATING\|RESOLVED`) INDEX |
| 9 | `escrow_transactions` | Buyer–Shipper *Rekening Jaminan* contract state | `id` PK, `shipment_id` UNIQUE FK, `shipper_id` FK, `buyer_id` FK, `status` INDEX |
| 10 | `wallet_mutations` | Immutable virtual wallet transaction history | `id` PK, `user_id` FK, `shipment_id` FK NULLABLE, `reference_code` UNIQUE |
| 11 | `user_bank_accounts` | Saved beneficiary bank accounts for payouts | `id` PK, `user_id` FK CASCADE, `bank_code`, `account_number`, `is_primary` |
| 12 | `wallet_topups` | Domestic (IDR VA) & International (USD) Bank Transfer deposit invoices & verification codes | `id` PK, `user_id` FK CASCADE, `invoice_code` UNIQUE, `status` INDEX |
| 13 | `wallet_withdrawals` | Bank payout clearing records (`BI-FAST / RTGS / SWIFT`) | `id` PK, `user_id` FK CASCADE, `bank_account_id` FK NULLABLE, `withdrawal_code` UNIQUE |
| 14 | `notifications` | In-app user alert center (mirrored to email for critical alerts) | `id` PK, `user_id` FK CASCADE, `shipment_id` FK NULLABLE, `is_read` INDEX |
| 15 | `audit_logs` | Immutable security & operational audit trail (`old_values` / `new_values` JSON + IP) | `id` PK, `user_id` FK NULLABLE, `model_type`, `model_id` |
| 16 | `export_products` | Non-marketplace B2B commodity directory (zero price columns) | `id` PK, `shipper_id` FK CASCADE, `origin_location_id` FK, `island` INDEX |
| 17 | `pickup_requests` | Shipper calls dispatching Branch Operator trucks for physical cargo inspection | `id` PK, `request_code` UNIQUE, `shipper_id` FK, `buyer_id` FK, `branch_location_id` FK, `destination_location_id` FK, `assigned_operator_id` FK, `shipment_id` FK, `status` INDEX |
| 18 | `chat_messages` | Direct negotiation & operational messaging (`Buyer ↔ Shipper ↔ Operator`) | `id` PK, `sender_id` FK, `recipient_id` FK, `shipment_id` FK NULLABLE, `export_product_id` FK NULLABLE |
| 19 | `support_tickets` | Public & authenticated **Bantuan Admin** ticketing system | `id` PK, `ticket_code` UNIQUE, `user_id` FK NULLABLE, `replied_by` FK NULLABLE, `status` INDEX |
| 20 | `registration_otps` | Pending registration sessions enforcing dual Gmail + WhatsApp OTP (`+62`) or Gmail-only OTP (foreign) | `id` PK, `email` INDEX, `phone_number` INDEX, `expires_at` INDEX |
