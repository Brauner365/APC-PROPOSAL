// Builds the sealed, signed proposal: APC's signature stamped on page 7, initials on pages 2-7, audit certificate appended.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { asset, sha256, PROPOSAL_ID } from './_lib.js';

const H = 841.92;
// Yellow field boxes in the proposal PDF (points, top-left origin), measured from the file.
const BOX = {
  sig:  [312, 271.5, 544.5, 317.2], name: [312, 345.7, 544.5, 368.2], pos: [312, 396.7, 544.5, 420.0],
  date: [312, 448.5, 544.5, 471.0], ini:  [312, 500.2, 385.5, 522.7]
};
const PAGE_INI = [512.2, 783.0, 565.5, 821.2];
const navy = rgb(0x1B / 255, 0x2A / 255, 0x6B / 255), ink = rgb(0.07, 0.07, 0.07), grey = rgb(0.37, 0.37, 0.35), line = rgb(0.6, 0.6, 0.59), red = rgb(232 / 255, 48 / 255, 42 / 255), white = rgb(1, 1, 1);
export const london = iso => new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
const day = iso => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric' });
const clean = s => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7E£]/g, '');

function blank(page, [x0, t, x1, b], underline = true) {
  page.drawRectangle({ x: x0 - 2, y: H - b - 2, width: x1 - x0 + 4, height: b - t + 4, color: white });
  if (underline) page.drawLine({ start: { x: x0, y: H - b }, end: { x: x0 + 232.5, y: H - b }, thickness: 0.75, color: line });
}
function fit(font, text, max, size) { let s = size; while (s > 6 && font.widthOfTextAtSize(text, s) > max) s -= 0.5; return s; }

export async function sealProposal(sig) {
  const original = asset('proposal.pdf');
  const originalHash = sha256(original);
  const doc = await PDFDocument.load(original);
  doc.registerFontkit(fontkit);
  const script = await doc.embedFont(asset('caveat.ttf'), { subset: true });
  const F = await doc.embedFont(StandardFonts.Helvetica), FB = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages(), p7 = pages[6];

  // signature
  blank(p7, BOX.sig);
  const [sx0, st, sx1, sb] = BOX.sig;
  if (sig.method === 'draw' && sig.drawn) {
    const img = await doc.embedPng(Buffer.from(sig.drawn.split(',')[1], 'base64'));
    const sc = Math.min((sx1 - sx0) / img.width, (sb - st - 4) / img.height);
    p7.drawImage(img, { x: sx0, y: H - sb + 2, width: img.width * sc, height: img.height * sc });
  } else {
    const t = clean(sig.name), size = fit(script, t, sx1 - sx0, 30);
    p7.drawText(t, { x: sx0 + 2, y: H - sb + 8, size, font: script, color: navy });
  }
  // name, position, date
  const text = (box, value) => { blank(p7, box); const [x0, , x1, b] = box, v = clean(value); p7.drawText(v, { x: x0 + 1, y: H - b + 5, size: fit(F, v, x1 - x0, 10.5), font: F, color: ink }); };
  text(BOX.name, sig.name); text(BOX.pos, sig.position); text(BOX.date, day(sig.at));
  // initials: page 7 field and the box on every inner page
  const ini = clean(sig.initials);
  blank(p7, BOX.ini, false);
  p7.drawLine({ start: { x: BOX.ini[0], y: H - BOX.ini[3] }, end: { x: BOX.ini[2], y: H - BOX.ini[3] }, thickness: 0.75, color: line });
  p7.drawText(ini, { x: BOX.ini[0] + 2, y: H - BOX.ini[3] + 4, size: 18, font: script, color: navy });
  for (let i = 1; i < pages.length; i++) {
    const [x0, t, x1, b] = PAGE_INI;
    pages[i].drawRectangle({ x: x0 - 2, y: H - b - 2, width: x1 - x0 + 4, height: b - t + 4, color: white });
    pages[i].drawRectangle({ x: x0, y: H - b, width: x1 - x0, height: b - t, borderColor: line, borderWidth: 0.6 });
    pages[i].drawText(ini, { x: x0 + (x1 - x0 - script.widthOfTextAtSize(ini, 17)) / 2, y: H - b + 11, size: 17, font: script, color: navy });
  }
  // envelope reference on every page
  pages.forEach((pg, i) => { if (i > 0) pg.drawText(`Signed electronically · ${PROPOSAL_ID}`, { x: 51, y: 12, size: 6.5, font: F, color: grey }); });

  // audit certificate
  const W = 595.28, M = 51; let page = doc.addPage([W, H]), y = H - M;
  const logo = await doc.embedPng(asset('logo.png'));
  page.drawRectangle({ x: 0, y: H - 37, width: W, height: 37, color: rgb(0.04, 0.04, 0.04) });
  page.drawImage(logo, { x: M - 8, y: H - 37, width: 37 * logo.width / logo.height, height: 37 });
  page.drawRectangle({ x: 0, y: H - 40, width: W, height: 3, color: red });
  y = H - 80;
  page.drawText('Audit certificate', { x: M, y, size: 20, font: FB, color: ink }); y -= 18;
  page.drawText(clean('Trades Supply Proposal - Atlantic Projects Company - Edmonton Waste-to-Energy Boiler Installation'), { x: M, y, size: 9, font: F, color: grey }); y -= 28;
  const wrap = (t, max, f, s) => { const out = []; let ln = ''; const words = clean(t).split(' ').flatMap(w => { if (f.widthOfTextAtSize(w, s) <= max) return [w]; const parts = []; let cur = ''; for (const ch of w) { if (f.widthOfTextAtSize(cur + ch, s) > max) { parts.push(cur); cur = ch; } else cur += ch; } return [...parts, cur]; }); for (const w of words) { const tr = ln ? ln + ' ' + w : w; if (f.widthOfTextAtSize(tr, s) > max && ln) { out.push(ln); ln = w; } else ln = tr; } out.push(ln); return out; };
  const row = (k, v) => { const lines = wrap(v, W - 2 * M - 165, F, 9.5); if (y - lines.length * 13 < 60) { page = doc.addPage([W, H]); y = H - M; } page.drawText(clean(k), { x: M, y, size: 9.5, font: FB, color: ink }); lines.forEach((l, i) => page.drawText(l, { x: M + 165, y: y - i * 13, size: 9.5, font: F, color: ink })); y -= lines.length * 13 + 7; };
  row('Document', 'Syntech Recruitment - Trades Supply Proposal (7 pages)');
  row('Reference', PROPOSAL_ID);
  row('Document fingerprint', `SHA-256 of the proposal as issued: ${originalHash}`);
  row('Signed for the client', 'Atlantic Projects Company');
  row('Signed by', `${sig.name}, ${sig.position} <${sig.email}>`);
  row('Signed at', london(sig.at));
  row('Signature method', sig.method === 'draw' ? 'Drawn by hand on screen' : 'Typed');
  row('Initials adopted', sig.initials);
  row('Signed via', 'Syntech secure proposal link; name, position and work email entered by the signer');
  row('Consent to electronic records', sig.consentAt ? london(sig.consentAt) : 'Given before signing');
  row('Confirmation given', 'I have read this document and agree to sign it electronically, and I confirm I am authorised to sign on behalf of Atlantic Projects Company. My electronic signature is legally binding.');
  row('Read to the end', sig.readToEnd ? 'Yes, all 7 pages were scrolled through before signing' : 'Not recorded');
  row('IP address', sig.ip || 'Not available');
  row('Device', sig.ua || 'Not available');
  row('Signer time zone', sig.tz || 'Not recorded');
  row('Signed for Syntech Recruitment', 'Stephen Brauner, Director - typed signature applied 26 November 2026');
  y -= 8; page.drawText('Events', { x: M, y, size: 12, font: FB, color: ink }); y -= 18;
  for (const e of sig.events) row(london(e.at), `${e.type} - ${e.by || ''}${e.note ? ' - ' + e.note : ''}${e.ip ? ' - IP ' + e.ip : ''}`);
  y -= 6;
  wrap('The SHA-256 fingerprint of this completed PDF is recorded by Syntech Recruitment. Any copy can be checked at the proposal link under "Verify a document": a match proves the copy is unchanged since signing.', W - 2 * M, F, 8).forEach(l => { page.drawText(l, { x: M, y, size: 8, font: F, color: grey }); y -= 11; });

  const bytes = await doc.save();
  return { bytes: Buffer.from(bytes), originalHash, finalHash: sha256(Buffer.from(bytes)) };
}
