import { access, signedRecord, send, sb, PROPOSAL_ID } from './_lib.js';
export default async function handler(req, res) {
  const a = access(req);
  if (!a) return send(res, 200, { unlocked: false });
  const s = await signedRecord().catch(() => null);
  const { data: ev } = await sb().from('apc_events').select('type').eq('proposal_id', PROPOSAL_ID).eq('type', 'consented').eq('by_email', a.email).limit(1);
  send(res, 200, { unlocked: true, email: a.email, proposalId: PROPOSAL_ID, consented: !!(ev && ev.length),
    signed: s && s.status === 'signed' ? { name: s.signer_name, at: s.signed_at, finalHash: s.final_hash, originalHash: s.original_hash } : null,
    declined: s && s.status === 'declined' ? { name: s.signer_name, at: s.signed_at, reason: s.decline_reason } : null });
}
