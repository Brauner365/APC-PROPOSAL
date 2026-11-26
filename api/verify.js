import { readBody, sha256, signedRecord, asset, send, fail } from './_lib.js';
// POST raw PDF bytes -> whether it matches the issued proposal or the sealed signed copy. Open to anyone.
export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'method');
  let buf; try { buf = await readBody(req, 4_000_000); } catch (e) { return fail(res, 413, 'too_large', 'Files over 4 MB can’t be checked here.'); }
  const h = sha256(buf), s = await signedRecord().catch(() => null);
  const result = s && s.final_hash === h ? 'signed' : sha256(asset('proposal.pdf')) === h ? 'original' : 'no_match';
  send(res, 200, { hash: h, result, signedAt: result === 'signed' ? s.signed_at : null, signer: result === 'signed' ? s.signer_name : null });
}
