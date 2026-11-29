// Candidate CVs: only shown to visitors who arrive with the access code Syntech sends (…/?c=CODE).
(() => {
  const FN = 'https://kdorepgtvgwumdggjzqm.supabase.co/functions/v1/apc-cv';
  const qs = new URLSearchParams(location.search);
  let code = qs.get('c') || '';
  try { if (code) sessionStorage.setItem('apc_c', code); else code = sessionStorage.getItem('apc_c') || ''; } catch {}
  let adminK = '';
  try { adminK = localStorage.getItem('apc_k') || ''; } catch {}
  if (!code && !adminK) return;
  const auth = adminK ? `k=${encodeURIComponent(adminK)}` : `c=${encodeURIComponent(code)}`;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const GROUPS = [['welder', 'FCAW / MIG Welders', 4], ['plater', 'Plater / Fabricators', 6], ['pipe', 'Pipe Fitters', 6]];
  fetch(`${FN}?${auth}`).then(r => r.ok ? r.json() : Promise.reject()).then(list => {
    if (!Array.isArray(list) || !list.length) return;
    document.getElementById('cvlist').innerHTML = GROUPS.map(([role, title, need]) => {
      const cvs = list.filter(c => c.role === role);
      if (!cvs.length) return '';
      return `<div class="cvgrp"><h3>${title}<small>${cvs.length} CV${cvs.length === 1 ? '' : 's'} · ${need} required</small></h3><div class="cvs">` +
        cvs.map(c => `<div class="cv"><b>${esc(c.name)}</b><span class="hd">${esc(c.headline)}</span><span class="dt">${esc(c.loc)}</span><a href="${FN}?${auth}&id=${c.id}" download>Download CV</a></div>`).join('') +
        '</div></div>';
    }).join('');
    document.getElementById('cvs').hidden = false;
    const nav = document.getElementById('navcvs'); if (nav) nav.hidden = false;
  }).catch(() => {});
})();
