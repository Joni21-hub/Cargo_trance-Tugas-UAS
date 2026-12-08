# Meridian (CargoTrace) — System Architecture

## 1. Layered Request Lifecycle

```mermaid
flowchart LR
    U["Browser SPA / Postman / Mobile"] --> R["Routes + Middleware<br/>(auth:sanctum, role:admin,operator)"]
    R --> V["FormRequest & Domain Guards<br/>(Iso6346Rule, Ownership, Chronology)"]
    V --> C["Thin Controllers<br/>(Api/*Controller, ReleaseDocumentController)"]
    C --> S1["ShipmentLifecycleService"]
    C --> S2["TrackingEventService"]
    C --> S3["EtaCalculationService"]
    C --> S4["ExceptionManagementService"]
    C --> S5["EscrowService + BankTransferLedger"]
    C --> S6["NotificationService + Mail"]
    C --> S7["WeatherService"]
    C --> S8["GeocodingService"]
    C --> S9["WhatsAppGatewayService"]
    S1 & S2 & S3 & S4 & S5 & S6 --> DB[("Eloquent ORM<br/>MySQL 8.0 / SQLite")]
    S7 -->|"HTTP 5s Timeout + 10m Cache"| OMW["Open-Meteo Weather API"]
    S8 -->|"HTTP 5s Timeout + 24h Cache"| OMG["Open-Meteo / Nominatim Geocoding & IP API"]
    S9 -->|"Local HTTP 127.0.0.1:3001"| WAG["Node.js 20 Baileys Worker (systemd)"]
```

---

## 2. Architectural Boundaries & Design Principles

1. **Transport & Security Boundary (`routes/api.php`, `bootstrap/app.php`, `RoleMiddleware`)**:
   - Supports **dual authentication** via `auth:sanctum`: stateful encrypted session cookies for the web SPA and stateless `Authorization: Bearer <token>` personal access tokens for Postman/external integrations.
   - Enforces server-side RBAC (`admin`, `operator`, `customer` split into `shipper`/`buyer`) and strict row-level ownership checks (`403 Forbidden` on cross-customer access).
   - Centralized API exception handler in `bootstrap/app.php` guarantees consistent JSON `{ success: false, message: ... }` responses across `401`, `403`, `404`, `422`, and `500` without ever leaking internal PHP stack traces.
2. **Validation Boundary (`app/Http/Requests`, `app/Rules/Iso6346Rule.php`)**:
   - Validates ISO 6346 container check digits (`4 letters + 6 digits + modulo-11 check digit`), unique `MRD-BYR-XXXX` / `MRD-SHP-XXXX` member codes, coordinate bounds, and date ordering before controller execution.
3. **Domain Service Layer (`app/Services`)**:
   - `ShipmentLifecycleService`: Deterministic finite-state machine guarding status transitions and locking `DELIVERED` / `CANCELLED` as terminal states.
   - `TrackingEventService`: Enforces chronological `event_time` ordering, syncs `current_location_id` & status inside `DB::transaction()`, and writes `audit_logs`.
   - `EtaCalculationService`: Computes `calculated_eta`, `delay_hours`, `is_delayed` (against `config('cargotrace.delay_threshold_hours')`), and `delay_severity`.
   - `ExceptionManagementService`: Manages `OPEN → INVESTIGATING → RESOLVED` lifecycle, freezes/unfreezes Escrow on severe holds (`CUSTOMS_HOLD`, `DAMAGED`, `MISROUTED`), and triggers recalculation.
   - `EscrowService` & Bank Transfer Ledger: Atomic wallet/escrow ledger transactions, Domestic (IDR Virtual Account + 3-digit unique suffix) & International (USD Escrow Account + SWIFT/BIC) deposit simulation (`TRF-...`), and automatic unlocking of Port Release Documents upon deposit.
   - `WhatsAppGatewayService`: Proxies OTP delivery and QR device pairing between the Admin console and the local `Node.js 20` (`@whiskeysockets/baileys`) daemon (`meridian-wa-gateway.service`).
   - `WeatherService` & `GeocodingService`: Resilient external HTTP integrations (Open-Meteo + Nominatim reverse geocoding & IP region lookup) with 5-second timeouts, caching, and deterministic offline fallbacks.
4. **Presentation Layer (`resources/views`, `public/assets/css/liquid-glass.css`, `public/assets/js`)**:
   - Refractive **Liquid Glass** UI with **Dual Theme** (*Dark Starfield Night* & *Light Drifting-Cloud Day*), responsive across Desktop, Tablet, and Mobile (`390×844`), including a J&T/JNE-style **Operator Counter Desk (`Loket Input`)** and 4-corner spatial globe workspace.
   - **MapLibre GL JS v5** 3D globe with Catmull-Rom spline corridors, 7-stage transit itineraries, auto-rotating multimodal vehicle beacons, and compact tile provider attribution.
   - **Chart.js v4** executive analytics and standalone printable A4 **Port Delivery Order (`port-release.blade.php`)**.

---

## 3. Known Limitations & Future Evolution

- **Simulated Clearing Rails:** Escrow deposits, Domestic/International Bank Transfer confirmations (`TRF-...`), and bank payouts (`BI-FAST / RTGS / SWIFT`) run as deterministic database transactions rather than live central-bank APIs.
- **Real-Time Transport:** Live updates currently use asynchronous Fetch refreshes; high-frequency fleet telemetry can be upgraded to WebSockets (`Laravel Reverb`).
- **3D Mapping Stack Justification:** Selected **MapLibre GL JS v5** over 2D Leaflet.js to render WebGL 3D globe projections for long-haul trans-Pacific and Asia–Europe routes while preserving OpenStreetMap raster tiles and explicit `AttributionControl` compliance.
- **PDF Engine:** Official A4 Port Release Documents use print-exact CSS (`@page { size: A4 }`) and downloadable standalone HTML certificates for zero-dependency portability; server-side headless Chromium/`dompdf` binary streaming can be added if binary `.pdf` attachments are required in emails.
