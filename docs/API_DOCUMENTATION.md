# Meridian (CargoTrace) — REST API Documentation

**Live Production Base URL (Oracle Cloud HTTPS):** `https://mymeridian.my.id/api/v1` *(Server IP: `168.110.216.40`)*  
**Local Development Base URL:** `http://127.0.0.1:8000/api/v1` *(also compatible directly at `/api`)*  
**Content-Type & Accept:** `application/json`  
**Authentication (`auth:sanctum`):**
1. **Stateless Bearer Token (Postman / External API):** Pass `Authorization: Bearer <token>` returned by `POST /api/v1/login` or `POST /api/v1/register`.
2. **Stateful SPA Session Cookie:** Automatically handled by browser `credentials: same-origin` + `X-CSRF-TOKEN`.

---

## 1. Unified JSON Response Envelope & HTTP Status Codes

Every endpoint returns a consistent JSON structure without leaking internal stack traces:

```json
{
  "success": true,
  "message": "Shipments retrieved successfully",
  "data": {}
}
```

| HTTP Status | Meaning | Typical Trigger |
| :--- | :--- | :--- |
| `200 OK` | Success | Read, update, confirmation, escrow deposit, or exception resolution |
| `201 Created` | Created | User registration, shipment manifest, tracking event, exception, carrier, or location creation |
| `401 Unauthorized` | Unauthenticated | Missing/invalid session cookie or Sanctum Bearer token |
| `403 Forbidden` | Unauthorized role / owner | Insufficient RBAC role (`role:admin,operator`) or attempting to access another customer's shipment |
| `404 Not Found` | Resource missing | Unknown ID, `tracking_number`, `member_code`, or route |
| `422 Unprocessable Entity` | Validation / domain error | Invalid ISO 6346 check digit, out-of-order `event_time`, or illegal lifecycle jump (`CREATED → DELIVERED`) |
| `500 Internal Server Error` | Sanitized server error | Unexpected failure logged server-side (`{ "success": false, "message": "Internal server error." }`) |

---

## 2. Authentication, Profile & Unique Member ID Lookup

### `POST /api/v1/login` (and `POST /api/login`)
- **Access:** Public
- **Body:** `{ "email": "operator@cargotrace.com", "password": "password" }`
- **Response `200`:** Returns `data.user` (including `member_code` e.g. `MRD-OPR-0002`), `data.token`, and `data.token_type` (`Bearer`).

### `POST /api/v1/register`
- **Access:** Public (strictly locked to `role = customer`, `customer_type = shipper|buyer`)
- **Body:** `{ "name": "PT Nusantara", "email": "corp@nusantara.id", "password": "password123", "password_confirmation": "password123", "customer_type": "shipper" }`
- **Response `201`:** Returns `data.user` + `data.token`.

### `GET /api/v1/users/lookup-member?code=MRD-BYR-0005&type=buyer`
- **Access:** Authenticated (`auth:sanctum`)
- **Purpose:** Privacy-preserving exact Buyer/Shipper verification without exposing global customer lists.
- **Response `200`:** `{ "id": 5, "member_code": "MRD-BYR-0005", "name": "Pacific Roasters USA (Pembeli)", "company_name": "...", "country": "Amerika Serikat", "is_verified": true }`
- **Response `404`:** Member code not found or mismatched role.

---

## 3. Shipments, Lifecycle & Official Port Release Document

### `GET /api/v1/public/track/{tracking_number}`
- **Access:** Public (Sanitized — omits private `customer`, `buyer`, and `escrow` financial details).

### `GET /api/v1/shipments`
- **Access:** Authenticated (`auth:sanctum` — automatically scoped to `customer_id` / `buyer_id` for customers).
- **Query Params:** `search`, `status`, `carrier_id`, `origin_location_id`, `destination_location_id`, `is_delayed` (`true|false`), `date_from`, `date_to`, `sort_by` (`created_at|calculated_eta|weight_kg|status`), `sort_dir` (`asc|desc`), `page`, `per_page`.

### `POST /api/v1/shipments`
- **Access:** `auth:sanctum` + `role:admin,operator` (`401` for guest, `403` for customer).
- **Supports:** `customer_code` (`MRD-SHP-XXXX`) or `customer_id`, `buyer_code` (`MRD-BYR-XXXX`) or `buyer_id`, ISO 6346 `container_number` (`App\Rules\Iso6346Rule`), `seal_number`, `verification_checklist`, `contract_amount_usd`, and automatic geocoding of `pickup_address`.

### `POST /api/v1/shipments/{id}/confirm-shipper` & `POST /api/v1/shipments/{id}/confirm-buyer`
- **Access:** `auth:sanctum` + strict row-level ownership (`customer_id` for shipper, `buyer_id` for buyer). Buyer confirmation transitions status to `DELIVERED` and atomically releases Escrow to Shipper's wallet.

### `GET /shipments/{id}/release-document` *(Web Printable A4 & Download Route)*
- **Access:** Authenticated owner (`buyer`, `shipper`, `operator`, `admin`) once Escrow is secured (`HELD_IN_ESCROW` / `RELEASED`) or explicitly issued.
- **Query Flags:** `?print=1` (auto-triggers A4 PDF print dialog), `?download=1` (downloads standalone `.html` official Port Delivery Order & Telex Release certificate).

---

## 4. Tracking Checkpoints & Exceptions

### `POST /api/v1/shipments/{id}/tracking`
- **Access:** `auth:sanctum` + `role:admin,operator`
- **Business Guards (`422`):**
  1. Rejects checkpoints on terminal shipments (`DELIVERED` or `CANCELLED`).
  2. Rejects `event_time` earlier than the latest recorded checkpoint on that shipment (chronological enforcement).

### `POST /api/v1/shipments/{id}/exceptions` & `PATCH /api/v1/exceptions/{id}`
- **Access:** `auth:sanctum` + `role:admin,operator`
- **Types:** `CUSTOMS_HOLD`, `WEATHER_DELAY`, `PORT_CONGESTION`, `DAMAGED`, `MISROUTED`, `DOCUMENTATION_ISSUE`.
- **Effects:** Recalculates `calculated_eta` & `is_delayed` (`>= 12h`), freezes Escrow if severe, and dispatches in-app + email notifications (`ShipmentAlertMailNotification`). `PATCH /api/v1/exceptions/{id}` transitions `status` across `OPEN → INVESTIGATING → RESOLVED`.

---

## 5. Master Data, Analytics & Dual External APIs

### `GET /api/v1/carriers` & `POST /api/v1/carriers`
- **Access:** `GET` is Public; `POST` requires `auth:sanctum` + `role:admin`.

### `GET /api/v1/locations` & `POST /api/v1/locations`
- **Access:** `GET` is Public; `POST` requires `auth:sanctum` + `role:admin`.

### `GET /api/v1/admin/overview` & `GET /api/v1/audit-logs`
- **Access:** `overview` (`role:admin`), `audit-logs` (`role:admin,operator`) — Returns `total_shipments`, `on_time_rate`, `delay_rate`, `exception_rate`, `by_status`, `by_carrier`, and immutable audit trail records.

### `GET /api/v1/weather?location_id={id}`, `GET /api/v1/geocode?q={city_or_address}`, `GET /api/v1/geocode/reverse?lat={lat}&lon={lon}` & `GET /api/v1/geocode/ip`
- **Access:** Public — Live Open-Meteo Weather, Forward/Reverse Geocoding, and IP Location detection (`Http::timeout(5)` + caching + resilient offline fallbacks).

### `POST /api/v1/register/request-otp` & `/api/v1/admin/whatsapp/*`
- **Access:** `request-otp` (Public), `/admin/whatsapp/status|connect|disconnect|test-send` (`auth:sanctum` + `role:admin`) — Nationality-aware registration OTP dispatch (dual Gmail + WhatsApp OTP for `+62` Indonesian numbers; Gmail-only OTP for international numbers) and Admin WhatsApp Web QR gateway management.

---

## 6. Virtual Wallet, Saved Bank Accounts, Bank Transfer Deposit & Escrow

All endpoints below require `auth:sanctum`:

- `GET /api/v1/wallet` — Returns `balance_usd`, `exchange_rate_idr` (`16200.0`), `supported_banks` (13 Indonesian/global banks), saved `bank_accounts`, `pending_topups`, `withdrawals`, `mutations`, and `escrows`.
- `GET /api/v1/wallet/bank-accounts` & `POST /api/v1/wallet/bank-accounts` — Manage saved withdrawal bank accounts (`bank_code`, `account_number`, `account_holder_name`, `branch_or_swift`, `is_primary`).
- `PATCH /api/v1/wallet/bank-accounts/{id}/primary` & `DELETE /api/v1/wallet/bank-accounts/{id}` — Set primary bank account or remove unused account with ownership enforcement.
- `POST /api/v1/wallet/topup/qris` — Creates a 15-minute Bank Transfer deposit invoice (`amount_usd`, unique 3-digit IDR verification suffix, dedicated Domestic Virtual Account / International USD Escrow Account `TRF-...`, retaining backwards-compatible endpoint URI).
- `GET /api/v1/wallet/topup/qris/{code}`, `POST /api/v1/wallet/topup/qris/{code}/confirm`, `POST /api/v1/wallet/topup/qris/{code}/cancel` — Inspect, atomically verify & credit wallet balance (`payer_channel` e.g. `Transfer Bank Mandiri` / `Transfer Bank Luar Negeri (USD)`), or cancel pending deposit invoice.
- `POST /api/v1/wallet/withdraw` & `GET /api/v1/wallet/withdrawals/{code}` — Process withdrawal to a saved `bank_account_id` with automatic clearing rail selection (**BI-FAST** `< Rp250M`, **RTGS** `>= Rp250M`, **SWIFT** for Citibank/HSBC) and digital receipt lookup.
- `POST /api/v1/shipments/{id}/escrow/deposit` & `POST /api/v1/shipments/{id}/escrow/dispute` — Lock buyer escrow funds (unlocking A4 Port Release Order) or freeze disputed escrow for Admin review.

---

## 7. Complete Shipment CRUD & Delay Explanation Endpoints (Slide 12 Parity)

- `GET /api/v1/shipments/{tracking_number}` — Returns full shipment manifest, `live_weather`, `delay_severity` (`NONE|LOW|MEDIUM|HIGH`), and deterministic `delay_explanation` (`formula`, `expected_arrival`, `calculated_eta`, `delay_hours`, `threshold_hours`, `active_exceptions`, `reason`).
- `PUT/PATCH /api/v1/shipments/{id}` & `DELETE /api/v1/shipments/{id}` — `auth:sanctum` + `role:admin,operator` with lifecycle transition guard (`ShipmentLifecycleService`) and audit logging.
- `GET /api/v1/shipments/{id}/tracking` & `GET /api/v1/shipments/{id}/exceptions` — Chronological tracking checkpoints and exception history scoped by ownership.
