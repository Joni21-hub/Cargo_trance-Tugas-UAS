<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Surat Pengambilan Belum Aktif — {{ $shipment->tracking_number }}</title>
    <style>
        body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
            background: radial-gradient(circle at 20% 20%, #0d274c 0%, #050b18 70%);
            color: #f8fafc;
            padding: 24px;
        }
        .card {
            max-width: 540px;
            background: rgba(15, 29, 56, 0.85);
            border: 1px solid rgba(125, 211, 252, 0.28);
            border-radius: 18px;
            padding: 32px;
            box-shadow: 0 24px 60px rgba(0,0,0,0.5);
            text-align: center;
        }
        .badge {
            display: inline-block;
            padding: 5px 12px;
            border-radius: 999px;
            background: rgba(245, 158, 11, 0.18);
            border: 1px solid rgba(251, 191, 36, 0.45);
            color: #fde68a;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 0.04em;
            margin-bottom: 14px;
        }
        h1 { font-size: 20px; margin: 0 0 10px; }
        p { font-size: 14px; line-height: 1.6; color: #cbd5e1; margin: 0 0 22px; }
        .btn {
            display: inline-block;
            padding: 11px 22px;
            border-radius: 10px;
            background: linear-gradient(135deg, #0284c7, #2563eb);
            color: #fff;
            text-decoration: none;
            font-weight: 700;
            font-size: 14px;
        }
    </style>
</head>
<body>
    <div class="card">
        <div class="badge">DOKUMEN PENGAMBILAN TERKUNCI</div>
        <h1>Surat Pengambilan Barang Pelabuhan Belum Dapat Diunduh</h1>
        <p>
            Sesuai prosedur keamanan perdagangan internasional Meridian, <strong>Delivery Order (D/O) &amp; Telex Release B/L</strong> untuk resi
            <strong>{{ $shipment->tracking_number }}</strong> baru dibuka otomatis setelah pembayaran <strong>Rekening Jaminan (Escrow)</strong> disetorkan atau diterbitkan resmi oleh Operator/Pengirim.
        </p>
        <a href="/buyer" class="btn">&larr; Kembali ke Portal Buyer &amp; Selesaikan Jaminan</a>
    </div>
</body>
</html>
