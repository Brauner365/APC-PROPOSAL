// Shared helpers for the APC proposal signing app.
import { createClient } from '@supabase/supabase-js';
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const PROPOSAL_ID = process.env.PROPOSAL_ID || 'SYN-APC-2026-11';
export const BUCKET = 'apc-proposal';
export const sb = () => createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
export const asset = name => readFileSync(join(process.cwd(), 'assets', name));
export const sha256 = buf => createHash('sha256').update(buf).digest('hex');

export function send(res, status, body) { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(body)); }
export const fail = (res, status, code, message) => send(res, status, { code, message: message || code });
export async function readBody(req, limit = 4_000_000) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw Object.assign(new Error('too_large'), { code: 'too_large' }); chunks.push(c); }
  return Buffer.concat(chunks);
}
export async function readJson(req) { if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body; const b = await readBody(req, 2_000_000); return b.length ? JSON.parse(b.toString('utf8')) : {}; }
export const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || '';
export const uaOf = req => String(req.headers['user-agent'] || '').slice(0, 300);

/* ---------- access code session (signed cookie, 12 hours) ---------- */
const secret = () => process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'dev';
const sign = v => createHmac('sha256', secret()).update(v).digest('hex');
export function setAccess(res, email) {
  const exp = Date.now() + 12 * 3600e3, v = `${exp}.${Buffer.from(email || '').toString('base64url')}`;
  res.setHeader('set-cookie', `apc_access=${v}.${sign(v)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200`);
}
export function access(req) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)apc_access=([^;]+)/); if (!m) return null;
  const parts = m[1].split('.'); if (parts.length !== 3) return null;
  const v = parts[0] + '.' + parts[1], mac = Buffer.from(parts[2]), good = Buffer.from(sign(v));
  if (mac.length !== good.length || !timingSafeEqual(mac, good) || Number(parts[0]) < Date.now()) return null;
  return { email: Buffer.from(parts[1], 'base64url').toString() };
}
export function codeOk(code) {
  const want = String(process.env.ACCESS_CODE || '').trim().toUpperCase(), got = String(code || '').trim().toUpperCase();
  if (!want) return false;
  const a = Buffer.from(sha256(Buffer.from(got))), b = Buffer.from(sha256(Buffer.from(want)));
  return timingSafeEqual(a, b);
}

/* ---------- audit events ---------- */
export async function logEvent(req, type, by, note) {
  await sb().from('apc_events').insert({ proposal_id: PROPOSAL_ID, type, by_email: by || null, note: note || null, ip: ipOf(req), ua: uaOf(req) });
}
export async function signedRecord() {
  const { data } = await sb().from('apc_signatures').select('*').eq('proposal_id', PROPOSAL_ID).maybeSingle();
  return data;
}

/* ---------- email (Resend, optional) ---------- */
export async function mail({ to, subject, text, attachments }) {
  if (!process.env.RESEND_API_KEY || !to || !to.length) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'Syntech Recruitment <proposals@syntechrecruitment.co.uk>', to, subject, text, attachments })
  });
  return r.ok;
}
export const notifyList = () => String(process.env.NOTIFY_EMAIL || '').split(',').map(s => s.trim()).filter(Boolean);
