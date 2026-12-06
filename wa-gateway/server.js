import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.join(__dirname, 'auth_info');

// Load WA_GATEWAY_* settings cleanly from parent Laravel .env when launched directly
try {
  const parentEnv = path.join(__dirname, '..', '.env');
  if (fs.existsSync(parentEnv)) {
    for (const line of fs.readFileSync(parentEnv, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(WA_GATEWAY_PORT|WA_GATEWAY_HOST|WA_GATEWAY_SECRET|WA_LOG_LEVEL)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '').trim();
      }
    }
  }
} catch {}

const PORT = Number(process.env.WA_GATEWAY_PORT || 3001);
const HOST = process.env.WA_GATEWAY_HOST || '127.0.0.1';
const SECRET = String(process.env.WA_GATEWAY_SECRET || '').trim();

const logger = pino({ level: process.env.WA_LOG_LEVEL || 'warn' });

const gateway = {
  status: 'disconnected', // disconnected | connecting | qr | connected | logged_out | error
  connected: false,
  qrDataUrl: null,
  phoneNumber: null,
  pushName: null,
  lastError: null,
  messagesSent: 0,
  updatedAt: new Date().toISOString(),
  sock: null,
  starting: false,
  manualDisconnect: false,
};

function touchState(patch = {}) {
  Object.assign(gateway, patch, { updatedAt: new Date().toISOString() });
}

function clearAuthFolder() {
  try {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }
}

function hasSavedSession() {
  return fs.existsSync(path.join(AUTH_DIR, 'creds.json'));
}

function extractPhoneFromJid(jid) {
  if (!jid) return null;
  const raw = String(jid).split('@')[0] || '';
  return raw.split(':')[0] || null;
}

async function startSocket({ fresh = false } = {}) {
  if (gateway.starting) {
    return;
  }
  gateway.starting = true;
  gateway.manualDisconnect = false;

  try {
    if (fresh) {
      if (gateway.sock) {
        try {
          gateway.sock.end(undefined);
        } catch {}
        gateway.sock = null;
      }
      clearAuthFolder();
    }

    fs.mkdirSync(AUTH_DIR, { recursive: true });
    touchState({ status: 'connecting', connected: false, lastError: null, qrDataUrl: null });

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest?.version;
    } catch {
      version = undefined;
    }

    const sock = makeWASocket({
      version,
      logger,
      auth: state,
      browser: Browsers.ubuntu('Meridian Admin'),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });

    gateway.sock = sock;
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          const dataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
          touchState({ status: 'qr', connected: false, qrDataUrl: dataUrl, lastError: null });
        } catch (err) {
          touchState({ status: 'error', lastError: err?.message || 'QR generation error' });
        }
      }

      if (connection === 'open') {
        const me = sock.user || {};
        touchState({
          status: 'connected',
          connected: true,
          qrDataUrl: null,
          phoneNumber: extractPhoneFromJid(me.id),
          pushName: me.name || me.verifiedName || 'Meridian WA Web',
          lastError: null,
        });
        console.log(`[WA-Gateway] Connected as ${gateway.phoneNumber || 'unknown'} (${gateway.pushName})`);
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const errMsg = lastDisconnect?.error?.message || 'Koneksi terputus';
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;

        gateway.sock = null;
        if (gateway.manualDisconnect) {
          touchState({
            status: 'disconnected',
            connected: false,
            qrDataUrl: null,
            phoneNumber: null,
            pushName: null,
          });
          return;
        }

        if (isLoggedOut) {
          clearAuthFolder();
          touchState({
            status: 'logged_out',
            connected: false,
            qrDataUrl: null,
            phoneNumber: null,
            pushName: null,
            lastError: 'Perangkat WA Web keluar (Logged out). Silakan hubungkan & scan QR ulang.',
          });
          return;
        }

        const shouldReconnect =
          statusCode === DisconnectReason.restartRequired ||
          statusCode === DisconnectReason.connectionLost ||
          statusCode === DisconnectReason.timedOut ||
          statusCode === DisconnectReason.connectionClosed ||
          statusCode === DisconnectReason.unavailableService;

        if (shouldReconnect) {
          touchState({ status: 'connecting', connected: false, lastError: errMsg });
          setTimeout(() => {
            startSocket({ fresh: false }).catch(() => {});
          }, 1800);
        } else {
          touchState({ status: 'error', connected: false, qrDataUrl: null, lastError: errMsg });
        }
      }
    });
  } catch (err) {
    touchState({
      status: 'error',
      connected: false,
      qrDataUrl: null,
      lastError: err?.message || 'Gagal memulai WebSocket WhatsApp',
    });
  } finally {
    gateway.starting = false;
  }
}

async function disconnectSocket() {
  gateway.manualDisconnect = true;
  if (gateway.sock) {
    try {
      await gateway.sock.logout('Admin disconnected WA Web session');
    } catch {
      try {
        gateway.sock.end(undefined);
      } catch {}
    }
    gateway.sock = null;
  }
  clearAuthFolder();
  touchState({
    status: 'disconnected',
    connected: false,
    qrDataUrl: null,
    phoneNumber: null,
    pushName: null,
    lastError: null,
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function getStatusSnapshot() {
  return {
    success: true,
    status: gateway.status,
    connected: gateway.connected,
    qr_data_url: gateway.qrDataUrl,
    phone_number: gateway.phoneNumber,
    push_name: gateway.pushName,
    last_error: gateway.lastError,
    messages_sent: gateway.messagesSent,
    updated_at: gateway.updatedAt,
  };
}

const server = http.createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];

  if (SECRET && url !== '/health') {
    const provided = String(req.headers['x-gateway-secret'] || '');
    if (provided !== SECRET) {
      return sendJson(res, 401, { success: false, message: 'Unauthorized gateway secret' });
    }
  }

  if (req.method === 'GET' && (url === '/health' || url === '/status')) {
    return sendJson(res, 200, getStatusSnapshot());
  }

  if (req.method === 'POST' && url === '/connect') {
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {}
    const fresh = Boolean(body.fresh) || (!gateway.connected && !hasSavedSession());
    startSocket({ fresh }).catch(() => {});
    return sendJson(res, 200, {
      success: true,
      message: 'Inisialisasi sesi WA Web dimulai.',
      ...getStatusSnapshot(),
    });
  }

  if (req.method === 'POST' && url === '/disconnect') {
    await disconnectSocket();
    return sendJson(res, 200, {
      success: true,
      message: 'Sesi WhatsApp Web berhasil diputus.',
      ...getStatusSnapshot(),
    });
  }

  if (req.method === 'POST' && (url === '/send-otp' || url === '/send-message')) {
    if (!gateway.connected || !gateway.sock) {
      return sendJson(res, 503, {
        success: false,
        message: 'WhatsApp Web belum terhubung. Silakan scan QR di Dasbor Admin → WA Web OTP terlebih dahulu.',
      });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { success: false, message: err.message });
    }

    const digits = String(body.phone || '').replace(/\D+/g, '');
    const message = String(body.message || '').trim();
    if (digits.length < 8 || !message) {
      return sendJson(res, 422, { success: false, message: 'Nomor tujuan dan isi pesan wajib diisi.' });
    }

    const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
    const jid = `${normalized}@s.whatsapp.net`;

    try {
      const check = await gateway.sock.onWhatsApp(normalized);
      if (Array.isArray(check) && check.length > 0 && check[0]?.exists === false) {
        return sendJson(res, 422, {
          success: false,
          message: `Nomor +${normalized} tidak terdaftar di WhatsApp aktif.`,
        });
      }

      const targetJid = (Array.isArray(check) && check[0]?.jid) || jid;
      const sent = await gateway.sock.sendMessage(targetJid, { text: message });
      gateway.messagesSent += 1;
      touchState();

      return sendJson(res, 200, {
        success: true,
        message_id: sent?.key?.id || null,
        to: normalized,
      });
    } catch (err) {
      return sendJson(res, 500, {
        success: false,
        message: err?.message || 'Gagal mengirim pesan WhatsApp.',
      });
    }
  }

  return sendJson(res, 404, { success: false, message: 'Endpoint not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`[WA-Gateway] Meridian WhatsApp Web OTP Worker listening at http://${HOST}:${PORT}`);
  if (hasSavedSession()) {
    console.log('[WA-Gateway] Existing WA session detected, reconnecting automatically...');
    startSocket({ fresh: false }).catch(() => {});
  }
});
