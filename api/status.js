import { signedRecord, send, PROPOSAL_ID } from './_lib.js';
export default async function handler(req, res) {
  const s = await signedRecord().catch(() => null);
  send(res, 200, { proposalId: PROPOSAL_ID,
    signed: s && s.status === 'signed' ? { name: s.signer_name, at: s.signed_at, finalHash: s.final_hash, originalHash: s.original_hash } : null,
    declined: s && s.status === 'declined' ? { name: s.signer_name, at: s.signed_at, reason: s.decline_reason } : null });
}
