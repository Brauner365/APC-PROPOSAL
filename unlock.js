import { codeOk, setAccess, send, fail, readJson, logEvent } from './_lib.js';
// POST {code, email} -> opens the proposal for 12 hours.
export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'method');
  const { code, email } = await readJson(req);
  const em = String(email || '').trim().toLowerCase().slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return fail(res, 400, 'email', 'Enter your work email.');
  if (!codeOk(code)) { await logEvent(req, 'auth failed', em, 'Wrong access code').catch(() => {}); return fail(res, 401, 'code', 'That code isn’t right. Check it and try again.'); }
  setAccess(res, em);
  await logEvent(req, 'opened', em, 'Access code entered correctly').catch(() => {});
  send(res, 200, { ok: true });
}
