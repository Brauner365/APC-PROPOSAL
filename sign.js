/* Syntech proposal signing – runs in the browser (GitHub Pages).
   The record goes to Supabase through locked-down functions; the sealed PDF is built here with pdf-lib. */
(() => {
const SB = 'https://kdorepgtvgwumdggjzqm.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtkb3JlcGd0dmd3dW1kZ2dqenFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3OTI4MTksImV4cCI6MjA4NzM2ODgxOX0.bv0NLZujyaGPfvOinVq_zeuED0RcReVLupoQlP-3voI'; // public anon key
const PID = 'SYN-APC-2026-11';
const H = {apikey: KEY, authorization: 'Bearer ' + KEY};
const box = document.getElementById('apc'), $ = s => box.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = iso => new Date(iso).toLocaleString('en-GB', {day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit'});
const st = {status:undefined, err:'', method:'type', name:'', position:'', email:'', option:'', img:null, read:false, erec:false, consent:false, declining:false, reason:'', busy:false, signedBlob:null, consentAt:null};
const rpc = async (fn, args) => { const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, {method:'POST', headers:{...H, 'content-type':'application/json'}, body:JSON.stringify(args || {})}); const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && j.message) || 'The signing service didn’t answer'); return j; };
const hex = buf => crypto.subtle.digest('SHA-256', buf).then(b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''));
const initials = n => n.trim().split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase()).slice(0, 3).join('');
const emailOk = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());
const OPTS = {A:'Option A - £4,000 per hire, one free replacement', B:'Option B - £5,000 per hire, unlimited replacements', C:'Option C - £1,000 per worker per month, pay as you go', D:'Option D - £5 per worker per hour worked'};
const PICK = {A:['Option A · £4,000 per hire','One-off fee per hire, paid in full. One free replacement.'], B:['Option B · £5,000 per hire','One fee per hire, unlimited replacements. Paid £2,500 end Jan + £2,500 end Feb.'], C:['Option C · £1,000 per worker, per month','Pay as you go, unlimited replacements. Invoiced monthly per worker on site.'], D:['Option D · £5 per worker, per hour','Charged on hours worked, days or nights. Invoiced fortnightly on the total hours APC confirms for all contractors.']};
const ready = () => !!st.option && st.name.trim().split(/\s+/).length > 1 && st.position.trim() && emailOk(st.email) && (st.method === 'type' || !!st.img) && st.erec && st.consent && !st.busy;

async function load() {
  try { st.status = await rpc('apc_status', {pid:PID}); }
  catch (e) { box.innerHTML = `<div class="who">Signed for the client</div><h3>Atlantic Projects Company</h3><div class="err">Signing isn’t available right now (${esc(e.message)}). Please call Syntech on 01276 405 870.</div>`; return; }
  render();
}
function view() {
  const s = st.status, hd = `<div class="who">Signed for the client</div><h3>Atlantic Projects Company</h3>`;
  if (s && s.status === 'signed') return `${hd}<div class="done"><div class="tick">✓</div>
    <div class="fld"><span>Signature</span><div><span class="sigtxt">${esc(s.name)}</span></div></div>
    <p style="margin:0 0 16px">Signed by <b>${esc(s.name)}</b> on ${fmt(s.at)}.${s.option ? ` Fee option: <b>Option ${esc(s.option)}</b>.` : ''}</p>
    <button class="btn" data-act="dl-signed">Download the signed PDF</button>
    <p class="fine">Sealed copy fingerprint (SHA-256)</p><div class="mono">${esc(s.finalHash)}</div></div>`;
  if (s && s.status === 'declined') return `${hd}<p>This proposal was declined on ${fmt(s.at)}.</p><p class="muted">Reason: ${esc(s.reason)}</p><p>Syntech will be in touch. Call 01276 405 870 to talk it through.</p>`;
  return `${hd}
    <div style="font-weight:600;font-size:14px;margin-bottom:8px">Fee option <span class="muted" style="font-weight:400">(required)</span></div>
    <div class="optpick" role="radiogroup" aria-label="Fee option">${['A','B','C','D'].map(k => `<label class="${st.option === k ? 'on' : ''}"><input type="radio" name="feeopt" data-bind="option" value="${k}" ${st.option === k ? 'checked' : ''}><div><b>${esc(PICK[k][0])}</b><span>${esc(PICK[k][1])}</span></div></label>`).join('')}</div>
    <div class="seg" role="group" aria-label="Signature method"><button type="button" data-act="method" data-v="type" aria-pressed="${st.method === 'type'}">Type</button><button type="button" data-act="method" data-v="draw" aria-pressed="${st.method === 'draw'}">Draw</button></div>
    ${st.method === 'type'
      ? `<div class="pad"><span class="sigtxt" data-preview>${esc(st.name.trim() || 'Your signature')}</span></div>`
      : `<canvas width="800" height="220" aria-label="Draw your signature with your finger or mouse"></canvas><button class="link" data-act="clear">Clear</button>`}
    <div class="row2" style="margin-top:14px">
      <label class="f">Full name<input data-bind="name" autocomplete="name" value="${esc(st.name)}"></label>
      <label class="f">Position<input data-bind="position" autocomplete="organization-title" value="${esc(st.position)}"></label>
    </div>
    <label class="f">Work email<input data-bind="email" type="email" autocomplete="email" value="${esc(st.email)}"></label>
    <label class="check"><input type="checkbox" data-bind="erec" ${st.erec ? 'checked' : ''}><span>I agree to receive and sign this proposal electronically, and that my electronic signature has the same effect as a handwritten one.</span></label>
    <label class="check"><input type="checkbox" data-bind="consent" ${st.consent ? 'checked' : ''}><span>I have read this proposal and confirm I’m authorised to sign on behalf of Atlantic Projects Company.</span></label>
    ${st.err ? `<div class="err" role="alert">${esc(st.err)}</div>` : ''}
    <button class="btn" data-act="sign" style="width:100%;min-height:54px;margin-top:6px" ${ready() ? '' : 'disabled'}>${st.busy ? 'Signing and sealing…' : 'Sign proposal'}</button>
    <p class="fine">Your name, email, IP address, device and the time of signing are recorded, and you’ll get a sealed PDF with an audit certificate. To sign on paper instead, call 01276 405 870. <button class="link" data-act="decline-open">Decline to sign</button></p>
    ${st.declining ? `<div style="margin-top:8px"><label class="f">Reason for declining<textarea data-bind="reason" rows="3">${esc(st.reason)}</textarea></label>
      <button class="btn ghost" data-act="decline">Decline</button> <button class="link" data-act="decline-cancel">Cancel</button></div>` : ''}`;
}
function syncCards() {
  const done = st.status && (st.status.status === 'signed' || st.status.status === 'declined');
  document.body.classList.toggle('locked', !!done);
  document.querySelectorAll('.opt[data-opt]').forEach(c => { const on = c.dataset.opt === st.option; c.classList.toggle('sel', on); const b = c.querySelector('.pick'); if (b) b.textContent = on ? `Option ${c.dataset.opt} selected ✓` : `Choose Option ${c.dataset.opt}`; });
}
function render() { box.innerHTML = view(); initCanvas(); syncCards(); }
function refresh() {
  const b = $('[data-act=sign]'); if (b) b.disabled = !ready();
  const p = $('[data-preview]'); if (p) p.textContent = st.name.trim() || 'Your signature';
}
function initCanvas() {
  const c = box.querySelector('canvas'); if (!c) return;
  const x = c.getContext('2d'); x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#1B2A6B';
  if (st.img) { const im = new Image(); im.onload = () => x.drawImage(im, 0, 0); im.src = st.img; }
  let drawing = false;
  const pt = ev => { const r = c.getBoundingClientRect(); return [(ev.clientX - r.left) * c.width / r.width, (ev.clientY - r.top) * c.height / r.height]; };
  c.onpointerdown = ev => { drawing = true; c.setPointerCapture(ev.pointerId); const [a, b] = pt(ev); x.beginPath(); x.moveTo(a, b); };
  c.onpointermove = ev => { if (!drawing) return; const [a, b] = pt(ev); x.lineTo(a, b); x.stroke(); };
  c.onpointerup = c.onpointercancel = () => { if (!drawing) return; drawing = false; st.img = c.toDataURL('image/png'); refresh(); };
}
const saveBlob = (blob, name) => { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };
// "read to the end": the signer has scrolled through the proposal to the signing section
// visit tracking (your own visits are skipped once you've opened the private status link on this device)
const ADMIN = (() => { try { return localStorage.getItem('apc_admin') === '1'; } catch { return false; } })();
const track = (t, note) => { if (!ADMIN) rpc('apc_event', {pid:PID, t, note: note || ''}).catch(() => {}); };
track('opened', (document.referrer ? 'From ' + document.referrer.slice(0, 120) : 'Direct link') + ' · ' + (window.innerWidth < 700 ? 'phone-size screen' : 'desktop-size screen'));
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { st.read = true; track('read', 'Scrolled through to the signing section'); o.disconnect(); } }).observe(document.getElementById('sign'));
document.querySelectorAll('a[href="proposal.pdf"]').forEach(l => l.addEventListener('click', () => track('downloaded', 'Downloaded the PDF')));

/* ---------- sealing (same layout as the measured signature-page boxes) ---------- */
const PH = 841.92;
const BOX = {sig:[312,271.5,544.5,316.5], name:[312,345.0,544.5,370.5], pos:[312,399.0,544.5,424.5], date:[312,453.7,544.5,479.2], ini:[312,507.7,385.5,533.2], opt:[408.4,507.7,544.5,533.2]};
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
  const pages = doc.getPages(), p7 = pages[pages.length - 1];
  const fit = (f, t, max, s) => { while (s > 6 && f.widthOfTextAtSize(t, s) > max) s -= .5; return s; };
  const blank = ([x0, t, x1, b], under = true) => { p7.drawRectangle({x:x0-2, y:PH-b-2, width:x1-x0+4, height:b-t+4, color:white}); if (under) p7.drawLine({start:{x:x0, y:PH-b}, end:{x:x0+232.5, y:PH-b}, thickness:.75, color:line}); };
  blank(BOX.sig); const [sx0, st0, sx1, sb] = BOX.sig;
  if (sig.method === 'draw') { const img = await doc.embedPng(sig.drawn); const sc = Math.min((sx1-sx0)/img.width, (sb-st0-4)/img.height); p7.drawImage(img, {x:sx0, y:PH-sb+2, width:img.width*sc, height:img.height*sc}); }
  else { const t = clean(sig.name); p7.drawText(t, {x:sx0+2, y:PH-sb+8, size:fit(script, t, sx1-sx0, 30), font:script, color:navy}); }
  const text = (box, v) => { blank(box); const [x0,,x1,b] = box; v = clean(v); p7.drawText(v, {x:x0+1, y:PH-b+5, size:fit(F, v, x1-x0, 10.5), font:F, color:ink}); };
  text(BOX.name, sig.name); text(BOX.pos, sig.position); text(BOX.date, day(sig.at));
  text(BOX.opt, `Option ${sig.option}`);
  const ini = clean(sig.initials);
  blank(BOX.ini, false); p7.drawLine({start:{x:BOX.ini[0], y:PH-BOX.ini[3]}, end:{x:BOX.ini[2], y:PH-BOX.ini[3]}, thickness:.75, color:line});
  p7.drawText(ini, {x:BOX.ini[0]+2, y:PH-BOX.ini[3]+4, size:18, font:script, color:navy});
  // initials on every inner page: small, bottom right, above the footer rule
  for (let i = 0; i < pages.length; i++) {
    const w = script.widthOfTextAtSize(ini, 13), lab = 'Initials', lw = F.widthOfTextAtSize(lab, 6);
    pages[i].drawText(ini, {x:544.5 - w, y:PH - 800, size:13, font:script, color:navy});
    pages[i].drawText(lab, {x:544.5 - w - lw - 5, y:PH - 799, size:6, font:F, color:grey});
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
  row('Document', 'Syntech Recruitment - Trades Supply Proposal (4 pages)'); row('Reference', PID);
  row('Document fingerprint', `SHA-256 of the proposal as issued: ${originalHash}`);
  row('Signed for the client', 'Atlantic Projects Company'); row('Signed by', `${sig.name}, ${sig.position} <${sig.email}>`);
  row('Signed at', london(sig.at)); row('Signature method', sig.method === 'draw' ? 'Drawn by hand on screen' : 'Typed'); row('Initials adopted', sig.initials);
  row('Fee option selected', OPTS[sig.option]);
  row('Signed via', 'Syntech secure proposal link; name, position and work email entered by the signer');
  row('Consent to electronic records', sig.consentAt ? london(sig.consentAt) : 'Given before signing');
  row('Confirmation given', 'I have read this document and agree to sign it electronically, and I confirm I am authorised to sign on behalf of Atlantic Projects Company. My electronic signature is legally binding.');
  row('Read to the end', sig.readToEnd ? 'Yes, the signer scrolled through the proposal to the signing section' : 'Not recorded');
  row('IP address', sig.ip || 'Recorded by Syntech'); row('Device', sig.ua); row('Signer time zone', sig.tz || 'Not recorded');
  row('Signed for Syntech Recruitment', 'Stephen Brauner, Director - typed signature applied 26 November 2026');
  y -= 8; page.drawText('Events', {x:M, y, size:12, font:FB, color:ink}); y -= 18;
  for (const e of sig.events) row(london(e.at), `${e.type} - ${e.by || sig.email}${e.note ? ' - ' + e.note : ''}${e.ip ? ' - IP ' + e.ip : ''}`);
  y -= 6; wrap('The SHA-256 fingerprint of this completed PDF is recorded by Syntech Recruitment. Any copy can be checked at the proposal link under "Verify a document": a match proves the copy is unchanged since signing.', W-2*M, F, 8).forEach(l => { page.drawText(l, {x:M, y, size:8, font:F, color:grey}); y -= 11; });
  const bytes = await doc.save();
  return {bytes, originalHash, finalHash:await hex(bytes)};
}


/* ---------- actions ---------- */
box.addEventListener('input', async ev => {
  const k = ev.target.dataset.bind; if (!k) return;
  if (k === 'option') { st.option = ev.target.value; return render(); }
  st[k] = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value;
  if (k === 'erec' && st.erec && !st.consentAt) { st.consentAt = new Date().toISOString(); rpc('apc_event', {pid:PID, t:'consented', note:'Agreed to use electronic records and signatures'}).catch(() => {}); }
  refresh();
});
box.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-act]'); if (!t) return; ev.preventDefault(); const a = t.dataset.act;
  if (a === 'method') { st.method = t.dataset.v; render(); }
  if (a === 'opt') { st.option = t.dataset.v; render(); }
  if (a === 'clear') { st.img = null; render(); }
  if (a === 'decline-open') { st.declining = true; render(); }
  if (a === 'decline-cancel') { st.declining = false; render(); }
  if (a === 'decline') {
    if (!st.reason.trim()) { st.err = 'Say why you’re declining so Syntech can follow up.'; return render(); }
    t.disabled = true;
    try { await rpc('apc_sign', {pid:PID, p:{status:'declined', name:st.name, email:st.email, reason:st.reason.trim(), at:new Date().toISOString()}}); st.declining = false; await load(); }
    catch (e) { st.err = /already/.test(e.message) ? 'This proposal has already been completed.' : e.message; render(); }
  }
  if (a === 'dl-signed') {
    t.disabled = true;
    try { const blob = st.signedBlob || await fetch(`${SB}/storage/v1/object/authenticated/apc-proposal/${st.status.path}`, {headers:H}).then(r => { if (!r.ok) throw new Error('Download failed'); return r.blob(); });
      saveBlob(blob, 'Syntech-Trades-Supply-Proposal-signed.pdf'); }
    catch (e) { st.err = 'The signed copy couldn’t be downloaded. Please call Syntech on 01276 405 870.'; }
    t.disabled = false;
  }
  if (a === 'sign') {
    if (!ready()) return; st.busy = true; st.err = ''; t.disabled = true; t.textContent = 'Signing and sealing…';
    try {
      const now = await rpc('apc_status', {pid:PID}); if (now) throw new Error('This proposal has already been completed.');
      const who = await rpc('apc_whoami'), events = await rpc('apc_events_for', {pid:PID});
      let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
      const at = new Date().toISOString(), name = st.name.trim(), email = st.email.trim().toLowerCase();
      const sig = {name, option:st.option, position:st.position.trim(), email, method:st.method, drawn:st.method === 'draw' ? st.img : null, initials:initials(name), at, ip:who.ip, ua:navigator.userAgent.slice(0, 200), tz,
        consentAt:st.consentAt, readToEnd:st.read, events:[...(events || []).slice(-2), {at, type:'signed', by:email, note:`${st.method === 'draw' ? 'Drawn' : 'Typed'} signature by ${name}`, ip:who.ip}]};
      const {bytes, originalHash, finalHash} = await seal(sig);
      const path = `signed/${PID}-${finalHash.slice(0, 16)}.pdf`;
      const up = await fetch(`${SB}/storage/v1/object/apc-proposal/${path}`, {method:'POST', headers:{...H, 'content-type':'application/pdf', 'x-upsert':'false'}, body:new Blob([bytes], {type:'application/pdf'})});
      if (!up.ok) throw new Error('The signed copy couldn’t be saved. Nothing was signed; please try again.');
      await rpc('apc_sign', {pid:PID, p:{status:'signed', name, position:sig.position, email, method:sig.method, initials:sig.initials, option:sig.option, at, tz, originalHash, finalHash, path}});
      st.signedBlob = new Blob([bytes], {type:'application/pdf'});
      st.busy = false; await load();
      document.getElementById('topsign').textContent = 'Signed ✓';
    } catch (e) { st.busy = false; st.err = /already/.test(e.message) ? 'This proposal has already been completed.' : e.message; render(); }
  }
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-pick]'); if (!b) return;
  if (st.status && (st.status.status === 'signed' || st.status.status === 'declined')) return;
  st.option = b.dataset.pick; render();
  document.getElementById('sign').scrollIntoView({behavior:'smooth'});
});
document.getElementById('vfile').onchange = async ev => {
  const f = ev.target.files[0], out = document.getElementById('vres'); if (!f) return; out.textContent = 'Checking…';
  try { const h = await hex(await f.arrayBuffer()), s = await rpc('apc_status', {pid:PID}), orig = await hex(await fetch('proposal.pdf').then(r => r.arrayBuffer()));
    out.textContent = s && s.finalHash === h ? `✓ Matches the signed copy (${s.name}, ${fmt(s.at)})` : h === orig ? '✓ Matches the proposal as issued' : '✗ No match: this file has been changed'; }
  catch (e) { out.textContent = 'Couldn’t check this file.'; }
  ev.target.value = '';
};
load();
})();
