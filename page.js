import { access, asset, fail } from './_lib.js';
// GET ?n=1..7 -> page image (access code required).
export default function handler(req, res) {
  if (!access(req)) return fail(res, 401, 'locked');
  const n = Number(new URL(req.url, 'http://x').searchParams.get('n'));
  if (!(n >= 1 && n <= 7)) return fail(res, 404, 'not_found');
  res.setHeader('content-type', 'image/png'); res.setHeader('cache-control', 'private, max-age=3600');
  res.end(asset(`pages/p-${n}.png`));
}
