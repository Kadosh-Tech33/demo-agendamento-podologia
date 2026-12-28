import { toDate, today, addDays, CLINIC } from './store.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const MO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const longDate = s => { const d = toDate(s); return `${WD[d.getDay()]}, ${d.getDate()} de ${MO[d.getMonth()]}`; };
export const relDate = s => s === today() ? 'hoje' : s === addDays(today(), 1) ? 'amanhã' : longDate(s);
export const cap = s => s[0].toUpperCase() + s.slice(1);
export const money = v => `R$ ${v}`;
export const STATUS = { a_confirmar: 'A confirmar', confirmado: 'Confirmado', cancelado: 'Cancelado' };

const I = {
  confirmado: '<path d="M3.5 8.5l3 3 6-7"/>',
  a_confirmar: '<circle cx="8" cy="8" r="5.25"/><path d="M8 5.2V8l1.9 1.3"/>',
  cancelado: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>',
  prev: '<path d="M10 3.5L5.5 8l4.5 4.5"/>', next: '<path d="M6 3.5L10.5 8 6 12.5"/>',
  back: '<path d="M13.5 8h-11M6.5 4l-4 4 4 4"/>', plus: '<path d="M8 3v10M3 8h10"/>', arrow: '<path d="M2.5 8h11M9.5 4l4 4-4 4"/>',
};
export const icon = (n, size = 16) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

/** Máscara de WhatsApp: (11) 91234-5678 */
export const maskPhone = v => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length < 3) return d.length ? `(${d}` : '';
  const cut = d.length > 10 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, cut)}${d.length > cut ? '-' + d.slice(cut) : ''}`;
};
export const phoneOk = v => /^\(\d{2}\) 9\d{4}-\d{4}$/.test(v);

let toastTimer;
export function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  // Um <dialog> modal cobre o resto da página: o aviso precisa morar dentro dele.
  (document.querySelector('dialog[open]') || document.body).append(t);
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 4000);
}

export const hideToast = () => document.querySelector('.toast')?.classList.remove('on');

export const wordmark = () => `<a class="brand" href="index.html" aria-label="${CLINIC.name} ${CLINIC.kind}, página inicial"><span>${CLINIC.name}</span><small>${CLINIC.kind}</small></a>`;

/** Faixa de demonstração: aviso fixo, troca de visão e reinício. */
export const demoBar = view => `<div class="demo"><p>Projeto demonstração · empresa fictícia</p>
  <nav aria-label="Visões da demonstração">
    <a href="index.html" ${view === 'paciente' ? 'aria-current="page"' : ''}><span class="v">Visão do&nbsp;</span><span>paciente</span></a>
    <a href="clinica.html" ${view === 'clinica' ? 'aria-current="page"' : ''}><span class="v">Visão da&nbsp;</span><span>clínica</span></a>
    <button type="button" data-reset>Reiniciar demonstração</button>
  </nav></div>`;
