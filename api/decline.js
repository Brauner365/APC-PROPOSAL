import { sb, readJson, send, fail, logEvent, signedRecord, mail, notifyList, PROPOSAL_ID } from './_lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'method');
  const { reason, name, email } = await readJson(req);
  const a = { email: String(email || '').trim().toLowerCase().slice(0, 200) || 'not given' };
  const r = String(reason || '').trim().slice(0, 1000); if (!r) return fail(res, 400, 'reason', 'Say why you’re declining so Syntech can fix it.');
  if (await signedRecord()) return fail(res, 409, 'already', 'This proposal has already been completed.');
  const at = new Date().toISOString();
  await sb().from('apc_signatures').insert({ proposal_id: PROPOSAL_ID, status: 'declined', signer_name: String(name || '').slice(0, 80), signer_email: a.email, signed_at: at, decline_reason: r });
  await logEvent(req, 'declined', a.email, r);
  await mail({ to: notifyList(), subject: 'Declined: Trades Supply Proposal', text: `${a.email} declined to sign.\nReason: ${r}` }).catch(() => {});
  send(res, 200, { ok: true });
}
