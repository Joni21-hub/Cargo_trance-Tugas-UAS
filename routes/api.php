<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AdminWhatsAppController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DemoTimeTravelController;
use App\Http\Controllers\Api\EscrowWalletController;
use App\Http\Controllers\Api\ExportProductController;
use App\Http\Controllers\Api\GeocodingController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PickupRequestController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\ShipmentController;
use App\Http\Controllers\Api\ShipmentExceptionController;
use App\Http\Controllers\Api\SupportTicketController;
use App\Http\Controllers\Api\TrackingEventController;
use App\Http\Controllers\Api\WeatherController;
use App\Models\Carrier;
use App\Models\Location;
use Illuminate\Support\Facades\Route;

$registerMeridianApi = function () {

    // ---------------------------------------------------------
    // 0. AUTHENTICATION, PUBLIC DIRECTORY, TRACKING & EXTERNAL APIS
    // ---------------------------------------------------------
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/register/initiate', [AuthController::class, 'initiateRegister']);
    Route::post('/register/verify-otp', [AuthController::class, 'verifyRegisterOtp']);
    Route::post('/register/resend-otp', [AuthController::class, 'resendRegisterOtp']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);

    // Platform Bootstrap & Live Metrics
    Route::get('/bootstrap', [DashboardController::class, 'bootstrap']);

    // Sanitized Public Tracking Lookup (No private customer/escrow exposure)
    Route::get('/public/track/{tracking_number}', [ShipmentController::class, 'publicTrack']);

    // Commodity Directory (Non-Marketplace, No Price) & Branch Operator Directory
    Route::get('/export-products', [ExportProductController::class, 'index']);
    Route::get('/operators', [ProfileController::class, 'operators']);
    Route::get('/users/{id}/public-profile', [ProfileController::class, 'publicProfile']);

    // Bantuan Admin (Accessible by public guests AND logged-in users)
    Route::post('/support-tickets', [SupportTicketController::class, 'store']);

    // Master Data Lookups
    Route::get('/locations', fn () => response()->json(['success' => true, 'data' => Location::orderBy('island')->orderBy('name')->get()]));
    Route::get('/carriers', fn () => response()->json(['success' => true, 'data' => Carrier::where('is_active', true)->orderBy('name')->get()]));

    // External API Integrations (Open-Meteo Live Weather, Geocoding & Auto-Location)
    Route::get('/weather', [WeatherController::class, 'show']);
    Route::get('/geocode', [GeocodingController::class, 'show']);
    Route::get('/location/reverse', [GeocodingController::class, 'reverse']);
    Route::get('/location/detect', [GeocodingController::class, 'detect']);

    // ---------------------------------------------------------
    // 1. AUTHENTICATED USER ENDPOINTS (SESSION COOKIE OR SANCTUM BEARER)
    // ---------------------------------------------------------
    Route::middleware(['auth:sanctum'])->group(function () {
        // Private Shipment Listings, Details, Milestones & Workflow Confirmations (RBAC + Ownership Scoped)
        Route::get('/shipments', [ShipmentController::class, 'index']);
        Route::get('/shipments/{tracking_number}', [ShipmentController::class, 'show']);
        Route::get('/shipments/{id}/tracking', [ShipmentController::class, 'tracking']);
        Route::get('/shipments/{id}/exceptions', [ShipmentExceptionController::class, 'index']);
        Route::post('/shipments/{id}/confirm-shipper', [ShipmentController::class, 'confirmByShipper']);
        Route::post('/shipments/{id}/confirm-buyer', [ShipmentController::class, 'confirmReceiptByBuyer']);
        Route::post('/shipments/{id}/release-document', [ShipmentController::class, 'issueReleaseDocument']);

        // User Complete Identity Profile & Exact Member ID Lookup
        Route::get('/profile', [ProfileController::class, 'show']);
        Route::match(['put', 'patch'], '/profile', [ProfileController::class, 'update']);
        Route::get('/users/lookup-member', [ProfileController::class, 'lookupMember']);

        // Commodity Directory Management (Shipper & Admin)
        Route::post('/export-products', [ExportProductController::class, 'store']);
        Route::match(['put', 'patch'], '/export-products/{id}', [ExportProductController::class, 'update']);
        Route::delete('/export-products/{id}', [ExportProductController::class, 'destroy']);

        // Shipper "Buat Pengiriman" -> Call Branch Operator for physical inspection
        Route::get('/pickup-requests', [PickupRequestController::class, 'index']);
        Route::post('/pickup-requests', [PickupRequestController::class, 'store']);
        Route::patch('/pickup-requests/{id}/cancel', [PickupRequestController::class, 'cancel']);

        // Direct Chat (Buyer <-> Shipper <-> Operator)
        Route::get('/chats/threads', [ChatController::class, 'threads']);
        Route::get('/chats/messages', [ChatController::class, 'messages']);
        Route::post('/chats/messages', [ChatController::class, 'store']);

        // Support Tickets History
        Route::get('/support-tickets', [SupportTicketController::class, 'index']);

        // In-App Notifications
        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::patch('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

        // Virtual Wallet, Saved Bank Accounts, Dynamic QRIS Top-Up & Escrow (Rekening Jaminan)
        Route::get('/wallet', [EscrowWalletController::class, 'index']);
        Route::get('/wallet/bank-accounts', [EscrowWalletController::class, 'bankAccounts']);
        Route::post('/wallet/bank-accounts', [EscrowWalletController::class, 'storeBankAccount']);
        Route::patch('/wallet/bank-accounts/{id}/primary', [EscrowWalletController::class, 'setPrimaryBankAccount']);
        Route::delete('/wallet/bank-accounts/{id}', [EscrowWalletController::class, 'destroyBankAccount']);
        Route::post('/wallet/topup/qris', [EscrowWalletController::class, 'createQrisTopUp']);
        Route::get('/wallet/topup/qris/{code}', [EscrowWalletController::class, 'showQrisTopUp']);
        Route::post('/wallet/topup/qris/{code}/confirm', [EscrowWalletController::class, 'confirmQrisTopUp']);
        Route::post('/wallet/topup/qris/{code}/cancel', [EscrowWalletController::class, 'cancelQrisTopUp']);
        Route::post('/wallet/topup', [EscrowWalletController::class, 'topUp']);
        Route::post('/wallet/withdraw', [EscrowWalletController::class, 'withdraw']);
        Route::get('/wallet/withdrawals/{code}', [EscrowWalletController::class, 'showWithdrawal']);
        Route::post('/shipments/{id}/escrow/deposit', [EscrowWalletController::class, 'deposit']);
        Route::post('/shipments/{id}/escrow/dispute', [EscrowWalletController::class, 'dispute']);

        // Demo Time Travel Utility (Kemarin / Besok — guarded by demo_tools & ownership)
        Route::post('/demo/time-travel', [DemoTimeTravelController::class, 'advance']);
    });

    // ---------------------------------------------------------
    // 2. OPERATOR & ADMIN PROTECTED ENDPOINTS (RBAC)
    // ---------------------------------------------------------
    Route::middleware(['auth:sanctum', 'role:admin,operator'])->group(function () {
        // Official Shipment Manifest Registration, Update & Deletion
        Route::post('/shipments', [ShipmentController::class, 'store']);
        Route::post('/admin/shipments', [ShipmentController::class, 'store']);
        Route::match(['put', 'patch'], '/shipments/{id}', [ShipmentController::class, 'update']);
        Route::delete('/shipments/{id}', [ShipmentController::class, 'destroy']);

        // Dispatch internal branch land truck to Shipper's location
        Route::patch('/pickup-requests/{id}/dispatch', [PickupRequestController::class, 'dispatchTruck']);

        // Checkpoint & Exception Operations (including standard PATCH /exceptions/{id})
        Route::post('/shipments/{id}/tracking', [TrackingEventController::class, 'store']);
        Route::post('/shipments/{id}/exceptions', [ShipmentExceptionController::class, 'store']);
        Route::patch('/exceptions/{id}', [ShipmentExceptionController::class, 'update']);
        Route::post('/exceptions/{id}/investigate', [ShipmentExceptionController::class, 'investigate']);
        Route::post('/exceptions/{id}/resolve', [ShipmentExceptionController::class, 'resolve']);

        // Audit Trail Oversight
        Route::get('/audit-logs', [DashboardController::class, 'auditLogs']);
    });

    // ---------------------------------------------------------
    // 3. ADMINISTRATOR EXCLUSIVE MANAGEMENT ENDPOINTS
    // ---------------------------------------------------------
    Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
        // Standard Slide 12 Top-Level Master Creation Endpoints
        Route::post('/carriers', [AdminController::class, 'storeCarrier']);
        Route::post('/locations', [AdminController::class, 'storeLocation']);

        Route::prefix('admin')->group(function () {
            Route::get('/overview', [AdminController::class, 'overview']);
            Route::get('/users', [AdminController::class, 'users']);
            Route::post('/users', [AdminController::class, 'storeUser']);
            Route::match(['put', 'patch'], '/users/{id}', [AdminController::class, 'updateUser']);
            Route::patch('/users/{id}/role', [AdminController::class, 'updateUserRole']);
            Route::patch('/users/{id}/verify', [AdminController::class, 'toggleVerifyUser']);
            Route::get('/carriers', [AdminController::class, 'carriers']);
            Route::post('/carriers', [AdminController::class, 'storeCarrier']);
            Route::match(['put', 'patch'], '/carriers/{id}', [AdminController::class, 'updateCarrier']);
            Route::patch('/carriers/{id}/toggle', [AdminController::class, 'toggleCarrier']);
            Route::post('/locations', [AdminController::class, 'storeLocation']);
            Route::match(['put', 'patch'], '/locations/{id}', [AdminController::class, 'updateLocation']);
            Route::post('/support-tickets/{id}/reply', [SupportTicketController::class, 'reply']);

            // WhatsApp Web OTP Gateway (Baileys QR Session Management)
            Route::prefix('wa')->group(function () {
                Route::get('/status', [AdminWhatsAppController::class, 'status']);
                Route::post('/connect', [AdminWhatsAppController::class, 'connect']);
                Route::post('/disconnect', [AdminWhatsAppController::class, 'disconnect']);
                Route::post('/test-send', [AdminWhatsAppController::class, 'testSend']);
            });
        });
    });
};

// Mount under /api/v1/* (Primary SPA & Documented Base) AND /api/* (Direct Slide 12 Compatibility)
Route::prefix('v1')->group($registerMeridianApi);
Route::group([], $registerMeridianApi);
