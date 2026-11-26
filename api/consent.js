import { logEvent, send, fail } from './_lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'method');
  await logEvent(req, 'consented', null, 'Agreed to use electronic records and signatures');
  send(res, 200, { ok: true });
}
