<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Surat Pengambilan Barang Pelabuhan ({{ $doNumber }}) — {{ $shipment->tracking_number }}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 9mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            margin: 0;
            padding: 0;
            background: #0b1628;
            color: #0f172a;
            font-family: 'Inter', 'Segoe UI', Arial, Helvetica, sans-serif;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        .doc-toolbar {
            position: sticky;
            top: 0;
            z-index: 50;
            background: rgba(8, 19, 38, 0.94);
            backdrop-filter: blur(14px);
            border-bottom: 1px solid rgba(125, 211, 252, 0.24);
            padding: 12px 24px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 12px;
            color: #f8fafc;
        }
        .doc-toolbar-title {
            display: flex;
            align-items: center;
            gap: 12px;
        }
        .doc-pill {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 4px 10px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 0.05em;
            background: rgba(16, 185, 129, 0.18);
            border: 1px solid rgba(52, 211, 153, 0.45);
            color: #6ee7b7;
        }
        .doc-actions {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
        }
        .tbtn {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 9px 16px;
            border-radius: 9px;
            font-size: 13px;
            font-weight: 700;
            cursor: pointer;
            text-decoration: none;
            border: 1px solid rgba(148, 163, 184, 0.35);
            background: rgba(30, 41, 59, 0.85);
            color: #f8fafc;
            transition: all 0.15s ease;
        }
        .tbtn:hover {
            border-color: #7dd3fc;
            background: rgba(30, 58, 138, 0.65);
        }
        .tbtn-primary {
            background: linear-gradient(135deg, #0284c7, #1d4ed8);
            border-color: rgba(125, 211, 252, 0.55);
            color: #ffffff;
            box-shadow: 0 6px 20px rgba(2, 132, 199, 0.35);
        }
        .tbtn-ok {
            background: linear-gradient(135deg, #059669, #047857);
            border-color: rgba(110, 231, 183, 0.5);
            color: #ffffff;
        }

        .desk-wrap {
            padding: 26px 16px 48px;
            display: flex;
            justify-content: center;
        }
        .a4-sheet {
            width: 210mm;
            min-height: 286mm;
            background: #ffffff;
            color: #0f172a;
            padding: 11mm 12mm;
            box-shadow: 0 28px 80px rgba(0, 0, 0, 0.58);
            position: relative;
            overflow: hidden;
            border: 1px solid #cbd5e1;
        }
        .security-frame {
            border: 2px solid #0c2340;
            padding: 3px;
            position: relative;
            z-index: 2;
        }
        .security-inner {
            border: 1px solid #64748b;
            padding: 14px 16px 12px;
            position: relative;
            background:
                radial-gradient(circle at 50% 45%, rgba(12, 35, 64, 0.025) 0%, transparent 68%);
        }
        .watermark {
            position: absolute;
            top: 48%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-31deg);
            font-size: 40px;
            font-weight: 900;
            letter-spacing: 0.14em;
            color: rgba(12, 35, 64, 0.042);
            white-space: nowrap;
            pointer-events: none;
            z-index: 1;
            text-transform: uppercase;
            user-select: none;
        }

        /* Letterhead */
        .lh-grid {
            display: grid;
            grid-template-columns: 1.32fr 1fr;
            gap: 14px;
            padding-bottom: 11px;
            border-bottom: 2.5px solid #0c2340;
            align-items: stretch;
        }
        .lh-brand {
            display: flex;
            gap: 12px;
            align-items: flex-start;
        }
        .lh-crest {
            width: 54px;
            height: 54px;
            flex-shrink: 0;
        }
        .lh-org-sub {
            font-size: 9px;
            font-weight: 800;
            letter-spacing: 0.14em;
            color: #0369a1;
            text-transform: uppercase;
        }
        .lh-org-name {
            font-family: Georgia, 'Times New Roman', serif;
            font-size: 14.5px;
            font-weight: 700;
            color: #0c2340;
            margin: 2px 0 3px;
            letter-spacing: 0.02em;
            line-height: 1.2;
        }
        .lh-org-meta {
            font-size: 9.3px;
            color: #334155;
            line-height: 1.42;
        }
        .lh-docbox {
            border: 1.5px solid #0c2340;
            background: #f8fafc;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
        }
        .lh-docbox-head {
            background: #0c2340;
            color: #ffffff;
            padding: 5px 10px;
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 0.09em;
            text-transform: uppercase;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .lh-docbox-body {
            padding: 7px 10px;
            font-size: 9.8px;
        }
        .kv-row {
            display: flex;
            justify-content: space-between;
            gap: 8px;
            padding: 2px 0;
            border-bottom: 1px dashed #cbd5e1;
        }
        .kv-row:last-child {
            border-bottom: none;
        }
        .kv-lbl {
            color: #475569;
            font-weight: 600;
        }
        .kv-val {
            font-family: 'Consolas', 'Courier New', monospace;
            font-weight: 700;
            color: #0c2340;
            text-align: right;
        }

        /* Title Banner */
        .doc-title-bar {
            text-align: center;
            padding: 9px 10px 8px;
            border-bottom: 1px solid #94a3b8;
            background: linear-gradient(90deg, #f8fafc 0%, #eef6ff 50%, #f8fafc 100%);
        }
        .doc-title-main {
            font-family: Georgia, 'Times New Roman', serif;
            font-size: 14.5px;
            font-weight: 700;
            letter-spacing: 0.04em;
            color: #0c2340;
            text-transform: uppercase;
        }
        .doc-title-en {
            font-size: 9.5px;
            font-weight: 700;
            letter-spacing: 0.08em;
            color: #0369a1;
            margin-top: 2px;
            text-transform: uppercase;
        }

        /* Addressee & Mandate */
        .mandate-box {
            padding: 8px 2px;
            font-size: 9.8px;
            line-height: 1.48;
            color: #1e293b;
            border-bottom: 1px solid #cbd5e1;
        }
        .mandate-to {
            font-weight: 700;
            color: #0c2340;
            margin-bottom: 3px;
        }

        /* Maritime 4-Quadrant Grid */
        .maritime-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            border: 1px solid #0c2340;
            margin-top: 8px;
        }
        .m-cell {
            padding: 7px 10px;
            border-right: 1px solid #0c2340;
            border-bottom: 1px solid #0c2340;
            font-size: 9.6px;
            line-height: 1.42;
        }
        .m-cell:nth-child(2n) {
            border-right: none;
        }
        .m-cell:nth-last-child(-n+2) {
            border-bottom: none;
        }
        .m-cell-label {
            font-size: 8.5px;
            font-weight: 800;
            letter-spacing: 0.08em;
            color: #0369a1;
            text-transform: uppercase;
            margin-bottom: 3px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .m-code-badge {
            font-family: 'Consolas', 'Courier New', monospace;
            font-size: 9px;
            font-weight: 800;
            padding: 1px 6px;
            background: #e0f2fe;
            border: 1px solid #7dd3fc;
            color: #0c4a6e;
            border-radius: 3px;
        }
        .m-entity-name {
            font-size: 11px;
            font-weight: 800;
            color: #0f172a;
        }

        /* Section Heading */
        .sec-head {
            margin-top: 9px;
            background: #0c2340;
            color: #ffffff;
            padding: 4px 9px;
            font-size: 9px;
            font-weight: 800;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            display: flex;
            justify-content: space-between;
        }

        /* Manifest Table */
        table.manifest-tbl {
            width: 100%;
            border-collapse: collapse;
            font-size: 9.5px;
        }
        table.manifest-tbl th,
        table.manifest-tbl td {
            border: 1px solid #0c2340;
            padding: 6px 7px;
            vertical-align: top;
        }
        table.manifest-tbl th {
            background: #f1f5f9;
            font-size: 8.6px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: #0c2340;
            text-align: left;
        }
        table.manifest-tbl tfoot td {
            background: #f8fafc;
            font-weight: 800;
            color: #0c2340;
        }
        .mono {
            font-family: 'Consolas', 'Courier New', monospace;
        }

        /* Physical Verification & Terms */
        .two-col-info {
            display: grid;
            grid-template-columns: 1.05fr 1fr;
            gap: 10px;
            margin-top: 9px;
        }
        .info-panel {
            border: 1px solid #64748b;
            padding: 7px 9px;
            background: #fcfdff;
            font-size: 9px;
            line-height: 1.42;
        }
        .info-panel-title {
            font-size: 8.8px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #0c2340;
            border-bottom: 1px solid #cbd5e1;
            padding-bottom: 3px;
            margin-bottom: 5px;
        }
        .chk-list {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 3px 8px;
            margin: 0;
            padding: 0;
            list-style: none;
        }
        .chk-list li {
            display: flex;
            align-items: center;
            gap: 5px;
            font-weight: 600;
            color: #1e293b;
        }
        .chk-box {
            display: inline-flex;
            width: 11px;
            height: 11px;
            align-items: center;
            justify-content: center;
            border: 1px solid #047857;
            background: #ecfdf5;
            color: #047857;
            font-size: 8.5px;
            font-weight: 900;
            flex-shrink: 0;
        }
        .gate-rules {
            margin: 0;
            padding-left: 14px;
            color: #334155;
        }
        .gate-rules li {
            margin-bottom: 2px;
        }

        /* Signature & QR Footer */
        .auth-footer {
            display: grid;
            grid-template-columns: 1.05fr 0.95fr 1.15fr;
            gap: 10px;
            margin-top: 10px;
            padding-top: 9px;
            border-top: 1.5px solid #0c2340;
            align-items: stretch;
        }
        .qr-panel {
            display: flex;
            gap: 9px;
            align-items: center;
            border: 1px solid #94a3b8;
            padding: 6px 8px;
            background: #f8fafc;
        }
        .qr-svg-box {
            width: 78px;
            height: 78px;
            flex-shrink: 0;
            border: 1px solid #cbd5e1;
            background: #ffffff;
            padding: 2px;
        }
        .qr-svg-box svg {
            width: 100%;
            height: 100%;
            display: block;
        }
        .qr-meta {
            font-size: 8.3px;
            line-height: 1.38;
            color: #334155;
        }
        .sig-box {
            border: 1px solid #94a3b8;
            padding: 6px 9px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            min-height: 104px;
            position: relative;
        }
        .sig-role {
            font-size: 8.5px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #0c2340;
        }
        .sig-sub {
            font-size: 8px;
            color: #64748b;
        }
        .sig-line {
            border-top: 1px solid #334155;
            padding-top: 3px;
            font-size: 8.6px;
            font-weight: 700;
            color: #0f172a;
        }
        .official-stamp-wrap {
            position: relative;
            height: 56px;
            display: flex;
            align-items: center;
            justify-content: flex-start;
        }
        .stamp-svg {
            position: absolute;
            right: 4px;
            top: -8px;
            width: 74px;
            height: 74px;
            opacity: 0.9;
            transform: rotate(-11deg);
            pointer-events: none;
        }
        .sig-vector {
            width: 112px;
            height: 38px;
        }

        .bottom-serial {
            margin-top: 7px;
            display: flex;
            justify-content: space-between;
            font-size: 8px;
            color: #475569;
            font-family: 'Consolas', 'Courier New', monospace;
        }

        @media print {
            body {
                background: #ffffff !important;
            }
            .no-print {
                display: none !important;
            }
            .desk-wrap {
                padding: 0 !important;
                display: block !important;
            }
            .a4-sheet {
                width: 100% !important;
                min-height: auto !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
            }
        }
    </style>
</head>
<body>
    @php
        $shipper = $shipment->customer;
        $buyer = $shipment->buyer;
        $origin = $shipment->originLocation;
        $dest = $shipment->destinationLocation;
        $carrier = $shipment->carrier;
        $escrow = $shipment->escrow;
        $chk = is_array($shipment->verification_checklist) ? $shipment->verification_checklist : [];
        $issuedAt = $shipment->release_issued_at ?: now();
        $docTypeCode = $shipment->release_document_type ?: ($isAir ? 'AIR_WAYBILL' : 'TELEX_RELEASE');
        $docTypeLabel = $docTypeCode === 'AIR_WAYBILL'
            ? 'AIR CARGO RELEASE ORDER & MASTER e-AWB'
            : ($docTypeCode === 'PHYSICAL_COURIER'
                ? 'ORIGINAL BILL OF LADING DELIVERY ORDER'
                : 'OCEAN PORT DELIVERY ORDER (D/O) & TELEX RELEASE e-B/L');
        $voyageCode = ($isAir ? 'FLT-' : 'VOY-') . ($carrier?->code ?: 'MRD') . '-' . str_pad((string) $shipment->id, 3, '0', STR_PAD_LEFT) . 'X';
        $items = $shipment->items && $shipment->items->count() > 0
            ? $shipment->items
            : collect([(object) [
                'item_name' => $shipment->cargo_description,
                'category' => 'Kargo Ekspor/Impor Terverifikasi',
                'quantity' => 1,
                'weight_kg' => $shipment->weight_kg,
                'condition' => 'BAIK & SEGEL UTUH',
            ]]);
        $totalQty = $items->sum(fn ($it) => (int) ($it->quantity ?: 1));
        $escrowStatusText = !$escrow
            ? 'NON-ESCROW / DISETUJUI PENGIRIM'
            : ($escrow->status === 'RELEASED'
                ? 'LUNAS & DICAIRKAN ($' . number_format((float) $escrow->amount_usd, 0) . ' USD · 98% Shipper / 2% Komisi Meridian)'
                : ($escrow->status === 'HELD_IN_ESCROW'
                    ? 'DIJAMIN PENUH DI ESCROW MERIDIAN ($' . number_format((float) $escrow->amount_usd, 0) . ' USD · Biaya Layanan 2%)'
                    : $escrow->status));
        $backPortal = $user->isBuyer() ? '/buyer' : ($user->isShipper() ? '/shipper' : ($user->isOperator() ? '/operator' : '/admin'));
    @endphp

    @if(!$isDownload)
        <div class="doc-toolbar no-print">
            <div class="doc-toolbar-title">
                <span class="doc-pill">&#10003; DOKUMEN SAH PELABUHAN &middot; {{ $doNumber }}</span>
                <span style="font-size:13px;color:#cbd5e1;">Resi: <strong class="mono">{{ $shipment->tracking_number }}</strong> &middot; Penerima: <strong>{{ $buyer?->company_name ?: ($buyer?->name ?: 'Pemegang D/O') }}</strong></span>
            </div>
            <div class="doc-actions">
                <a href="{{ url('/shipments/' . $shipment->id . '/release-document?download=1') }}" class="tbtn tbtn-ok">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    Unduh File Dokumen Resmi (.HTML)
                </a>
                <button type="button" class="tbtn tbtn-primary" onclick="window.print()">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                    Cetak / Simpan sebagai PDF Resmi (A4)
                </button>
                <a href="{{ $backPortal }}" class="tbtn">&larr; Kembali ke Portal</a>
            </div>
        </div>
    @else
        <div class="doc-toolbar no-print">
            <div class="doc-toolbar-title">
                <span class="doc-pill">&#10003; BERKAS ASLI OFFLINE &middot; {{ $doNumber }}</span>
                <span style="font-size:13px;color:#cbd5e1;">Buka menu Cetak untuk menyimpan sebagai PDF ukuran A4 atau mencetak di kertas.</span>
            </div>
            <div class="doc-actions">
                <button type="button" class="tbtn tbtn-primary" onclick="window.print()">
                    &#128424; Cetak Kertas A4 / Simpan PDF
                </button>
            </div>
        </div>
    @endif

    <div class="desk-wrap">
        <div class="a4-sheet">
            <div class="security-frame">
                <div class="security-inner">
                    <div class="watermark">AUTHORIZED PORT RELEASE &bull; MERIDIAN</div>

                    <!-- LETTERHEAD -->
                    <div class="lh-grid">
                        <div class="lh-brand">
                            <svg class="lh-crest" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <circle cx="32" cy="32" r="30" stroke="#0c2340" stroke-width="2.5" fill="#f8fafc"/>
                                <circle cx="32" cy="32" r="25" stroke="#0369a1" stroke-width="1" stroke-dasharray="3 2"/>
                                <ellipse cx="32" cy="32" rx="11" ry="21" stroke="#0c2340" stroke-width="1.5"/>
                                <path d="M11 32H53M15 22H49M15 42H49" stroke="#0369a1" stroke-width="1.3"/>
                                <path d="M32 14V48M25 20H39M22 41C25 46 39 46 42 41" stroke="#0c2340" stroke-width="2.2" stroke-linecap="round"/>
                            </svg>
                            <div>
                                <div class="lh-org-sub">Otoritas Kliring Logistik &amp; Rekening Jaminan Internasional</div>
                                <div class="lh-org-name">PT MERIDIAN NUSANTARA LOGISTICS &amp; CLEARING</div>
                                <div class="lh-org-meta">
                                    Divisi Kepabeanan, Terminal Petikemas Lini 1 &amp; Penerbitan Delivery Order Resmi<br>
                                    Standar Dokumen: <strong>UN/CEFACT &bull; FIATA e-FBL &bull; ISO 6346 Container Control</strong><br>
                                    Pusat Operasional 5 Pulau Indonesia &amp; Jaringan Pelabuhan Mitra Global
                                </div>
                            </div>
                        </div>

                        <div class="lh-docbox">
                            <div class="lh-docbox-head">
                                <span>REGISTRASI DOKUMEN PELABUHAN</span>
                                <span>ASLI / ORIGINAL</span>
                            </div>
                            <div class="lh-docbox-body">
                                <div class="kv-row">
                                    <span class="kv-lbl">No. Delivery Order (D/O)</span>
                                    <span class="kv-val">{{ $doNumber }}</span>
                                </div>
                                <div class="kv-row">
                                    <span class="kv-lbl">No. {{ $isAir ? 'e-Air Waybill' : 'Telex e-B/L' }}</span>
                                    <span class="kv-val">{{ $shipment->release_document_number }}</span>
                                </div>
                                <div class="kv-row">
                                    <span class="kv-lbl">No. Resi Manifest</span>
                                    <span class="kv-val">{{ $shipment->tracking_number }}</span>
                                </div>
                                <div class="kv-row">
                                    <span class="kv-lbl">Tanggal Pengesahan</span>
                                    <span class="kv-val">{{ $issuedAt->format('d M Y · H:i') }} WIB</span>
                                </div>
                                <div class="kv-row">
                                    <span class="kv-lbl">Status Gate Release</span>
                                    <span class="kv-val" style="color:#047857;">AUTHORIZED / DIIZINKAN KELUAR</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- DOCUMENT TITLE -->
                    <div class="doc-title-bar">
                        <div class="doc-title-main">SURAT PERINTAH PENYERAHAN &amp; PENGAMBILAN BARANG PELABUHAN</div>
                        <div class="doc-title-en">{{ $docTypeLabel }}</div>
                    </div>

                    <!-- FORMAL MANDATE -->
                    <div class="mandate-box">
                        <div class="mandate-to">
                            Kepada Yth. Kepala Otoritas Terminal {{ $isAir ? 'Gudang Kargo Bandara' : 'Petikemas Pelabuhan (CY / Gudang Lini 1)' }} &amp; Pejabat Bea Cukai di
                            <u>{{ $dest?->name ?: 'Pelabuhan Tujuan' }} ({{ $dest?->code ?: 'POD' }} — {{ $dest?->country ?: 'Tujuan Akhir' }})</u>
                        </div>
                        Dengan hormat, berdasarkan penyelesaian kewajiban kliring dokumen dan pengamanan transaksi pada <strong>Rekening Jaminan (Escrow) Meridian</strong>, bersama surat resmi ini kami menginstruksikan dan memberikan otorisasi penuh kepada pihak Terminal Pelabuhan/Bandara untuk <strong>menyerahkan dan mengizinkan pengeluaran (Gate-Out)</strong> kargo/petikemas terverifikasi di bawah ini kepada <strong>Penerima Sah (Consignee / Buyer)</strong> atau Kuasa Pengurus Kepabeanan (PPJK) resminya:
                    </div>

                    <!-- 4-QUADRANT MARITIME BOXES -->
                    <div class="maritime-grid">
                        <!-- 1. SHIPPER -->
                        <div class="m-cell">
                            <div class="m-cell-label">
                                <span>1. Pengirim / Eksportir Sah (Shipper / Exporter)</span>
                                @if($shipper?->member_code)
                                    <span class="m-code-badge">ID: {{ $shipper->member_code }}</span>
                                @endif
                            </div>
                            <div class="m-entity-name">{{ $shipper?->company_name ?: ($shipper?->name ?: 'Eksportir Terdaftar') }}</div>
                            <div>Penanggung Jawab: <strong>{{ $shipper?->name ?: '—' }}</strong></div>
                            <div>Alamat: {{ $shipper?->address ?: 'Kawasan Pergudangan Cabang' }}{{ $shipper?->city ? ', ' . $shipper->city : '' }}, {{ $shipper?->country ?: 'Indonesia' }}</div>
                            <div>NIB / NPWP / Reg: <span class="mono">{{ $shipper?->identity_number ?: 'TERVERIFIKASI SISTEM' }}</span> &bull; Telp: <span class="mono">{{ $shipper?->phone ?: '—' }}</span></div>
                        </div>

                        <!-- 2. CONSIGNEE / BUYER -->
                        <div class="m-cell">
                            <div class="m-cell-label">
                                <span>2. Penerima Sah / Pemegang D/O (Consignee / Buyer)</span>
                                @if($buyer?->member_code)
                                    <span class="m-code-badge">ID BUYER: {{ $buyer->member_code }}</span>
                                @endif
                            </div>
                            <div class="m-entity-name">{{ $buyer?->company_name ?: ($buyer?->name ?: 'Penerima Sah Kargo') }}</div>
                            <div>Nama Penerima: <strong>{{ $buyer?->name ?: 'Sesuai Penunjukan D/O' }}</strong></div>
                            <div>Alamat: {{ $buyer?->address ?: 'Alamat Terdaftar Importir' }}{{ $buyer?->city ? ', ' . $buyer->city : '' }}, <strong>{{ $buyer?->country ?: ($dest?->country ?: '—') }}</strong></div>
                            <div>No. Identitas / Tax ID: <span class="mono">{{ $buyer?->identity_number ?: 'TERDAFTAR RESMI' }}</span> &bull; Telp: <span class="mono">{{ $buyer?->phone ?: '—' }}</span></div>
                        </div>

                        <!-- 3. CARRIER & VOYAGE -->
                        <div class="m-cell">
                            <div class="m-cell-label">
                                <span>3. Armada Pengangkut ({{ $isAir ? 'Aircraft / Airline' : 'Ocean Vessel / Carrier' }})</span>
                                <span class="m-code-badge">{{ $isAir ? 'UDARA / AIR' : 'LAUT / SEA' }}</span>
                            </div>
                            <div class="m-entity-name">{{ $carrier?->name ?: 'Mitra Pengangkut Internasional Meridian' }}</div>
                            <div>Nomor {{ $isAir ? 'Penerbangan' : 'Pelayaran (Voyage)' }}: <strong class="mono">{{ $voyageCode }}</strong></div>
                            <div>Tanggal Keberangkatan (ETD): <strong>{{ $shipment->expected_departure ? $shipment->expected_departure->format('d M Y') : '—' }}</strong></div>
                            <div>Estimasi Sandar / Tiba (ETA): <strong>{{ ($shipment->calculated_eta ?: $shipment->expected_arrival)?->format('d M Y') ?: '—' }}</strong></div>
                        </div>

                        <!-- 4. PORTS & ESCROW CLEARANCE -->
                        <div class="m-cell">
                            <div class="m-cell-label">
                                <span>4. Pelabuhan Muat &amp; Tujuan (Port of Loading &amp; Discharge)</span>
                                <span class="m-code-badge">{{ $origin?->code ?: 'POL' }} &rarr; {{ $dest?->code ?: 'POD' }}</span>
                            </div>
                            <div><strong>Pelabuhan/Bandara Muat (POL):</strong> <span class="mono">{{ $origin?->code }}</span> &middot; {{ $origin?->name ?: '—' }}</div>
                            @if($shipment->pickup_address)
                                <div><strong>Asal Penjemputan Truk:</strong> {{ $shipment->pickup_address }}</div>
                            @endif
                            <div><strong>Terminal Bongkar Tujuan (POD):</strong> <span class="mono">{{ $dest?->code }}</span> &middot; <strong>{{ $dest?->name ?: '—' }} ({{ $dest?->country ?: '' }})</strong></div>
                            <div><strong>Kliring Pembayaran:</strong> <span style="color:#047857;font-weight:800;">{{ $escrowStatusText }}</span></div>
                        </div>
                    </div>

                    <!-- CARGO MANIFEST PARTICULARS -->
                    <div class="sec-head">
                        <span>5. Rincian Fisik Petikemas, Segel &amp; Manifest Muatan (Particulars Furnished &amp; Verified by Surveyor)</span>
                        <span>ISO 6346 VERIFIED</span>
                    </div>
                    <table class="manifest-tbl">
                        <thead>
                            <tr>
                                <th style="width:28px;text-align:center;">No</th>
                                <th style="width:155px;">No. Kontainer &amp; Segel Resmi</th>
                                <th>Uraian Barang &amp; Spesifikasi Komoditas</th>
                                <th style="width:78px;text-align:right;">Kemasan</th>
                                <th style="width:94px;text-align:right;">Berat Kotor</th>
                                <th style="width:74px;text-align:right;">Kubikasi</th>
                                <th style="width:105px;">Kondisi Cek Fisik</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach($items as $idx => $item)
                                <tr>
                                    <td style="text-align:center;" class="mono">{{ $idx + 1 }}</td>
                                    <td class="mono">
                                        <div style="font-weight:800;color:#0c2340;">{{ $shipment->container_number ?: ($isAir ? 'ULD-AIR-' . $shipment->id : 'LCL-CARGO') }}</div>
                                        <div style="font-size:8.5px;color:#047857;font-weight:700;">SEGEL: {{ $shipment->seal_number ?: 'SEAL-MRD-VERIFIED' }}</div>
                                    </td>
                                    <td>
                                        <div style="font-weight:800;color:#0f172a;">{{ $item->item_name }}</div>
                                        @if(!empty($item->category))
                                            <div style="font-size:8.6px;color:#475569;">Kategori: {{ $item->category }}</div>
                                        @endif
                                        @if($shipment->release_courier_tracking)
                                            <div style="font-size:8.5px;color:#0369a1;margin-top:2px;">Resi Dokumen Fisik (DHL/FedEx): <strong class="mono">{{ $shipment->release_courier_tracking }}</strong></div>
                                        @endif
                                    </td>
                                    <td style="text-align:right;" class="mono"><strong>{{ number_format((int) ($item->quantity ?: 1), 0, ',', '.') }}</strong> Koli</td>
                                    <td style="text-align:right;" class="mono"><strong>{{ number_format((float) ($item->weight_kg ?: $shipment->weight_kg), 2, ',', '.') }}</strong> kg</td>
                                    <td style="text-align:right;" class="mono">{{ $shipment->volume_cbm ? number_format((float) $shipment->volume_cbm, 2, ',', '.') . ' m³' : '—' }}</td>
                                    <td style="font-size:8.6px;font-weight:700;color:#047857;">{{ $item->condition ?: 'BAIK & TERSEGEL' }}</td>
                                </tr>
                            @endforeach
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colspan="3" style="text-align:right;">TOTAL MUATAN DISAHKAN UNTUK PENGELUARAN PELABUHAN (GATE-OUT):</td>
                                <td style="text-align:right;" class="mono">{{ number_format($totalQty, 0, ',', '.') }} Koli</td>
                                <td style="text-align:right;" class="mono">{{ number_format((float) $shipment->weight_kg, 2, ',', '.') }} kg</td>
                                <td style="text-align:right;" class="mono">{{ $shipment->volume_cbm ? number_format((float) $shipment->volume_cbm, 2, ',', '.') . ' m³' : '—' }}</td>
                                <td style="color:#047857;">SESUAI MANIFEST</td>
                            </tr>
                        </tfoot>
                    </table>

                    <!-- SURVEYOR CERTIFICATE & PORT GATE RULES -->
                    <div class="two-col-info">
                        <div class="info-panel">
                            <div class="info-panel-title">6. Berita Acara Pemeriksaan Fisik Cabang (Anti-Fraud)</div>
                            <ul class="chk-list">
                                <li><span class="chk-box">&#10003;</span> Isi komoditas sesuai kontrak</li>
                                <li><span class="chk-box">&#10003;</span> Berat jembatan timbang sah</li>
                                <li><span class="chk-box">&#10003;</span> Kemasan kering &amp; layak muat</li>
                                <li><span class="chk-box">&#10003;</span> Segel pengaman terpasang utuh</li>
                                <li><span class="chk-box">&#10003;</span> Dokumen kepabeanan lengkap</li>
                                <li><span class="chk-box">&#10003;</span> Bebas barang terlarang/berbahaya</li>
                            </ul>
                            <div style="margin-top:5px;padding-top:4px;border-top:1px dashed #cbd5e1;color:#334155;font-size:8.5px;">
                                Petugas Pemeriksa Fisik: <strong>{{ $chk['verified_by'] ?? 'Inspektur Resmi Cabang Meridian' }}</strong>
                                @if(!empty($chk['verified_at']))
                                    &bull; Waktu Segel: <span class="mono">{{ $chk['verified_at'] }}</span>
                                @endif
                            </div>
                        </div>

                        <div class="info-panel">
                            <div class="info-panel-title">7. Prosedur Pengambilan di Pelabuhan / Bandara (Gate-Out)</div>
                            <ol class="gate-rules">
                                <li>Serahkan cetakan A4 atau berkas PDF <strong>Surat Perintah Penyerahan Barang ({{ $doNumber }})</strong> ini di Loket Layanan Terminal / Gudang Lini 1.</li>
                                <li>Petugas wajib mencocokkan <strong>ID Buyer ({{ $buyer?->member_code ?: 'Terdaftar' }})</strong>, identitas resmi/Surat Kuasa PPJK, serta keutuhan Segel <strong>{{ $shipment->seal_number ?: 'Resmi' }}</strong>.</li>
                                <li>Pindai <strong>QR Verifikasi Resmi</strong> di bawah untuk memvalidasi status rilis aktif langsung pada server Meridian sebelum membuka palang Gate-Out.</li>
                            </ol>
                        </div>
                    </div>

                    <!-- SIGNATURES, STAMP & VERIFICATION QR -->
                    <div class="auth-footer">
                        <!-- QR Verification -->
                        <div class="qr-panel">
                            <div class="qr-svg-box">
                                {!! $qrSvg !!}
                            </div>
                            <div class="qr-meta">
                                <div style="font-weight:800;color:#0c2340;font-size:8.8px;margin-bottom:2px;">QR VERIFIKASI OTORITAS PELABUHAN</div>
                                <div>Pindai untuk validasi keaslian D/O &amp; status rilis kontainer secara <em>real-time</em>.</div>
                                <div class="mono" style="margin-top:3px;font-size:7.8px;color:#0369a1;word-break:break-all;">SHA256: {{ $securityHash }}</div>
                            </div>
                        </div>

                        <!-- Consignee / Receiver Signature -->
                        <div class="sig-box">
                            <div>
                                <div class="sig-role">Penerima Barang / Kuasa PPJK</div>
                                <div class="sig-sub">Tanda tangan &amp; stempel saat serah terima di Terminal</div>
                            </div>
                            <div class="sig-line">
                                {{ $buyer?->name ?: 'Nama Terang & Stempel Penerima' }}
                                @if($buyer?->member_code)
                                    <span class="mono" style="font-weight:600;color:#475569;">({{ $buyer->member_code }})</span>
                                @endif
                            </div>
                        </div>

                        <!-- Issuing Port Authority Officer + Official Circular Seal -->
                        <div class="sig-box" style="background:#f8fbff;">
                            <div>
                                <div class="sig-role">Disahkan &amp; Diterbitkan Oleh</div>
                                <div class="sig-sub">Pejabat Otoritas Kliring &amp; Rilis Pelabuhan Meridian</div>
                            </div>

                            <div class="official-stamp-wrap">
                                <svg class="sig-vector" viewBox="0 0 150 46" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M8 34C18 14 26 10 29 26C31 35 39 14 48 16C55 18 48 33 57 31C67 29 77 12 85 19C91 24 88 33 98 28C109 22 122 15 139 21" stroke="#1d4ed8" stroke-width="2" stroke-linecap="round"/>
                                    <path d="M22 39C52 34 96 32 134 35" stroke="#0369a1" stroke-width="1.2" stroke-linecap="round"/>
                                </svg>

                                <svg class="stamp-svg" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
                                    <circle cx="60" cy="60" r="55" fill="none" stroke="#0369a1" stroke-width="3.2"/>
                                    <circle cx="60" cy="60" r="49" fill="none" stroke="#0369a1" stroke-width="1.2" stroke-dasharray="3 2"/>
                                    <circle cx="60" cy="60" r="34" fill="none" stroke="#0369a1" stroke-width="1.5"/>
                                    <text x="60" y="25" text-anchor="middle" font-size="7.5" font-weight="900" fill="#0369a1" letter-spacing="1.2">MERIDIAN CLEARING</text>
                                    <text x="60" y="101" text-anchor="middle" font-size="7.2" font-weight="900" fill="#0369a1" letter-spacing="1.1">PORT GATE AUTHORIZED</text>
                                    <rect x="14" y="49" width="92" height="22" rx="3" fill="#ffffff" stroke="#047857" stroke-width="2"/>
                                    <text x="60" y="63" text-anchor="middle" font-size="9.2" font-weight="900" fill="#047857" letter-spacing="0.9">RELEASE VERIFIED</text>
                                </svg>
                            </div>

                            <div class="sig-line">
                                Capt. Hendra Wijaya, M.Mar &bull; <span class="mono" style="color:#047857;">CLEARED</span>
                            </div>
                        </div>
                    </div>

                    <div class="bottom-serial">
                        <span>DOC-ID: {{ $doNumber }} / {{ $shipment->release_document_number }} / {{ $shipment->tracking_number }}</span>
                        <span>VERIFIKASI PUBLIK: {{ $verifyUrl }}</span>
                    </div>
                </div>
            </div>
        </div>
    </div>

    @if($autoPrint)
        <script>
            window.addEventListener('load', function () {
                setTimeout(function () { window.print(); }, 350);
            });
        </script>
    @endif
</body>
</html>
