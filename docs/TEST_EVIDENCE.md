# Meridian (CargoTrace) — Automated Test Evidence & Quality Verification

**Date Verified:** 2026-12-08  
**Framework:** PHPUnit `11.5.50` / Laravel `12.x`  
**Command:** `php artisan test` (verified on both in-memory SQLite & MySQL 8.0 CI)  
**Result:** **`73 passed (809 assertions)` · `0 failed`** · Duration: `47.44s` (MySQL 8.0) / `21.71s` (SQLite)

---

## 1. Test Suite Coverage Summary

| Test Suite File | Passed Tests | Verified Requirements (UAS Slide 05–16) |
| :--- | :---: | :--- |
| `Tests\Unit\ExampleTest` | 1 | Base runtime health check |
| `Tests\Unit\Iso6346RuleTest` | 4 | ISO 6346 container check-digit calculation & malformed ID rejection |
| `Tests\Feature\AuthAndBootstrapApiTest` | 8 | Login, logout, customer-locked registration, Sanctum `/bootstrap`, RBAC `/audit-logs`, Admin exclusive CRUD, forgot/reset password & SMTP guard |
| `Tests\Feature\EtaDelayCalculationTest` | 5 | Deterministic ETA boundary tests (`< 12h`, `= 12h`, `> 12h`), multi-exception summation & ETA restoration upon resolve |
| `Tests\Feature\ExampleTest` | 2 | Homepage & cosmic login view rendering |
| `Tests\Feature\LiveDemoSeederAndWorkflowTest` | 7 | 5-island operators & 5-island shippers seeded, UN/LOCODE ports, carriers, 3 baseline scenarios & full end-to-end escrow workflow |
| `Tests\Feature\MeridianEnterpriseModulesTest` | 7 | 5-island seaport/airport pairing, price-free commodity directory with multi-image gallery, public profile & Admin verification, operator dispatch, chat, A4 port release doc |
| `Tests\Feature\RbacAccessTest` | 3 | Guest `401`, cross-role `403`, authorized operator `200` |
| `Tests\Feature\RegistrationOtpAndLocationTest` | 5 | Dual Gmail + WhatsApp OTP for Indonesian numbers (`+62`), Gmail-only OTP for international numbers, `503` guard when WA gateway offline, reverse geocode & IP detect endpoints, Admin WA gateway RBAC & proxy |
| `Tests\Feature\ShipmentApiEndpointsTest` | 9 | Search/pagination, ISO 6346 valid/invalid enforcement (`422`), RBAC on create/update/delete/tracking/exception |
| `Tests\Feature\ShipmentLifecycleGuardTest` | 2 | State machine transition guard (`CREATED -> DELIVERED` rejected) |
| `Tests\Feature\ShipmentTrackingApiTest` | 2 | Sanitized public tracking list & detail contracts |
| `Tests\Feature\TrackingEventServiceTest` | 3 | Chronological event logging, automatic `IN_TRANSIT` & `DELIVERED` sync, audit logs |
| `Tests\Feature\UasFullRoadmapCompletionTest` | 5 | Negative auth (`401`/`403`/`404` without trace), chronological `event_time` guard, terminal `DELIVERED` lock, Sanctum Bearer token, `PATCH /exceptions/{id}`, mail alerts, Geocoding `Http::fake()`, **date range filter & deterministic `delay_explanation` contract** |
| `Tests\Feature\UasRoadmapModulesTest` | 7 | Anti-privilege-escalation registration, server-side ownership scoping, Admin branch provisioning, full Escrow freeze/release lifecycle (**98% net Shipper / 2% Meridian `PLATFORM_FEE`**), time-travel delay trigger, canonical account alias normalization, Unique Buyer ID (`MRD-BYR-XXXX`) & A4 release order download |
| `Tests\Feature\WalletQrisAndBankWithdrawalTest` | 3 | Saved bank accounts CRUD & ownership isolation, Bank Transfer / deposit invoice creation, confirmation, cancellation & expiry, bank withdrawal rails (`BI-FAST / RTGS / SWIFT`) & digital receipts |
| **Total** | **73** | **809 Assertions — 100% Pass (SQLite & MySQL 8.0)** |

---

## 2. Raw Execution Transcript (`php artisan test`)

```text
   PASS  Tests\Unit\ExampleTest
  ✓ that true is true                                                                                            0.01s
   PASS  Tests\Unit\Iso6346RuleTest
  ✓ calculate check digit for known containers                                                                   0.22s
  ✓ valid container numbers pass validation                                                                      0.03s
  ✓ invalid check digits fail validation                                                                         0.02s
  ✓ malformed container numbers fail validation                                                                  0.02s
   PASS  Tests\Feature\AuthAndBootstrapApiTest (8 tests)
   PASS  Tests\Feature\EtaDelayCalculationTest (5 tests)
   PASS  Tests\Feature\ExampleTest (2 tests)
   PASS  Tests\Feature\LiveDemoSeederAndWorkflowTest (7 tests)
   PASS  Tests\Feature\MeridianEnterpriseModulesTest (7 tests)
   PASS  Tests\Feature\RbacAccessTest (3 tests)
   PASS  Tests\Feature\RegistrationOtpAndLocationTest (5 tests)
   PASS  Tests\Feature\ShipmentApiEndpointsTest (9 tests)
   PASS  Tests\Feature\ShipmentLifecycleGuardTest (2 tests)
   PASS  Tests\Feature\ShipmentTrackingApiTest (2 tests)
   PASS  Tests\Feature\TrackingEventServiceTest (3 tests)
   PASS  Tests\Feature\UasFullRoadmapCompletionTest (5 tests)
   PASS  Tests\Feature\UasRoadmapModulesTest (7 tests)
   PASS  Tests\Feature\WalletQrisAndBankWithdrawalTest (3 tests)

  Tests:    73 passed (809 assertions)
  Duration: 47.44s
```

## 3. Continuous Integration & MySQL 8 Verification

- **GitHub Actions CI (`.github/workflows/tests.yml`):** Automatically executes `php artisan test` against both SQLite and live **MySQL 8.0** service container (`cargotrace_test`) on every push/pull request.
- **Asset & Schema Checks:** Verified `node --check public/assets/js/meridian-app.js` (0 errors) and Postman Collection v2.1 JSON schema validity (**5 folders, 32 requests**).
