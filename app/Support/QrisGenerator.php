<?php

namespace App\Support;

use InvalidArgumentException;

/**
 * EMVCo Standard Indonesian Dynamic QRIS Payload + ISO/IEC 18004 QR Code SVG Generator.
 * Zero external dependencies; produces real scannable QR codes with CRC-16/CCITT-FALSE.
 */
class QrisGenerator
{
    /**
     * Single-block ISO/IEC 18004 Error Correction Level L specs for Versions 1..5:
     * [version => [size, dataCodewords, ecCodewords, alignmentCoords]]
     */
    private const VERSION_SPECS_L = [
        1 => [21, 19, 7, []],
        2 => [25, 34, 10, [6, 18]],
        3 => [29, 55, 15, [6, 22]],
        4 => [33, 80, 20, [6, 26]],
        5 => [37, 108, 26, [6, 30]],
        6 => [41, 136, 36, [6, 34]],      // 2 blocks of (68 data, 18 ec)
        7 => [45, 156, 40, [6, 22, 38]],  // 2 blocks of (78 data, 20 ec)
        8 => [49, 194, 48, [6, 24, 42]],  // 2 blocks of (97 data, 24 ec)
        9 => [53, 232, 60, [6, 26, 46]],  // 2 blocks of (116 data, 30 ec)
    ];

    /**
     * Build a dynamic EMVCo QRIS payload (Tag 00..63 with CRC-16/CCITT-FALSE).
     */
    public static function buildDynamicQrisPayload(
        string $invoiceCode,
        float $grossAmountIdr,
        string $nmid = 'ID1026008819201',
        string $merchantName = 'MERIDIAN CARGO',
        string $merchantCity = 'JAKARTA'
    ): string {
        $amountStr = (string) (int) round($grossAmountIdr);
        $cleanName = strtoupper(substr(preg_replace('/[^A-Za-z0-9 .&-]/', '', $merchantName) ?: 'MERIDIAN CARGO', 0, 25));
        $cleanCity = strtoupper(substr(preg_replace('/[^A-Za-z0-9 ]/', '', $merchantCity) ?: 'JAKARTA', 0, 15));
        $cleanRef = strtoupper(substr(preg_replace('/[^A-Za-z0-9-]/', '', $invoiceCode), -18));

        $merchantAccountInfo = self::tlv('00', 'ID.CO.QRIS.WWW')
            . self::tlv('01', substr($nmid, 0, 18))
            . self::tlv('03', 'UMI');

        $additionalData = self::tlv('01', $cleanRef);

        $body = self::tlv('00', '01')               // Payload Format Indicator
            . self::tlv('01', '12')                 // Point of Initiation Method: 12 = Dynamic QRIS
            . self::tlv('26', $merchantAccountInfo) // Merchant Account Info (QRIS Domestic)
            . self::tlv('52', '4789')               // MCC: Cargo / Escrow Services
            . self::tlv('53', '360')                // Currency: 360 = IDR
            . self::tlv('54', $amountStr)           // Transaction Amount (IDR)
            . self::tlv('58', 'ID')                 // Country Code: ID
            . self::tlv('59', $cleanName)           // Merchant Name
            . self::tlv('60', $cleanCity)           // Merchant City
            . self::tlv('62', $additionalData)      // Reference / Invoice ID
            . '6304';                               // CRC Tag + Length

        return $body . self::crc16CcittFalse($body);
    }

    public static function tlv(string $tag, string $value): string
    {
        return $tag . str_pad((string) strlen($value), 2, '0', STR_PAD_LEFT) . $value;
    }

    /**
     * Standard EMVCo CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF, uppercase 4-hex).
     */
    public static function crc16CcittFalse(string $data): string
    {
        $crc = 0xFFFF;
        $len = strlen($data);
        for ($i = 0; $i < $len; $i++) {
            $crc ^= (ord($data[$i]) << 8);
            for ($b = 0; $b < 8; $b++) {
                if (($crc & 0x8000) !== 0) {
                    $crc = (($crc << 1) ^ 0x1021) & 0xFFFF;
                } else {
                    $crc = ($crc << 1) & 0xFFFF;
                }
            }
        }

        return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }

    /**
     * Render an ISO/IEC 18004 scannable QR Code SVG for the given ASCII payload.
     */
    public static function renderSvg(string $payload, int $quietZone = 3): string
    {
        $matrix = self::encodeMatrix($payload);
        $size = count($matrix);
        $total = $size + ($quietZone * 2);

        $paths = [];
        for ($r = 0; $r < $size; $r++) {
            for ($c = 0; $c < $size; $c++) {
                if ($matrix[$r][$c] === 1) {
                    $x = $c + $quietZone;
                    $y = $r + $quietZone;
                    $paths[] = "M{$x},{$y}h1v1h-1z";
                }
            }
        }

        $d = implode('', $paths);

        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' . $total . ' ' . $total . '" shape-rendering="crispEdges" role="img" aria-label="Kode QRIS">'
            . '<rect width="' . $total . '" height="' . $total . '" fill="#ffffff"/>'
            . '<path d="' . $d . '" fill="#0f172a"/>'
            . '</svg>';
    }

    /**
     * Encode ASCII/UTF-8 byte string into an N x N QR module matrix (0 = light, 1 = dark).
     *
     * @return array<int, array<int, int>>
     */
    public static function encodeMatrix(string $payload): array
    {
        $bytes = array_values(unpack('C*', $payload));
        $byteLen = count($bytes);

        // Select smallest fitting version (Byte mode overhead = 4 mode bits + 8 length bits + 4 terminator = 2 bytes)
        $selectedVersion = null;
        foreach (self::VERSION_SPECS_L as $ver => $spec) {
            if ($byteLen + 2 <= $spec[1]) {
                $selectedVersion = $ver;
                break;
            }
        }
        if ($selectedVersion === null) {
            throw new InvalidArgumentException('QRIS payload exceeds supported QR capacity.');
        }

        [$size, $dataCapacity, $totalEc, $alignCoords] = self::VERSION_SPECS_L[$selectedVersion];

        // 1. Build bit stream: Byte mode (0100) + 8-bit count + payload bytes + terminator + pad bytes (0xEC, 0x11)
        $bits = [0, 1, 0, 0];
        self::appendBits($bits, $byteLen, 8);
        foreach ($bytes as $b) {
            self::appendBits($bits, $b, 8);
        }

        $maxDataBits = $dataCapacity * 8;
        $termLen = min(4, $maxDataBits - count($bits));
        for ($i = 0; $i < $termLen; $i++) {
            $bits[] = 0;
        }
        while (count($bits) % 8 !== 0) {
            $bits[] = 0;
        }

        $dataCodewords = [];
        for ($i = 0; $i < count($bits); $i += 8) {
            $val = 0;
            for ($j = 0; $j < 8; $j++) {
                $val = ($val << 1) | $bits[$i + $j];
            }
            $dataCodewords[] = $val;
        }

        $padToggle = true;
        while (count($dataCodewords) < $dataCapacity) {
            $dataCodewords[] = $padToggle ? 0xEC : 0x11;
            $padToggle = !$padToggle;
        }

        // 2. Reed-Solomon EC codewords & block interleaving
        if ($selectedVersion <= 5) {
            $ec = self::reedSolomonEncode($dataCodewords, $totalEc);
            $finalCodewords = array_merge($dataCodewords, $ec);
        } else {
            // Versions 6 & 7 Level L have exactly 2 equal blocks
            $halfData = intdiv($dataCapacity, 2);
            $halfEc = intdiv($totalEc, 2);
            $b1 = array_slice($dataCodewords, 0, $halfData);
            $b2 = array_slice($dataCodewords, $halfData, $halfData);
            $ec1 = self::reedSolomonEncode($b1, $halfEc);
            $ec2 = self::reedSolomonEncode($b2, $halfEc);

            $finalCodewords = [];
            for ($i = 0; $i < $halfData; $i++) {
                $finalCodewords[] = $b1[$i];
                $finalCodewords[] = $b2[$i];
            }
            for ($i = 0; $i < $halfEc; $i++) {
                $finalCodewords[] = $ec1[$i];
                $finalCodewords[] = $ec2[$i];
            }
        }

        // 3. Initialize module grid & function reservation mask
        $modules = array_fill(0, $size, array_fill(0, $size, 0));
        $isFunc = array_fill(0, $size, array_fill(0, $size, false));

        // Finder patterns + separators
        self::placeFinder($modules, $isFunc, 0, 0, $size);
        self::placeFinder($modules, $isFunc, 0, $size - 7, $size);
        self::placeFinder($modules, $isFunc, $size - 7, 0, $size);

        // Timing patterns
        for ($i = 8; $i < $size - 8; $i++) {
            $bit = ($i % 2 === 0) ? 1 : 0;
            if (!$isFunc[6][$i]) {
                $modules[6][$i] = $bit;
                $isFunc[6][$i] = true;
            }
            if (!$isFunc[$i][6]) {
                $modules[$i][6] = $bit;
                $isFunc[$i][6] = true;
            }
        }

        // Alignment patterns
        $acCount = count($alignCoords);
        for ($i = 0; $i < $acCount; $i++) {
            for ($j = 0; $j < $acCount; $j++) {
                if (($i === 0 && $j === 0) || ($i === 0 && $j === $acCount - 1) || ($i === $acCount - 1 && $j === 0)) {
                    continue;
                }
                self::placeAlignment($modules, $isFunc, $alignCoords[$i], $alignCoords[$j]);
            }
        }

        // Dark module & reserve format info areas
        $modules[$size - 8][8] = 1;
        $isFunc[$size - 8][8] = true;

        for ($i = 0; $i <= 8; $i++) {
            if ($i < $size) {
                $isFunc[8][$i] = true;
                $isFunc[$i][8] = true;
            }
        }
        for ($i = 0; $i < 8; $i++) {
            $isFunc[8][$size - 1 - $i] = true;
            $isFunc[$size - 1 - $i][8] = true;
        }

        // Version 7 requires 6x3 version info blocks
        if ($selectedVersion >= 7) {
            self::placeVersionInfo($modules, $isFunc, $selectedVersion, $size);
        }

        // 4. Zigzag data bit placement
        $allBits = [];
        foreach ($finalCodewords as $cw) {
            self::appendBits($allBits, $cw, 8);
        }

        $bitIdx = 0;
        $bitTotal = count($allBits);
        $upward = true;
        for ($right = $size - 1; $right >= 1; $right -= 2) {
            if ($right === 6) {
                $right = 5;
            }
            for ($vert = 0; $vert < $size; $vert++) {
                $r = $upward ? ($size - 1 - $vert) : $vert;
                for ($j = 0; $j < 2; $j++) {
                    $c = $right - $j;
                    if (!$isFunc[$r][$c]) {
                        $modules[$r][$c] = ($bitIdx < $bitTotal) ? $allBits[$bitIdx] : 0;
                        $bitIdx++;
                    }
                }
            }
            $upward = !$upward;
        }

        // 5. Apply mask pattern 0 ((r + c) % 2 === 0) and write BCH format info bits for Level L (01) + Mask 0 (000)
        for ($r = 0; $r < $size; $r++) {
            for ($c = 0; $c < $size; $c++) {
                if (!$isFunc[$r][$c] && (($r + $c) % 2 === 0)) {
                    $modules[$r][$c] ^= 1;
                }
            }
        }

        self::placeFormatBits($modules, 0b01, 0, $size);

        return $modules;
    }

    private static function appendBits(array &$bits, int $val, int $len): void
    {
        for ($i = $len - 1; $i >= 0; $i--) {
            $bits[] = ($val >> $i) & 1;
        }
    }

    private static function placeFinder(array &$modules, array &$isFunc, int $top, int $left, int $size): void
    {
        for ($dr = -1; $dr <= 7; $dr++) {
            for ($dc = -1; $dc <= 7; $dc++) {
                $r = $top + $dr;
                $c = $left + $dc;
                if ($r < 0 || $r >= $size || $c < 0 || $c >= $size) {
                    continue;
                }
                $inOuter = ($dr >= 0 && $dr <= 6 && $dc >= 0 && $dc <= 6);
                $onBorder = ($dr === 0 || $dr === 6 || $dc === 0 || $dc === 6);
                $inCenter = ($dr >= 2 && $dr <= 4 && $dc >= 2 && $dc <= 4);
                $modules[$r][$c] = ($inOuter && ($onBorder || $inCenter)) ? 1 : 0;
                $isFunc[$r][$c] = true;
            }
        }
    }

    private static function placeAlignment(array &$modules, array &$isFunc, int $centerR, int $centerC): void
    {
        for ($dr = -2; $dr <= 2; $dr++) {
            for ($dc = -2; $dc <= 2; $dc++) {
                $r = $centerR + $dr;
                $c = $centerC + $dc;
                $dist = max(abs($dr), abs($dc));
                $modules[$r][$c] = ($dist !== 1) ? 1 : 0;
                $isFunc[$r][$c] = true;
            }
        }
    }

    private static function placeFormatBits(array &$modules, int $ecFormatBits, int $mask, int $size): void
    {
        $data = ($ecFormatBits << 3) | $mask;
        $rem = $data;
        for ($i = 0; $i < 10; $i++) {
            $rem = ($rem << 1) ^ ((($rem >> 9) & 1) * 0x537);
        }
        $bits = (($data << 10) | $rem) ^ 0x5412;

        // First copy around top-left finder (bit 14 = MSB at (8,0) .. bit 0 = LSB at (0,8))
        for ($i = 0; $i <= 5; $i++) {
            $modules[8][$i] = ($bits >> (14 - $i)) & 1;
        }
        $modules[8][7] = ($bits >> 8) & 1;
        $modules[8][8] = ($bits >> 7) & 1;
        $modules[7][8] = ($bits >> 6) & 1;
        for ($i = 0; $i <= 5; $i++) {
            $modules[5 - $i][8] = ($bits >> $i) & 1;
        }

        // Second copy: bottom-left vertical (bits 14..8) & top-right horizontal (bits 7..0)
        for ($i = 0; $i < 7; $i++) {
            $modules[$size - 1 - $i][8] = ($bits >> (14 - $i)) & 1;
        }
        for ($i = 0; $i < 8; $i++) {
            $modules[8][$size - 8 + $i] = ($bits >> (7 - $i)) & 1;
        }
    }

    private static function placeVersionInfo(array &$modules, array &$isFunc, int $version, int $size): void
    {
        $rem = $version;
        for ($i = 0; $i < 12; $i++) {
            $rem = ($rem << 1) ^ ((($rem >> 11) & 1) * 0x1F25);
        }
        $bits = ($version << 12) | $rem;
        for ($i = 0; $i < 18; $i++) {
            $bit = ($bits >> $i) & 1;
            $a = $size - 11 + ($i % 3);
            $b = intdiv($i, 3);
            $modules[$b][$a] = $bit;
            $isFunc[$b][$a] = true;
            $modules[$a][$b] = $bit;
            $isFunc[$a][$b] = true;
        }
    }

    /**
     * Reed-Solomon error correction over GF(256) with primitive polynomial 0x11D.
     *
     * @param list<int> $data
     * @return list<int>
     */
    private static function reedSolomonEncode(array $data, int $degree): array
    {
        // Build generator polynomial coefficients
        $gen = array_fill(0, $degree, 0);
        $gen[$degree - 1] = 1;
        $root = 1;
        for ($i = 0; $i < $degree; $i++) {
            for ($j = 0; $j < $degree; $j++) {
                $gen[$j] = self::gfMul($gen[$j], $root);
                if ($j + 1 < $degree) {
                    $gen[$j] ^= $gen[$j + 1];
                }
            }
            $root = self::gfMul($root, 0x02);
        }

        $result = array_fill(0, $degree, 0);
        foreach ($data as $byte) {
            $factor = $byte ^ $result[0];
            array_shift($result);
            $result[] = 0;
            for ($j = 0; $j < $degree; $j++) {
                $result[$j] ^= self::gfMul($gen[$j], $factor);
            }
        }

        return $result;
    }

    private static function gfMul(int $x, int $y): int
    {
        $z = 0;
        for ($i = 7; $i >= 0; $i--) {
            $z = ($z << 1) ^ ((($z >> 7) & 1) * 0x11D);
            $z ^= (($y >> $i) & 1) * $x;
        }

        return $z & 0xFF;
    }
}
