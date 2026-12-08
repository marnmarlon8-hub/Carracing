'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT_DIR = path.resolve(__dirname, '..');

/* ==========================================================================
   1. Environment Loader (Zero External Dependencies)
   ========================================================================== */
function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnv(path.join(ROOT_DIR, '.env'));

const HOST = process.env.HOST === 'localhost' ? 'localhost' : '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);
const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const IS_PROD = process.env.NODE_ENV === 'production';

/* ==========================================================================
   2. Security Constants, Rate Limiter & Crypto Helpers
   ========================================================================== */
const ALLOWED_METHODS = new Set(['GET', 'POST']);
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 256 * 1024;
const MAX_REGISTER_BODY_BYTES = 2500 * 1024;
const MAX_PROOF_BYTES = 1500 * 1024;
const CRYPTO_WALLETS = {
  BTC: {
    asset: 'BTC',
    network: 'Bitcoin',
    address: 'bc1q7dvkazyee6nxvfprpdzlewy38w7spr80lkdy7r',
  },
  LTC: {
    asset: 'LTC',
    network: 'Litecoin',
    address: 'LamtCK92gLNQhBF7ykW9tvnd42JpAiMqoQ',
  },
  'USDT-ERC20': {
    asset: 'USDT',
    network: 'USDT (Ethereum ERC-20)',
    address: '0x52A8B045887a5CaDb603Cf4047AA5f8BbeD0a8e5',
  },
  'USDT-TRC20': {
    asset: 'USDT',
    network: 'USDT (Tron TRC-20)',
    address: 'TAASG6fpin4DhNpAoJZNVad3KmsoqKHW1P',
  },
};
const rateBuckets = new Map();

function checkRateLimit(bucketKey, maxHits, windowMs) {
  const now = Date.now();
  const entry = rateBuckets.get(bucketKey);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxHits) return false;
  entry.count += 1;
  return true;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (!k) continue;
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function isRequestHttps(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return IS_PROD || proto.includes('https');
}

function getCookieName(req) {
  // TODO(security): Over plain local HTTP (http://127.0.0.1), browsers reject Secure/__Host- cookies.
  // Production deployments behind TLS automatically use __Host-cotfa_sid with Secure + HttpOnly.
  return isRequestHttps(req) ? '__Host-cotfa_sid' : 'cotfa_sid';
}

function buildCookieHeader(req, name, value, maxAgeSeconds) {
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isRequestHttps(req)) attrs.push('Secure');
  return attrs.join('; ');
}

function applySecurityHeaders(res, isApiOrAdmin) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const cspPolicy = isApiOrAdmin
    ? "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://i.ytimg.com https://i1.ytimg.com https://i3.ytimg.com; frame-src https://www.youtube-nocookie.com https://www.youtube.com; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"
    : "default-src 'self'; script-src 'self' https://embed.tawk.to https://*.tawk.to; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://embed.tawk.to https://*.tawk.to; font-src 'self' https://fonts.gstatic.com https://embed.tawk.to https://*.tawk.to; img-src 'self' data: blob: https://i.ytimg.com https://i1.ytimg.com https://i3.ytimg.com https://embed.tawk.to https://*.tawk.to https://tawk.to; connect-src 'self' https://embed.tawk.to https://*.tawk.to wss://*.tawk.to; frame-src https://www.youtube-nocookie.com https://www.youtube.com https://embed.tawk.to https://*.tawk.to; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self' https://*.tawk.to";
  res.setHeader('Content-Security-Policy', cspPolicy);
  if (isApiOrAdmin) {
    res.setHeader('Cache-Control', 'no-store');
  }
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  applySecurityHeaders(res, true);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return (req.socket && req.socket.remoteAddress) || '127.0.0.1';
}

function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  if (req.body !== undefined) {
    if (Buffer.isBuffer(req.body)) {
      const raw = req.body.toString('utf8');
      if (raw.length > maxBytes) return Promise.reject(new Error('PAYLOAD_TOO_LARGE'));
      try {
        return Promise.resolve(raw ? JSON.parse(raw) : {});
      } catch {
        return Promise.reject(new Error('INVALID_JSON'));
      }
    }
    if (typeof req.body === 'string') {
      if (req.body.length > maxBytes) return Promise.reject(new Error('PAYLOAD_TOO_LARGE'));
      try {
        return Promise.resolve(req.body ? JSON.parse(req.body) : {});
      } catch {
        return Promise.reject(new Error('INVALID_JSON'));
      }
    }
    if (typeof req.body === 'object' && req.body !== null) {
      return Promise.resolve(req.body);
    }
  }
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', () => reject(new Error('READ_ERROR')));
  });
}

function validateImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.trim().match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const subtype = match[1];
  const b64 = match[2];
  const buf = Buffer.from(b64, 'base64');
  if (!buf.length || buf.length > MAX_PROOF_BYTES) return null;
  if (subtype === 'png' && !(buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)) {
    return null;
  }
  if (subtype === 'jpeg' && !(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) {
    return null;
  }
  if (
    subtype === 'webp' &&
    !(buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP')
  ) {
    return null;
  }
  return `data:image/${subtype};base64,${buf.toString('base64')}`;
}

function escapeEmailHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildBrandedEmailHtml({
  badgeText,
  badgeBg = '#e0f2fe',
  badgeColor = '#075985',
  heading,
  greetingName,
  introText,
  rows = [],
  noteTitle = '',
  noteBody = '',
  noteBg = '#f8fafc',
  noteBorder = '#1e345d',
  ctaLabel = 'Track Entry Status & Notifications',
  ctaHref = 'https://championkartingacademy.com/register.html#entry-status',
}) {
  const safeRowsHtml = rows
    .filter((r) => r && r.label && r.value !== undefined && r.value !== null && String(r.value).trim() !== '')
    .map(
      (r) => `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#475569;font-size:13px;font-weight:600;width:38%;vertical-align:top;">${escapeEmailHtml(r.label)}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:700;vertical-align:top;">${escapeEmailHtml(r.value)}</td>
      </tr>`
    )
    .join('');

  const noteHtml =
    noteTitle || noteBody
      ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0 0;background:${escapeEmailHtml(noteBg)};border-left:4px solid ${escapeEmailHtml(noteBorder)};border-radius:6px;">
        <tr>
          <td style="padding:14px 16px;">
            ${noteTitle ? `<div style="font-size:13px;font-weight:800;color:#0d1b35;margin:0 0 6px;text-transform:uppercase;letter-spacing:0.04em;">${escapeEmailHtml(noteTitle)}</div>` : ''}
            ${noteBody ? `<div style="font-size:14px;line-height:1.55;color:#1e293b;margin:0;">${escapeEmailHtml(noteBody)}</div>` : ''}
          </td>
        </tr>
      </table>`
      : '';

  const ctaHtml = ctaHref
    ? `
      <div style="margin:24px 0 8px;text-align:center;">
        <a href="${escapeEmailHtml(ctaHref)}" style="display:inline-block;background:#0d1b35;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:12px 24px;border-radius:8px;letter-spacing:0.02em;">${escapeEmailHtml(ctaLabel)}</a>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeEmailHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#0d1b35;padding:24px 28px;border-bottom:4px solid #5bc4f0;">
              <div style="font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#5bc4f0;margin-bottom:6px;">CHAMPIONS OF THE FUTURE ACADEMY PROGRAM</div>
              <div style="font-size:20px;font-weight:800;color:#ffffff;line-height:1.25;">Official Driver &amp; Race Office Notification</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              ${
                badgeText
                  ? `<div style="display:inline-block;background-color:${escapeEmailHtml(badgeBg)};color:${escapeEmailHtml(badgeColor)};font-size:12px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;padding:6px 12px;border-radius:999px;margin-bottom:16px;">${escapeEmailHtml(badgeText)}</div>`
                  : ''
              }
              <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:800;color:#0d1b35;">${escapeEmailHtml(heading)}</h1>
              <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#1e293b;">Hello <strong>${escapeEmailHtml(greetingName)}</strong>,</p>
              <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">${escapeEmailHtml(introText)}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:8px;border-collapse:collapse;background-color:#ffffff;">
                ${safeRowsHtml}
              </table>
              ${noteHtml}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:20px 28px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
              <div style="font-weight:700;color:#0d1b35;margin-bottom:4px;">Champions of the Future Academy Program — Race Office</div>
              <div>Website: <a href="https://championkartingacademy.com" style="color:#0284c7;text-decoration:none;">championkartingacademy.com</a> &bull; Email: <a href="mailto:contact@championkartingacademy.com" style="color:#0284c7;text-decoration:none;">contact@championkartingacademy.com</a></div>
              <div>WhatsApp Support: +1 (438) 702-9995</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendNotificationEmail({ to, subject, textBody, htmlBody, replyTo }) {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  const fromEmail = (process.env.EMAIL_FROM || 'Champions of the Future Academy <contact@championkartingacademy.com>').trim();
  const replyAddress = (replyTo || 'contact@championkartingacademy.com').trim();

  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [to],
          reply_to: replyAddress,
          subject,
          text: textBody,
          html: htmlBody,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.error(`[Resend] Email delivery failed (HTTP ${res.status}): ${errText.slice(0, 200)}`);
        return { sent: false, status: 'failed', provider: 'resend' };
      }
      return { sent: true, status: 'sent', provider: 'resend' };
    } catch (err) {
      console.error(`[Resend] Email request error: ${err && err.message ? err.message : 'unknown'}`);
      return { sent: false, status: 'failed', provider: 'resend' };
    }
  }

  if (brevoKey) {
    try {
      const senderEmail = fromEmail.includes('<')
        ? fromEmail.slice(fromEmail.indexOf('<') + 1, fromEmail.indexOf('>')).trim()
        : fromEmail;
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'Champions of the Future Academy', email: senderEmail },
          to: [{ email: to }],
          replyTo: { email: replyAddress },
          subject,
          textContent: textBody,
          htmlContent: htmlBody,
        }),
      });
      return { sent: res.ok, status: res.ok ? 'sent' : 'failed', provider: 'brevo' };
    } catch {
      return { sent: false, status: 'failed', provider: 'brevo' };
    }
  }

  return { sent: false, status: 'not_configured', provider: null };
}

/* ==========================================================================
   3. Supabase PostgREST BFF Client (Server-Side Only)
   ========================================================================== */
async function sbFetch(tableAndQuery, options = {}) {
  const url = `${SUPABASE_URL}/rest/v1/${tableAndQuery}`;
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    Accept: 'application/json',
    ...options.headers,
  };
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`SUPABASE_${res.status}`);
  }
  return text ? JSON.parse(text) : [];
}

function isNonEmptyStr(v, maxLen = 200) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= maxLen;
}

function cleanStr(v, maxLen = 200) {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : '';
}

function isValidEmail(v) {
  return typeof v === 'string' && v.trim().length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

function isValidUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/* ==========================================================================
   4. Admin Auth Middleware & Audit Logger
   ========================================================================== */
async function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req);
  const rawSid = cookies[getCookieName(req)] || cookies.cotfa_sid || cookies['__Host-cotfa_sid'];
  if (!rawSid || rawSid.length < 32) return null;

  const tokenHash = hashToken(rawSid);
  const qs = new URLSearchParams({
    select: 'id,user_id,csrf_token,expires_at',
    token_hash: `eq.${tokenHash}`,
    limit: '1',
  });
  const sessions = await sbFetch(`admin_sessions?${qs.toString()}`);
  const session = sessions[0];
  if (!session) return null;

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await sbFetch(`admin_sessions?id=eq.${encodeURIComponent(session.id)}`, { method: 'DELETE' });
    return null;
  }

  const uQs = new URLSearchParams({
    select: 'id,email,full_name,role,is_active',
    id: `eq.${session.user_id}`,
    limit: '1',
  });
  const users = await sbFetch(`admin_users?${uQs.toString()}`);
  const user = users[0];
  if (!user || !user.is_active) return null;

  return { session, user };
}

function verifyCsrf(req, session) {
  const headerToken = req.headers['x-csrf-token'];
  if (typeof headerToken !== 'string' || headerToken.length !== session.csrf_token.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(headerToken), Buffer.from(session.csrf_token));
}

async function logAdminAction(adminEmail, action, targetTable, targetId, summary) {
  try {
    await sbFetch('admin_audit_logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: [
        {
          admin_email: adminEmail,
          action: cleanStr(action, 60),
          target_table: cleanStr(targetTable, 60),
          target_id: targetId ? cleanStr(String(targetId), 80) : null,
          summary: cleanStr(summary, 300),
        },
      ],
    });
  } catch {
    // Non-blocking audit log failure
  }
}

/* ==========================================================================
   5. API Route Handlers
   ========================================================================== */
async function handlePublicBootstrap(res) {
  const [series, rounds, results, news, faqs, videos, gallery, settings, entries] = await Promise.all([
    sbFetch('championship_series?is_active=eq.true&order=sort_order.asc'),
    sbFetch('race_rounds?order=sort_order.asc'),
    sbFetch('race_results?order=sort_order.asc'),
    sbFetch('news_articles?is_published=eq.true&order=sort_order.asc'),
    sbFetch('faq_items?is_published=eq.true&order=sort_order.asc'),
    sbFetch('video_highlights?is_published=eq.true&order=sort_order.asc'),
    sbFetch('gallery_photos?is_published=eq.true&order=sort_order.asc'),
    sbFetch('site_settings?select=setting_key,setting_value'),
    sbFetch('driver_entries?select=series_slug,class_name,entry_status&entry_status=neq.cancelled'),
  ]);

  const countsBySeriesClass = {};
  for (const row of entries) {
    const k = `${row.series_slug}::${row.class_name}`;
    countsBySeriesClass[k] = (countsBySeriesClass[k] || 0) + 1;
  }

  const settingsMap = {};
  for (const s of settings) {
    settingsMap[s.setting_key] = s.setting_value;
  }

  sendJson(res, 200, {
    series,
    rounds,
    results,
    news,
    faqs,
    videos,
    gallery,
    settings: settingsMap,
    entryCounts: countsBySeriesClass,
  });
}

async function handlePublicRegister(req, res, clientIp) {
  if (!checkRateLimit(`pub_reg:${clientIp}`, 20, 15 * 60 * 1000)) {
    return sendJson(res, 429, { error: 'Too many registration requests. Please try again later.' });
  }
  const body = await readJsonBody(req, MAX_REGISTER_BODY_BYTES);

  const seriesSlug = cleanStr(body.series, 40);
  const className = cleanStr(body.category, 40);
  const paymentPlan = body.paymentPlan === 'round' ? 'round' : 'advance';
  const paymentMethod = body.paymentMethod === 'Crypto' ? 'Crypto' : 'Bank Transfer';

  const validClasses = ['Mini 60', 'OK-N Junior', 'OK-N Senior'];
  if (!seriesSlug || !validClasses.includes(className)) {
    return sendJson(res, 400, { error: 'Invalid championship series or competition class.' });
  }

  let cryptoChoice = null;
  let paymentProofData = null;
  let paymentProofName = null;
  const cryptoTxHash = cleanStr(body.cryptoTxHash, 140) || null;

  if (paymentMethod === 'Crypto') {
    const networkKey = cleanStr(body.cryptoNetworkKey, 30);
    cryptoChoice = CRYPTO_WALLETS[networkKey] || null;
    if (!cryptoChoice) {
      return sendJson(res, 400, {
        error: 'Please select a valid crypto network (Bitcoin, Litecoin, USDT Ethereum ERC-20, or USDT Tron TRC-20).',
      });
    }
  }
  paymentProofData = validateImageDataUrl(body.paymentProofData);
  if (!paymentProofData) {
    return sendJson(res, 400, {
      error: 'Please upload a valid payment screenshot image (PNG, JPG, or WEBP under 1.5 MB).',
    });
  }
  paymentProofName =
    cleanStr(body.paymentProofName, 120) ||
    (paymentMethod === 'Crypto' ? 'crypto-payment-proof.png' : 'bank-transfer-proof.png');

  const seriesRows = await sbFetch(
    `championship_series?slug=eq.${encodeURIComponent(seriesSlug)}&is_active=eq.true&limit=1`
  );
  const seriesCfg = seriesRows[0];
  if (!seriesCfg) {
    return sendJson(res, 400, { error: 'Selected championship series is currently unavailable.' });
  }

  const requiredFields = [
    ['firstName', 60], ['lastName', 60], ['licenseType', 80], ['licenseCountry', 60],
    ['dob', 20], ['driverCity', 60], ['driverCountry', 60], ['phone', 30], ['gender', 30],
    ['suitSize', 20], ['competitorName', 80], ['competitorRep', 80], ['competitorCity', 60],
    ['competitorCountry', 60], ['competitorPhone', 30], ['billingName', 80],
    ['billingPhone', 30], ['billingAddress', 120], ['billingZip', 20],
    ['billingCity', 60], ['billingCountry', 60],
  ];

  for (const [field, maxLen] of requiredFields) {
    if (!isNonEmptyStr(body[field], maxLen)) {
      return sendJson(res, 400, { error: `Missing or invalid required field: ${field}.` });
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanStr(body.dob, 20))) {
    return sendJson(res, 400, { error: 'Date of birth must be in YYYY-MM-DD format.' });
  }
  if (!isValidEmail(body.email) || !isValidEmail(body.competitorEmail) || !isValidEmail(body.billingEmail)) {
    return sendJson(res, 400, { error: 'Valid email addresses are required for Driver, Competitor, and Billing.' });
  }
  if (body.consentRegulations !== true || body.consentPrivacy !== true) {
    return sendJson(res, 400, { error: 'Both Regulations Agreement and Privacy Consent must be accepted.' });
  }

  // Server-authoritative 1,000 EUR registration checkout fee
  const feeObj = (seriesCfg.fees_json || {})[className];
  if (!feeObj) {
    return sendJson(res, 400, { error: 'Fee schedule unavailable for selected class.' });
  }
  const currency = 'EUR';
  const registrationPrice = Number(seriesCfg.deposit_amount) > 0 ? Number(seriesCfg.deposit_amount) : 1000;
  const discountRate = Number(seriesCfg.discount_rate || 0);
  const discountAmount = 0;
  const totalAmount = registrationPrice;
  const depositAmount = registrationPrice;

  // Check grid capacity to decide initial status
  const existing = await sbFetch(
    `driver_entries?select=id&series_slug=eq.${encodeURIComponent(seriesSlug)}&class_name=eq.${encodeURIComponent(className)}&entry_status=in.(pending,confirmed)`
  );
  const isCapacityWarning = seriesCfg.capacity_warning_class && seriesCfg.capacity_warning_class === className;
  const isFull = existing.length >= Number(seriesCfg.grid_limit || 36) || isCapacityWarning;
  const entryStatus = isFull ? 'waitlist' : 'pending';
  const verificationStatus = 'proof_submitted';
  const notifTitle = 'Payment Screenshot Submitted — Pending Verification';
  const notifMessage =
    paymentMethod === 'Crypto'
      ? `We received your ${totalAmount} ${currency} payment screenshot via ${cryptoChoice.network}. Our admin team will verify your screenshot and send your approval notification.`
      : `We received your ${totalAmount} ${currency} bank transfer screenshot. Our admin team will verify your transfer and send your approval notification.`;

  const referenceCode = `COTFA-2027-${crypto.randomInt(10000, 99999)}`;

  const inserted = await sbFetch('driver_entries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: [
      {
        reference_code: referenceCode,
        series_slug: seriesCfg.slug,
        series_title: seriesCfg.title,
        class_name: className,
        driver_code: cleanStr(body.driverCode, 32) || null,
        payment_plan: paymentPlan,
        first_name: cleanStr(body.firstName, 60),
        last_name: cleanStr(body.lastName, 60),
        license_number: cleanStr(body.license, 40) || null,
        license_type: cleanStr(body.licenseType, 80),
        license_country: cleanStr(body.licenseCountry, 60),
        dob: cleanStr(body.dob, 20),
        driver_city: cleanStr(body.driverCity, 60),
        driver_country: cleanStr(body.driverCountry, 60),
        driver_phone: cleanStr(body.phone, 30),
        driver_email: cleanStr(body.email, 120).toLowerCase(),
        gender: cleanStr(body.gender, 30),
        suit_size: cleanStr(body.suitSize, 20),
        competitor_name: cleanStr(body.competitorName, 80),
        competitor_license: cleanStr(body.competitorLicense, 40) || null,
        competitor_rep: cleanStr(body.competitorRep, 80),
        competitor_city: cleanStr(body.competitorCity, 60),
        competitor_country: cleanStr(body.competitorCountry, 60),
        competitor_phone: cleanStr(body.competitorPhone, 30),
        competitor_email: cleanStr(body.competitorEmail, 120).toLowerCase(),
        billing_name: cleanStr(body.billingName, 80),
        billing_phone: cleanStr(body.billingPhone, 30),
        billing_email: cleanStr(body.billingEmail, 120).toLowerCase(),
        billing_address: cleanStr(body.billingAddress, 120),
        billing_zip: cleanStr(body.billingZip, 20),
        billing_city: cleanStr(body.billingCity, 60),
        billing_country: cleanStr(body.billingCountry, 60),
        payment_method: paymentMethod,
        crypto_asset: cryptoChoice ? cryptoChoice.asset : null,
        crypto_network: cryptoChoice ? cryptoChoice.network : null,
        crypto_wallet: cryptoChoice ? cryptoChoice.address : null,
        crypto_tx_hash: cryptoTxHash,
        payment_proof_data: paymentProofData,
        payment_proof_name: paymentProofName,
        payment_verification_status: verificationStatus,
        client_notification_title: notifTitle,
        client_notification_message: notifMessage,
        currency,
        deposit_amount: depositAmount,
        discount_amount: discountAmount,
        total_amount: totalAmount,
        entry_status: entryStatus,
        invoice_status: paymentProofData ? 'sent' : 'not_sent',
        consent_regulations: true,
        consent_privacy: true,
      },
    ],
  });

  const driverEmail = cleanStr(body.email, 120).toLowerCase();
  const driverFullName = `${cleanStr(body.firstName, 60)} ${cleanStr(body.lastName, 60)}`.trim();
  const methodDisplay = cryptoChoice ? `Crypto (${cryptoChoice.network})` : paymentMethod;
  const entryStatusLabel = isFull ? 'Priority Waitlist (Pending Review)' : 'Received — Pending Payment Verification';

  const regEmailSubject = `Registration Received — ${referenceCode} | Champions of the Future Academy`;
  const regEmailText = [
    `Hello ${driverFullName},`,
    '',
    `Thank you for registering for the Champions of the Future Academy Program.`,
    `Your driver entry and payment screenshot have been received by our Race Office.`,
    '',
    `ENTRY SUMMARY`,
    `- Entry Reference: ${referenceCode}`,
    `- Championship: ${seriesCfg.title}`,
    `- Class: ${className}`,
    `- Driver: ${driverFullName}`,
    `- Payment Method: ${methodDisplay}`,
    `- Registration Fee: ${totalAmount} ${currency}`,
    `- Current Status: ${entryStatusLabel}`,
    '',
    `NEXT STEP`,
    notifMessage,
    '',
    `You can check your live entry status and notifications anytime at:`,
    `https://championkartingacademy.com/register.html#entry-status`,
    '',
    `Race Office Support: contact@championkartingacademy.com | WhatsApp: +1 (438) 702-9995`,
    `Champions of the Future Academy Program`,
  ].join('\n');

  const regEmailHtml = buildBrandedEmailHtml({
    badgeText: isFull ? 'Waitlist — Proof Submitted' : 'Registration Received',
    badgeBg: '#e0f2fe',
    badgeColor: '#075985',
    heading: `Entry Registration Received — ${referenceCode}`,
    greetingName: driverFullName,
    introText:
      'Thank you for submitting your official driver registration and payment proof for the Champions of the Future Academy Program. Our Race Office team is reviewing your submission.',
    rows: [
      { label: 'Entry Reference', value: referenceCode },
      { label: 'Driver Name', value: driverFullName },
      { label: 'Championship', value: seriesCfg.title },
      { label: 'Category / Class', value: className },
      { label: 'Payment Method', value: methodDisplay },
      { label: 'Registration Fee', value: `${totalAmount} ${currency}` },
      { label: 'Current Status', value: entryStatusLabel },
    ],
    noteTitle: 'Payment Verification Status',
    noteBody: notifMessage,
    noteBg: '#f0f9ff',
    noteBorder: '#0284c7',
    ctaLabel: 'Track Entry Status & Notifications',
    ctaHref: 'https://championkartingacademy.com/register.html#entry-status',
  });

  const regEmailResult = await sendNotificationEmail({
    to: driverEmail,
    subject: regEmailSubject,
    textBody: regEmailText,
    htmlBody: regEmailHtml,
  });

  if (inserted[0] && inserted[0].id) {
    await sbFetch(`driver_entries?id=eq.${encodeURIComponent(inserted[0].id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: { email_delivery_status: regEmailResult.status },
    });
    await sbFetch('entry_notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: [
        {
          entry_id: inserted[0].id,
          reference_code: referenceCode,
          recipient_email: driverEmail,
          notification_type: 'info',
          title: notifTitle,
          message: notifMessage,
          email_sent: regEmailResult.sent,
          email_provider: regEmailResult.provider,
        },
      ],
    });
  }

  return sendJson(res, 201, {
    referenceCode,
    entryStatus,
    paymentVerificationStatus: verificationStatus,
    emailSent: regEmailResult.sent,
    emailStatus: regEmailResult.status,
    currency,
    depositAmount,
    discountAmount,
    totalAmount,
    discountRate,
    seriesTitle: seriesCfg.title,
    className,
    paymentMethod,
    cryptoNetwork: cryptoChoice ? cryptoChoice.network : null,
    cryptoWallet: cryptoChoice ? cryptoChoice.address : null,
    notificationTitle: notifTitle,
    notificationMessage: notifMessage,
  });
}

async function handlePublicEntryStatus(req, res, clientIp) {
  if (!checkRateLimit(`pub_status:${clientIp}`, 40, 15 * 60 * 1000)) {
    return sendJson(res, 429, { error: 'Too many status requests. Please try again later.' });
  }
  const body = await readJsonBody(req);
  const referenceCode = cleanStr(body.referenceCode, 40).toUpperCase();
  const email = cleanStr(body.email, 120).toLowerCase();

  if (!referenceCode || !isValidEmail(email)) {
    return sendJson(res, 400, { error: 'Enter both your entry reference code and driver email.' });
  }

  const qs = new URLSearchParams({
    select:
      'id,reference_code,series_title,class_name,first_name,last_name,payment_method,crypto_network,total_amount,currency,entry_status,payment_verification_status,client_notification_title,client_notification_message,email_delivery_status,reviewed_at,created_at',
    reference_code: `eq.${referenceCode}`,
    driver_email: `eq.${email}`,
    limit: '1',
  });
  const rows = await sbFetch(`driver_entries?${qs.toString()}`);
  const entry = rows[0];
  if (!entry) {
    return sendJson(res, 404, { error: 'No matching registration found for that reference code and email.' });
  }

  const nQs = new URLSearchParams({
    select: 'notification_type,title,message,email_sent,created_at',
    entry_id: `eq.${entry.id}`,
    order: 'created_at.desc',
    limit: '10',
  });
  const notifications = await sbFetch(`entry_notifications?${nQs.toString()}`);

  return sendJson(res, 200, {
    referenceCode: entry.reference_code,
    seriesTitle: entry.series_title,
    className: entry.class_name,
    driverName: `${entry.first_name} ${entry.last_name}`,
    paymentMethod: entry.payment_method,
    cryptoNetwork: entry.crypto_network,
    totalAmount: entry.total_amount,
    currency: entry.currency,
    entryStatus: entry.entry_status,
    paymentVerificationStatus: entry.payment_verification_status,
    notificationTitle: entry.client_notification_title,
    notificationMessage: entry.client_notification_message,
    emailDeliveryStatus: entry.email_delivery_status,
    reviewedAt: entry.reviewed_at,
    createdAt: entry.created_at,
    notifications,
  });
}

async function handlePublicMediaAccreditation(req, res, clientIp) {
  if (!checkRateLimit(`pub_media:${clientIp}`, 15, 15 * 60 * 1000)) {
    return sendJson(res, 429, { error: 'Too many requests. Please try again later.' });
  }
  const body = await readJsonBody(req);
  const seriesCode = body.mediaSeries === 'cotfa-uk' ? 'cotfa-uk' : 'cotfa';
  const fullName = cleanStr(body.fullName, 80);
  const outlet = cleanStr(body.outlet, 80);
  const role = cleanStr(body.role, 60);
  const email = cleanStr(body.email, 120).toLowerCase();

  const allowedRoles = ['Trackside Photographer', 'Written Journalist', 'Video / Broadcast Crew'];
  if (!fullName || !outlet || !allowedRoles.includes(role) || !isValidEmail(email)) {
    return sendJson(res, 400, { error: 'Please provide your name, media outlet, valid role, and email.' });
  }

  const referenceCode = `PRESS-2027-${crypto.randomInt(10000, 99999)}`;
  await sbFetch('media_accreditations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: [
      {
        reference_code: referenceCode,
        series_code: seriesCode,
        full_name: fullName,
        outlet,
        role,
        email,
        status: 'pending',
      },
    ],
  });

  return sendJson(res, 201, { referenceCode, seriesCode, fullName, outlet, role });
}

async function handlePublicContact(req, res, clientIp) {
  if (!checkRateLimit(`pub_contact:${clientIp}`, 15, 15 * 60 * 1000)) {
    return sendJson(res, 429, { error: 'Too many messages sent. Please wait before trying again.' });
  }
  const body = await readJsonBody(req);
  const name = cleanStr(body.name, 80);
  const email = cleanStr(body.email, 120).toLowerCase();
  const topic = cleanStr(body.topic, 80);
  const message = cleanStr(body.message, 1500);

  if (!name || !isValidEmail(email) || !topic || message.length < 5) {
    return sendJson(res, 400, { error: 'Please complete your name, valid email, topic, and message.' });
  }

  await sbFetch('contact_messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: [
      {
        sender_name: name,
        sender_email: email,
        topic,
        message_body: message,
        status: 'unread',
      },
    ],
  });

  return sendJson(res, 201, { ok: true });
}

async function handleAdminLogin(req, res, clientIp) {
  if (!checkRateLimit(`adm_login:${clientIp}`, 10, 15 * 60 * 1000)) {
    return sendJson(res, 429, { error: 'Too many login attempts. Please wait 15 minutes.' });
  }
  const body = await readJsonBody(req);
  const email = cleanStr(body.email, 120).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidEmail(email) || password.length < 8 || password.length > 128) {
    return sendJson(res, 401, { error: 'Invalid email or password.' });
  }

  const users = await sbFetch(
    `admin_users?select=id,email,full_name,role,password_hash,is_active&email=eq.${encodeURIComponent(email)}&limit=1`
  );
  const user = users[0];
  if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
    return sendJson(res, 401, { error: 'Invalid email or password.' });
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  await sbFetch('admin_sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: [
      {
        user_id: user.id,
        token_hash: hashToken(rawToken),
        csrf_token: csrfToken,
        expires_at: expiresAt,
      },
    ],
  });

  await logAdminAction(user.email, 'LOGIN', 'admin_sessions', user.id, 'Admin signed in');

  const cookieHeader = buildCookieHeader(req, getCookieName(req), rawToken, Math.floor(SESSION_TTL_MS / 1000));
  return sendJson(
    res,
    200,
    {
      user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role },
      csrfToken,
    },
    { 'Set-Cookie': cookieHeader }
  );
}

async function handleAdminLogout(req, res) {
  const auth = await getAuthenticatedAdmin(req);
  if (auth) {
    if (!verifyCsrf(req, auth.session)) {
      return sendJson(res, 403, { error: 'Invalid CSRF token.' });
    }
    await sbFetch(`admin_sessions?id=eq.${encodeURIComponent(auth.session.id)}`, { method: 'DELETE' });
    await logAdminAction(auth.user.email, 'LOGOUT', 'admin_sessions', auth.user.id, 'Admin signed out');
  }
  const clearCookie = buildCookieHeader(req, getCookieName(req), '', 0);
  return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearCookie });
}

async function handleAdminOverview(res) {
  const entryListCols = [
    'id', 'reference_code', 'series_slug', 'series_title', 'class_name', 'driver_code',
    'payment_plan', 'first_name', 'last_name', 'license_number', 'license_type',
    'license_country', 'dob', 'driver_city', 'driver_country', 'driver_phone',
    'driver_email', 'gender', 'suit_size', 'competitor_name', 'competitor_license',
    'competitor_rep', 'competitor_city', 'competitor_country', 'competitor_phone',
    'competitor_email', 'billing_name', 'billing_phone', 'billing_email',
    'billing_address', 'billing_zip', 'billing_city', 'billing_country',
    'payment_method', 'crypto_asset', 'crypto_network', 'crypto_wallet',
    'crypto_tx_hash', 'payment_proof_name', 'payment_verification_status',
    'client_notification_title', 'client_notification_message', 'email_delivery_status',
    'reviewed_by', 'reviewed_at', 'currency', 'deposit_amount', 'discount_amount',
    'total_amount', 'entry_status', 'invoice_status', 'invoice_number', 'admin_notes',
    'consent_regulations', 'consent_privacy', 'created_at',
  ].join(',');

  const [series, rounds, entries, media, messages, results, news, faqs, videos, gallery, settings, logs] =
    await Promise.all([
      sbFetch('championship_series?order=sort_order.asc'),
      sbFetch('race_rounds?order=sort_order.asc'),
      sbFetch(`driver_entries?select=${entryListCols}&order=created_at.desc`),
      sbFetch('media_accreditations?order=created_at.desc'),
      sbFetch('contact_messages?order=created_at.desc'),
      sbFetch('race_results?order=sort_order.asc'),
      sbFetch('news_articles?order=sort_order.asc'),
      sbFetch('faq_items?order=sort_order.asc'),
      sbFetch('video_highlights?order=sort_order.asc'),
      sbFetch('gallery_photos?order=sort_order.asc'),
      sbFetch('site_settings?order=setting_key.asc'),
      sbFetch('admin_audit_logs?order=created_at.desc&limit=30'),
    ]);

  sendJson(res, 200, {
    series,
    rounds,
    entries,
    media,
    messages,
    results,
    news,
    faqs,
    videos,
    gallery,
    settings,
    logs,
  });
}

/* ==========================================================================
   6. Static File Serving (Path Traversal Hardened)
   ========================================================================== */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const BLOCKED_PREFIXES = ['/server/', '/supabase/', '/.git/', '/.env'];
const BLOCKED_EXACT = new Set(['/.env', '/.env.example', '/.gitignore', '/package.json', '/package-lock.json']);

function serveStatic(req, res, pathname) {
  let reqPath = pathname === '/' ? '/index.html' : pathname;
  try {
    reqPath = decodeURIComponent(reqPath);
  } catch {
    return sendJson(res, 400, { error: 'Bad request path' });
  }

  const normalized = '/' + reqPath.replace(/^\/+/, '').replace(/\\/g, '/');
  if (
    BLOCKED_EXACT.has(normalized.toLowerCase()) ||
    BLOCKED_PREFIXES.some((p) => normalized.toLowerCase().startsWith(p)) ||
    path.basename(normalized).startsWith('.')
  ) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const resolved = path.resolve(ROOT_DIR, '.' + normalized);
  if (!resolved.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const isAdminPage = normalized === '/admin.html' || normalized.startsWith('/admin');
    applySecurityHeaders(res, isAdminPage);
    res.writeHead(200, { 'Content-Type': mime });
    fs.createReadStream(resolved).pipe(res);
  });
}

/* ==========================================================================
   7. Main HTTP Request Router
   ========================================================================== */
async function handleRequest(req, res) {
  try {
    if (!ALLOWED_METHODS.has(req.method)) {
      applySecurityHeaders(res, true);
      res.writeHead(405, { Allow: 'GET, POST' });
      res.end('Method Not Allowed');
      return;
    }

    const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    let pathname = reqUrl.pathname;
    if (pathname === '/api' || pathname === '/api/index' || pathname === '/api/index.js') {
      if (reqUrl.searchParams.get('__blocked') === '1') {
        applySecurityHeaders(res, false);
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const rewrittenPath = reqUrl.searchParams.get('__path');
      if (!rewrittenPath) {
        return sendJson(res, 404, { error: 'Endpoint not found.' });
      }
      pathname = `/api/${rewrittenPath.replace(/^\/+/, '')}`;
    }
    const clientIp = getClientIp(req);

    if (!pathname.startsWith('/api/')) {
      return serveStatic(req, res, pathname);
    }

    const missingEnv = [];
    if (!SUPABASE_URL) missingEnv.push('SUPABASE_URL');
    if (!SUPABASE_SERVICE_ROLE_KEY) missingEnv.push('SUPABASE_SERVICE_ROLE_KEY');
    if (missingEnv.length > 0) {
      return sendJson(res, 503, {
        error: `Missing environment variable(s): ${missingEnv.join(', ')}. Add them for Production & Preview in Vercel Project Settings, then Redeploy.`,
      });
    }

    // Public API Routes
    if (req.method === 'GET' && pathname === '/api/public/bootstrap') {
      return await handlePublicBootstrap(res);
    }
    if (req.method === 'POST' && pathname === '/api/public/register') {
      return await handlePublicRegister(req, res, clientIp);
    }
    if (req.method === 'POST' && pathname === '/api/public/entry-status') {
      return await handlePublicEntryStatus(req, res, clientIp);
    }
    if (req.method === 'POST' && pathname === '/api/public/media-accreditation') {
      return await handlePublicMediaAccreditation(req, res, clientIp);
    }
    if (req.method === 'POST' && pathname === '/api/public/contact') {
      return await handlePublicContact(req, res, clientIp);
    }

    // Admin Auth Routes
    if (req.method === 'POST' && pathname === '/api/admin/login') {
      return await handleAdminLogin(req, res, clientIp);
    }
    if (req.method === 'POST' && pathname === '/api/admin/logout') {
      return await handleAdminLogout(req, res);
    }

    // Protected Admin Routes
    const auth = await getAuthenticatedAdmin(req);
    if (!auth) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    if (req.method === 'GET' && pathname === '/api/admin/session') {
      return sendJson(res, 200, {
        user: {
          id: auth.user.id,
          email: auth.user.email,
          full_name: auth.user.full_name,
          role: auth.user.role,
        },
        csrfToken: auth.session.csrf_token,
      });
    }

    if (req.method === 'GET' && pathname === '/api/admin/overview') {
      return await handleAdminOverview(res);
    }
    if (req.method === 'GET' && pathname === '/api/admin/entry') {
      const id = reqUrl.searchParams.get('id') || '';
      if (!isValidUuid(id)) return sendJson(res, 400, { error: 'Invalid entry ID.' });
      const rows = await sbFetch(`driver_entries?id=eq.${encodeURIComponent(id)}&limit=1`);
      if (!rows[0]) return sendJson(res, 404, { error: 'Entry not found.' });
      return sendJson(res, 200, { entry: rows[0] });
    }

    // All state-changing admin routes require POST + valid CSRF token
    if (req.method === 'POST') {
      if (!verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { error: 'Invalid CSRF token.' });
      }
      const body = await readJsonBody(req);

      if (pathname === '/api/admin/entries/decision') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid entry ID.' });
        const decision = body.decision === 'approve' ? 'approve' : body.decision === 'reject' ? 'reject' : '';
        if (!decision) return sendJson(res, 400, { error: 'Decision must be approve or reject.' });

        const rows = await sbFetch(`driver_entries?id=eq.${encodeURIComponent(body.id)}&limit=1`);
        const entry = rows[0];
        if (!entry) return sendJson(res, 404, { error: 'Driver entry not found.' });

        const customNote = cleanStr(body.reason, 400);
        const nowIso = new Date().toISOString();
        const isApprove = decision === 'approve';
        const notifTitle = isApprove
          ? `Registration Approved — ${entry.reference_code}`
          : `Payment / Registration Rejected — ${entry.reference_code}`;
        const notifMessage = isApprove
          ? customNote ||
            `Good news ${entry.first_name}! Your ${entry.total_amount} ${entry.currency} payment has been verified and your entry into ${entry.series_title} (${entry.class_name}) is officially confirmed.`
          : customNote ||
            `We could not verify your payment proof for entry ${entry.reference_code}. Please contact our race office or submit a clearer payment screenshot.`;

        const driverFullName = `${entry.first_name} ${entry.last_name}`.trim();
        const methodDisplay = entry.crypto_network ? `Crypto (${entry.crypto_network})` : entry.payment_method;
        const emailSubject = `${notifTitle} | Champions of the Future Academy`;
        const emailText = [
          `Hello ${driverFullName},`,
          '',
          notifMessage,
          '',
          `ENTRY DETAILS`,
          `- Entry Reference: ${entry.reference_code}`,
          `- Championship: ${entry.series_title}`,
          `- Class: ${entry.class_name}`,
          `- Payment Method: ${methodDisplay}`,
          `- Amount: ${entry.total_amount} ${entry.currency}`,
          `- Entry Status: ${isApprove ? 'Confirmed (Approved)' : 'Cancelled / Payment Rejected'}`,
          '',
          `View your live entry status and notifications anytime:`,
          `https://championkartingacademy.com/register.html#entry-status`,
          '',
          `Race Office Support: contact@championkartingacademy.com | WhatsApp: +1 (438) 702-9995`,
          `Champions of the Future Academy Program`,
        ].join('\n');

        const emailHtml = buildBrandedEmailHtml({
          badgeText: isApprove ? 'Officially Approved' : 'Verification Rejected',
          badgeBg: isApprove ? '#ecfdf5' : '#fef2f2',
          badgeColor: isApprove ? '#047857' : '#b91c1c',
          heading: isApprove
            ? `Official Entry & Payment Approved — ${entry.reference_code}`
            : `Payment Verification Action Required — ${entry.reference_code}`,
          greetingName: driverFullName,
          introText: isApprove
            ? 'Great news — your payment has been verified by the Champions of the Future Academy Race Office and your entry is now officially confirmed.'
            : 'Our Race Office reviewed your recent submission and requires attention before your entry can be confirmed.',
          rows: [
            { label: 'Entry Reference', value: entry.reference_code },
            { label: 'Driver Name', value: driverFullName },
            { label: 'Championship', value: entry.series_title },
            { label: 'Category / Class', value: entry.class_name },
            { label: 'Payment Method', value: methodDisplay },
            { label: 'Amount', value: `${entry.total_amount} ${entry.currency}` },
            { label: 'Entry Status', value: isApprove ? 'Confirmed' : 'Rejected / Cancelled' },
          ],
          noteTitle: isApprove ? 'Race Office Confirmation Note' : 'Reason / Next Steps',
          noteBody: notifMessage,
          noteBg: isApprove ? '#f0fdf4' : '#fef2f2',
          noteBorder: isApprove ? '#059669' : '#dc2626',
          ctaLabel: 'View Live Entry Status',
          ctaHref: 'https://championkartingacademy.com/register.html#entry-status',
        });

        const emailResult = await sendNotificationEmail({
          to: entry.driver_email,
          subject: emailSubject,
          textBody: emailText,
          htmlBody: emailHtml,
        });

        await sbFetch(`driver_entries?id=eq.${encodeURIComponent(entry.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: {
            entry_status: isApprove ? 'confirmed' : 'cancelled',
            invoice_status: isApprove ? 'paid_full' : 'not_sent',
            payment_verification_status: isApprove ? 'approved' : 'rejected',
            client_notification_title: notifTitle,
            client_notification_message: notifMessage,
            email_delivery_status: emailResult.status,
            reviewed_by: auth.user.email,
            reviewed_at: nowIso,
            admin_notes: customNote || entry.admin_notes || '',
          },
        });

        await sbFetch('entry_notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: [
            {
              entry_id: entry.id,
              reference_code: entry.reference_code,
              recipient_email: entry.driver_email,
              notification_type: isApprove ? 'approved' : 'rejected',
              title: notifTitle,
              message: notifMessage,
              email_sent: emailResult.sent,
              email_provider: emailResult.provider,
            },
          ],
        });

        await logAdminAction(
          auth.user.email,
          isApprove ? 'APPROVE' : 'REJECT',
          'driver_entries',
          entry.id,
          `${entry.reference_code} (${isApprove ? 'Approved' : 'Rejected'}; email: ${emailResult.status})`
        );

        return sendJson(res, 200, {
          ok: true,
          decision,
          emailSent: emailResult.sent,
          emailStatus: emailResult.status,
          notificationTitle: notifTitle,
          notificationMessage: notifMessage,
        });
      }

      if (pathname === '/api/admin/entries/update') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid entry ID.' });
        const validStatuses = ['pending', 'confirmed', 'waitlist', 'cancelled'];
        const validInvStatuses = ['not_sent', 'sent', 'deposit_paid', 'paid_full'];
        const patch = {};
        if (validStatuses.includes(body.entry_status)) patch.entry_status = body.entry_status;
        if (validInvStatuses.includes(body.invoice_status)) patch.invoice_status = body.invoice_status;
        if (typeof body.invoice_number === 'string') patch.invoice_number = cleanStr(body.invoice_number, 60);
        if (typeof body.driver_code === 'string') patch.driver_code = cleanStr(body.driver_code, 32);
        if (typeof body.admin_notes === 'string') patch.admin_notes = cleanStr(body.admin_notes, 500);
        await sbFetch(`driver_entries?id=eq.${encodeURIComponent(body.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: patch,
        });
        await logAdminAction(auth.user.email, 'UPDATE', 'driver_entries', body.id, `Updated entry (${patch.entry_status || 'details'})`);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/media/update') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid media ID.' });
        const validStatuses = ['pending', 'approved', 'declined'];
        const patch = {};
        if (validStatuses.includes(body.status)) patch.status = body.status;
        if (typeof body.tabard_number === 'string') patch.tabard_number = cleanStr(body.tabard_number, 30);
        await sbFetch(`media_accreditations?id=eq.${encodeURIComponent(body.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: patch,
        });
        await logAdminAction(auth.user.email, 'UPDATE', 'media_accreditations', body.id, `Media status -> ${patch.status || 'updated'}`);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/contact/update') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid message ID.' });
        const validStatuses = ['unread', 'in_progress', 'resolved'];
        const patch = {};
        if (validStatuses.includes(body.status)) patch.status = body.status;
        if (typeof body.admin_notes === 'string') patch.admin_notes = cleanStr(body.admin_notes, 500);
        await sbFetch(`contact_messages?id=eq.${encodeURIComponent(body.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: patch,
        });
        await logAdminAction(auth.user.email, 'UPDATE', 'contact_messages', body.id, `Message status -> ${patch.status || 'updated'}`);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/series/update') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid series ID.' });
        const patch = {
          badge_text: cleanStr(body.badge_text, 30),
          kicker_text: cleanStr(body.kicker_text, 80),
          subtitle_text: cleanStr(body.subtitle_text, 120),
          deposit_amount: Math.max(0, Number(body.deposit_amount) || 0),
          grid_limit: Math.max(1, Math.min(200, Number(body.grid_limit) || 36)),
          is_active: Boolean(body.is_active),
          show_in_top_bar: Boolean(body.show_in_top_bar),
          notice_text: cleanStr(body.notice_text, 800),
          capacity_warning_class: cleanStr(body.capacity_warning_class, 30),
          updated_at: new Date().toISOString(),
        };
        await sbFetch(`championship_series?id=eq.${encodeURIComponent(body.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: patch,
        });
        await logAdminAction(auth.user.email, 'UPDATE', 'championship_series', body.id, `Updated series ${patch.kicker_text}`);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/results/save') {
        const classSlug = ['okn-senior', 'okn-junior', 'mini-60'].includes(body.class_slug) ? body.class_slug : 'okn-senior';
        const classLabels = { 'okn-senior': 'OK-N Senior', 'okn-junior': 'OK-N Junior', 'mini-60': 'Mini 60' };
        const record = {
          class_slug: classSlug,
          class_label: classLabels[classSlug],
          position: Math.max(1, Number(body.position) || 1),
          driver_name: cleanStr(body.driver_name, 80),
          round_event: cleanStr(body.round_event, 80),
          saturday_result: cleanStr(body.saturday_result, 60),
          sunday_result: cleanStr(body.sunday_result, 60),
          points: Math.max(0, Number(body.points) || 0),
          sort_order: Math.max(1, Number(body.position) || 1),
        };
        if (!record.driver_name || !record.round_event) {
          return sendJson(res, 400, { error: 'Driver name and round event are required.' });
        }
        if (isValidUuid(body.id)) {
          await sbFetch(`race_results?id=eq.${encodeURIComponent(body.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: record,
          });
        } else {
          await sbFetch('race_results', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: [record],
          });
        }
        await logAdminAction(auth.user.email, 'SAVE', 'race_results', body.id || 'new', `${record.class_label} P${record.position} ${record.driver_name}`);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/results/delete') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid ID.' });
        await sbFetch(`race_results?id=eq.${encodeURIComponent(body.id)}`, { method: 'DELETE' });
        await logAdminAction(auth.user.email, 'DELETE', 'race_results', body.id, 'Deleted result row');
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/news/save') {
        const title = cleanStr(body.title, 160);
        const category = cleanStr(body.category, 40) || 'Race Report';
        const publishedDate = cleanStr(body.published_date, 40) || 'December 2026';
        const imagePath = cleanStr(body.image_path, 200) || 'assets/images/COTFA-FRANCIACORTA-05247-768x512.jpg';
        const excerpt = cleanStr(body.excerpt, 280);
        const fullBody = cleanStr(body.full_body, 2500);
        if (!title || !excerpt || !fullBody) {
          return sendJson(res, 400, { error: 'Title, excerpt, and full article text are required.' });
        }
        const slug = cleanStr(body.slug, 100) || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const record = {
          slug: `${slug}-${crypto.randomInt(100, 999)}`,
          title,
          category,
          published_date: publishedDate,
          image_path: imagePath.startsWith('assets/') ? imagePath : 'assets/images/COTFA-FRANCIACORTA-05247-768x512.jpg',
          excerpt,
          full_body: fullBody,
          cta_href: ['series.html', 'results.html', 'register.html', 'regulations.html'].includes(body.cta_href) ? body.cta_href : 'series.html',
          cta_label: cleanStr(body.cta_label, 50) || 'Explore →',
          is_published: body.is_published !== false,
          sort_order: Number(body.sort_order) || 1,
        };
        if (isValidUuid(body.id)) {
          delete record.slug;
          await sbFetch(`news_articles?id=eq.${encodeURIComponent(body.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: record,
          });
        } else {
          await sbFetch('news_articles', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: [record],
          });
        }
        await logAdminAction(auth.user.email, 'SAVE', 'news_articles', body.id || 'new', title);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/news/delete') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid ID.' });
        await sbFetch(`news_articles?id=eq.${encodeURIComponent(body.id)}`, { method: 'DELETE' });
        await logAdminAction(auth.user.email, 'DELETE', 'news_articles', body.id, 'Deleted news article');
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/faq/save') {
        const question = cleanStr(body.question, 160);
        const introText = cleanStr(body.intro_text, 1200);
        if (!question || !introText) {
          return sendJson(res, 400, { error: 'Question and answer text are required.' });
        }
        const record = {
          question,
          intro_text: introText,
          is_published: body.is_published !== false,
          sort_order: Number(body.sort_order) || 10,
        };
        if (isValidUuid(body.id)) {
          await sbFetch(`faq_items?id=eq.${encodeURIComponent(body.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: record,
          });
        } else {
          await sbFetch('faq_items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: [record],
          });
        }
        await logAdminAction(auth.user.email, 'SAVE', 'faq_items', body.id || 'new', question);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/faq/delete') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid ID.' });
        await sbFetch(`faq_items?id=eq.${encodeURIComponent(body.id)}`, { method: 'DELETE' });
        await logAdminAction(auth.user.email, 'DELETE', 'faq_items', body.id, 'Deleted FAQ item');
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/videos/save') {
        const ytId = cleanStr(body.youtube_id, 11);
        const title = cleanStr(body.title, 120);
        const classTag = cleanStr(body.class_tag, 40) || 'Highlights';
        const summary = cleanStr(body.summary, 300);
        if (!/^[A-Za-z0-9_-]{11}$/.test(ytId) || !title || !summary) {
          return sendJson(res, 400, { error: 'Valid 11-character YouTube ID, title, and summary are required.' });
        }
        const record = {
          youtube_id: ytId,
          class_tag: classTag,
          title,
          summary,
          thumbnail_path: `https://i3.ytimg.com/vi/${ytId}/hqdefault.jpg`,
          is_published: body.is_published !== false,
          sort_order: Number(body.sort_order) || 10,
        };
        await sbFetch('video_highlights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: [record],
        });
        await logAdminAction(auth.user.email, 'SAVE', 'video_highlights', ytId, title);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/videos/delete') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid ID.' });
        await sbFetch(`video_highlights?id=eq.${encodeURIComponent(body.id)}`, { method: 'DELETE' });
        await logAdminAction(auth.user.email, 'DELETE', 'video_highlights', body.id, 'Deleted video highlight');
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/gallery/toggle') {
        if (!isValidUuid(body.id)) return sendJson(res, 400, { error: 'Invalid ID.' });
        await sbFetch(`gallery_photos?id=eq.${encodeURIComponent(body.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: { is_published: Boolean(body.is_published) },
        });
        await logAdminAction(auth.user.email, 'UPDATE', 'gallery_photos', body.id, `Published -> ${Boolean(body.is_published)}`);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/settings/save') {
        const allowedKeys = [
          'utility_banner_text',
          'live_timing_status',
          'live_timing_message',
          'contact_phone',
          'contact_email',
          'broadcast_text',
        ];
        const updates = [];
        for (const k of allowedKeys) {
          if (typeof body[k] === 'string' && body[k].trim()) {
            updates.push({ setting_key: k, setting_value: cleanStr(body[k], 400), updated_at: new Date().toISOString() });
          }
        }
        if (updates.length) {
          await sbFetch('site_settings?on_conflict=setting_key', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
            body: updates,
          });
          await logAdminAction(auth.user.email, 'UPDATE', 'site_settings', 'global', `Updated ${updates.length} settings`);
        }
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/password/change') {
        if (auth.user.role !== 'super_admin' && auth.user.role !== 'race_secretary' && auth.user.role !== 'media_editor') {
          return sendJson(res, 403, { error: 'Forbidden.' });
        }
        const currentPw = typeof body.currentPassword === 'string' ? body.currentPassword : '';
        const newPw = typeof body.newPassword === 'string' ? body.newPassword : '';
        if (newPw.length < 12 || newPw.length > 128) {
          return sendJson(res, 400, { error: 'New password must be between 12 and 128 characters.' });
        }
        const rows = await sbFetch(`admin_users?select=password_hash&id=eq.${encodeURIComponent(auth.user.id)}&limit=1`);
        if (!rows[0] || !verifyPassword(currentPw, rows[0].password_hash)) {
          return sendJson(res, 401, { error: 'Current password is incorrect.' });
        }
        await sbFetch(`admin_users?id=eq.${encodeURIComponent(auth.user.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: { password_hash: hashPassword(newPw) },
        });
        await sbFetch(
          `admin_sessions?user_id=eq.${encodeURIComponent(auth.user.id)}&id=neq.${encodeURIComponent(auth.session.id)}`,
          { method: 'DELETE' }
        );
        await logAdminAction(auth.user.email, 'PASSWORD_CHANGE', 'admin_users', auth.user.id, 'Changed admin password');
        return sendJson(res, 200, { ok: true });
      }
    }

    return sendJson(res, 404, { error: 'Endpoint not found.' });
  } catch (err) {
    if (err.message === 'PAYLOAD_TOO_LARGE') return sendJson(res, 413, { error: 'Payload too large.' });
    if (err.message === 'INVALID_JSON') return sendJson(res, 400, { error: 'Invalid JSON request.' });
    console.error('Server error:', err.message);
    return sendJson(res, 500, { error: 'Internal server error.' });
  }
}

if (require.main === module) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('FATAL: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in .env');
    process.exit(1);
  }
  const server = http.createServer(handleRequest);
  server.listen(PORT, HOST, () => {
    console.log(`COTFA BFF Server listening at http://${HOST}:${PORT}`);
  });
}

module.exports = { handleRequest };

