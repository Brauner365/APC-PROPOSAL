import { access, sb, signedRecord, fail, asset, BUCKET } from './_lib.js';
// GET -> the sealed signed PDF if signed, otherwise the proposal as issued.
export default async function handler(req, res) {
  if (!access(req)) return fail(res, 401, 'locked');
  const s = await signedRecord(); let buf, name = 'Syntech-Trades-Supply-Proposal.pdf';
  if (s && s.status === 'signed') {
    const { data, error } = await sb().storage.from(BUCKET).download(s.file_path);
    if (error) return fail(res, 500, 'storage');
    buf = Buffer.from(await data.arrayBuffer()); name = 'Syntech-Trades-Supply-Proposal-signed.pdf';
  } else buf = asset('proposal.pdf');
  res.setHeader('content-type', 'application/pdf'); res.setHeader('content-disposition', `attachment; filename="${name}"`); res.setHeader('cache-control', 'no-store');
  res.end(buf);
}
