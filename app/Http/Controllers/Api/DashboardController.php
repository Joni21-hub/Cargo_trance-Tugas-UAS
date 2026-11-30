<?php

namespace App\Http\Controllers\Api;

use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\Carrier;
use App\Models\ChatMessage;
use App\Models\ExportProduct;
use App\Models\Location;
use App\Models\PickupRequest;
use App\Models\Shipment;
use App\Models\ShipmentException;
use App\Models\SupportTicket;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends BaseApiController
{
    /**
     * GET /api/v1/bootstrap
     * Return master data, authenticated user, unread notifications/chats count, and live database KPI metrics.
     */
    public function bootstrap(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user() ?? \Illuminate\Support\Facades\Auth::guard('sanctum')->user();
        if ($user) {
            $user->loadMissing('branchLocation:id,code,name,island,type');
        }

        $locations = Location::orderByRaw("CASE WHEN island = 'Internasional' THEN 1 ELSE 0 END")
            ->orderBy('island')
            ->orderBy('type', 'desc')
            ->orderBy('name')
            ->get();
        $carriers = Carrier::where('is_active', true)->orderBy('transport_mode')->orderBy('name')->get();
        $canViewCustomerDirectory = $user && ($user->isAdmin() || $user->isOperator());
        $customers = $canViewCustomerDirectory
            ? User::where('role', 'customer')
                ->whereNotIn('email', User::aliasEmails())
                ->select('id', 'name', 'email', 'role', 'customer_type', 'phone', 'company_name', 'address', 'city', 'country', 'identity_number', 'is_verified')
                ->orderBy('id')
                ->get()
                ->map(function (User $u) {
                    $arr = $u->toArray();
                    $arr['customer_type'] = $u->effectiveCustomerType();
                    $arr['member_code'] = $u->member_code;
                    return $arr;
                })
            : collect();
        $operators = User::where('role', 'operator')
            ->with('branchLocation:id,code,name,island,type')
            ->select('id', 'name', 'email', 'role', 'phone', 'company_name', 'address', 'city', 'location_id', 'is_verified')
            ->orderBy('id')
            ->get();

        // Scope KPIs if authenticated as customer
        $shipQuery = Shipment::query();
        if ($user && $user->role === 'customer') {
            $shipQuery->where(function ($q) use ($user) {
                $q->where('customer_id', $user->id)->orWhere('buyer_id', $user->id);
            });
        }

        $totalShipCount = (clone $shipQuery)->count();
        $delayedShipCount = (clone $shipQuery)->where('is_delayed', true)->count();
        $withExceptionCount = (clone $shipQuery)->whereHas('exceptions')->count();

        $stats = [
            'total_shipments' => $totalShipCount,
            'pending_confirmation' => (clone $shipQuery)->where('status', 'CREATED')->count(),
            'in_transit' => (clone $shipQuery)->whereIn('status', ['CONFIRMED', 'BOOKED', 'PICKED_UP', 'IN_TRANSIT'])->count(),
            'delivered' => (clone $shipQuery)->where('status', 'DELIVERED')->count(),
            'delayed' => $delayedShipCount,
            'on_time_rate' => $totalShipCount > 0 ? round((($totalShipCount - $delayedShipCount) / $totalShipCount) * 100, 1) : 100.0,
            'delay_rate' => $totalShipCount > 0 ? round(($delayedShipCount / $totalShipCount) * 100, 1) : 0.0,
            'exception_rate' => $totalShipCount > 0 ? round(($withExceptionCount / $totalShipCount) * 100, 1) : 0.0,
            'open_exceptions' => ShipmentException::whereIn('status', ['OPEN', 'INVESTIGATING', 'UNDER_INVESTIGATION'])->count(),
            'pending_pickups' => PickupRequest::whereIn('status', ['PENDING_INSPECTION', 'OPERATOR_DISPATCHED'])->count(),
            'open_tickets' => SupportTicket::whereIn('status', ['OPEN', 'IN_PROGRESS'])->count(),
            'coffee_products' => ExportProduct::where('is_active', true)->count(),
        ];

        $unreadNotifications = $user
            ? AppNotification::where('user_id', $user->id)->where('is_read', false)->count()
            : 0;
        $unreadChats = $user
            ? ChatMessage::where('recipient_id', $user->id)->where('is_read', false)->count()
            : 0;

        return $this->sendResponse([
            'user' => $user ? [
                'id' => $user->id,
                'member_code' => $user->member_code,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'customer_type' => $user->effectiveCustomerType(),
                'phone' => $user->phone,
                'company_name' => $user->company_name,
                'address' => $user->address,
                'city' => $user->city,
                'country' => $user->country,
                'identity_number' => $user->identity_number,
                'bio' => $user->bio,
                'is_verified' => (bool) $user->is_verified,
                'verified_at' => $user->verified_at,
                'location_id' => $user->location_id,
                'branch_location' => $user->branchLocation,
                'wallet_balance_usd' => (float) ($user->wallet_balance_usd ?? 0),
            ] : null,
            'unread_notifications' => $unreadNotifications,
            'unread_chats' => $unreadChats,
            'locations' => $locations,
            'carriers' => $carriers,
            'customers' => $customers,
            'operators' => $operators,
            'stats' => $stats,
            'delay_threshold_hours' => (int) config('cargotrace.delay_threshold_hours', 12),
            'platform_fee_percent' => (float) config('cargotrace.platform_fee_percent', 2.0),
            'demo_tools_enabled' => !app()->isProduction() || (bool) config('cargotrace.enable_demo_tools', false),
        ], 'Platform metadata retrieved successfully');
    }

    /**
     * GET /api/v1/audit-logs
     */
    public function auditLogs(): JsonResponse
    {
        $logs = AuditLog::with('user:id,name,email,role,customer_type')
            ->latest()
            ->limit(60)
            ->get();

        return $this->sendResponse($logs, 'Audit logs retrieved successfully');
    }
}
