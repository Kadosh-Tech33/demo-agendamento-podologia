import { CLINIC, SERVICES, PROS, HORIZON, read, reset, subscribe, slots, conflict, hours, isOpen, service, pro, time, today, addDays, toDate, started, book, move, setStatus } from './store.js';
import { demoBar, wordmark, longDate, relDate, cap, money, esc, icon, WD, MO, STATUS, maskPhone, phoneOk, toast, hideToast } from './ui.js';

const $ = s => document.querySelector(s);
$('#demo').innerHTML = demoBar('paciente');
$('#brand').innerHTML = wordmark();

/* Escolhas da pessoa. Ficam na sessão: voltar ou recarregar não apaga nada. */
const KEY = 'tilia-fluxo';
let st = {};
try { st = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { /* começa vazio */ }
const set = patch => { Object.assign(st, patch); sessionStorage.setItem(KEY, JSON.stringify(st)); };
const clear = () => { st = {}; sessionStorage.removeItem(KEY); };

const STEPS = ['servico', 'profissional', 'horario', 'dados'];
const go = (h, replace) => replace ? location.replace('#' + h) : (location.hash = h);
const route = () => location.hash.slice(1).split('/');
const anyPro = () => st.proId === 'todos';
const query = date => ({ proId: anyPro() ? undefined : st.proId, date, dur: service(st.serviceId).dur, ignore: st.move, compact: true });
const slotFree = () => st.start != null && !conflict(read(), { proId: st.slotPro, date: st.date, start: st.start, dur: service(st.serviceId).dur, ignore: st.move });
let alertMsg = '';

/* ---------- barra de resumo ---------- */
function bar(label, ready) {
  const s = st.serviceId && service(st.serviceId);
  const who = st.start != null ? pro(st.slotPro).name : st.proId ? (anyPro() ? 'Sem preferência' : pro(st.proId).name) : '';
  const when = st.start != null ? `${cap(relDate(st.date))}, ${time(st.start)}` : '';
  $('#bar').hidden = false;
  $('#bar').innerHTML = `<h2>Seu horário</h2><div class="sum">${s
    ? `<p class="sum-a"><b>${s.name}</b><span class="num">${s.dur} min · ${money(s.price)}</span></p>
       ${who || when ? `<p class="sum-b num">${[when, who].filter(Boolean).map(x => `<span>${x}</span>`).join('')}</p>` : ''}`
    : '<p class="sum-b">Escolha um serviço para começar.</p>'}</div>
    <button type="button" class="btn primary" id="next" ${ready ? '' : 'aria-disabled="true"'}>${label}</button>`;
}

/* ---------- telas ---------- */
const head = (i, title, sub = '') => `<div class="crumb"><button type="button" id="back">${icon('back')}Voltar</button><span class="num">${st.move ? 'Remarcar horário' : `Etapa ${i + 1} de 4`}</span></div>
  ${st.move ? '' : `<div class="prog" aria-hidden="true">${STEPS.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>`}
  <h1 tabindex="-1">${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}<div id="alert" role="alert">${alertMsg ? `<p class="alert">${alertMsg}</p>` : ''}</div>`;
const opt = (name, value, on, html) => `<label class="opt"><input type="radio" name="${name}" value="${value}" ${on ? 'checked' : ''}><span class="dot"></span><span class="opt-b">${html}</span></label>`;

const views = {
  servico() {
    $('#step').innerHTML = head(0, 'De qual serviço você precisa?') + `<fieldset><legend class="sr">Serviço</legend>${SERVICES.map(s => opt('serviceId', s.id, st.serviceId === s.id,
      `<span class="o-t">${s.name}</span><span class="o-p num">${money(s.price)}</span><span class="o-d">${s.desc}</span><span class="o-m num">${s.dur} min</span>`)).join('')}</fieldset>`;
    bar('Continuar', st.serviceId);
  },
  profissional() {
    $('#step').innerHTML = head(1, 'Com quem você quer ser atendido?') + `<fieldset><legend class="sr">Profissional</legend>
      ${opt('proId', 'todos', anyPro(), '<span class="o-t">Sem preferência</span><span class="o-d wide">Mostra os horários de toda a equipe.</span>')}
      ${PROS.map(p => opt('proId', p.id, st.proId === p.id, `<span class="o-t">${p.name}</span><span class="o-d wide">${p.focus}. ${p.days}.</span>`)).join('')}</fieldset>`;
    bar('Continuar', st.proId);
  },
  horario() {
    const old = st.move && read().appts.find(a => a.id === st.move);
    $('#step').innerHTML = head(2, st.move ? 'Escolha o novo horário' : 'Quando fica melhor?', old ? `Marcado para ${longDate(old.date)}, ${time(old.start)}. Só muda quando você confirmar.` : '')
      + '<div class="month" id="month"></div><div class="days" id="days" role="group" aria-label="Dia"></div><div id="slots" aria-live="polite"></div>';
    drawDays(true);
  },
  dados() {
    $('#step').innerHTML = head(3, 'Seus dados') + `<form id="form" novalidate>
      <div class="field"><label for="name">Nome completo</label><input id="name" name="name" autocomplete="name" maxlength="80" value="${esc(st.name)}" aria-describedby="e-name"><p class="err" id="e-name"></p></div>
      <div class="field"><label for="phone">WhatsApp</label><input id="phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(11) 90000-0000" value="${esc(st.phone)}" aria-describedby="e-phone"><p class="err" id="e-phone"></p></div>
      <div class="field"><label for="note">Observação <span class="muted">(opcional)</span></label><textarea id="note" name="note" rows="3" maxlength="300">${esc(st.note)}</textarea></div>
      <p class="privacy">Os dados ficam só neste navegador.</p><button class="sr" tabindex="-1" aria-hidden="true">Confirmar</button></form>`;
    bar('Confirmar agendamento', true);
  },
  agendamento(id) {
    const a = read().appts.find(x => x.id === id);
    $('#bar').hidden = true;
    if (!a) { $('#step').innerHTML = '<div class="done"><h1 tabindex="-1">Agendamento não encontrado</h1><p class="sub">Ele pode ter sido apagado ao reiniciar a demonstração.</p><div class="acts"><a class="btn primary" href="#novo">Agendar horário</a></div></div>'; return; }
    const s = service(a.serviceId), off = a.status === 'cancelado', gone = started(a);
    $('#step').innerHTML = `<div class="done"><h1 tabindex="-1">${off ? 'Horário cancelado' : 'Seu horário está reservado'}</h1>
      <p class="sub">${off ? 'O horário foi liberado na agenda.' : a.status === 'confirmado' ? 'A clínica confirmou o seu atendimento.' : 'A clínica vai confirmar o seu atendimento. Acompanhe por esta página.'}</p>
      <div class="ticket ${off ? 'off' : ''}"><p class="t-when"><span>${cap(longDate(a.date))}</span><time class="num">${time(a.start)}</time></p>
      <dl>${[['Serviço', s.name], ['Duração', `<span class="num">${a.dur} min, até ${time(a.start + a.dur)}</span>`], ['Profissional', pro(a.proId).name], ['Valor', `<span class="num">${money(s.price)}</span>`],
        ['Endereço', `${CLINIC.address}<br>${CLINIC.city}`], ['Paciente', `${esc(a.name)}<br><span class="num">${esc(a.phone)}</span>`], ...(a.note ? [['Observação', esc(a.note)]] : []),
        ['Situação', `<span class="lg ${a.status}">${icon(a.status)}${STATUS[a.status]}</span>`]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>
      <div class="acts">${off || gone ? '<a class="btn primary" href="#novo">Agendar outro horário</a>' : '<button type="button" class="btn primary" id="ics">Adicionar ao calendário</button><button type="button" class="btn" id="re">Remarcar</button><button type="button" class="btn quiet" id="cx">Cancelar horário</button>'}</div></div>`;
  },
};

/* ---------- dia e horário ---------- */
function drawDays(first) {
  const db = read(), days = Array.from({ length: HORIZON + 1 }, (_, i) => addDays(today(), i));
  const count = Object.fromEntries(days.map(d => [d, slots(db, query(d)).length]));
  if (!st.date || !days.includes(st.date) || (first && st.start == null && !count[st.date])) set({ date: days.find(d => count[d]) || days[0], start: null });
  const works = d => anyPro() ? isOpen(d) : !!hours(st.proId, d);
  const keep = $('#days').scrollLeft;
  $('#days').innerHTML = days.map(d => {
    const w = toDate(d), open = works(d), full = open && !count[d];
    return `<button type="button" data-d="${d}" ${open ? '' : 'disabled'} class="${full ? 'full' : ''}" aria-pressed="${d === st.date}" aria-label="${longDate(d)}${open ? (full ? ', lotado' : '') : ', sem atendimento'}">
      <span>${d === today() ? 'hoje' : WD[w.getDay()].slice(0, 3)}</span><b class="num">${w.getDate()}</b><small>${open ? (full ? 'lotado' : '') : 'fechado'}</small></button>`;
  }).join('');
  $('#days').scrollLeft = keep;
  if (first) { const el = $(`[data-d="${st.date}"]`); $('#days').scrollLeft = el.offsetLeft - $('#days').offsetLeft - 72; }
  drawSlots(count);
}
function drawSlots(count) {
  const d = toDate(st.date), list = slots(read(), query(st.date));
  $('#month').textContent = cap(longDate(st.date)) + (d.getFullYear() !== new Date().getFullYear() ? ` de ${d.getFullYear()}` : '');
  // O horário já escolhido continua visível mesmo fora das meias horas.
  const group = (title, l) => l.length ? `<fieldset class="times"><legend>${title}</legend><div>${l.map(x => `<label><input type="radio" name="start" value="${x.start}" data-pro="${x.proId}" ${st.start === x.start ? 'checked' : ''}><span class="num">${time(x.start)}</span></label>`).join('')}</div></fieldset>` : '';
  if (list.length) $('#slots').innerHTML = group('Manhã', list.filter(x => x.start < 720)) + group('Tarde', list.filter(x => x.start >= 720));
  else {
    const days = Object.keys(count), nx = days.find(x => x > st.date && count[x]) || days.find(x => count[x]);
    const f = nx && slots(read(), query(nx))[0];
    $('#slots').innerHTML = `<div class="fullday"><p><b>Este dia está lotado.</b></p>${nx ? `<p>O próximo dia com vaga é ${longDate(nx)}, a partir das <span class="num">${time(f.start)}</span>.</p><button type="button" class="btn" data-jump="${nx}">Ver horários de ${WD[toDate(nx).getDay()]}</button>` : '<p>Não há vagas nos próximos 30 dias. Tente outro profissional.</p>'}</div>`;
  }
  bar(st.move ? 'Confirmar novo horário' : 'Continuar', st.start != null);
}

/* ---------- navegação ---------- */
function render(focus = true) {
  let [name, arg] = route();
  if (name === 'novo') { clear(); if (arg && service(arg)) { set({ serviceId: arg }); return go('profissional', true); } return go('servico', true); }
  if (!views[name]) return go('servico', true);
  // Não deixa pular etapa por link ou recarga.
  const i = STEPS.indexOf(name);
  if (i > 0 && !service(st.serviceId)) return go('servico', true);
  if (i > 1 && !st.proId) return go('profissional', true);
  if (i > 2 && st.start == null) return go('horario', true);
  if (i >= 0 && i < 2 && st.move) clear();
  if (i === 2 && st.start != null && !slotFree()) { set({ start: null }); alertMsg ||= 'O horário escolhido não está mais livre. Escolha outro.'; }
  views[name](arg);
  document.title = `${$('#step h1').textContent} · Tília Podologia`;
  alertMsg = '';
  if (focus) { scrollTo(0, 0); $('#step h1').focus({ preventScroll: true }); }
}
const lost = why => { alertMsg = why; set({ start: null }); route()[0] === 'horario' ? render() : go('horario'); };

function submit() {
  const name = st.name?.trim() || '', phone = st.phone || '';
  const errs = { name: name.length < 3 ? 'Escreva seu nome.' : '', phone: phoneOk(phone) ? '' : 'Escreva um celular com DDD, como (11) 90000-0000.' };
  for (const k in errs) { $('#e-' + k).textContent = errs[k]; $('#' + k).setAttribute('aria-invalid', !!errs[k]); }
  const bad = Object.keys(errs).find(k => errs[k]);
  if (bad) return $('#' + bad).focus();
  let slotPro = st.slotPro;
  // Sem preferência: se a vaga caiu, outro profissional livre na mesma hora atende.
  if (anyPro() && !slotFree()) slotPro = slots(read(), { ...query(st.date), compact: false }).find(x => x.start === st.start)?.proId || slotPro;
  const r = book({ proId: slotPro, serviceId: st.serviceId, date: st.date, start: st.start, name, phone, note: st.note?.trim() || '', origin: 'paciente' });
  if (r.error) return lost('Esse horário acabou de ser ocupado. Seus dados estão guardados, escolha outro.');
  clear(); go('agendamento/' + r.id, true);
}
function next() {
  const [name] = route();
  if ($('#next').getAttribute('aria-disabled')) { toast({ servico: 'Escolha um serviço.', profissional: 'Escolha um profissional.', horario: 'Escolha um horário.' }[name]); return; }
  if (name === 'dados') return submit();
  if (name === 'horario' && st.move) {
    const id = st.move, r = move(id, { proId: st.slotPro, date: st.date, start: st.start }, 'a_confirmar');
    if (r.error) return lost('Esse horário não está mais livre. Escolha outro.');
    clear(); go('agendamento/' + id, true); toast('Horário remarcado.');
    return;
  }
  go(STEPS[STEPS.indexOf(name) + 1]);
}

function calendar(a) {
  const s = service(a.serviceId), d = toDate(a.date);
  const z = m => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const t = x => x.replace(/([,;])/g, '\\$1');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tilia Podologia//Demonstracao//PT-BR', 'BEGIN:VEVENT', `UID:${a.id}@tilia.example`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART:${z(a.start)}`, `DTEND:${z(a.start + a.dur)}`, `SUMMARY:${t(`${s.name} na Tília Podologia`)}`, `LOCATION:${t(`${CLINIC.address}, ${CLINIC.city}`)}`, `DESCRIPTION:${t(`Com ${pro(a.proId).name}. Projeto demonstração, empresa fictícia.`)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const el = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })), download: `tilia-${a.date}.ics` });
  el.click(); setTimeout(() => URL.revokeObjectURL(el.href), 2000);
}

document.addEventListener('change', e => {
  const { name, value } = e.target;
  hideToast();
  if (name === 'serviceId') { set({ serviceId: value }); bar('Continuar', true); }
  if (name === 'proId') { set({ proId: value }); if (st.start != null && !anyPro() && st.slotPro !== value) set({ start: null }); bar('Continuar', true); }
  if (name === 'start') { set({ start: Number(value), slotPro: e.target.dataset.pro }); bar(st.move ? 'Confirmar novo horário' : 'Continuar', true); }
});
document.addEventListener('input', e => {
  if (!e.target.closest('#form')) return;
  if (e.target.name === 'phone') e.target.value = maskPhone(e.target.value);
  set({ [e.target.name]: e.target.value });
  if (e.target.getAttribute('aria-invalid') === 'true') { e.target.removeAttribute('aria-invalid'); $('#e-' + e.target.name).textContent = ''; }
});
document.addEventListener('submit', e => { e.preventDefault(); submit(); });
document.addEventListener('click', e => {
  const t = e.target, [name, id] = route(), appt = () => read().appts.find(a => a.id === id);
  if (t.closest('[data-reset]')) { clear(); reset(); location.href = 'index.html'; }
  else if (t.closest('#next')) next();
  else if (t.closest('#back')) {
    if (st.move) { const m = st.move; clear(); go('agendamento/' + m, true); } else if (name === 'servico') location.href = 'index.html'; else go(STEPS[STEPS.indexOf(name) - 1]);
  } else if (t.closest('[data-d], [data-jump]')) {
    const b = t.closest('[data-d], [data-jump]'), d = b.dataset.d || b.dataset.jump;
    if (d !== st.date) set({ date: d, start: null });
    drawDays(!!b.dataset.jump); $(`[data-d="${d}"]`).focus({ preventScroll: true });
  } else if (t.closest('#ics')) calendar(appt());
  else if (t.closest('#re')) { const a = appt(); clear(); set({ move: a.id, serviceId: a.serviceId, proId: a.proId, date: a.date }); go('horario'); }
  else if (t.closest('#cx')) { const a = appt(); $('#ask-d').textContent = `${cap(longDate(a.date))}, ${time(a.start)}, com ${pro(a.proId).name}. O horário volta a ficar livre.`; $('#ask').showModal(); }
  else if (t.closest('#ask-no')) $('#ask').close();
  else if (t.closest('#ask-yes')) { $('#ask').close(); setStatus(id, 'cancelado'); $('#step h1').focus(); }
});
addEventListener('hashchange', () => { if ($('#ask').open) $('#ask').close(); render(); });
// Mudou na outra aba: atualiza sem tirar a pessoa do lugar.
subscribe(() => {
  const [name, id] = route();
  if (name === 'agendamento') views.agendamento(id);
  else if (name === 'horario' && st.serviceId) {
    if (st.start != null && !slotFree()) { set({ start: null }); $('#alert').innerHTML = '<p class="alert">O horário escolhido acabou de ser ocupado. Escolha outro.</p>'; }
    drawDays();
  } else if (name === 'dados' && !slotFree() && !(anyPro() && slots(read(), { ...query(st.date), compact: false }).some(x => x.start === st.start))) lost('Esse horário acabou de ser ocupado. Seus dados estão guardados, escolha outro.');
});
render(false);
