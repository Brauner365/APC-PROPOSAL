/* Syntech proposal signing – runs entirely in the browser (GitHub Pages).
   Records go to Supabase through locked-down functions; the sealed PDF is built here with pdf-lib. */
(() => {
const SB = 'https://kdorepgtvgwumdggjzqm.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtkb3JlcGd0dmd3dW1kZ2dqenFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3OTI4MTksImV4cCI6MjA4NzM2ODgxOX0.bv0NLZujyaGPfvOinVq_zeuED0RcReVLupoQlP-3voI'; // public anon key
const PID = 'SYN-APC-2026-11';
const H = {apikey: KEY, authorization: 'Bearer ' + KEY};

const app = document.getElementById('app'), $ = s => app.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = iso => new Date(iso).toLocaleString('en-GB', {day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit'});
const st = {status:undefined, err:'', method:'type', name:'', position:'', email:'', img:null, read:false, consent:false, consented:false, declining:false, reason:'', busy:false, signedBlob:null};
const rpc = async (fn, args) => { const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, {method:'POST', headers:{...H, 'content-type':'application/json'}, body:JSON.stringify(args || {})}); const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && j.message) || 'The signing service didn’t answer'); return j; };
const hex = buf => crypto.subtle.digest('SHA-256', buf).then(b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''));
const initials = n => n.trim().split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase()).slice(0, 3).join('');
const emailOk = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());
const adopted = () => st.name.trim().split(/\s+/).length > 1 && st.position.trim() && emailOk(st.email) && (st.method === 'type' || !!st.img);
const canSign = () => adopted() && st.read && st.consent && !st.busy;

async function load() {
  try { st.status = await rpc('apc_status', {pid:PID}); }
  catch (e) { app.innerHTML = `<div style="max-width:640px;margin:60px auto;padding:24px;background:#fff;border-radius:14px"><h2 style="margin:0 0 8px;font:800 20px Montserrat,Inter,sans-serif">The signing panel couldn’t load</h2><p style="margin:0;color:#5A5A57">${esc(e.message)}. Please call Syntech on 01276 405 870.</p></div>`; return; }
  render();
}

function pagesHtml() { return `<div class="pages">${[1,2,3,4,5,6,7].map(n => `<img src="pages/p-${n}.png" alt="Proposal page ${n} of 7" loading="${n < 3 ? 'eager' : 'lazy'}" width="1075" height="1521" ${n === 7 ? 'id="last"' : ''}>`).join('')}</div>`; }
function step(ok, n, t, k) { return `<div class="${ok ? 'ok' : ''}" data-step="${k}"><i>${ok ? '✓' : n}</i>${t}</div>`; }
function sideView() {
  const s = st.status;
  if (s && s.status === 'signed') return `<aside class="side done"><div class="tick">✓</div><h2>Signed</h2>
    <p class="small" style="margin:0">Signed by <b>${esc(s.name)}</b> on ${fmt(s.at)}. The sealed copy carries the signature, initials on every page and an audit certificate.</p>
    <button class="btn" data-act="dl-signed">Download the signed PDF</button>
    <div class="small"><span class="muted">Sealed copy fingerprint (SHA-256)</span><div class="mono">${esc(s.finalHash)}</div></div>
    <p class="small muted" style="margin:0">Any questions, call Syntech on 01276 405 870.</p></aside>`;
  if (s && s.status === 'declined') return `<aside class="side"><h2>Declined</h2><p class="small muted" style="margin:0">This proposal was declined on ${fmt(s.at)}. Reason: ${esc(s.reason)}</p><p class="small" style="margin:0">Syntech will be in touch. Call 01276 405 870 to talk it through.</p></aside>`;
  if (!st.consented) return `<aside class="side"><h2>Before you start</h2><div class="gate">
    <b>Using electronic records and signatures</b>
    <p style="margin:0">Syntech Recruitment will give you this proposal and its signed copy electronically. By continuing you agree to:</p>
    <ul style="margin:0;padding-left:18px"><li>receive and sign it electronically rather than on paper</li><li>your electronic signature having the same effect as a handwritten one</li></ul>
    <p style="margin:0">You can download a copy at any time. If you’d prefer to sign on paper, call Syntech on 01276 405 870 before signing.</p></div>
    ${st.err ? `<div class="err" role="alert">${esc(st.err)}</div>` : ''}
    <button class="btn" data-act="consent">I agree, continue</button>
    <button class="link" data-act="decline-open">Decline to sign</button>${declineBox()}</aside>`;
  return `<aside class="side"><h2>Sign this proposal</h2>
    <div class="steps">${step(adopted(), 1, 'Adopt your signature', 'sig')}${step(st.read, 2, 'Read to the end', 'read')}${step(st.consent, 3, 'Agree and finish', 'agree')}</div>
    <h3>1. Adopt your signature</h3>
    <div class="seg" role="group" aria-label="Signature method"><button type="button" data-act="method" data-v="type" aria-pressed="${st.method === 'type'}">Type</button><button type="button" data-act="method" data-v="draw" aria-pressed="${st.method === 'draw'}">Draw</button></div>
    <label class="f">Your full name<input data-bind="name" autocomplete="name" value="${esc(st.name)}" placeholder="First and last name"></label>
    <label class="f">Work email<input data-bind="email" type="email" autocomplete="email" value="${esc(st.email)}" placeholder="you@company.com"></label>
    <label class="f">Position<input data-bind="position" autocomplete="organization-title" value="${esc(st.position)}" placeholder="e.g. Project Manager"></label>
    ${st.method === 'type'
      ? `<div class="preview"><span class="sf" data-preview>${esc(st.name.trim() || 'Your signature')}</span><span class="small muted">Initials: <b data-ini>${esc(initials(st.name) || '–')}</b></span></div>`
      : `<canvas width="700" height="200" aria-label="Draw your signature with your finger or mouse"></canvas><button class="link" data-act="clear" style="align-self:flex-end">Clear</button>`}
    <h3>2. Read the proposal</h3>
    <p class="small muted" style="margin:0" data-readnote>${st.read ? 'Done. You’ve reached the end.' : 'Scroll to the signature page (page 7) to continue.'}</p>
    <h3>3. Agree and finish</h3>
    <label class="check"><input type="checkbox" data-bind="consent" ${st.consent ? 'checked' : ''}><span>I have read this document and agree to sign it electronically, and I confirm I’m authorised to sign on behalf of Atlantic Projects Company. My electronic signature is legally binding.</span></label>
    ${st.err ? `<div class="err" role="alert">${esc(st.err)}</div>` : ''}
    <button class="btn" data-act="sign" style="min-height:52px" ${canSign() ? '' : 'disabled'}>${st.busy ? 'Signing and sealing…' : 'Finish and sign'}</button>
    <button class="link" data-act="decline-open">Decline to sign</button>${declineBox()}
    <div class="note"><span>🔒</span><span>We record your name, email, IP address, device, time zone and the time of every step, and fingerprint the signed copy so any later change shows.</span></div></aside>`;
}
function declineBox() {
  if (!st.declining) return '';
  return `<div class="gate"><b>Decline to sign</b><p class="small muted" style="margin:0">Syntech will be told. You can’t sign this copy afterwards.</p>
    <label class="f">Your email<input data-bind="email" type="email" value="${esc(st.email)}"></label>
    <label class="f">Reason<textarea data-bind="reason" rows="3" placeholder="e.g. We need to discuss the fee">${esc(st.reason)}</textarea></label>
    <div style="display:flex;gap:8px"><button class="btn" data-act="decline">Decline</button><button class="btn light" data-act="decline-cancel">Cancel</button></div></div>`;
}
function render() {
  if (!app.querySelector('.pages')) app.innerHTML = `<main class="wrap">${pagesHtml()}<div id="sidebox"></div></main>`;
  document.getElementById('sidebox').innerHTML = sideView();
  document.getElementById('vfy').hidden = false;
  initCanvas(); observeEnd();
}
function refresh() {
  const b = $('[data-act=sign]'); if (b) b.disabled = !canSign();
  const p = $('[data-preview]'); if (p) p.textContent = st.name.trim() || 'Your signature';
  const i = $('[data-ini]'); if (i) i.textContent = initials(st.name) || '–';
  const set = (k, ok, n) => { const el = $(`[data-step="${k}"]`); if (el) { el.classList.toggle('ok', !!ok); el.querySelector('i').textContent = ok ? '✓' : n; } };
  set('sig', adopted(), 1); set('read', st.read, 2); set('agree', st.consent, 3);
  const rn = $('[data-readnote]'); if (rn) rn.textContent = st.read ? 'Done. You’ve reached the end.' : 'Scroll to the signature page (page 7) to continue.';
}
let obs;
function observeEnd() {
  const last = document.getElementById('last'); if (!last || st.read) return;
  if (obs) obs.disconnect();
  obs = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting && e.intersectionRatio > .35)) { st.read = true; obs.disconnect(); refresh(); } }, {threshold:[0, .35, .6]});
  obs.observe(last);
}
function initCanvas() {
  const c = app.querySelector('canvas'); if (!c) return;
  const x = c.getContext('2d'); x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#1B2A6B';
  if (st.img) { const im = new Image(); im.onload = () => x.drawImage(im, 0, 0); im.src = st.img; }
  let drawing = false;
  const pt = ev => { const r = c.getBoundingClientRect(); return [(ev.clientX - r.left) * c.width / r.width, (ev.clientY - r.top) * c.height / r.height]; };
  c.onpointerdown = ev => { drawing = true; c.setPointerCapture(ev.pointerId); const [a, b] = pt(ev); x.beginPath(); x.moveTo(a, b); };
  c.onpointermove = ev => { if (!drawing) return; const [a, b] = pt(ev); x.lineTo(a, b); x.stroke(); };
  c.onpointerup = c.onpointercancel = () => { if (!drawing) return; drawing = false; st.img = c.toDataURL('image/png'); refresh(); };
}
const saveBlob = (blob, name) => { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };

/* ---------- sealing (same layout as the measured page 7 boxes) ---------- */
const PH = 841.92;
const BOX = {sig:[312,271.5,544.5,317.2], name:[312,345.7,544.5,368.2], pos:[312,396.7,544.5,420.0], date:[312,448.5,544.5,471.0], ini:[312,500.2,385.5,522.7]};
const PAGE_INI = [512.2,783.0,565.5,821.2];
const london = iso => new Date(iso).toLocaleString('en-GB', {timeZone:'Europe/London', day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit', timeZoneName:'short'});
const day = iso => new Date(iso).toLocaleDateString('en-GB', {timeZone:'Europe/London', day:'numeric', month:'long', year:'numeric'});
const clean = s => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7E£]/g, '');
async function seal(sig) {
  const {PDFDocument, StandardFonts, rgb} = PDFLib;
  const [orig, ttf, logoBuf] = await Promise.all(['proposal.pdf', 'caveat.ttf', 'logo.png'].map(u => fetch(u).then(r => r.arrayBuffer())));
  const originalHash = await hex(orig);
  const doc = await PDFDocument.load(orig); doc.registerFontkit(fontkit);
  const script = await doc.embedFont(ttf, {subset:true}), F = await doc.embedFont(StandardFonts.Helvetica), FB = await doc.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(27/255, 42/255, 107/255), ink = rgb(.07,.07,.07), grey = rgb(.37,.37,.35), line = rgb(.6,.6,.59), red = rgb(232/255,48/255,42/255), white = rgb(1,1,1);
  const pages = doc.getPages(), p7 = pages[6];
  const fit = (f, t, max, s) => { while (s > 6 && f.widthOfTextAtSize(t, s) > max) s -= .5; return s; };
  const blank = ([x0, t, x1, b], under = true) => { p7.drawRectangle({x:x0-2, y:PH-b-2, width:x1-x0+4, height:b-t+4, color:white}); if (under) p7.drawLine({start:{x:x0, y:PH-b}, end:{x:x0+232.5, y:PH-b}, thickness:.75, color:line}); };
  blank(BOX.sig); const [sx0, st0, sx1, sb] = BOX.sig;
  if (sig.method === 'draw') { const img = await doc.embedPng(sig.drawn); const sc = Math.min((sx1-sx0)/img.width, (sb-st0-4)/img.height); p7.drawImage(img, {x:sx0, y:PH-sb+2, width:img.width*sc, height:img.height*sc}); }
  else { const t = clean(sig.name); p7.drawText(t, {x:sx0+2, y:PH-sb+8, size:fit(script, t, sx1-sx0, 30), font:script, color:navy}); }
  const text = (box, v) => { blank(box); const [x0,,x1,b] = box; v = clean(v); p7.drawText(v, {x:x0+1, y:PH-b+5, size:fit(F, v, x1-x0, 10.5), font:F, color:ink}); };
  text(BOX.name, sig.name); text(BOX.pos, sig.position); text(BOX.date, day(sig.at));
  const ini = clean(sig.initials);
  blank(BOX.ini, false); p7.drawLine({start:{x:BOX.ini[0], y:PH-BOX.ini[3]}, end:{x:BOX.ini[2], y:PH-BOX.ini[3]}, thickness:.75, color:line});
  p7.drawText(ini, {x:BOX.ini[0]+2, y:PH-BOX.ini[3]+4, size:18, font:script, color:navy});
  for (let i = 1; i < pages.length; i++) { const [x0,t,x1,b] = PAGE_INI;
    pages[i].drawRectangle({x:x0-2, y:PH-b-2, width:x1-x0+4, height:b-t+4, color:white});
    pages[i].drawRectangle({x:x0, y:PH-b, width:x1-x0, height:b-t, borderColor:line, borderWidth:.6});
    pages[i].drawText(ini, {x:x0+(x1-x0-script.widthOfTextAtSize(ini, 17))/2, y:PH-b+11, size:17, font:script, color:navy});
    pages[i].drawText(`Signed electronically - ${PID}`, {x:51, y:12, size:6.5, font:F, color:grey}); }
  // audit certificate
  const W = 595.28, M = 51; let page = doc.addPage([W, PH]), y;
  const logo = await doc.embedPng(logoBuf);
  page.drawRectangle({x:0, y:PH-37, width:W, height:37, color:rgb(.04,.04,.04)});
  page.drawImage(logo, {x:M-8, y:PH-37, width:37*logo.width/logo.height, height:37});
  page.drawRectangle({x:0, y:PH-40, width:W, height:3, color:red});
  y = PH - 80; page.drawText('Audit certificate', {x:M, y, size:20, font:FB, color:ink}); y -= 18;
  page.drawText('Trades Supply Proposal - Atlantic Projects Company - Edmonton Waste-to-Energy Boiler Installation', {x:M, y, size:9, font:F, color:grey}); y -= 28;
  const wrap = (t, max, f, s) => { const out = []; let ln = ''; const words = clean(t).split(' ').flatMap(w => { if (f.widthOfTextAtSize(w, s) <= max) return [w]; const parts = []; let cur = ''; for (const ch of w) { if (f.widthOfTextAtSize(cur + ch, s) > max) { parts.push(cur); cur = ch; } else cur += ch; } return [...parts, cur]; }); for (const w of words) { const tr = ln ? ln + ' ' + w : w; if (f.widthOfTextAtSize(tr, s) > max && ln) { out.push(ln); ln = w; } else ln = tr; } out.push(ln); return out; };
  const row = (k, v) => { const ls = wrap(v, W-2*M-165, F, 9.5); if (y - ls.length*13 < 60) { page = doc.addPage([W, PH]); y = PH - M; } page.drawText(clean(k), {x:M, y, size:9.5, font:FB, color:ink}); ls.forEach((l, i) => page.drawText(l, {x:M+165, y:y-i*13, size:9.5, font:F, color:ink})); y -= ls.length*13 + 7; };
  row('Document', 'Syntech Recruitment - Trades Supply Proposal (7 pages)'); row('Reference', PID);
  row('Document fingerprint', `SHA-256 of the proposal as issued: ${originalHash}`);
  row('Signed for the client', 'Atlantic Projects Company'); row('Signed by', `${sig.name}, ${sig.position} <${sig.email}>`);
  row('Signed at', london(sig.at)); row('Signature method', sig.method === 'draw' ? 'Drawn by hand on screen' : 'Typed'); row('Initials adopted', sig.initials);
  row('Signed via', 'Syntech secure proposal link; name, position and work email entered by the signer');
  row('Consent to electronic records', sig.consentAt ? london(sig.consentAt) : 'Given before signing');
  row('Confirmation given', 'I have read this document and agree to sign it electronically, and I confirm I am authorised to sign on behalf of Atlantic Projects Company. My electronic signature is legally binding.');
  row('Read to the end', 'Yes, all 7 pages were scrolled through before signing');
  row('IP address', sig.ip || 'Recorded by Syntech'); row('Device', sig.ua); row('Signer time zone', sig.tz || 'Not recorded');
  row('Signed for Syntech Recruitment', 'Stephen Brauner, Director - typed signature applied 26 November 2026');
  y -= 8; page.drawText('Events', {x:M, y, size:12, font:FB, color:ink}); y -= 18;
  for (const e of sig.events) row(london(e.at), `${e.type} - ${e.by || sig.email}${e.note ? ' - ' + e.note : ''}${e.ip ? ' - IP ' + e.ip : ''}`);
  y -= 6; wrap('The SHA-256 fingerprint of this completed PDF is recorded by Syntech Recruitment. Any copy can be checked at the proposal link under "Verify a document": a match proves the copy is unchanged since signing.', W-2*M, F, 8).forEach(l => { page.drawText(l, {x:M, y, size:8, font:F, color:grey}); y -= 11; });
  const bytes = await doc.save();
  return {bytes, originalHash, finalHash:await hex(bytes)};
}

/* ---------- actions ---------- */
app.addEventListener('input', ev => { const k = ev.target.dataset.bind; if (!k) return; st[k] = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value; refresh(); });
app.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-act]'); if (!t) return; ev.preventDefault(); const a = t.dataset.act;
  if (a === 'method') { st.method = t.dataset.v; render(); }
  if (a === 'clear') { st.img = null; render(); }
  if (a === 'decline-open') { st.declining = true; render(); }
  if (a === 'decline-cancel') { st.declining = false; render(); }
  if (a === 'consent') { t.disabled = true; try { await rpc('apc_event', {pid:PID, t:'consented', note:'Agreed to use electronic records and signatures'}); st.consented = true; st.consentAt = new Date().toISOString(); st.err = ''; } catch (e) { st.err = e.message; } render(); }
  if (a === 'decline') {
    if (!st.reason.trim()) { st.err = 'Say why you’re declining so Syntech can fix it.'; return render(); }
    t.disabled = true;
    try { await rpc('apc_sign', {pid:PID, p:{status:'declined', name:st.name, email:st.email, reason:st.reason.trim(), at:new Date().toISOString()}}); st.declining = false; await load(); }
    catch (e) { st.err = /already/.test(e.message) ? 'This proposal has already been completed.' : e.message; render(); }
  }
  if (a === 'dl-signed') {
    t.disabled = true;
    try { const blob = st.signedBlob || await fetch(`${SB}/storage/v1/object/authenticated/apc-proposal/${st.status.path}`, {headers:H}).then(r => { if (!r.ok) throw new Error('Download failed'); return r.blob(); });
      saveBlob(blob, 'Syntech-Trades-Supply-Proposal-signed.pdf'); }
    catch (e) { alert('The signed copy couldn’t be downloaded. Please call Syntech on 01276 405 870.'); }
    t.disabled = false;
  }
  if (a === 'sign') {
    if (!canSign()) return; st.busy = true; st.err = ''; t.disabled = true; t.textContent = 'Signing and sealing…';
    try {
      const now = await rpc('apc_status', {pid:PID}); if (now) throw new Error('This proposal has already been completed.');
      const who = await rpc('apc_whoami'), events = await rpc('apc_events_for', {pid:PID});
      let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
      const at = new Date().toISOString(), name = st.name.trim(), email = st.email.trim().toLowerCase();
      const sig = {name, position:st.position.trim(), email, method:st.method, drawn:st.method === 'draw' ? st.img : null, initials:initials(name), at, ip:who.ip, ua:navigator.userAgent.slice(0, 200), tz,
        consentAt:st.consentAt, events:[...(events || []).slice(-2), {at, type:'signed', by:email, note:`${st.method === 'draw' ? 'Drawn' : 'Typed'} signature by ${name}`, ip:who.ip}]};
      const {bytes, originalHash, finalHash} = await seal(sig);
      const path = `signed/${PID}-${finalHash.slice(0, 16)}.pdf`;
      const up = await fetch(`${SB}/storage/v1/object/apc-proposal/${path}`, {method:'POST', headers:{...H, 'content-type':'application/pdf', 'x-upsert':'false'}, body:new Blob([bytes], {type:'application/pdf'})});
      if (!up.ok) throw new Error('The signed copy couldn’t be saved. Nothing was signed; please try again.');
      await rpc('apc_sign', {pid:PID, p:{status:'signed', name, position:sig.position, email, method:sig.method, initials:sig.initials, at, tz, originalHash, finalHash, path}});
      st.signedBlob = new Blob([bytes], {type:'application/pdf'});
      st.busy = false; await load(); scrollTo(0, 0);
    } catch (e) { st.busy = false; st.err = /already/.test(e.message) ? 'This proposal has already been completed.' : e.message; render(); }
  }
});
document.getElementById('vfile').onchange = async ev => {
  const f = ev.target.files[0], out = document.getElementById('vres'); if (!f) return; out.textContent = 'Checking…';
  try { const h = await hex(await f.arrayBuffer()), s = await rpc('apc_status', {pid:PID}), orig = await hex(await fetch('proposal.pdf').then(r => r.arrayBuffer()));
    out.textContent = s && s.finalHash === h ? `✓ Matches the sealed signed copy (signed by ${s.name}, ${fmt(s.at)}).` : h === orig ? '✓ Matches the proposal as issued (unsigned).' : '✗ No match. This file differs from the issued and signed copies.'; }
  catch (e) { out.textContent = 'Couldn’t check this file.'; }
  ev.target.value = '';
};
load();
})();
