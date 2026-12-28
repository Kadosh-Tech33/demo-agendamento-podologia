// Fonte única de dados: paciente e clínica leem e gravam aqui (localStorage).
export const CLINIC = {
  name: 'Tília', kind: 'Podologia',
  address: 'Alameda das Tipuanas, 148, sala 12', city: 'Vila Aurora, São Paulo',
  phone: '(11) 90000-0142',
};

export const SERVICES = [
  { id: 'avaliacao', name: 'Avaliação inicial', dur: 30, price: 90, desc: 'Exame dos pés, histórico e plano de cuidado.' },
  { id: 'preventiva', name: 'Podologia preventiva', dur: 45, price: 140, desc: 'Corte técnico das unhas, limpeza e hidratação.' },
  { id: 'encravada', name: 'Unha encravada', dur: 60, price: 180, desc: 'Cuidado da borda da unha e orientação para casa.' },
  { id: 'calos', name: 'Calos e calosidades', dur: 45, price: 150, desc: 'Redução da pele espessa e alívio dos pontos de pressão.' },
  { id: 'diabetes', name: 'Pés com diabetes', dur: 60, price: 190, desc: 'Cuidado delicado, com atenção à pele e à sensibilidade.' },
];

const h = (hh, mm = 0) => hh * 60 + mm;
const week = (start, end, lunch) => ({ start, end, lunch });
export const PROS = [
  { id: 'hp', name: 'Helena Prado', initials: 'HP', role: 'Podóloga', focus: 'Podologia preventiva e unhas encravadas', days: 'Segunda a sábado',
    hours: { wd: week(h(8), h(17), [h(12), h(13)]), sat: week(h(8), h(13)) } },
  { id: 'mt', name: 'Marcos Tavares', initials: 'MT', role: 'Podólogo', focus: 'Calosidades e pontos de pressão', days: 'Segunda a sexta',
    hours: { wd: week(h(9), h(18), [h(13), h(14)]), sat: null } },
  { id: 'rs', name: 'Renata Siqueira', initials: 'RS', role: 'Podóloga', focus: 'Pés com diabetes e pele sensível', days: 'Segunda a sábado',
    hours: { wd: week(h(8), h(18), [h(12, 30), h(13, 30)]), sat: week(h(8), h(13)) } },
];
export const DAY_START = h(8), DAY_END = h(18), STEP = 15, HORIZON = 30;

export const service = id => SERVICES.find(s => s.id === id);
export const pro = id => PROS.find(p => p.id === id);

/* ---------- datas ---------- */
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const today = () => iso(new Date());
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const time = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

const HOLIDAYS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
export function hours(proId, date) {
  if (HOLIDAYS.includes(date.slice(5))) return null;
  const wd = toDate(date).getDay();
  if (wd === 0) return null;
  return wd === 6 ? pro(proId).hours.sat : pro(proId).hours.wd;
}
export const isOpen = date => PROS.some(p => hours(p.id, date));

/* ---------- persistência ---------- */
const KEY = 'tilia-demo-v2';
const listeners = new Set();
export const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => fn());
addEventListener('storage', e => { if (e.key === KEY || e.key === null) emit(); });

export function read() {
  let db = null;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { /* dado corrompido: recria abaixo */ }
  if (!db || db.seed !== today()) {
    // Dia novo: refaz os exemplos e preserva o que a pessoa criou.
    db = seed(db ? db.appts.filter(a => a.own) : [], db ? db.blocks.filter(b => b.own) : []);
    localStorage.setItem(KEY, JSON.stringify(db));
  }
  return db;
}
export function write(db) { localStorage.setItem(KEY, JSON.stringify(db)); emit(); }
export function reset() { localStorage.setItem(KEY, JSON.stringify(seed([], []))); emit(); }

/* ---------- regras ---------- */
const hit = (s1, e1, s2, e2) => s1 < e2 && s2 < e1;

/** Motivo pelo qual o intervalo não pode ser usado, ou null se estiver livre. */
export function conflict(db, { proId, date, start, dur, ignore }) {
  const w = hours(proId, date), end = start + dur;
  if (!w || start < w.start || end > w.end) return 'fora do expediente';
  if (date < today() || (date === today() && start <= nowMin())) return 'horário passado';
  if (w.lunch && hit(start, end, ...w.lunch)) return 'horário de almoço';
  if (db.blocks.some(b => b.proId === proId && b.date === date && hit(start, end, b.start, b.end))) return 'horário bloqueado';
  if (db.appts.some(a => a.id !== ignore && a.status !== 'cancelado' && a.proId === proId && a.date === date && hit(start, end, a.start, a.start + a.dur))) return 'horário ocupado';
  return null;
}

/** Horários livres do dia. Sem proId, reúne todos os profissionais. */
export function slots(db, { proId, date, dur, ignore, compact }) {
  const map = new Map();
  for (const p of PROS) {
    if (proId && p.id !== proId) continue;
    const w = hours(p.id, date);
    if (!w) continue;
    let before = false; // o passo anterior estava livre?
    for (let s = w.start; s + dur <= w.end; s += STEP) {
      const ok = !conflict(db, { proId: p.id, date, start: s, dur, ignore });
      // Para o paciente: meias horas, mais o primeiro minuto livre de cada vão.
      if (ok && !map.has(s) && (!compact || s % 30 === 0 || !before)) map.set(s, p.id);
      before = ok;
    }
  }
  return [...map].map(([start, proId]) => ({ start, proId })).sort((a, b) => a.start - b.start);
}

export function nextSlot(db, { proId, dur = Math.min(...SERVICES.map(s => s.dur)), from = today(), ignore } = {}) {
  for (let i = 0; i <= HORIZON; i++) {
    const date = addDays(from, i), [first] = slots(db, { proId, date, dur, ignore });
    if (first) return { date, ...first };
  }
  return null;
}

/** Vãos livres do profissional no dia, em minutos: [[início, fim], ...]. */
export function gaps(db, proId, date) {
  const w = hours(proId, date), out = [];
  if (!w) return out;
  for (let s = w.start; s < w.end; s += STEP) {
    if (conflict(db, { proId, date, start: s, dur: STEP })) continue;
    const last = out.at(-1);
    if (last && last[1] === s) last[1] = s + STEP; else out.push([s, s + STEP]);
  }
  return out;
}

export const started = a => a.date < today() || (a.date === today() && a.start <= nowMin());

/* ---------- gravações: sempre relê e confere antes de salvar ---------- */
const uid = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function book({ proId, serviceId, date, start, name, phone, note, status = 'a_confirmar', origin }) {
  const db = read(), dur = service(serviceId).dur;
  const error = conflict(db, { proId, date, start, dur });
  if (error) return { error };
  const id = uid();
  db.appts.push({ id, own: true, origin, proId, serviceId, date, start, dur, name, phone, note, status });
  write(db);
  return { id };
}
export function move(id, { proId, date, start }, status) {
  const db = read(), a = db.appts.find(x => x.id === id);
  if (!a || a.status === 'cancelado') return { error: 'atendimento cancelado' };
  const error = conflict(db, { proId, date, start, dur: a.dur, ignore: id });
  if (error) return { error };
  Object.assign(a, { proId, date, start }, status && { status });
  write(db);
  return { id };
}
export function setStatus(id, status) {
  const db = read(), a = db.appts.find(x => x.id === id);
  if (!a || a.status === 'cancelado') return { error: 'atendimento cancelado' };
  a.status = status;
  write(db);
  return { id };
}
export function block({ proId, date, start, end, reason }) {
  const db = read(), error = conflict(db, { proId, date, start, dur: end - start });
  if (error) return { error };
  const id = uid();
  db.blocks.push({ id, own: true, proId, date, start, end, reason });
  write(db);
  return { id };
}
export function unblock(id) { const db = read(); db.blocks = db.blocks.filter(b => b.id !== id); write(db); }

/* ---------- dados de exemplo ---------- */
const NAMES = ['Ana Beatriz Moura', 'Carlos Henrique Dias', 'Lúcia Fontes', 'Paulo Roberto Nery', 'Marina Queiroz', 'João Vitor Sales', 'Teresa Cardoso', 'Eduardo Pimenta', 'Sônia Bastos', 'Rafael Andrade', 'Vera Lúcia Campos', 'Gustavo Meireles', 'Isabel Nogueira', 'Antônio Lacerda', 'Camila Rezende', 'Sérgio Vasques', 'Patrícia Amorim', 'Luiz Fernando Couto', 'Denise Valadares', 'Otávio Brandão', 'Cecília Ramos', 'Miguel Furtado', 'Rosana Peixoto', 'Fábio Guerra', 'Elisa Monteiro', 'Norberto Leal', 'Júlia Sampaio', 'Hélio Távora',
  'Aline Barreto', 'Roberto Siqueira Lins', 'Mônica Prates', 'Daniel Arruda', 'Regina Falcão', 'Tomás Vilela', 'Beatriz Salgado', 'Cláudio Menezes', 'Lívia Assunção', 'Osvaldo Teles', 'Irene Machado', 'Bruno Castanho', 'Heloísa Braga', 'Renan Pacheco'];
const NOTES = ['Prefere atendimento em silêncio.', 'Tem diabetes tipo 2.', 'Primeira visita.', 'Usa palmilha.', 'Sensibilidade no pé esquerdo.'];

function rng(str) {
  let x = 2166136261;
  for (const c of str) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => { x = Math.imul(x ^ (x >>> 15), 2246822507) + 0x6D2B79F5 | 0; let t = x ^ (x >>> 13); t = Math.imul(t, 3266489909); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
}

function seed(ownAppts, ownBlocks) {
  const T = today(), appts = [...ownAppts], blocks = [...ownBlocks];
  const open = [];
  for (let i = 1; open.length < 12; i++) if (isOpen(addDays(T, i))) open.push(addDays(T, i));
  const fullDay = open[2];
  if (isOpen(T) && toDate(T).getDay() !== 6) blocks.push({ id: 'b1', proId: 'mt', date: T, start: h(16), end: h(17), reason: 'Manutenção do equipamento' });
  const wk = open.find(d => toDate(d).getDay() !== 6);
  blocks.push({ id: 'b2', proId: 'rs', date: wk, start: h(8), end: h(9), reason: 'Reunião de equipe' });

  let n = 0;
  for (let i = -7; i <= HORIZON + 5; i++) {
    const date = addDays(T, i);
    let k0 = 0; // cada paciente aparece no máximo uma vez por dia
    PROS.forEach(p => {
      const w = hours(p.id, date);
      if (!w) return;
      const r = rng(date + p.id), full = date === fullDay;
      const busy = i <= 1 ? .84 : i < 8 ? .72 : i < 16 ? .5 : .28;
      const taken = [...(w.lunch ? [w.lunch] : []),
        ...blocks.filter(b => b.proId === p.id && b.date === date).map(b => [b.start, b.end]),
        ...ownAppts.filter(a => a.proId === p.id && a.date === date && a.status !== 'cancelado').map(a => [a.start, a.start + a.dur])];
      let t = w.start;
      while (t < w.end) {
        const inside = taken.find(([s, e]) => t >= s && t < e);
        if (inside) { t = inside[1]; continue; }
        const limit = Math.min(w.end, ...taken.filter(([s]) => s > t).map(([s]) => s));
        // Em dia lotado, nunca sobra um vão em que caiba o serviço mais curto.
        const fits = SERVICES.filter(s => t + s.dur <= limit && (!full || limit - t - s.dur < 30 || limit - t - s.dur >= 30));
        if (!fits.length) { t = limit; continue; }
        if (!full && r() > busy) { t += r() > .5 ? 60 : 30; continue; }
        const s = fits[Math.floor(r() * fits.length)], q = r();
        const past = i < 0 || (i === 0 && t < h(12));
        const status = full ? (q < .7 ? 'confirmado' : 'a_confirmar') : q > .94 ? 'cancelado' : past || q < (i <= 1 ? .66 : .45) ? 'confirmado' : 'a_confirmar';
        const k = (k0++ * 5 + (i + 7) * 11) % NAMES.length; n++;
        appts.push({ id: `s${n}`, proId: p.id, serviceId: s.id, date, start: t, dur: s.dur, name: NAMES[k],
          phone: `(11) 90000-01${pad(k + 10)}`, note: r() > .75 ? NOTES[Math.floor(r() * NOTES.length)] : '', status });
        t += s.dur;
      }
    });
  }
  return { seed: T, appts, blocks };
}
