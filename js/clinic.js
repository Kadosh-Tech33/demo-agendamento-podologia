import { PROS, SERVICES, DAY_START, DAY_END, STEP, HORIZON, read, reset, subscribe, hours, isOpen, gaps, slots, conflict, started, book, move, setStatus, block, unblock, service, pro, time, today, nowMin, addDays, toDate } from './store.js';
import { demoBar, wordmark, longDate, cap, esc, icon, money, STATUS, WD, MO, maskPhone, phoneOk, toast } from './ui.js';

const $ = s => document.querySelector(s);
$('#demo').innerHTML = demoBar('clinica');
$('#brand').innerHTML = wordmark();

const nextOpen = d => { while (!isOpen(d)) d = addDays(d, 1); return d; };
// Depois do expediente a demonstração abre no próximo dia útil, para nunca parecer encerrada.
const startDay = () => { const d = nextOpen(today()); return d === today() && !PROS.some(p => hours(p.id, d)?.end > nowMin()) ? nextOpen(addDays(d, 1)) : d; };
let date = startDay(), view = 'dia', proId = PROS[0].id, showPast = false;
const small = matchMedia('(max-width:760px)');

const weekDays = () => { const mon = addDays(date, -((toDate(date).getDay() + 6) % 7)); return Array.from({ length: 6 }, (_, i) => addDays(mon, i)); };
const pos = (s, e) => `--s:${s - DAY_START};--d:${e - s}`;
const overlap = (a, b) => a.start < b.start + b.dur && b.start < a.start + a.dur;

/** Tudo o que ocupa o dia de um profissional. Cancelado só aparece se o horário continuar vago. */
function dayOf(db, p, d) {
  const all = db.appts.filter(a => a.proId === p && a.date === d);
  const active = all.filter(a => a.status !== 'cancelado');
  return { w: hours(p, d), active, gone: all.filter(a => a.status === 'cancelado' && !active.some(b => overlap(a, b))),
    blocks: db.blocks.filter(b => b.proId === p && b.date === d), free: gaps(db, p, d) };
}
const isPast = a => a.date < today() || (a.date === today() && a.start + a.dur <= nowMin());
const isLive = a => a.status !== 'cancelado' && started(a) && !isPast(a);

/* ---------- grade (computador) ---------- */
function card(a) {
  const s = service(a.serviceId), end = a.start + a.dur;
  return `<button type="button" class="ap ${a.status} ${isPast(a) ? 'past' : ''} ${isLive(a) ? 'live' : ''} ${a.dur <= 30 ? 'xs' : a.dur <= 45 ? 'sm' : ''}" style="${pos(a.start, end)}" data-id="${a.id}"
    aria-label="${time(a.start)} às ${time(end)}, ${esc(a.name)}, ${s.name}, ${STATUS[a.status]}">
    <span class="ap-top"><span class="num">${time(a.start)}</span> <b>${esc(a.name)}</b></span>
    <span class="ap-svc">${s.name}</span><span class="ap-st">${icon(a.status, 14)}<span>${STATUS[a.status]}</span></span></button>`;
}
const off = (s, e, label, kind = '') => `<div class="off ${kind}" style="${pos(s, e)}">${label ? `<span>${label}</span>` : ''}</div>`;

function column(db, p, d) {
  const { w, active, gone, blocks, free } = dayOf(db, p, d);
  if (!w) return `<div class="col">${off(DAY_START, DAY_END, 'Sem atendimento', 'closed')}</div>`;
  // Vãos livres em blocos de até meia hora, clicáveis.
  const cells = free.flatMap(([s, e]) => { const out = []; while (s < e) { const n = Math.min(e, (Math.floor(s / 30) + 1) * 30); out.push([s, n]); s = n; } return out; });
  return `<div class="col">
    ${w.start > DAY_START ? off(DAY_START, w.start, '', 'closed') : ''}${w.end < DAY_END ? off(w.end, DAY_END, 'Fora do expediente', 'closed') : ''}
    ${w.lunch ? off(...w.lunch, `Almoço <span class="num">${time(w.lunch[0])} às ${time(w.lunch[1])}</span>`) : ''}
    ${blocks.map(b => `<button type="button" class="off block" style="${pos(b.start, b.end)}" data-block="${b.id}" aria-label="Bloqueado, ${time(b.start)} às ${time(b.end)}, ${esc(b.reason)}"><span><b>Bloqueado</b> ${esc(b.reason)}</span></button>`).join('')}
    ${cells.map(([s, e]) => `<button type="button" class="free" style="${pos(s, e)}" data-free="${p}|${d}|${s}" aria-label="Horário livre, ${time(s)}, ${pro(p).name}, ${longDate(d)}">${icon('plus', 14)}<span class="num">${time(s)}</span></button>`).join('')}
    ${[...active, ...gone].sort((a, b) => a.start - b.start).map(card).join('')}</div>`;
}

/* ---------- lista (celular) ---------- */
function rows(db, p, d, fold) {
  const { w, active, gone, blocks, free } = dayOf(db, p, d), n = nowMin(), isToday = d === today();
  if (!w) return '<p class="empty">Sem atendimento neste dia.</p>';
  const range = (s, e) => `<span class="r-t num"><b>${time(s)}</b><span>${time(e)}</span></span>`;
  const items = [
    ...active.map(a => ({ s: a.start, e: a.start + a.dur, k: 1, h: `<button type="button" class="row ap-row ${a.status} ${isPast(a) ? 'past' : ''} ${isLive(a) ? 'live' : ''}" data-id="${a.id}">${range(a.start, a.start + a.dur)}
      <span class="r-b"><b>${esc(a.name)}</b><span>${service(a.serviceId).name}</span><span class="lg ${a.status}">${icon(a.status, 16)}${STATUS[a.status]}${isLive(a) ? ' · em atendimento' : ''}</span></span></button>` })),
    ...gone.map(a => ({ s: a.start, e: a.start + a.dur, k: 0, h: `<button type="button" class="row slim gone" data-id="${a.id}">${`<span class="r-t num">${time(a.start)}</span>`}<span class="r-b"><span><s>${esc(a.name)}</s></span></span><span class="lg">${icon('cancelado', 16)}Cancelado</span></button>` })),
    ...blocks.map(b => ({ s: b.start, e: b.end, k: 1, h: `<button type="button" class="row slim hatch" data-block="${b.id}"><span class="r-t num">${time(b.start)}</span><span class="r-b"><span><b>Bloqueado</b> até <span class="num">${time(b.end)}</span></span>${b.reason ? `<span>${esc(b.reason)}</span>` : ''}</span></button>` })),
    ...(w.lunch ? [{ s: w.lunch[0], e: w.lunch[1], k: 1, h: `<div class="row slim hatch"><span class="r-t num">${time(w.lunch[0])}</span><span class="r-b"><span>Almoço até <span class="num">${time(w.lunch[1])}</span></span></span></div>` }] : []),
    ...free.map(([s, e]) => ({ s, e, k: 2, h: `<button type="button" class="row slim open" data-free="${p}|${d}|${s}"><span class="r-t num">${time(s)}</span><span class="r-b"><span>Livre até <span class="num">${time(e)}</span></span></span>${icon('plus', 18)}</button>` })),
  ].sort((a, b) => a.s - b.s || a.k - b.k);
  const past = isToday ? items.filter(i => i.e <= n) : [], rest = items.filter(i => !past.includes(i));
  const li = l => l.map(i => `<li>${i.h}</li>`).join('');
  const line = isToday && n >= w.start && n <= w.end ? `<li class="now-row"><span class="num">${time(n)}</span></li>` : '';
  // O que já passou fica recolhido: a lista abre no que importa agora.
  const head = past.length && fold ? `<button type="button" class="more" data-past aria-expanded="${showPast}">${showPast ? 'Ocultar anteriores' : 'Ver anteriores'}</button>` : '';
  return `${head}<ul class="rows">${fold && !showPast ? '' : li(past)}${line}${li(rest)}</ul>${rest.length ? '' : '<p class="empty">Nada mais para hoje.</p>'}`;
}

/* ---------- cabeçalhos e laterais ---------- */
function weekStrip() {
  return weekDays().map(x => `<button type="button" data-day="${x}" ${x === date ? 'aria-current="date"' : ''} class="${x === today() ? 'is-today' : ''} ${isOpen(x) ? '' : 'shut'}"
    aria-label="${longDate(x)}${isOpen(x) ? '' : ', fechado'}"><span>${WD[toDate(x).getDay()].slice(0, 3)}</span><b class="num">${toDate(x).getDate()}</b></button>`).join('');
}
function weekTitle() {
  const d = weekDays(), a = toDate(d[0]), b = toDate(d[5]);
  return a.getMonth() === b.getMonth() ? `${a.getDate()} a ${b.getDate()} de ${MO[b.getMonth()]}` : `${a.getDate()} de ${small.matches ? MO[a.getMonth()].slice(0, 3) : MO[a.getMonth()]} a ${b.getDate()} de ${small.matches ? MO[b.getMonth()].slice(0, 3) : MO[b.getMonth()]}`;
}
function aside(db) {
  const isToday = date === today(), n = nowMin();
  const list = db.appts.filter(a => a.date === date && a.status !== 'cancelado').sort((a, b) => a.start - b.start || a.proId.localeCompare(b.proId));
  const now = isToday ? list.filter(isLive) : [];
  const next = (isToday ? list.filter(a => a.start > n) : list).slice(0, 7 - now.length);
  const row = (a, live) => `<li><button type="button" data-id="${a.id}"><span class="up-t num">${time(a.start)}</span>
    <span class="up-b"><b>${esc(a.name)}</b><span>${service(a.serviceId).name}</span><span>${live ? `Até ${time(a.start + a.dur)} com ` : ''}${pro(a.proId).name}</span></span>
    <span class="up-s ${a.status}" title="${STATUS[a.status]}">${icon(a.status, 16)}<span class="sr">${STATUS[a.status]}</span></span></button></li>`;
  return `${now.length ? `<h2>Agora</h2><ul class="up now">${now.map(a => row(a, true)).join('')}</ul>` : ''}
    <h2>${isToday ? 'Próximos atendimentos' : 'Atendimentos do dia'}</h2>
    ${next.length ? `<ul class="up">${next.map(a => row(a)).join('')}</ul>` : '<p class="empty">Nenhum outro atendimento neste dia.</p>'}`;
}

/* ---------- desenho ---------- */
function draw() {
  const db = read(), wk = view === 'semana', f = document.activeElement?.dataset, days = weekDays();
  const key = f && ['id', 'free', 'block', 'day', 'pro'].find(k => f[k]), val = key && f[key];
  document.body.classList.toggle('week', wk);
  document.body.classList.toggle('away', !(wk ? days : [date]).includes(startDay()));
  document.querySelectorAll('[data-view]').forEach(b => b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#title').textContent = wk ? weekTitle() : cap(longDate(date));
  $('#week').innerHTML = weekStrip();
  $('#pros').innerHTML = PROS.map(p => `<button type="button" data-pro="${p.id}" aria-pressed="${p.id === proId}"><span>${p.name.split(' ')[0]}</span><span class="last"> ${p.name.split(' ')[1]}</span></button>`).join('');
  if (small.matches) {
    $('#heads').innerHTML = $('#grid').innerHTML = $('#side').innerHTML = '';
    $('#list').innerHTML = wk ? days.filter(isOpen).map(d => `<section class="wd"><h2>${cap(longDate(d))}${d === today() ? ' <small>hoje</small>' : ''}</h2>${rows(db, proId, d, d === today())}</section>`).join('') : rows(db, proId, date, true);
  } else {
    $('#list').innerHTML = '';
    $('#scroll').style.setProperty('--n', wk ? 6 : 3);
    $('#heads').innerHTML = '<span></span>' + (wk
      ? days.map(d => `<button type="button" class="head hd ${d === today() ? 'is-today' : ''}" data-open="${d}" aria-label="Abrir ${longDate(d)}"><span>${WD[toDate(d).getDay()]}</span><b class="num">${toDate(d).getDate()}</b></button>`).join('')
      : PROS.map(p => `<div class="head"><span class="mono" aria-hidden="true">${p.initials}</span><div><b>${p.name}</b><span>${p.role}</span></div></div>`).join(''));
    const hrs = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START + i * 60);
    $('#grid').innerHTML = `<div class="hours" aria-hidden="true">${hrs.map(m => `<span class="num" style="--s:${m - DAY_START}">${time(m)}</span>`).join('')}</div>`
      + (wk ? days.map(d => column(db, proId, d)) : PROS.map(p => column(db, p.id, date))).join('') + '<div id="now" hidden></div>';
    $('#side').innerHTML = wk ? '' : aside(db);
    const n = nowMin(), el = $('#now'), col = wk ? days.indexOf(today()) : 0;
    el.hidden = (wk ? col < 0 : date !== today()) || n < DAY_START || n > DAY_END;
    el.style.cssText = `--s:${n - DAY_START};--c:${col};--w:${wk ? 1 : 3}`;
    el.innerHTML = `<span class="num">${time(n)}</span><i></i>`;
  }
  if (key && document.activeElement === document.body) document.querySelector(`main [data-${key}="${val}"]`)?.focus({ preventScroll: true });
}
const toNow = () => { if (!small.matches && !$('#now')?.hidden) $('#scroll').scrollTop = Math.max(0, $('#now').offsetTop - 240); };

/* ---------- painel lateral ---------- */
const panel = $('#panel');
let P = null; // { mode, id, f }
const open = p => { P = { f: {}, ...p }; drawPanel(); if (!panel.open) panel.showModal(); panel.scrollTop = 0; $('#p-title').focus(); };
const close = () => panel.close();
panel.addEventListener('close', () => { P = null; draw(); });

const select = (name, label, opts, val, extra = '') => `<div class="field"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}" ${extra}>${opts.map(([v, t]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
const top = (t, sub = '') => `<header class="p-top"><div><h2 id="p-title" tabindex="-1">${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="sq" data-close aria-label="Fechar painel">${icon('cancelado', 20)}</button></header>`;
const errBox = () => `<div role="alert">${P.err ? `<p class="alert">${P.err}</p>` : ''}</div>`;
const proOpts = PROS.map(p => [p.id, p.name]);
const dayOpts = p => Array.from({ length: HORIZON + 1 }, (_, i) => addDays(today(), i)).filter(d => hours(p, d)).map(d => [d, (d === today() ? 'Hoje, ' : cap(WD[toDate(d).getDay()]) + ', ') + `${toDate(d).getDate()} de ${MO[toDate(d).getMonth()]}`]);

/** Ajusta dia e hora para sempre existirem nas listas do formulário. */
function fixDay(f) { const ds = dayOpts(f.proId); if (!ds.some(([d]) => d === f.date)) f.date = ds.find(([d]) => d > (f.date || ''))?.[0] || ds[0][0]; }
function timeField(f, dur, ignore) {
  const list = slots(read(), { proId: f.proId, date: f.date, dur, ignore }).map(x => x.start);
  if (!list.includes(Number(f.start))) f.start = list.find(s => s >= Number(f.start || 0)) ?? list[0] ?? '';
  return list.length ? select('start', 'Início', list.map(s => [s, `${time(s)} às ${time(s + dur)}`]), f.start)
    : `<div class="field"><p><b>Início</b></p><p class="muted">Sem vaga de ${dur} min neste dia. Escolha outro dia ou profissional.</p></div>`;
}

function detail(a) {
  const s = service(a.serviceId), past = started(a), off = a.status === 'cancelado';
  const dl = [['Serviço', `${s.name}<br><span class="muted num">${a.dur} min · ${money(s.price)}</span>`], ['Profissional', pro(a.proId).name], ['WhatsApp', a.phone ? `<span class="num">${esc(a.phone)}</span>` : 'Não informado'], ['Observação', a.note ? esc(a.note) : 'Nenhuma'], ['Origem', a.origin === 'paciente' ? 'Agendado pelo paciente no site' : 'Agendado pela clínica']];
  const acts = off ? '<p class="muted">Este atendimento foi cancelado. O horário está liberado.</p>' : past ? `<p class="muted">${isLive(a) ? 'Atendimento em andamento.' : 'Este atendimento já passou.'}</p>`
    : P.ask ? `<div class="ask" role="alert"><p><b>Cancelar este atendimento?</b></p><p>O horário volta a ficar livre na hora.</p><button type="button" class="btn danger" data-act="cancel">Cancelar atendimento</button><button type="button" class="btn" data-act="keep">Manter</button></div>`
    : `${a.status === 'a_confirmar' ? '<button type="button" class="btn primary" data-act="confirm">Confirmar atendimento</button>' : ''}<button type="button" class="btn" data-act="move">Remarcar</button><button type="button" class="btn quiet" data-act="ask">Cancelar atendimento</button>`;
  return top(esc(a.name), `<span class="lg ${a.status}">${icon(a.status)}${STATUS[a.status]}</span>`)
    + `<div class="p-body"><p class="p-when"><span>${cap(longDate(a.date))}</span><span class="num">${time(a.start)} às ${time(a.start + a.dur)}</span></p><dl>${dl.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div><div class="p-acts">${acts}</div>`;
}

function drawPanel() {
  const f = P.f, db = read();
  if (P.mode === 'detail') {
    const a = db.appts.find(x => x.id === P.id);
    if (!a) return close();
    panel.innerHTML = detail(a);
  } else if (P.mode === 'blocked') {
    const b = db.blocks.find(x => x.id === P.id);
    if (!b) return close();
    panel.innerHTML = top('Horário bloqueado') + `<div class="p-body"><p class="p-when"><span>${cap(longDate(b.date))}</span><span class="num">${time(b.start)} às ${time(b.end)}</span></p><dl><div><dt>Profissional</dt><dd>${pro(b.proId).name}</dd></div><div><dt>Motivo</dt><dd>${esc(b.reason) || 'Não informado'}</dd></div></dl></div><div class="p-acts"><button type="button" class="btn" data-act="unblock">Liberar horário</button></div>`;
  } else if (P.mode === 'move') {
    const a = db.appts.find(x => x.id === P.id);
    if (!a || a.status === 'cancelado') return close();
    if (!f.proId) Object.assign(f, { proId: a.proId, date: a.date, start: a.start });
    fixDay(f);
    panel.innerHTML = top('Remarcar', esc(a.name)) + `<form class="p-form"><div class="p-body">${errBox()}<p class="was">Marcado para <b>${longDate(a.date)}, <span class="num">${time(a.start)}</span></b>, com ${pro(a.proId).name}.</p>
      ${select('proId', 'Profissional', proOpts, f.proId)}${select('date', 'Dia', dayOpts(f.proId), f.date)}${timeField(f, a.dur, a.id)}</div>
      <div class="p-acts"><button class="btn primary" ${f.start === '' ? 'disabled' : ''}>Salvar novo horário</button><button type="button" class="btn" data-act="back">Voltar</button></div></form>`;
  } else {
    fixDay(f);
    f.serviceId ||= SERVICES[1].id;
    const isBlock = P.mode === 'block';
    let fields;
    if (isBlock) {
      const g = gaps(db, f.proId, f.date), starts = g.flatMap(([s, e]) => Array.from({ length: (e - s) / STEP }, (_, i) => s + i * STEP));
      if (!starts.includes(Number(f.start))) f.start = starts.find(s => s >= Number(f.start || 0)) ?? starts[0] ?? '';
      const lim = g.find(([s, e]) => f.start >= s && f.start < e)?.[1], ends = lim ? Array.from({ length: (lim - f.start) / STEP }, (_, i) => +f.start + (i + 1) * STEP) : [];
      if (!ends.includes(Number(f.end))) f.end = ends.includes(+f.start + 60) ? +f.start + 60 : ends.at(-1);
      fields = starts.length ? `<div class="two">${select('start', 'Início', starts.map(s => [s, time(s)]), f.start)}${select('end', 'Fim', ends.map(s => [s, time(s)]), f.end)}</div>
        <div class="field"><label for="f-reason">Motivo <span class="muted">(opcional)</span></label><input id="f-reason" name="reason" maxlength="60" value="${esc(f.reason)}"></div>` : '<p class="muted">Não há horário livre para bloquear neste dia.</p>';
    } else {
      fields = timeField(f, service(f.serviceId).dur) + `<div class="field"><label for="f-name">Nome do paciente</label><input id="f-name" name="name" maxlength="80" autocomplete="off" value="${esc(f.name)}" aria-describedby="e-name" ${P.errs?.name ? 'aria-invalid="true"' : ''}><p class="err" id="e-name">${P.errs?.name || ''}</p></div>
        <div class="field"><label for="f-phone">WhatsApp <span class="muted">(opcional)</span></label><input id="f-phone" name="phone" type="tel" inputmode="numeric" autocomplete="off" value="${esc(f.phone)}" aria-describedby="e-phone" ${P.errs?.phone ? 'aria-invalid="true"' : ''}><p class="err" id="e-phone">${P.errs?.phone || ''}</p></div>
        <div class="field"><label for="f-note">Observação <span class="muted">(opcional)</span></label><textarea id="f-note" name="note" rows="2" maxlength="300">${esc(f.note)}</textarea></div><p class="muted">Os dados ficam só neste navegador.</p>`;
    }
    panel.innerHTML = top(isBlock ? 'Bloquear horário' : 'Novo agendamento') + `<form class="p-form" novalidate><div class="p-body"><div class="seg" role="group" aria-label="O que fazer"><button type="button" data-mode="new" aria-pressed="${!isBlock}">Agendar paciente</button><button type="button" data-mode="block" aria-pressed="${isBlock}">Bloquear horário</button></div>${errBox()}
      ${isBlock ? '' : select('serviceId', 'Serviço', SERVICES.map(s => [s.id, `${s.name}, ${s.dur} min`]), f.serviceId)}${select('proId', 'Profissional', proOpts, f.proId)}${select('date', 'Dia', dayOpts(f.proId), f.date)}${fields}</div>
      <div class="p-acts"><button class="btn primary" ${f.start === '' ? 'disabled' : ''}>${isBlock ? 'Bloquear horário' : 'Salvar agendamento'}</button></div></form>`;
  }
  P.err = '';
}
const redraw = focusId => { drawPanel(); if (focusId) document.getElementById(focusId)?.focus(); };

panel.addEventListener('input', e => {
  if (!P || e.target.tagName === 'SELECT') return;
  if (e.target.name === 'phone') e.target.value = maskPhone(e.target.value);
  P.f[e.target.name] = e.target.value;
});
panel.addEventListener('change', e => {
  if (e.target.tagName !== 'SELECT') return;
  P.f[e.target.name] = ['start', 'end'].includes(e.target.name) ? Number(e.target.value) : e.target.value;
  redraw(e.target.id);
});
panel.addEventListener('submit', e => {
  e.preventDefault();
  const f = P.f, fail = r => { P.err = `Não foi possível salvar: ${r.error}. Escolha outro horário.`; drawPanel(); };
  let r, msg;
  if (P.mode === 'move') { r = move(P.id, f); msg = 'Atendimento remarcado.'; }
  else if (P.mode === 'block') { r = block({ ...f, start: +f.start, end: +f.end, reason: f.reason?.trim() || '' }); msg = 'Horário bloqueado.'; }
  else {
    P.errs = { name: (f.name || '').trim().length < 3 ? 'Escreva o nome do paciente.' : '', phone: f.phone && !phoneOk(f.phone) ? 'Confira o número: DDD e 9 dígitos.' : '' };
    if (P.errs.name || P.errs.phone) return redraw(P.errs.name ? 'f-name' : 'f-phone');
    r = book({ ...f, start: +f.start, name: f.name.trim(), phone: f.phone || '', note: f.note?.trim() || '', status: 'confirmado', origin: 'clinica' }); msg = 'Agendamento salvo.';
  }
  if (r.error) return fail(r);
  date = f.date; proId = f.proId;
  close(); toast(msg);
});
panel.addEventListener('click', e => {
  if (e.target === panel || e.target.closest('[data-close]')) return close();
  const m = e.target.closest('[data-mode]'), a = e.target.closest('[data-act]')?.dataset.act;
  if (m) { P.mode = m.dataset.mode; P.errs = null; redraw(); panel.querySelector(`[data-mode="${P.mode}"]`).focus(); }
  if (a === 'confirm') { const r = setStatus(P.id, 'confirmado'); if (!r.error) toast('Atendimento confirmado.'); $('#p-title')?.focus(); }
  if (a === 'ask') { P.ask = true; redraw(); panel.querySelector('[data-act=keep]').focus(); }
  if (a === 'keep') { P.ask = false; redraw(); panel.querySelector('[data-act=ask]').focus(); }
  if (a === 'cancel') { const r = setStatus(P.id, 'cancelado'); close(); toast(r.error ? 'Este atendimento já estava cancelado.' : 'Atendimento cancelado. Horário liberado.'); }
  if (a === 'move') open({ mode: 'move', id: P.id });
  if (a === 'back') open({ mode: 'detail', id: P.id });
  if (a === 'unblock') { unblock(P.id); if (panel.open) close(); toast('Horário liberado.'); }
});

/* ---------- ações da página ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('dialog')) return;
  const b = t.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('reset' in d) { reset(); date = startDay(); toast('Demonstração reiniciada.'); }
  else if (d.id) return open({ mode: 'detail', id: d.id });
  else if (d.block) return open({ mode: 'blocked', id: d.block });
  else if (d.free) { const [p, dt, s] = d.free.split('|'); return open({ mode: 'new', f: { proId: p, date: dt, start: +s } }); }
  else if ('new' in d) return open({ mode: 'new', f: { proId, date: date < today() ? today() : date } });
  else if (d.view) view = d.view;
  else if (d.pro) proId = d.pro;
  else if (d.day) date = d.day;
  else if (d.open) { date = d.open; view = 'dia'; }
  else if ('past' in d) showPast = !showPast;
  else if (d.go) date = d.go === 'hoje' ? startDay() : addDays(date, +d.go * 7);
  else return;
  draw();
  if (d.view || d.go === 'hoje') toNow();
  if ('past' in d) $('[data-past]')?.focus();
});
$('#prev').innerHTML = icon('prev'); $('#fwd').innerHTML = icon('next'); $('#new .i-slot').innerHTML = icon('plus');
$('#legend').innerHTML = Object.entries(STATUS).map(([k, v]) => `<span class="lg ${k}">${icon(k, 14)}${v}</span>`).join('');
subscribe(() => { draw(); if (P && ['detail', 'blocked'].includes(P.mode)) drawPanel(); });
small.addEventListener('change', draw);
setInterval(draw, 60000);
draw(); toNow();
