import { CLINIC, SERVICES, PROS, read, reset, subscribe, nextSlot, pro, service, time, started } from './store.js';
import { demoBar, wordmark, relDate, cap, money, icon } from './ui.js';

const $ = s => document.querySelector(s);
$('#demo').innerHTML = demoBar('paciente');
$('#brand').innerHTML = wordmark();

const drawNext = () => {
  const n = nextSlot(read());
  $('#next').innerHTML = n
    ? `<span class="next-label">Próximo horário livre</span>
       <strong><span>${cap(relDate(n.date))}</span> <time class="num">${time(n.start)}</time></strong>
       <span class="next-who">com ${pro(n.proId).name}</span>`
    : '<span class="next-label">Sem horários livres nos próximos 30 dias</span>';
  const mine = read().appts.filter(a => a.origin === 'paciente' && a.status !== 'cancelado' && !started(a)).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)[0];
  $('#mine').innerHTML = mine ? `<a href="agendar.html#agendamento/${mine.id}"><span>Seu horário: <b>${relDate(mine.date)}, <span class="num">${time(mine.start)}</span></b><br>${service(mine.serviceId).name}</span><span class="mine-go">Ver</span></a>` : '';
};
drawNext();
subscribe(drawNext);
setInterval(drawNext, 30000);

$('#services').innerHTML = SERVICES.map(s => `<li><a href="agendar.html#novo/${s.id}">
  <span class="s-name">${s.name}</span><span class="s-price num">${money(s.price)}</span>
  <span class="s-desc">${s.desc}</span><span class="s-dur num">${s.dur} min</span></a></li>`).join('');

$('#team').innerHTML = PROS.map(p => `<li><span class="mono" aria-hidden="true">${p.initials}</span>
  <div><h3>${p.name}</h3><p>${p.role}. ${p.focus}.</p><p class="muted">${p.days}</p></div></li>`).join('');

$('#info').innerHTML = [
  ['Endereço', `${CLINIC.address}<br>${CLINIC.city}`],
  ['Atendimento', '<span class="num">Segunda a sexta<br>08:00 às 18:00<br>Sábado<br>08:00 às 13:00</span>'],
  ['Primeira visita', 'Chegue 10 minutos antes e traga o calçado que você mais usa.'],
  ['Mudou de ideia?', 'Remarque ou cancele pela própria página, sem ligar.'],
  ['Telefone', `<span class="num">${CLINIC.phone}</span>`],
].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

document.addEventListener('click', e => { if (e.target.closest('[data-reset]')) reset(); });

// A barra fixa só aparece quando o botão principal sai da tela.
new IntersectionObserver(([e]) => $('#sticky').classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0)).observe($('#cta'));
$('#cta .i-slot').innerHTML = icon('arrow', 18);
