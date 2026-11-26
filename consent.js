import { access, logEvent, send, fail } from './_lib.js';
export default async function handler(req, res) {
  const a = access(req); if (!a) return fail(res, 401, 'locked');
  await logEvent(req, 'consented', a.email, 'Agreed to use electronic records and signatures');
  send(res, 200, { ok: true });
}
