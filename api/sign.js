import { sb, readJson, send, fail, ipOf, uaOf, logEvent, signedRecord, mail, notifyList, PROPOSAL_ID, BUCKET } from './_lib.js';
import { sealProposal, london } from './_seal.js';
// POST {name, position, email, method:'type'|'draw', drawn?, consent:true, readToEnd, tz} -> seals and stores the signed proposal.
export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'method');
  const b = await readJson(req);
  const a = { email: String(b.email || '').trim().toLowerCase().slice(0, 200) };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email)) return fail(res, 400, 'email', 'Enter your work email.');
  const name = String(b.name || '').trim().slice(0, 80), position = String(b.position || '').trim().slice(0, 80);
  if (name.length < 3 || !/\s/.test(name)) return fail(res, 400, 'name', 'Type your full name.');
  if (!position) return fail(res, 400, 'position', 'Add your position.');
  if (b.consent !== true) return fail(res, 400, 'consent', 'Tick the box to agree before signing.');
  const method = b.method === 'draw' ? 'draw' : 'type';
  if (method === 'draw' && !/^data:image\/png;base64,[A-Za-z0-9+/=]{100,700000}$/.test(String(b.drawn || ''))) return fail(res, 400, 'drawn', 'Draw your signature first.');
  const existing = await signedRecord();
  if (existing) return fail(res, 409, 'already', existing.status === 'signed' ? 'This proposal has already been signed.' : 'This proposal was declined.');

  const db = sb(), at = new Date().toISOString(), ip = ipOf(req), ua = uaOf(req);
  const initials = name.split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase()).slice(0, 3).join('');
  const { data: evs } = await db.from('apc_events').select('type,by_email,note,ip,at').eq('proposal_id', PROPOSAL_ID).order('at');
  const events = [...(evs || []).filter(e => e.type === 'opened' || e.type === 'consented').slice(-2).map(e => ({ at: e.at, type: e.type, by: e.by_email || a.email, note: e.note, ip: e.ip })),
    { at, type: 'signed', by: a.email, note: `${method === 'draw' ? 'Drawn' : 'Typed'} signature by ${name}`, ip }];
  const consentAt = [...events].reverse().find(e => e.type === 'consented')?.at;
  const sig = { name, position, email: a.email, accessEmail: a.email, method, drawn: b.drawn, initials, at, ip, ua, tz: String(b.tz || '').slice(0, 60), readToEnd: !!b.readToEnd, consentAt, events };

  const { bytes, originalHash, finalHash } = await sealProposal(sig);
  const path = `signed/${PROPOSAL_ID}-${finalHash.slice(0, 12)}.pdf`;
  const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: 'application/pdf', upsert: false });
  if (up.error) return fail(res, 500, 'storage', 'Could not store the signed copy. Nothing was signed; please try again.');
  const ins = await db.from('apc_signatures').insert({ proposal_id: PROPOSAL_ID, status: 'signed', signer_name: name, signer_position: position, signer_email: a.email, method, initials, signed_at: at, ip, ua, tz: sig.tz, original_hash: originalHash, final_hash: finalHash, file_path: path });
  if (ins.error) { await db.storage.from(BUCKET).remove([path]); return fail(res, 409, 'already', 'This proposal has already been signed.'); }
  await logEvent(req, 'signed', a.email, `Sealed copy fingerprint ${finalHash}`).catch(() => {});

  const attach = [{ filename: 'Syntech-Trades-Supply-Proposal-signed.pdf', content: bytes.toString('base64') }];
  await mail({ to: notifyList(), subject: `Signed: Trades Supply Proposal - ${name}`, text: `${name} (${position}, ${a.email}) signed the Trades Supply Proposal on ${london(at)}.\nIP ${ip}\nSealed copy SHA-256: ${finalHash}\n\nThe signed PDF is attached.`, attachments: attach }).catch(() => {});
  await mail({ to: [a.email], subject: 'Your signed copy: Syntech Trades Supply Proposal', text: `Hi ${name.split(' ')[0]},\n\nThanks for signing. Your sealed copy of the Trades Supply Proposal is attached.\n\nFingerprint (SHA-256): ${finalHash}\n\n${process.env.SIGNOFF || 'Syntech Recruitment'}`, attachments: attach }).catch(() => {});
  send(res, 200, { ok: true, finalHash, originalHash, at });
}
