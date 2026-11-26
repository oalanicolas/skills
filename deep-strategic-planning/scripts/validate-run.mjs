#!/usr/bin/env node
/**
 * Gate mecânico de uma run do deep-strategic-planning.
 * Confere estrutura e aritmética dos artefatos; o julgamento fica com quem lê.
 *
 * Uso: node validate-run.mjs <pasta-da-run> [--until N] [--legacy]
 *   --until N   valida só as fases 1..N (padrão: 5, a run inteira); 0 = só a posição de mercado
 *               00-position.md, quando existe, é sempre validado
 *   --legacy    runs anteriores à v2: confere só a presença dos artefatos
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
let dir, until = 5, legacy = false;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--until') until = Number(argv[++i]);
  else if (argv[i] === '--legacy') legacy = true;
  else dir = argv[i];
}
if (!dir || !existsSync(dir) || !(until >= 0 && until <= 5)) {
  console.error('uso: validate-run.mjs <pasta-da-run> [--until 0..5] [--legacy]');
  process.exit(2);
}

const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); return !!cond; };
// Depois de selada pelo build-report.mjs, a run guarda os artefatos em rascunho/
const read = f => { const hit = [join(dir, f), join(dir, 'rascunho', f)].find(existsSync); return hit ? readFileSync(hit, 'utf8') : null; };
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const num = s => {
  const t = String(s ?? '').replace(/[−–—]/g, '-').replace(/[^\d.+-]/g, '');
  return t === '' || t === '-' || t === '+' || Number.isNaN(Number(t)) ? null : Number(t);
};
const hasDigit = s => /\d/.test(String(s ?? ''));
const isDate = s => /^\d{4}-\d{2}-\d{2}/.test(String(s ?? ''));
const clamp = n => Math.max(5, Math.min(95, n));

/** Texto sob o título que casa com `re`, até o próximo título de nível igual ou superior. */
function section(md, re) {
  const lines = md.split('\n');
  const start = lines.findIndex(l => /^#{1,6}\s/.test(l) && re.test(l.replace(/^#+\s*/, '').trim()));
  if (start < 0) return null;
  const level = lines[start].match(/^#+/)[0].length;
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s/);
    if (m && m[1].length <= level) break;
    out.push(lines[i]);
  }
  return out.join('\n');
}
/** Linhas de tabela cuja célula-chave casa com `idRe`: { id, before[], after[] }. */
function rows(text, idRe) {
  const out = [];
  for (const line of (text ?? '').split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.replace(/[*`]/g, '').trim());
    const i = cells.findIndex(c => idRe.test(c));
    if (i >= 0) out.push({ id: cells[i], before: cells.slice(0, i), after: cells.slice(i + 1) });
  }
  return out;
}
const need = (md, file, re, label) => {
  const s = section(md, re);
  ok(s !== null && s.trim().length > 0, `${file}: seção "${label}" ausente ou vazia`);
  return s ?? '';
};

const BASE = {
  'favoravel/perfeita': [70, 80], 'favoravel/mediana': [50, 60], 'favoravel/falha': [20, 30],
  'neutro/perfeita': [55, 65], 'neutro/mediana': [35, 45], 'neutro/falha': [15, 25],
  'adverso/perfeita': [35, 45], 'adverso/mediana': [20, 30], 'adverso/falha': [5, 15],
};
const FILES = ['01-crystal.md', '02-futures.md', null, '04-synthesis.md', '05-action-plan.md'];

if (legacy) {
  for (const f of FILES.filter(Boolean)) ok(read(f) !== null, `artefato ausente: ${f}`);
  ok(read('predictions.json') !== null || read('predictions.yaml') !== null, 'predictions ausente (json ou yaml)');
  finish('legacy: só presença de artefatos');
}

// ── Fase 0 (posição de mercado; opcional, exceto com --until 0) ─────────────
const pos = read('00-position.md');
if (until === 0) ok(pos !== null, 'artefato ausente: 00-position.md');
if (pos !== null) {
  const P = '00-position';
  ok(/\*\*Data:\*\*\s*\d{4}-\d{2}-\d{2}/.test(pos), `${P}: linha "**Data:** AAAA-MM-DD" ausente`);
  ok(/\*\*Medido em:\*\*\s*\S/.test(pos), `${P}: "**Medido em:**" ausente (commit e branch lidos, ou "sem git")`);
  const ans = need(pos, P, /^respostas diretas/i, 'Respostas diretas').split('\n').filter(l => /^\|/.test(l.trim())).slice(2)
    .map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.replace(/[*`]/g, '').trim()));
  ok(ans.length >= 3 && ans.length <= 5, `${P}: ${ans.length} resposta(s) direta(s); o pedido é de 3 a 5`);
  for (const a of ans) {
    ok(/^(sim|nao|em parte|nao medido)$/.test(norm(a[1])), `${P}: resposta direta "${a[0]}" com resposta inválida ("${a[1]}")`);
    ok((a[2] ?? '').length >= 10 && (a[3] ?? '').length >= 2, `${P}: resposta direta "${a[0]}" sem explicação ou sem prova`);
  }
  ok(/^\s*-\s+\S/m.test(need(pos, P, /^verdades inc/i, 'Verdades incômodas')), `${P}: Verdades incômodas sem itens`);
  need(pos, P, /^o que o projeto faz hoje/i, 'O que o projeto faz hoje');
  const inv = need(pos, P, /^invent/i, 'Inventário').split('\n').filter(l => /^\|/.test(l.trim())).slice(2);
  ok(inv.length >= 3, `${P}: inventário com ${inv.length} capacidade(s); mínimo 3`);
  for (const l of inv) {
    const c = l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim());
    ok(/^(em uso|funciona|parcial|so prometido)$/.test(norm(c[1])), `${P}: inventário "${c[0]}" com estado inválido ("${c[1]}")`);
    ok((c[2] ?? '').length >= 5, `${P}: inventário "${c[0]}" sem evidência`);
  }
  need(pos, P, /^prometido/i, 'Prometido × construído');
  const sources = new Map(rows(need(pos, P, /^fontes/i, 'Fontes'), /^S\d+$/).map(r => [r.id, r.after]));
  const date = (pos.match(/\*\*Data:\*\*\s*(\d{4}-\d{2}-\d{2})/) ?? [])[1];
  for (const [id, c] of sources) {
    ok(/^https?:\/\//.test(c[1] ?? ''), `${P}: fonte ${id} sem URL`);
    const d = (c[2] ?? '').trim(), note = norm(c[3]);
    if (isDate(d)) {
      const age = date ? (new Date(date) - new Date(d)) / 864e5 : 0;
      if (age > 90) ok(/antiga/.test(note), `${P}: fonte ${id} tem ${Math.round(age)} dias e não está marcada "antiga"`);
    } else ok(/sem data/.test(norm(d) + ' ' + note), `${P}: fonte ${id} sem data e sem a marca "sem data"`);
  }
  const cmp = rows(need(pos, P, /^compara/i, 'Comparação por capacidade'), /^C\d+$/);
  ok(cmp.length >= 3, `${P}: comparação com ${cmp.length} linha(s); mínimo 3`);
  const ahead = [];
  for (const r of cmp) {
    const [, nos, conc, posicao, basis] = r.after;
    ok((nos ?? '').length >= 5, `${P}: ${r.id} sem evidência do nosso lado`);
    ok(/^(a frente|empatado|atras)$/.test(norm(posicao)), `${P}: ${r.id} com posição inválida ("${posicao}")`);
    ok(/^(verificado|inferido|nao verificado)$/.test(norm(basis)), `${P}: ${r.id} com base inválida ("${basis}")`);
    const cited = (conc ?? '').match(/S\d+/g) ?? [];
    if (norm(basis) !== 'nao verificado') ok(cited.length > 0, `${P}: ${r.id} sem fonte citada do lado do concorrente`);
    for (const s of cited) ok(sources.has(s), `${P}: ${r.id} cita ${s}, que não está em Fontes`);
    if (norm(posicao) === 'a frente') ahead.push(r.id);
  }
  const adv = new Set(rows(section(pos, /^vantagens/i) ?? '', /^C\d+$/).map(r => r.id));
  for (const id of ahead) ok(adv.has(id), `${P}: ${id} está "à frente" e não tem veredito em Vantagens`);
  const gaps = rows(need(pos, P, /^lacunas/i, 'Lacunas'), /^L\d+$/);
  for (const g of gaps) {
    ok(/^(alta|media|baixa|metodo)$/.test(norm(g.after[2])), `${P}: lacuna ${g.id} com gravidade inválida ("${g.after[2]}")`);
    ok((g.after[1] ?? '').length >= 5 && (g.after[3] ?? '').length >= 2, `${P}: lacuna ${g.id} sem descrição ou sem evidência`);
  }
  ok(gaps.some(g => norm(g.after[0]) === 'nos'), `${P}: nenhuma lacuna do lado "nós"`);
  ok(gaps.some(g => norm(g.after[0]) !== 'nos'), `${P}: nenhuma lacuna do lado dos concorrentes`);
  const snip = section(pos, /^trechos/i) ?? '';
  const snipIds = (snip.match(/^###\s+(C\d+)/gm) ?? []).map(h => h.replace(/^###\s+/, ''));
  for (const id of snipIds) ok(cmp.some(r => r.id === id), `${P}: trecho ${id} não corresponde a nenhuma linha da comparação`);
  for (const id of ahead) ok(snipIds.includes(id), `${P}: ${id} está "à frente" e não tem trecho real em Trechos`);
  if (snipIds.length) ok((snip.match(/^```/gm) ?? []).length >= snipIds.length * 2, `${P}: trecho sem bloco de código`);
  const futs = (need(pos, P, /^futuros/i, 'Futuros').match(/^###\s+\S/gm) ?? []).length;
  ok(futs >= 2 && futs <= 3, `${P}: ${futs} futuro(s); o pedido é 2 ou 3`);
  ok((pos.match(/\*\*Precisa ser verdade:\*\*\s*\S/g) ?? []).length >= futs, `${P}: futuro sem "Precisa ser verdade"`);
  const bets = rows(need(pos, P, /^apostas/i, 'Apostas'), /^B\d+$/);
  ok(bets.length === 3, `${P}: ${bets.length} aposta(s); exatamente 3`);
  for (const b of bets) ok(b.after.length >= 4 && b.after.every(c => c.length >= 3), `${P}: aposta ${b.id} incompleta (aposta, por que agora, custo, o que a derrubaria)`);
  need(pos, P, /^n[ãa]o verificado/i, 'Não verificado');
}
if (until === 0) finish('posição de mercado');

// ── Fase 1 ──────────────────────────────────────────────────────────────────
const crystal = read('01-crystal.md');
let tier = 'deep', active = [];
if (ok(crystal !== null, 'artefato ausente: 01-crystal.md')) {
  const t = crystal.match(/\*\*Tier:\*\*\s*(\w+)/i);
  ok(t && /^(deep|quick)$/i.test(t[1]), '01-crystal: linha "**Tier:** deep|quick" ausente');
  if (t) tier = t[1].toLowerCase();
  const field = label => (crystal.match(new RegExp(`\\*\\*${label}:\\*\\*\\s*(.+)`, 'i')) ?? [])[1]?.trim() ?? '';
  ok(field('Decisão').length >= 50, '01-crystal: Decisão com menos de 50 caracteres');
  for (const f of ['Em jogo', 'Restrições']) ok(field(f).length >= 10, `01-crystal: campo "${f}" ausente ou vazio`);
  for (const f of ['Horizonte', 'Sucesso']) ok(hasDigit(field(f)), `01-crystal: campo "${f}" sem número`);
  const alts = rows(need(crystal, '01-crystal', /^alternativas/i, 'Alternativas'), /^A\d+$/);
  ok(alts.length >= 3, `01-crystal: ${alts.length} alternativa(s); mínimo 3 (proponente, red team, opção nula)`);
  ok(alts.some(a => /red team/.test(norm(a.after[1]))), '01-crystal: nenhuma alternativa de origem "red team"');
  ok(alts.some(a => /nula/.test(norm(a.after[1]))), '01-crystal: "opção nula" ausente');
  for (const a of alts) {
    const st = norm(a.after[2]);
    if (st.startsWith('ativa')) active.push(a.id);
    else ok(/^dispensada\s*[:—-]\s*\S.{4,}/.test(st), `01-crystal: ${a.id} sem status "ativa" ou "dispensada: razão"`);
  }
  ok(active.length >= 2, '01-crystal: menos de 2 alternativas ativas');
  need(crystal, '01-crystal', /^frase de decis/i, 'Frase de decisão');
}

// ── Fase 2 ──────────────────────────────────────────────────────────────────
const base = new Map();
if (until >= 2) {
  const fut = read('02-futures.md');
  if (ok(fut !== null, 'artefato ausente: 02-futures.md')) {
    const fr = rows(need(fut, '02-futures', /^tabela de futuros/i, 'Tabela de futuros'), /^F\d+$/);
    const [min, max] = tier === 'quick' ? [5, 5] : [8, 11];
    ok(fr.length >= min && fr.length <= max,
      `02-futures: ${fr.length} futuro(s); tier ${tier} pede ${tier === 'quick' ? '5' : '7 a 10 mais o Black Swan'}`);
    const cells = new Set(), usedAlts = new Set();
    let swans = 0;
    for (const f of fr) {
      const [, alt, clima, exec, b] = f.after;
      const n = num(b);
      ok(!base.has(f.id), `02-futures: ${f.id} duplicado`);
      base.set(f.id, n);
      usedAlts.add((alt ?? '').trim());
      ok(new RegExp(`^###\\s+${f.id}\\b`, 'm').test(fut), `02-futures: ${f.id} sem entrada no Catálogo`);
      if (/black swan/.test(norm(clima))) {
        swans++;
        ok(n !== null && n >= 5 && n <= 10, `02-futures: ${f.id} (Black Swan) com base ${b}; faixa 5–10`);
        continue;
      }
      const key = `${norm(clima)}/${norm(exec)}`;
      const range = BASE[key];
      if (ok(range, `02-futures: ${f.id} com clima/execução inválidos ("${clima}" / "${exec}")`)) {
        cells.add(key);
        ok(n !== null && n >= range[0] && n <= range[1], `02-futures: ${f.id} com base ${b}; a célula ${key} pede ${range[0]}–${range[1]}`);
      }
    }
    ok(swans === 1, `02-futures: ${swans} Black Swan(s); exatamente 1`);
    if (tier === 'deep') ok(cells.size >= 6, `02-futures: ${cells.size}/9 células cobertas; mínimo 6`);
    for (const a of active) ok(usedAlts.has(a), `02-futures: alternativa ativa ${a} sem nenhum futuro`);
  }
}

// ── Fase 3 ──────────────────────────────────────────────────────────────────
const sigma = new Map();
if (until >= 3) {
  const lensFiles = tier === 'quick' ? ['03-quick.md'] : ['03a-fundamentals.md', '03b-consequences.md', '03c-durability.md'];
  for (const lf of lensFiles) {
    const md = read(lf);
    if (!ok(md !== null, `artefato ausente: ${lf}`)) continue;
    const lr = rows(need(md, lf, /^ajustes agregados/i, 'Ajustes agregados'), /^F\d+$/);
    const seen = new Set();
    for (const r of lr) {
      seen.add(r.id);
      const vals = r.after.map(num);
      if (!ok(vals.length === 5 && vals.every(v => v !== null), `${lf}: linha ${r.id} precisa de 4 ajustes e o total`)) continue;
      const adj = vals.slice(0, 4), total = vals[4];
      ok(adj.every(v => Number.isInteger(v) && v >= -15 && v <= 15), `${lf}: ${r.id} com ajuste fora de −15..+15`);
      ok(adj.reduce((a, b) => a + b, 0) === total, `${lf}: ${r.id} com total ${total}, mas a soma dos ajustes é ${adj.reduce((a, b) => a + b, 0)}`);
      sigma.set(r.id, (sigma.get(r.id) ?? 0) + total);
    }
    for (const id of base.keys()) {
      ok(seen.has(id), `${lf}: futuro ${id} sem linha em Ajustes agregados`);
      ok(new RegExp(`^###\\s+${id}\\b`, 'm').test(md), `${lf}: futuro ${id} sem análise própria`);
    }
    const justified = (md.match(/\*\*Ajuste:\*\*\s*[+\-−]?\d+\s*[—–:-]\s*\S/g) ?? []).length;
    ok(justified >= base.size * 4, `${lf}: ${justified} ajuste(s) com razão escrita; esperados ${base.size * 4} (futuros × 4 lentes)`);
  }
}

// ── Fase 4 ──────────────────────────────────────────────────────────────────
const finals = new Map();
if (until >= 4) {
  const syn = read('04-synthesis.md');
  if (ok(syn !== null, 'artefato ausente: 04-synthesis.md')) {
    const verdict = (syn.match(/\*\*Veredito:\*\*\s*(.+)/) ?? [])[1] ?? '';
    ok(/^(O UM|SPLIT|ESCALATED)\b/.test(verdict.trim()), '04-synthesis: linha "**Veredito:**" precisa começar com O UM, SPLIT ou ESCALATED');
    const rk = rows(need(syn, '04-synthesis', /^ranking$/i, 'Ranking'), /^F\d+$/);
    let prev = null;
    for (const r of rk) {
      const vals = r.after.map(num).filter(v => v !== null);
      if (!ok(vals.length >= 3, `04-synthesis: linha ${r.id} do Ranking incompleta`)) continue;
      const b = vals[0], sg = vals[vals.length - 2], fin = vals[vals.length - 1];
      finals.set(r.id, fin);
      ok(b === base.get(r.id), `04-synthesis: ${r.id} com base ${b}, mas 02-futures diz ${base.get(r.id)}`);
      ok(sg === sigma.get(r.id), `04-synthesis: ${r.id} com Σ bruto ${sg}, mas os arquivos 03 somam ${sigma.get(r.id)}`);
      ok(fin === clamp(b + sg), `04-synthesis: ${r.id} com final ${fin}; base + Σ bruto limitado a 5–95 dá ${clamp(b + sg)}`);
      if (prev) ok(prev.fin > fin || (prev.fin === fin && prev.sg >= sg), `04-synthesis: Ranking fora de ordem em ${r.id} (ordenar por Final, desempate por Σ bruto)`);
      prev = { fin, sg };
    }
    for (const id of base.keys()) ok(finals.has(id), `04-synthesis: futuro ${id} fora do Ranking`);
    need(syn, '04-synthesis', /^ranking ponderado/i, 'Ranking ponderado');
    need(syn, '04-synthesis', /^contradi/i, 'Contradições');
    need(syn, '04-synthesis', /^rollup por alternativa/i, 'Rollup por alternativa');
    need(syn, '04-synthesis', /^robustez/i, 'Robustez');
    const v = need(syn, '04-synthesis', /^veredito$/i, 'Veredito');
    ok(/Dist[âa]ncia[^\n]*\d/.test(v), '04-synthesis: Veredito sem a distância numérica para o 2º');
    if (/^ESCALATED/.test(verdict.trim()) && until >= 5)
      ok(/Resposta do decisor:\*\*\s*\S/.test(v), '04-synthesis: ESCALATED sem "Resposta do decisor" registrada');
  }
}

// ── Fase 5 ──────────────────────────────────────────────────────────────────
if (until >= 5) {
  const plan = read('05-action-plan.md');
  if (ok(plan !== null, 'artefato ausente: 05-action-plan.md')) {
    const acts = need(plan, '05-action-plan', /^a[çc][õo]es imediatas/i, 'Ações imediatas').split('\n').filter(l => /^\s*-\s/.test(l));
    ok(acts.length >= 3, `05-action-plan: ${acts.length} ação(ões) imediata(s); mínimo 3`);
    for (const a of acts) ok(/dono:/i.test(a) && /prazo:/i.test(a) && /feito quando:/i.test(a), `05-action-plan: ação sem dono, prazo ou "feito quando": ${a.trim().slice(0, 50)}`);
    ok(rows(need(plan, '05-action-plan', /^marcos de valida/i, 'Marcos de validação'), /^M\d+$/).length >= 3, '05-action-plan: menos de 3 marcos de validação');
    need(plan, '05-action-plan', /^conting/i, 'Contingência');
    const ks = need(plan, '05-action-plan', /^kill switch/i, 'Kill switch').split('\n').filter(l => /^\s*-\s/.test(l));
    ok(ks.length >= 1, '05-action-plan: kill switch sem condição');
    for (const k of ks) ok(hasDigit(k) && /→|->/.test(k), `05-action-plan: kill switch sem número ou sem ação comprometida: ${k.trim().slice(0, 50)}`);
    ok(/^\s*-\s+\S/m.test(need(plan, '05-action-plan', /^posi[çc][ãa]o antifr/i, 'Posição antifrágil')), '05-action-plan: posição antifrágil sem ações');
  }
  const raw = read('predictions.json');
  if (ok(raw !== null, 'artefato ausente: predictions.json')) {
    let p = null;
    try { p = JSON.parse(raw); } catch (e) { fails.push(`predictions.json inválido: ${e.message}`); }
    if (p) {
      ok(isDate(p.review_at), 'predictions: review_at sem data AAAA-MM-DD');
      ok(typeof p.o_um === 'string' && p.o_um.trim(), 'predictions: o_um ausente');
      const preds = Array.isArray(p.predictions) ? p.predictions : [];
      ok(preds.length >= 3, `predictions: ${preds.length} previsão(ões); mínimo 3`);
      for (const pr of preds) {
        ok(hasDigit(pr.claim), `prediction ${pr.id}: claim sem número`);
        ok(isDate(pr.check_by), `prediction ${pr.id}: check_by sem data`);
        ok(!!pr.source, `prediction ${pr.id}: source ausente`);
        ok([0.6, 0.8, 0.95].includes(pr.confidence), `prediction ${pr.id}: confidence fora de 0.6 | 0.8 | 0.95`);
      }
      const ks = Array.isArray(p.kill_switch) ? p.kill_switch : [];
      ok(ks.length >= 1, 'predictions: kill_switch ausente');
      for (const k of ks) ok(hasDigit(k.condition) && !!k.action, 'predictions: kill_switch sem número na condição ou sem ação');
      const snap = p.scores_snapshot ?? {};
      for (const [id, fin] of finals) ok(snap[id] === fin, `predictions: scores_snapshot.${id} é ${snap[id]}, mas o Ranking diz ${fin}`);
    }
  }
}

finish(`tier ${tier}, fases 1–${until}`);

function finish(scope) {
  if (fails.length) {
    for (const f of fails) console.error(`FAIL  ${f}`);
    console.error(`\n${fails.length} falha(s) — ${scope}.`);
    process.exit(1);
  }
  console.log(`PASS  ${scope}`);
  process.exit(0);
}
