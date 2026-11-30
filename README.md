# Meridian — CargoTrace Global Third-Party Export, Import & Escrow Platform

> **Web Programming 2 — Final Project (UAS)** · Live on **Oracle Cloud Infrastructure (OCI): <https://mymeridian.my.id>** (`168.110.216.40`) · Multimodal cross-border export & import clearing house (**5 Major Indonesian Islands ↔ Global, USA, Europe & Asia Hubs**), configurable delay threshold (**12 hours**), primary disruption scenario **`CUSTOMS_HOLD`**, and executive KPIs (**On-Time Rate**, **Delay Rate**, and **Exception Rate**).

Meridian (**CargoTrace**) is a **Laravel 12** enterprise logistics and escrow platform acting as a **neutral third-party export & import clearing house** across all commodity sectors (manufacturing, machinery, furniture, agriculture, coffee, spices, electronics, and industrial raw materials). It combines anti-fraud physical branch inspection, privacy-preserving **Unique Buyer/Shipper IDs (`MRD-BYR-XXXX` / `MRD-SHP-XXXX`)**, multimodal 3D globe tracking with 7-stage transit corridors, official printable A4 Port Delivery Orders (*Surat Pengambilan Barang Pelabuhan*), and buyer–shipper escrow (*Rekening Jaminan*) across four strict RBAC workspaces (**Administrator `/admin`**, **Branch Operator `/operator`**, **Shipper `/shipper`**, and **Buyer `/buyer`**).

---

## 1. Problem Statement

Cross-border exporters, importers, and international buyers face four critical operational risks:

- **Self-reported manifest fraud:** Unverified seller manifests lead to weight, commodity, or container seal discrepancies.
- **Customer list & privacy exposure:** Listing global buyers in public dropdowns leaks commercial relationships and fails to scale.
- **Multimodal visibility & delay opacity:** Shippers and buyers struggle to track inland branch trucks, ocean transshipment hubs, air cargo legs, and deterministic customs/weather delays in one place.
- **Cross-border payment & port release friction:** Buyers risk losing funds if paying upfront before delivery, while port terminals require formal verified Delivery Orders (*D/O & Telex Release e-B/L*) before releasing containers.

---

## 2. Core Solution & Key Features

| Module | Capabilities |
|---|---|
| **Anti-Fraud Branch Inspection** | Shippers cannot self-create official manifests. Clicking **Buat Pengiriman** creates a `pickup_request` summoning a regional **Branch Operator** (`MRDTRK` land fleet) to physically inspect, weigh, and seal the cargo (5-point checklist + seal number) before registering the official manifest. |
| **Unique Buyer & Shipper IDs** | Privacy-preserving member codes (`MRD-BYR-0005`, `MRD-SHP-0010`, `MRD-OPR-0002`) with exact server-side lookup (`GET /api/v1/users/lookup-member`)—replacing unscalable global customer dropdowns. |
| **Shipment Lifecycle Engine** | Strict backend state machine (`CREATED → BOOKED/CONFIRMED → PICKED_UP → IN_TRANSIT → DELIVERED`) in `ShipmentLifecycleService`. Illegal jumps are rejected (`422`) and `DELIVERED` / `CANCELLED` are terminal. |
| **Chronological Tracking Timeline** | Append-only checkpoints (`tracking_events`) enforcing chronological `event_time` ordering, terminal-state guards, coordinate history, automatic status/location sync, and immutable `audit_logs`. |
| **Deterministic ETA & Delay Engine** | `calculated_eta = expected_arrival + Σ(unresolved exception impact_hours)`. Automatically flags `is_delayed = true` when slip ≥ `CARGOTRACE_DELAY_THRESHOLD` (default `12` hours) and computes `delay_severity` (`NONE`, `LOW`, `MEDIUM`, `HIGH`). |
| **Exception Workflow & Email Alerts** | Operators log, investigate, and resolve `CUSTOMS_HOLD`, `WEATHER_DELAY`, `PORT_CONGESTION`, `DAMAGED`, `MISROUTED`, and `DOCUMENTATION_ISSUE` (`OPEN → INVESTIGATING → RESOLVED`), triggering transactional email alerts (`ShipmentAlertMailNotification`), escrow freeze/unfreeze, and ETA recalculation. |
| **Liquid Glass UI & 3D Spline Globe** | Refractive Liquid Glass interface + **MapLibre GL JS v5** 3D satellite/OSM globe with official compact tile attribution, glowing Catmull-Rom spline corridors, 7-stage maritime/air transit itineraries, auto-rotating Ship/Aircraft/Truck SVG beacons, and `← Kemarin / Besok →` simulation arrows. |
| **Executive Analytics (`Chart.js`)** | Real-time `on_time_rate`, `delay_rate`, and `exception_rate` KPIs plus interactive **Chart.js** Doughnut (*Shipment by Status*) and Bar (*Shipment by Carrier*) visualizations, paired with server-side table search, multi-filter, sort, and pagination. |
| **Escrow, 2% Third-Party Fee, QRIS & Bank Rails** | Buyer deposits 100% into *Rekening Jaminan* (`PENDING_DEPOSIT → HELD_IN_ESCROW → FROZEN_ON_EXCEPTION / RELEASED / DISPUTED`); on `DELIVERED`, **98%** is disbursed net to the Shipper's wallet and **2%** is credited automatically to Meridian's platform treasury (`PLATFORM_FEE`), with EMVCo CRC-16 QRIS top-ups and `BI-FAST / RTGS / SWIFT` withdrawals. |
| **Official A4 Port Release Letter** | Dedicated **Surat Pengambilan Pelabuhan** download center in `/buyer` generating an official A4 **Delivery Order (D/O) & Electronic Telex Release e-B/L / e-AWB** (`/shipments/{id}/release-document`) with scannable ISO/IEC 18004 QR verification, SHA-256 hash, and circular port authority seal. |
| **Dual External APIs** | **Open-Meteo Weather API** (live port conditions) + **Open-Meteo Geocoding API** (automatic pickup city/address coordinate resolution), both using `Http::timeout(5)`, caching, and resilient offline fallbacks. |

---

## 3. Tech Stack

- **Backend:** PHP 8.2+, Laravel 12, Laravel Sanctum v4 (Stateful SPA Session + Stateless Bearer Token), Eloquent ORM, FormRequest Validation (`Iso6346Rule`)
- **Cloud & Database:** Deployed with **HTTPS/TLS (Certbot Let's Encrypt)** on **Oracle Cloud Infrastructure (OCI) Compute (`https://mymeridian.my.id` · `168.110.216.40`)** backed by **MySQL 8.0** (also supports SQLite for zero-config offline development & fast unit testing)
- **Frontend:** Blade Templates, Liquid Glass CSS, Vanilla ES6+ JavaScript, **MapLibre GL JS v5**, **Chart.js v4**, OpenStreetMap & Esri World Imagery tiles
- **External APIs:** Open-Meteo Forecast API & Open-Meteo Geocoding API (zero secret keys required)
- **DevOps & Quality:** PHPUnit 11 (**68 tests, 749 assertions**), Docker (`PHP 8.3-FPM` + `Nginx` + `MySQL 8.0`), GitHub Actions CI

---

## 4. Layered Architecture

```text
Browser / API Client
   └──► Routes + Middleware (auth:sanctum, role:admin,operator)
           └──► FormRequest Validation (Iso6346Rule, Chronological & Ownership Rules)
                   └──► Thin Controllers (REST JSON + Printable A4 Document Controller)
                           └──► Service Layer (app/Services/*, DB::transaction)
                                   ├──► Eloquent Models ──► MySQL 8 / SQLite
                                   └──► External HTTP Client (5s timeout + Cache + Fallback)
                                           ├──► Open-Meteo Weather API
                                           └──► Open-Meteo Geocoding API
```

Detailed technical references in `docs/`:
- [System Architecture & Tech Stack Justification](docs/ARCHITECTURE.md) · [Draw.io Diagram](docs/diagrams/Arsitektur_Meridian.drawio)
- [Entity Relationship Diagram & 19-Table Data Dictionary](docs/ERD.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Postman Collection v2.1](docs/postman_collection.json)
- [Automated Test Evidence](docs/TEST_EVIDENCE.md)
- [Cloud Deployment & Code Interview Guide](docs/DEPLOYMENT_AND_INTERVIEW_GUIDE.md)
- [Application Screenshots Gallery](docs/screenshots/)

### Screenshots Preview

| 3D Satellite Globe & Multimodal Corridor | Executive Analytics (`Chart.js`) | Official A4 Port Delivery Order (`D/O`) |
|---|---|---|
| ![3D Globe Route](docs/screenshots/01_buyer_3d_globe_route.png) | ![Admin Dashboard Charts](docs/screenshots/05_admin_dashboard_charts.png) | ![Port Release Order](docs/screenshots/08_port_release_header.png) |

---

## 5. Quick Start (Local & Docker)

### Option A — Standard Local Setup (XAMPP / PHP + Composer)
```bash
git clone https://github.com/Joni21-hub/Cargo_trance-Tugas-UAS.git
cd Cargo_trance-Tugas-UAS
composer install
cp .env.example .env
php artisan key:generate

# SQLite quick setup (or configure DB_CONNECTION=mysql in .env for MySQL 8)
touch database/database.sqlite   # Windows PowerShell: New-Item -ItemType File database/database.sqlite -Force
php artisan migrate:fresh --seed
php artisan serve
```
Visit **<http://127.0.0.1:8000>**.

### Option B — One-Command Docker Stack (PHP 8.3-FPM + Nginx + MySQL 8.0)
```bash
cp .env.example .env
docker compose up -d --build
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate --seed --force
```
Visit **<http://127.0.0.1:8080>**.

### Demo Accounts (Password: `password`)

| Role | Official ID | Email | Workspace |
|---|---|---|---|
| **Administrator** | `MRD-ADM-0001` | `admin@cargotrace.com` | `/admin` |
| **Branch Operator (Jawa)** | `MRD-OPR-0002` | `operator@cargotrace.com` | `/operator` |
| **Island Operators** | `MRD-OPR-0003..0006` | `operator.{sumatra,kalimantan,sulawesi,papua}@cargotrace.com` | `/operator` |
| **Field Surveyor** | `MRD-SRV-0007` | `surveyor@cargotrace.com` | `/operator` |
| **Shipper 5 Pulau (Kopi Nusantara)** | `MRD-SHP-0008..0012` | `shipper.{sumatra,jawa,kalimantan,sulawesi,papua}@cargotrace.com` | `/shipper` |
| **Buyer Utama (USA)** | `MRD-BYR-0013` | `buyer@cargotrace.com` | `/buyer` |
| **Buyer Global Mitra** | `MRD-BYR-0014..0016` | `buyer.{rotterdam,hamburg,tokyo}@cargotrace.com` | `/buyer` |

> *(Alias login `shipper@cargotrace.com` / `shipper@gmail.com` $\rightarrow$ `shipper.sumatra@cargotrace.com`, dan `buyer@gmail.com` $\rightarrow$ `buyer@cargotrace.com` tanpa baris akun duplikat di database.)*

---

## 6. Running Automated Tests

```bash
# Fast in-memory SQLite test suite
php artisan test

# Full MySQL 8 compatibility test suite
DB_CONNECTION=mysql DB_DATABASE=cargotrace_test php artisan test
```

**Latest Test Result:** **68 passed (749 assertions, 0 failed)** across Unit and Feature suites (Authentication, Sanctum Bearer Tokens, RBAC & Negative Ownership Guards, ISO 6346 Check-Digit, Lifecycle State Machine, Chronological Tracking Events, Deterministic ETA/Delay Boundary `11h / 12h / multi-exception` & Explicit `delay_explanation`, Date Range Filtering, `CUSTOMS_HOLD` Escrow Freeze & 98%/2% Platform Fee Settlement, Unique Buyer ID Lookup, A4 Port Release Document Security, QRIS & Bank Withdrawals, Weather & Geocoding `Http::fake()`).

---

## 7. Group Scenario Parameters

| Parameter | Value | Configuration Location |
|---|---|---|
| **Corridor Focus** | 5 Indonesian Islands ↔ Global (USA, Europe, East Asia) | `DatabaseSeeder.php`, `globe-engine.js` |
| **Delay Threshold** | `12` hours (`CARGOTRACE_DELAY_THRESHOLD=12`) | `.env`, `config/cargotrace.php` |
| **Primary Exception** | `CUSTOMS_HOLD` (+24h impact, freezes Escrow) | `ExceptionManagementService.php` |
| **Executive KPIs** | `on_time_rate`, `delay_rate`, `exception_rate` | `AdminController.php`, `DashboardController.php` |

---

## 8. Engineering Design Justifications, Known Limitations & Future Work

- **3D Globe Mapping (`MapLibre GL JS v5` vs `Leaflet.js`):** Slide 09 recommends OpenStreetMap tiles via Leaflet.js. Meridian retains full **OpenStreetMap** + Esri attribution (`AttributionControl`) while adopting **MapLibre GL JS v5** to deliver true WebGL 3D global sphere projection, smooth Catmull-Rom maritime/air spline arcs, and GPU-accelerated multimodal beacons for cross-continental ocean corridors.
- **Modular Liquid Glass CSS vs Utility Classes:** The presentation layer uses zero-build modular vanilla ES6+ JavaScript + Liquid Glass CSS with automatic `@filemtime()` cache-busting, avoiding heavy frontend build coupling inside shared XAMPP/cloud environments.
- **Simulated Financial Settlement:** Escrow (*Rekening Jaminan*), dynamic QRIS confirmation, and bank clearing (`BI-FAST / RTGS / SWIFT`) are deterministic internal ledger simulations designed for academic safety without charging real bank cards.
- **Polling vs. WebSockets:** Chat and notifications update on workspace actions/refresh rather than persistent WebSocket (`Laravel Reverb`) channels.
- **Weather Informative Scope:** Live Open-Meteo port weather is presented strictly as real-time situational awareness at origin/current/destination hubs; ETA shifts are calculated deterministically from logged operational exceptions rather than black-box AI predictions.

---

## 9. Attribution & Licenses

- [Laravel 12](https://laravel.com) & [Laravel Sanctum](https://laravel.com/docs/sanctum) — MIT License
- [MapLibre GL JS v5](https://maplibre.org) — BSD-3-Clause License
- [Chart.js v4](https://www.chartjs.org) — MIT License
- Map tiles © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors; Satellite imagery © Esri, Maxar
- Weather & Geocoding data © [Open-Meteo](https://open-meteo.com) (CC BY 4.0)
- Typography: Plus Jakarta Sans & JetBrains Mono (SIL Open Font License)
- Commodity Coffee Photography (`public/assets/images/coffee/`): Wikimedia Commons contributors (CC BY-SA / Public Domain) & Unsplash License
- Portions of this project were developed and refined with AI pair-programming assistance and thoroughly verified by the engineering team.
