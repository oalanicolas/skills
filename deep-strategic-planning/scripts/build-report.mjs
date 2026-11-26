#!/usr/bin/env node
/**
 * Gera o relatório visual (report.html) de uma run do deep-strategic-planning.
 * O HTML é derivado dos artefatos: para mudar o relatório, corrija o artefato e gere de novo.
 *
 * Uso: node build-report.mjs <pasta-da-run> [--draft] [--out arquivo.html]
 *   --draft   gera mesmo que o gate (validate-run.mjs) falhe, marcando o relatório como rascunho
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2);
let dir, draft = false, out;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--draft') draft = true;
  else if (argv[i] === '--out') out = argv[++i];
  else dir = argv[i];
}
if (!dir || !existsSync(dir)) { console.error('uso: build-report.mjs <pasta-da-run> [--draft] [--out arquivo.html]'); process.exit(2); }

const read = f => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : null);
const crystal = read('01-crystal.md'), position = read('00-position.md');
const positionOnly = !crystal && !!position;
if (!crystal && !position) { console.error('a pasta não tem 01-crystal.md nem 00-position.md'); process.exit(2); }

// ── Gate ────────────────────────────────────────────────────────────────────
const validator = join(dirname(fileURLToPath(import.meta.url)), 'validate-run.mjs');
const gateRun = spawnSync(process.execPath, [validator, dir, ...(positionOnly ? ['--until', '0'] : [])], { encoding: 'utf8' });
const gatePass = gateRun.status === 0;
if (!gatePass && !draft) {
  process.stderr.write(gateRun.stderr || gateRun.stdout);
  console.error('\nO gate falhou: relatório não gerado. Corrija os artefatos, ou use --draft para um rascunho.');
  process.exit(1);
}

// ── Leitura de markdown ─────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const num = s => {
  const t = String(s ?? '').replace(/[−–—]/g, '-').replace(/[^\d.+-]/g, '');
  return t === '' || t === '-' || t === '+' || Number.isNaN(Number(t)) ? null : Number(t);
};
const signed = n => (n > 0 ? `+${n}` : String(n).replace('-', '−'));
const inline = s => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:]|$)/g, '$1<em>$2</em>')
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
  .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');

function section(md, re) {
  if (!md) return null;
  const lines = md.split('\n');
  const start = lines.findIndex(l => /^#{1,6}\s/.test(l) && re.test(l.replace(/^#+\s*/, '').trim()));
  if (start < 0) return null;
  const level = lines[start].match(/^#+/)[0].length;
  const body = [];
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s/);
    if (m && m[1].length <= level) break;
    body.push(lines[i]);
  }
  return body.join('\n').trim();
}
const cellsOf = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
function rows(text, idRe) {
  const res = [];
  for (const line of (text ?? '').split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const cells = cellsOf(line).map(c => c.replace(/[*`]/g, '').trim());
    const i = cells.findIndex(c => idRe.test(c));
    if (i >= 0) res.push({ id: cells[i], before: cells.slice(0, i), after: cells.slice(i + 1) });
  }
  return res;
}
const field = (md, label) => ((md ?? '').match(new RegExp(`\\*\\*${label}:\\*\\*\\s*(.+)`, 'i')) ?? [])[1]?.trim() ?? '';
const title = md => ((md ?? '').match(/^#\s+(.+)$/m) ?? [])[1]?.replace(/^.*?—\s*/, '').trim() ?? '';

const BADGE = {
  'a frente': 'ok', empatado: 'info', atras: 'risk', verificado: 'ok', inferido: 'warn', 'nao verificado': 'unknown',
  'em uso': 'ok', funciona: 'info', parcial: 'warn', alta: 'risk', media: 'warn', baixa: 'unknown', metodo: 'info', 'so prometido': 'risk', ativa: 'ok', held: 'ok', failed: 'risk', unresolved: 'unknown',
  dificil: 'ok', antiga: 'warn', 'sem data': 'unknown',
};
const cell = c => {
  const key = norm(c.replace(/[*`]/g, ''));
  if (BADGE[key]) return `<span class="badge ${BADGE[key]}">${esc(c.replace(/[*`]/g, ''))}</span>`;
  if (/^dispensada/.test(key)) return `<span class="badge unknown">dispensada</span> ${inline(c.replace(/^dispensada\s*[:—-]?\s*/i, ''))}`;
  if (/^replicavel/.test(key)) return `<span class="badge risk">${esc(c)}</span>`;
  return inline(c);
};
/** Markdown → HTML: títulos, tabelas, listas, blocos de código e parágrafos. */
function md2html(md) {
  if (!md) return '';
  const lines = md.split('\n'), html = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (/^```/.test(l)) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; html.push(`<pre class="code">${esc(buf.join('\n'))}</pre>`); continue;
    }
    const h = l.match(/^(#{2,6})\s+(.+)/);
    if (h) { html.push(`<h4 class="sub">${inline(h[2])}</h4>`); i++; continue; }
    if (l.trim().startsWith('|')) {
      const tbl = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) tbl.push(cellsOf(lines[i++]));
      const body = tbl.filter(r => !r.every(c => /^:?-+:?$/.test(c)));
      const [head, ...rest] = body;
      html.push(`<div class="scroll"><table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rest.map(r => `<tr>${r.map(c => `<td>${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^\s*[-*]\s/.test(l)) {
      const items = [];
      while (i < lines.length && (/^\s*[-*]\s/.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))) {
        if (/^\s*[-*]\s/.test(lines[i])) items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      html.push(`<ul class="list">${items.map(t => `<li>${inline(t.replace(/^\[( |x)\]\s*/i, (m, x) => (x === ' ' ? '☐ ' : '☑ ')))}</li>`).join('')}</ul>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,6}\s|\||```|\s*[-*]\s)/.test(lines[i])) para.push(lines[i++].trim());
    html.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return html.join('\n');
}

// ── Dados da run ────────────────────────────────────────────────────────────
const band = n => (n >= 80 ? 'alta confiança' : n >= 60 ? 'confiança moderada' : n >= 40 ? 'zona de incerteza' : n >= 20 ? 'baixa confiança' : 'evitar');
const tone = n => (n >= 60 ? 'good' : n >= 40 ? 'mid' : 'bad');
const data = { alts: [], futures: [], lensNames: [], chosen: [] };
let syn = null, plan = null, preds = null, tier = 'deep';

if (crystal) {
  tier = (crystal.match(/\*\*Tier:\*\*\s*(\w+)/i) ?? [])[1]?.toLowerCase() ?? 'deep';
  data.alts = rows(section(crystal, /^alternativas/i), /^A\d+$/).map(r => ({
    id: r.id, name: r.after[0] ?? '', origin: r.after[1] ?? '', status: r.after[2] ?? '', active: norm(r.after[2]).startsWith('ativa'),
  }));
  const fut = read('02-futures.md');
  for (const r of rows(section(fut, /^tabela de futuros/i), /^F\d+$/)) {
    const [name, alt, clima, exec, base] = r.after;
    const sec = section(fut, new RegExp(`^${r.id}\\b`)) ?? '';
    data.futures.push({
      id: r.id, name, alt: (alt ?? '').trim(), clima, exec, base: num(base), swan: /black swan/.test(norm(clima)),
      narrative: field(sec, 'Narrativa'), triggers: field(sec, 'Gatilhos'), premises: field(sec, 'Premissas'), lenses: [], sigma: null, final: null,
    });
  }
  const lensFiles = ['03-quick.md', '03a-fundamentals.md', '03b-consequences.md', '03c-durability.md'];
  for (const lf of lensFiles) {
    const md = read(lf);
    if (!md) continue;
    const head = (section(md, /^ajustes agregados/i) ?? '').split('\n').find(l => /^\|\s*Futuro/i.test(l.trim()));
    if (head) data.lensNames.push(...cellsOf(head).slice(1, -1));
    for (const f of data.futures) {
      const sec = section(md, new RegExp(`^${f.id}\\b`));
      if (!sec) continue;
      let cur = null;
      for (const line of sec.split('\n')) {
        const lens = line.match(/^\*\*([^*:]+)\*\*\s*$/);
        if (lens) { cur = { lens: lens[1].trim(), insight: '', adj: null, reason: '', anti: '' }; f.lenses.push(cur); continue; }
        if (!cur) continue;
        const kv = line.match(/^\s*-\s*\*\*([^*:]+):\*\*\s*(.*)$/);
        if (!kv) continue;
        const k = norm(kv[1]);
        if (k === 'insight') cur.insight = kv[2];
        else if (k === 'ajuste') { const m = kv[2].match(/^([+\-−]?\d+)\s*[—–:-]?\s*(.*)$/); if (m) { cur.adj = num(m[1]); cur.reason = m[2]; } }
        else if (k.startsWith('anti')) cur.anti = /^nenhum/i.test(kv[2].trim()) ? '' : kv[2];
      }
    }
  }
  syn = read('04-synthesis.md'); plan = read('05-action-plan.md');
  try { preds = JSON.parse(read('predictions.json') ?? 'null'); } catch { preds = null; }
  for (const r of rows(section(syn, /^ranking$/i), /^F\d+$/)) {
    const f = data.futures.find(x => x.id === r.id);
    const v = r.after.map(num).filter(x => x !== null);
    if (f && v.length >= 3) { f.sigma = v[v.length - 2]; f.final = v[v.length - 1]; f.rank = num(r.before[0]); }
  }
  for (const f of data.futures) {
    if (f.sigma === null) { const s = f.lenses.reduce((a, l) => a + (l.adj ?? 0), 0); f.sigma = f.lenses.length ? s : null; }
    f.score = f.final ?? (f.sigma !== null ? Math.max(5, Math.min(95, f.base + f.sigma)) : f.base);
  }
}
const verdictLine = field(syn, 'Veredito');
const verdictKind = (verdictLine.match(/^(O UM|SPLIT|ESCALATED)/) ?? [])[1] ?? '';
data.chosen = verdictLine.match(/F\d+/g) ?? [];
const ranked = [...data.futures].sort((a, b) => (b.score - a.score) || ((b.sigma ?? 0) - (a.sigma ?? 0)));
const decisionName = title(crystal) || title(position) || 'Decisão';
const altName = id => data.alts.find(a => a.id === id)?.name ?? id;

// ── Blocos de HTML ──────────────────────────────────────────────────────────
const sec = (id, eyebrow, heading, body, extra = '') => body && body.trim()
  ? `<section id="${id}" class="section ${extra}"><p class="eyebrow">${esc(eyebrow)}</p><h2>${heading}</h2>${body}</section>` : '';
const metric = (label, value, unit, cls = '') => `<div class="metric"><p class="eyebrow">${esc(label)}</p><p class="big ${cls}">${esc(value)}</p><p class="unit">${esc(unit)}</p></div>`;
const nav = [], sections = [];
const add = (id, label, html) => { if (html) { nav.push([id, label]); sections.push(html); } };

const ANS = { sim: 'ok', nao: 'risk', 'em parte': 'warn', 'nao medido': 'unknown' };
const answerCards = list => list.length ? `<div class="grid g4 answers">${list.map(a => `<a class="answer ${ANS[norm(a.r)] ?? 'unknown'}" href="#${a.to}"><p class="q">${esc(a.q)}</p><p class="r">${esc(a.r)}</p><p class="why">${inline(a.why)}</p>${a.proof ? `<p class="proof">${inline(a.proof)}</p>` : ''}</a>`).join('')}</div>` : '';
const mede = (yes, no) => `<p class="mede"><b>Mede:</b> ${yes}. <b>Não mede:</b> ${no}.</p>`;
if (crystal) {
  const top = ranked[0], second = ranked[1];
  const gap = top && second ? top.score - second.score : null;
  const activeAlts = data.alts.filter(a => a.active);
  const args = data.futures.reduce((a, f) => a + f.lenses.length, 0);

  // Estado
  const resumo = section(syn, /^resumo/i);
  add('estado', 'Estado', sec('estado', 'Estado', esc(verdictKind === 'O UM' ? `Um caminho vence: ${data.chosen[0] ?? ''} ${data.futures.find(f => f.id === data.chosen[0])?.name ?? ''}`
    : verdictKind === 'SPLIT' ? 'Dois finalistas e um experimento para separá-los' : verdictKind === 'ESCALATED' ? 'A decisão depende de uma resposta que só o decisor tem' : 'Análise em andamento'),
    `${md2html(resumo)}<div class="note">As notas deste relatório são <strong>opinião estruturada</strong> de quem julgou, não medição. O valor está nos argumentos e nas contradições expostas.</div>`));

  // Guia
  add('guia', 'Como ler', sec('guia', 'Como ler', 'Comece pela pergunta que você tem',
    `<div class="scroll"><table><thead><tr><th>Se a pergunta for</th><th>Olhe</th></tr></thead><tbody>
<tr><td>Quais caminhos existem e onde cada um vai dar?</td><td><a href="#caminhos">Mapa de caminhos</a>: clique em qualquer futuro</td></tr>
<tr><td>O que acontece se o mundo não ajudar?</td><td><a href="#matriz">Matriz clima × execução</a> e <a href="#robustez">Robustez</a></td></tr>
<tr><td>Por que este caminho e não outro?</td><td><a href="#ranking">Ranking</a> e <a href="#consequencias">Consequências por lente</a></td></tr>
<tr><td>Onde a análise discorda de si mesma?</td><td><a href="#contradicoes">Contradições</a></td></tr>
<tr><td>O que faço na segunda-feira?</td><td><a href="#plano">Plano de ação</a></td></tr>
<tr><td>Quando eu devo desistir?</td><td><a href="#killswitch">Kill switch</a></td></tr>
<tr><td>Como saberei se a análise estava certa?</td><td><a href="#previsoes">Previsões</a></td></tr>
</tbody></table></div>`));

  // Cristal
  const cf = ['Decisão', 'Em jogo', 'Restrições', 'Horizonte', 'Sucesso'].map(k => `<div class="card"><p class="eyebrow">${k}</p><p>${inline(field(crystal, k))}</p></div>`).join('');
  add('cristal', 'Decisão', sec('cristal', 'A decisão', `${activeAlts.length} caminho${activeAlts.length === 1 ? '' : 's'} em disputa, ${data.alts.length - activeAlts.length} dispensado${data.alts.length - activeAlts.length === 1 ? '' : 's'} com razão escrita`,
    `<div class="evidence">${inline(section(crystal, /^frase de decis/i) ?? '')}</div><div class="grid g5">${cf}</div>${md2html(`| ID | Alternativa | Origem | Status |\n|--|--|--|--|\n${data.alts.map(a => `| ${a.id} | ${a.name} | ${a.origin} | ${a.status} |`).join('\n')}`)}`));

  // Mapa clicável
  if (data.futures.length) {
    const stageBtns = activeAlts.map(a => `<button class="wf-btn" data-stage="${a.id}" type="button">${a.id} · ${esc(a.name.length > 26 ? a.name.slice(0, 25) + '…' : a.name)}</button>`).join('');
    add('caminhos', 'Caminhos', sec('caminhos', 'Mapa de caminhos', `Da decisão ao desfecho: ${activeAlts.length} caminhos, ${data.futures.length} futuros e o que cada um desencadeia`,
      `<p class="lead">Clique em um caminho ou em um futuro para ver o que acontece, o que precisa ser verdade e as consequências que as lentes apontaram.</p>
<div class="legend"><span><i style="background:#4338ca"></i>Decisão e caminhos</span><span><i style="background:#047857"></i>Futuro de nota 60 ou mais</span><span><i style="background:#b45309"></i>Nota 40 a 59</span><span><i style="background:#b91c1c"></i>Nota abaixo de 40</span><span><i style="background:#0f172a"></i>Black Swan</span><span><i class="ring"></i>Escolhido</span></div>
<div class="wf-shell"><div class="wf-bar"><button id="wfPlay" class="wf-btn" type="button">▶ Reproduzir</button><button class="wf-btn is-active" data-stage="all" type="button">Visão completa</button>${stageBtns}</div>
<div class="wf-content"><div class="wf-scroll"><div class="wf-graph" id="wfGraph"><svg id="wfLines" aria-hidden="true"><defs>
<marker id="wfA" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#94a3b8"/></marker>
<marker id="wfC" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#047857"/></marker></defs></svg></div></div>
<aside class="wf-panel" id="wfPanel" aria-live="polite"></aside></div></div>
${mede('os caminhos e futuros que a análise imaginou, com a nota que os juízes deram', 'a probabilidade de cada futuro acontecer; futuro que ninguém imaginou não aparece')}`));
  }

  // Matriz
  const climas = [['favoravel', 'Favorável'], ['neutro', 'Neutro'], ['adverso', 'Adverso']], execs = [['perfeita', 'Perfeita'], ['mediana', 'Mediana'], ['falha', 'Falha']];
  const chip = f => `<a class="fchip ${tone(f.score)} ${data.chosen.includes(f.id) ? 'chosen' : ''}" href="#caminhos" data-goto="${f.id}"><b>${f.id}</b> ${esc(f.name)} <span>${f.score}</span></a>`;
  const filled = new Set(data.futures.filter(f => !f.swan).map(f => `${norm(f.clima)}/${norm(f.exec)}`)).size;
  const swans = data.futures.filter(f => f.swan);
  add('matriz', 'Matriz', sec('matriz', 'Matriz clima × execução', `${filled} das 9 células têm um futuro; o clima não se controla, a execução sim`,
    `<div class="scroll"><table class="matrix"><thead><tr><th>Clima \\ Execução</th>${execs.map(e => `<th>${e[1]}</th>`).join('')}</tr></thead><tbody>${climas.map(c => `<tr><th>${c[1]}</th>${execs.map(e => `<td>${data.futures.filter(f => norm(f.clima) === c[0] && norm(f.exec) === e[0]).map(chip).join('') || '<span class="empty">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
${swans.length ? `<div class="deep swan"><p class="eyebrow">Black Swan</p>${swans.map(f => `<p><strong>${f.id} · ${esc(f.name)}</strong> — ${inline(f.narrative)}</p>`).join('')}<p class="unit">Não disputa o ranking: define a posição antifrágil do plano.</p></div>` : ''}`));

  // Ranking
  if (syn) {
    const bars = ranked.map((f, i) => `<tr class="${data.chosen.includes(f.id) ? 'row-chosen' : ''}"><td>${i + 1}</td><td><strong>${f.id}</strong> ${esc(f.name)}<br><span class="unit">${f.alt} · ${esc(f.clima)}${f.swan ? '' : ' · ' + esc(f.exec)}</span></td><td>${f.base}</td><td class="${(f.sigma ?? 0) >= 0 ? 'pos' : 'neg'}">${f.sigma === null ? '—' : signed(f.sigma)}</td><td><div class="bar"><i class="${tone(f.score)}" style="width:${f.score}%"></i></div></td><td><strong>${f.score}</strong></td><td>${band(f.score)}</td></tr>`).join('');
    const weighted = section(syn, /^ranking ponderado/i);
    add('ranking', 'Ranking', sec('ranking', 'Ranking', gap !== null ? `${top.id} lidera com ${top.score}, a ${gap} ponto${gap === 1 ? '' : 's'} do segundo${gap < 15 ? ': distância abaixo do limiar de 15' : ''}` : 'Ranking dos futuros',
      `<div class="scroll"><table><thead><tr><th>#</th><th>Futuro</th><th>Base</th><th>Σ bruto</th><th style="width:28%">Nota final</th><th></th><th>Leitura</th></tr></thead><tbody>${bars}</tbody></table></div>
<p class="unit mt">Nota final = base + Σ bruto, limitada a 5–95. Σ bruto é o desempate entre notas iguais.</p>${mede('a confiança dos juízes de que cada futuro entrega o sucesso definido', 'probabilidade nem resultado; a precisão dos números é aparente')}${weighted ? `<details><summary>Ranking ponderado pelo tipo de decisão (${esc(field(syn, 'Tipo de decisão') || 'não informado')})</summary>${md2html(weighted)}</details>` : ''}`));
  }

  // Consequências por lente
  const withLenses = data.futures.filter(f => f.lenses.length);
  if (withLenses.length) {
    const names = data.lensNames.length ? data.lensNames : [...new Set(withLenses.flatMap(f => f.lenses.map(l => l.lens)))];
    const heat = v => (v === null || v === undefined ? '' : `background:${v > 0 ? `rgba(16,185,129,${Math.min(0.85, 0.12 + v / 18)})` : v < 0 ? `rgba(239,68,68,${Math.min(0.85, 0.12 - v / 18)})` : '#f1f5f9'}`);
    const body = ranked.filter(f => f.lenses.length).map(f => `<tr><th><a href="#caminhos" data-goto="${f.id}">${f.id}</a> ${esc(f.name)}</th>${names.map(n => { const l = f.lenses.find(x => norm(x.lens) === norm(n)); return `<td class="heat" style="${heat(l?.adj)}" title="${esc(l?.reason ?? '')}">${l && l.adj !== null ? signed(l.adj) : '·'}</td>`; }).join('')}<td class="${(f.sigma ?? 0) >= 0 ? 'pos' : 'neg'}"><strong>${f.sigma === null ? '—' : signed(f.sigma)}</strong></td></tr>`).join('');
    const worst = withLenses.flatMap(f => f.lenses.map(l => ({ ...l, f }))).filter(l => l.adj !== null).sort((a, b) => a.adj - b.adj).slice(0, 4);
    const best = withLenses.flatMap(f => f.lenses.map(l => ({ ...l, f }))).filter(l => l.adj !== null).sort((a, b) => b.adj - a.adj).slice(0, 4);
    const item = l => `<li><span class="badge ${l.adj >= 0 ? 'ok' : 'risk'}">${signed(l.adj)}</span> <strong>${l.f.id} · ${esc(l.lens)}</strong> — ${inline(l.insight)}</li>`;
    add('consequencias', 'Consequências', sec('consequencias', 'Consequências por lente', `${args} julgamentos: cada futuro visto por ${names.length} lente${names.length === 1 ? '' : 's'}`,
      `<div class="scroll"><table class="heatmap"><thead><tr><th>Futuro</th>${names.map(n => `<th>${esc(n)}</th>`).join('')}<th>Σ</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="unit mt">Verde reforça a confiança no caminho, vermelho enfraquece. Passe o cursor sobre uma célula para ver a razão; clique no futuro para ler todos os insights.</p>${mede('quanto cada lente moveu a nota de cada futuro, de −15 a +15', 'o peso relativo das lentes; "·" é lente não aplicada, e não zero')}
<div class="grid g2"><div class="card"><p class="eyebrow">As consequências mais graves</p><ul class="list plain">${worst.map(item).join('')}</ul></div><div class="card"><p class="eyebrow">Os argumentos mais fortes a favor</p><ul class="list plain">${best.map(item).join('')}</ul></div></div>`));
  }

  // Padrões, contradições, robustez
  add('padroes', 'Padrões', sec('padroes', 'Padrões', 'O que os futuros de nota alta têm em comum, e os de nota baixa também', md2html(section(syn, /^padr/i))));
  const contra = section(syn, /^contradi/i);
  const nContra = (contra?.match(/^###\s/gm) ?? []).length;
  add('contradicoes', 'Contradições', sec('contradicoes', 'Contradições', nContra ? `${nContra} ponto${nContra === 1 ? '' : 's'} em que a análise discorda de si mesma` : 'Onde a análise discorda de si mesma', md2html(contra), 'warn-border'));
  const rollup = section(syn, /^rollup por alternativa/i), robust = section(syn, /^robustez/i);
  add('robustez', 'Robustez', sec('robustez', 'Robustez', 'Em quais climas o caminho escolhido se sustenta',
    `${robust ? `<div class="evidence">${md2html(robust)}</div>` : ''}${md2html(rollup)}${md2html(section(syn, /^veredito$/i))}`));

  // Plano
  if (plan) {
    const acts = (section(plan, /^a[çc][õo]es imediatas/i) ?? '').split('\n').filter(l => /^\s*-\s/.test(l)).map(l => l.replace(/^\s*-\s*(\[.\]\s*)?/, ''));
    const steps = acts.map((a, i) => { const [what, ...meta] = a.split(/\s+—\s+/); return `<div class="step"><p class="n">${i + 1}</p><p class="what">${inline(what)}</p><p class="meta">${inline(meta.join(' — '))}</p></div>`; }).join('');
    const ms = rows(section(plan, /^marcos de valida/i), /^M\d+$/).map(m => `<div class="step"><p class="n">${m.id}</p><p class="what">${inline(m.after[0] ?? '')}</p><p class="meta">${inline(m.after[1] ?? '')}</p><p class="okk">${inline(m.after[2] ?? '')}</p><p class="gap">${inline(m.after[3] ?? '')}</p></div>`).join('');
    add('plano', 'Plano', sec('plano', 'Plano de ação', `${acts.length} ações para as próximas 72 horas e ${rows(section(plan, /^marcos de valida/i), /^M\d+$/).length} marcos de validação`,
      `<p class="lead">${inline(field(plan, 'Caminho'))}</p><h3 class="sub">Ações imediatas</h3><div class="grid g3">${steps}</div><h3 class="sub">Marcos: em verde o sinal de sucesso, em vermelho o sinal de pivô</h3><div class="grid g3">${ms}</div>
<h3 class="sub">Contingência</h3>${md2html(section(plan, /^conting/i))}${section(plan, /^recursos/i) ? `<h3 class="sub">Recursos e riscos</h3>${md2html(section(plan, /^recursos/i))}` : ''}`));
    const ks = (section(plan, /^kill switch/i) ?? '').split('\n').filter(l => /^\s*-\s/.test(l)).map(l => l.replace(/^\s*-\s*/, '').split(/\s*(?:→|->)\s*/));
    add('killswitch', 'Kill switch', sec('killswitch', 'Kill switch', `${ks.length} condiç${ks.length === 1 ? 'ão que manda' : 'ões que mandam'} abandonar o caminho`,
      `<div class="grid g2">${ks.map(k => `<div class="warning"><p class="eyebrow">Se</p><p><strong>${inline(k[0])}</strong></p><p class="eyebrow mt">Então</p><p>${inline(k[1] ?? '')}</p></div>`).join('')}</div>
<h3 class="sub">Posição antifrágil: vale qualquer que seja o veredito</h3>${md2html(section(plan, /^posi[çc][ãa]o antifr/i))}`, 'danger-border'));
  }

  // Previsões
  if (preds?.predictions?.length) {
    add('previsoes', 'Previsões', sec('previsoes', 'Previsões', `${preds.predictions.length} previsões para conferir em ${esc(preds.review_at ?? '—')}`,
      `<div class="scroll"><table><thead><tr><th>ID</th><th>Previsão</th><th>Conferir até</th><th>Fonte</th><th>Confiança</th></tr></thead><tbody>${preds.predictions.map(p => `<tr><td>${esc(p.id)}</td><td>${inline(p.claim)}</td><td>${esc(p.check_by)}</td><td>${inline(p.source)}</td><td><span class="badge info">${Math.round(p.confidence * 100)}%</span></td></tr>`).join('')}</tbody></table></div>
<p class="unit mt">Na data de revisão, o re-bench confere cada previsão e mede se a confiança declarada estava calibrada.</p>${mede('o que a análise se comprometeu a ver acontecer, e com que confiança', 'se a decisão foi boa; isso só o re-bench responde')}`));
  }
}

// Posição de mercado (fase 0)
let answers = [];
if (position) {
  const p = re => section(position, re);
  const tableRows = text => (text ?? '').split('\n').filter(l => l.trim().startsWith('|')).slice(2).map(cellsOf);
  const posAnswers = tableRows(p(/^respostas diretas/i)).map(c => ({ q: c[0], r: c[1], why: c[2] ?? '', proof: c[3] ?? '', to: 'comparador' }));
  if (positionOnly) answers = posAnswers;
  const futs = (p(/^futuros/i) ?? '').split(/^###\s+/m).slice(1).map(b => { const [name, ...rest] = b.split('\n'); const body = rest.join('\n'); return { name: name.trim(), must: field(body, 'Precisa ser verdade'), signs: field(body, 'Sinais precoces'), rest: body.split('\n').filter(l => l.trim() && !/\*\*(Precisa ser verdade|Sinais precoces):\*\*/i.test(l)).join('\n') }; });
  const futCards = futs.length ? `<div class="grid g3">${futs.map((f, i) => `<div class="step"><p class="n">${i + 1}</p><p class="what">${inline(f.name)}</p>${md2html(f.rest)}<p class="eyebrow mt">Precisa ser verdade</p><p class="okk">${inline(f.must)}</p>${f.signs ? `<p class="eyebrow mt">Sinais precoces</p><p class="meta">${inline(f.signs)}</p>` : ''}</div>`).join('')}</div>` : md2html(p(/^futuros/i));
  const bets = rows(p(/^apostas/i), /^B\d+$/);
  const betCards = bets.length ? `<div class="grid g3">${bets.map(b => `<div class="step"><p class="n">${b.id}</p><p class="what">${inline(b.after[0] ?? '')}</p><p class="meta"><strong>Por que agora:</strong> ${inline(b.after[1] ?? '')}</p><p class="meta"><strong>Custo:</strong> ${inline(b.after[2] ?? '')}</p><p class="eyebrow mt">O que a derrubaria</p><p class="gap">${inline(b.after[3] ?? '')}</p></div>`).join('')}</div>` : md2html(p(/^apostas/i));

  // Comparador: uma capacidade por vez, os dois lados e o trecho real
  const caps = tableRows(p(/^compara/i)).filter(c => /^C\d+$/.test(c[0].replace(/[*`]/g, '')));
  const adv = new Map(tableRows(p(/^vantagens/i)).map(c => [c[0].replace(/[*`]/g, ''), c]));
  const snippets = new Map((p(/^trechos/i) ?? '').split(/^###\s+/m).slice(1).map(b => { const [id, ...rest] = b.split('\n'); const body = rest.join('\n'); const code = (body.match(/```[^\n]*\n([\s\S]*?)```/) ?? [])[1] ?? ''; const where = body.split('```')[0].replace(/`/g, '').trim(); return [id.trim(), { where, code }]; }));
  const POS = { 'a frente': 'ok', empatado: 'info', atras: 'risk' };
  const comparador = caps.length ? `<p class="lead">Escolha uma capacidade: os dois lados mudam juntos. Cada lado diz o estado, a evidência e a fonte.</p>
<div class="wf-bar cmp-bar">${caps.map((c, i) => `<button class="wf-btn cmp-btn${i ? '' : ' is-active'}" type="button" data-c="${esc(c[0])}"><span class="dot ${POS[norm(c[4])] ?? 'unknown'}"></span>${esc(c[0])} · ${esc(c[1])}</button>`).join('')}</div>
${caps.map((c, i) => { const sn = snippets.get(c[0]), v = adv.get(c[0]); return `<div class="cmp-panel" data-c="${esc(c[0])}"${i ? ' hidden' : ''}>
<div class="cmp-head"><h3>${esc(c[1])}</h3>${cell(c[4])} ${cell(c[5] ?? '')}</div>
<div class="grid g2"><div class="card side-us"><p class="eyebrow">Nós</p><p>${inline(c[2])}</p>${sn ? `<p class="eyebrow mt">Trecho real</p><p class="mono">${esc(sn.where)}</p><pre class="code">${esc(sn.code.trimEnd())}</pre>` : ''}</div>
<div class="card side-them"><p class="eyebrow">Melhor concorrente</p><p>${inline(c[3])}</p></div></div>
${v ? `<div class="${/^dif/.test(norm(v[2])) ? 'evidence' : 'warning'} mt"><p class="eyebrow">Um concorrente com mais recurso copia isso?</p><p><strong>${esc(v[2])}</strong> — ${inline(v[3] ?? '')}</p></div>` : ''}</div>`; }).join('')}
<details><summary>Ver como tabela (${caps.length} linhas)</summary>${md2html(p(/^compara/i))}${md2html(p(/^vantagens/i))}</details>
${mede('o estado de cada capacidade em cada lado e a evidência que o sustenta', 'quanto cada capacidade é usada no dia a dia nem a qualidade do código')}` : md2html(p(/^compara/i));

  add('posicao', 'Posição', sec('posicao', 'Posição de mercado', 'O que está construído, frente ao que foi prometido',
    `${positionOnly ? '' : answerCards(posAnswers)}<h3 class="sub">Verdades incômodas</h3><div class="warning">${md2html(p(/^verdades inc/i))}</div>
<h3 class="sub">O que o projeto faz hoje</h3>${md2html(p(/^o que o projeto faz hoje/i))}
<h3 class="sub">Inventário: em uso, funciona, parcial ou só prometido</h3>${md2html(p(/^invent/i))}
${mede('se cada capacidade tem código, teste e registro de uso real', 'se ela resolve o problema de quem usa')}
<h3 class="sub">Prometido × construído</h3>${md2html(p(/^prometido/i))}`));
  add('comparador', 'Comparar', sec('comparador', 'Comparador', `${caps.length} capacidades nos dois lados: ${caps.filter(c => norm(c[4]) === 'a frente').length} à frente, ${caps.filter(c => norm(c[4]) === 'empatado').length} empatadas, ${caps.filter(c => norm(c[4]) === 'atras').length} atrás`, comparador));

  const gaps = tableRows(p(/^lacunas/i)).filter(c => /^L\d+$/.test(c[0]));
  if (gaps.length) {
    const SEV = { alta: 'risk', media: 'warn', baixa: 'unknown', metodo: 'info' }, order = ['alta', 'media', 'baixa', 'metodo'];
    const side = list => list.sort((x, y) => order.indexOf(norm(x[3])) - order.indexOf(norm(y[3]))).map(g => `<div class="gap-row"><span class="mono">${esc(g[0])}</span><span class="badge ${SEV[norm(g[3])] ?? 'unknown'}">${esc(g[3])}</span><div><p class="what">${inline(g[2])}</p><p class="meta">${inline(g[4] ?? '')}${norm(g[1]) === 'nos' ? '' : ` · <strong>${esc(g[1])}</strong>`}</p></div></div>`).join('');
    const ours = gaps.filter(g => norm(g[1]) === 'nos'), theirs = gaps.filter(g => norm(g[1]) !== 'nos');
    add('lacunas', 'Lacunas', sec('lacunas', 'Lacunas, dos dois lados', `O que falta em cada lado: ${ours.filter(g => norm(g[3]) === 'alta').length} lacuna(s) grave(s) em nós, ${theirs.length} nos concorrentes`,
      `<div class="grid g2"><div><h3 class="sub">Nós</h3>${side(ours)}</div><div><h3 class="sub">Concorrentes</h3>${side(theirs) || '<p class="unit">nenhuma registrada</p>'}</div></div>
${mede('o que falta, com a evidência de onde foi visto', 'o esforço para fechar cada lacuna; "método" marca diferença de desenho, não falha')}`));
  }
  add('apostas', 'Apostas', sec('apostas', 'Futuros e apostas', `${futs.length} futuros prováveis e ${bets.length} apostas, em ordem de prioridade`,
    `<h3 class="sub">Para onde isso pode ir, e o que precisa ser verdade</h3>${futCards}<h3 class="sub">Apostas</h3>${betCards}`));
  add('fontes', 'Pesquisa', sec('fontes', 'Fontes da pesquisa', 'O que foi lido, quando, e o que não deu para conferir',
    `<h3 class="sub">Não verificado</h3><div class="note">${md2html(p(/^n[ãa]o verificado/i))}</div><h3 class="sub">Fontes</h3>${md2html(p(/^fontes/i))}
${mede('o que cada fonte dizia na data registrada', 'o que mudou depois; fonte marcada "antiga" tem mais de 90 dias')}`));
}

// Registro de evidências
const artifacts = ['00-position.md', '01-crystal.md', '02-futures.md', '03-quick.md', '03a-fundamentals.md', '03b-consequences.md', '03c-durability.md', '04-synthesis.md', '05-action-plan.md', 'predictions.json', '06-rebench.md'];
add('ledger', 'Fontes', sec('ledger', 'Registro', 'De onde vem cada parte deste relatório',
  `<div class="grid g3">${artifacts.filter(f => read(f) !== null).map(f => `<div class="card"><span class="badge ok">ARTEFATO</span><p class="mono">${f}</p></div>`).join('')}<div class="card"><span class="badge ${gatePass ? 'ok' : 'risk'}">GATE ${gatePass ? 'PASS' : 'FAIL'}</span><p class="mono">validate-run.mjs</p><p class="unit">${esc((gateRun.stdout || gateRun.stderr).trim().split('\n').slice(-1)[0])}</p></div></div>
<p class="unit mt">Pasta da run: <code>${esc(resolve(dir))}</code>. Este HTML é derivado: para mudar o relatório, corrija o artefato e gere de novo.</p>`));

// ── Mapa: posições e painéis ────────────────────────────────────────────────
const map = { nodes: {}, edges: [], order: [], h: 300 };
if (data.futures.length) {
  const COLOR = { good: '#047857', mid: '#b45309', bad: '#b91c1c' };
  const alts = data.alts.filter(a => data.futures.some(f => f.alt === a.id));
  let y = 60;
  for (const a of alts) {
    const fs = ranked.filter(f => f.alt === a.id), ys = [];
    for (const f of fs) {
      ys.push(y);
      const pos = f.lenses.filter(l => l.adj > 0).sort((p, q) => q.adj - p.adj), neg = f.lenses.filter(l => l.adj < 0).sort((p, q) => p.adj - q.adj);
      const li = l => `<li><b>${signed(l.adj)}</b> <strong>${esc(l.lens)}</strong> — ${inline(l.insight)}${l.anti ? ` <em>Anti-padrão: ${inline(l.anti)}</em>` : ''}</li>`;
      map.nodes[f.id] = {
        n: f.id, s: a.id, x: 660, y, c: f.swan ? '#0f172a' : COLOR[tone(f.score)], t: f.name, o: `${f.swan ? 'black swan' : `${f.clima} · ${f.exec}`} · nota ${f.score}`, chosen: data.chosen.includes(f.id),
        html: `<p class="eyebrow">${f.id} · caminho ${a.id}</p><h3>${esc(f.name)}</h3><p class="mono">${esc(a.name)} · ${esc(f.clima)}${f.swan ? '' : ' · execução ' + esc(f.exec)}</p>
<div class="score"><span>Base ${f.base}</span><span>${f.sigma === null ? '' : 'Σ ' + signed(f.sigma)}</span><strong class="${tone(f.score)}">${f.score}</strong><em>${band(f.score)}</em></div><dl>
<dt>O que acontece</dt><dd>${inline(f.narrative)}</dd><dt>Precisa ser verdade</dt><dd>${inline(f.premises)}</dd><dt>Sinais precoces</dt><dd>${inline(f.triggers)}</dd>
${neg.length ? `<dt>Consequências contra</dt><dd class="gap"><ul>${neg.slice(0, 3).map(li).join('')}</ul></dd>` : ''}${pos.length ? `<dt>O que sustenta</dt><dd class="okk"><ul>${pos.slice(0, 3).map(li).join('')}</ul></dd>` : ''}</dl>
${f.lenses.length > 3 ? `<details><summary>Todas as ${f.lenses.length} lentes</summary><ul class="all">${f.lenses.map(l => `<li><b>${l.adj === null ? '·' : signed(l.adj)}</b> <strong>${esc(l.lens)}</strong> — ${inline(l.insight)} <em>${inline(l.reason)}</em></li>`).join('')}</ul></details>` : ''}`,
      };
      map.edges.push([a.id, f.id, data.chosen.includes(f.id) ? 'chosen' : '']);
      y += 96;
    }
    const scores = fs.map(f => f.score), byClima = {};
    for (const f of fs.filter(f => !f.swan)) (byClima[f.clima] ??= []).push(f.score);
    map.nodes[a.id] = {
      n: a.id, s: a.id, x: 390, y: ys.reduce((p, q) => p + q, 0) / ys.length, c: '#4338ca', t: a.name, o: `${a.origin} · ${fs.length} futuro${fs.length === 1 ? '' : 's'}`, chosen: fs.some(f => data.chosen.includes(f.id)),
      html: `<p class="eyebrow">Caminho ${a.id} · ${esc(a.origin)}</p><h3>${esc(a.name)}</h3><div class="score"><span>pior ${Math.min(...scores)}</span><span>melhor ${Math.max(...scores)}</span></div><dl>
<dt>Onde este caminho pode dar</dt><dd><ul>${fs.map(f => `<li><b>${f.score}</b> <strong>${f.id} · ${esc(f.name)}</strong> — ${esc(f.swan ? 'black swan' : `${f.clima}, execução ${f.exec}`)}</li>`).join('')}</ul></dd>
<dt>Por clima</dt><dd>${Object.entries(byClima).map(([c, v]) => `${esc(c)}: ${Math.min(...v)}${v.length > 1 ? '–' + Math.max(...v) : ''}`).join(' · ') || '—'}</dd>
<dt>Leitura</dt><dd class="${Object.keys(byClima).length >= 2 ? 'okk' : 'gap'}">${Object.keys(byClima).length >= 2 ? `Avaliado em ${Object.keys(byClima).length} climas: dá para medir robustez.` : 'Avaliado em um clima só: o resultado é aposta em previsão.'}</dd></dl>`,
    };
    y += 28;
  }
  const dropped = data.alts.filter(a => !a.active);
  map.h = y + 20;
  map.nodes.D = {
    n: '◆', s: 'all', x: 120, y: (60 + y - 124) / 2, c: '#4338ca', t: 'A decisão', o: decisionName, chosen: true,
    html: `<p class="eyebrow">Ponto de partida</p><h3>${esc(decisionName)}</h3><dl><dt>Decisão</dt><dd>${inline(field(crystal, 'Decisão'))}</dd><dt>Em jogo</dt><dd>${inline(field(crystal, 'Em jogo'))}</dd><dt>Sucesso</dt><dd class="okk">${inline(field(crystal, 'Sucesso'))}</dd><dt>Horizonte</dt><dd>${inline(field(crystal, 'Horizonte'))}</dd>
${dropped.length ? `<dt>Caminhos dispensados</dt><dd><ul>${dropped.map(a => `<li><strong>${a.id} · ${esc(a.name)}</strong> — ${inline(a.status.replace(/^dispensada\s*[:—-]?\s*/i, ''))}</li>`).join('')}</ul></dd>` : ''}</dl>`,
  };
  for (const a of alts) map.edges.push(['D', a.id, map.nodes[a.id].chosen ? 'chosen' : '']);
  map.order = ['D', ...ranked.map(f => f.id)];
  map.first = data.chosen[0] && map.nodes[data.chosen[0]] ? data.chosen[0] : 'D';
}

/** Roda no navegador: desenha o mapa e liga os cliques. */
function client() {
  const M = JSON.parse(document.getElementById('map-data').textContent);
  document.querySelectorAll('.cmp-btn').forEach(b => { b.onclick = () => {
    document.querySelectorAll('.cmp-btn').forEach(x => x.classList.toggle('is-active', x === b));
    document.querySelectorAll('.cmp-panel').forEach(pn => { pn.hidden = pn.dataset.c !== b.dataset.c; });
  }; });
  const g = document.getElementById('wfGraph');
  if (!g) return;
  const svg = document.getElementById('wfLines'), panel = document.getElementById('wfPanel'), N = M.nodes;
  g.style.height = M.h + 'px'; svg.setAttribute('viewBox', '0 0 780 ' + M.h); svg.style.height = M.h + 'px';
  M.edges.forEach(([a, b, k]) => {
    const A = N[a], B = N[b], p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const x1 = A.x + 105, x2 = B.x - 110, m = (x1 + x2) / 2;
    p.setAttribute('d', `M${x1} ${A.y} C${m} ${A.y}, ${m} ${B.y}, ${x2} ${B.y}`);
    if (k) p.setAttribute('class', k);
    p.dataset.a = a; p.dataset.b = b; svg.appendChild(p);
  });
  Object.entries(N).forEach(([k, v]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'wf-node' + (v.chosen ? ' is-chosen' : ''); b.dataset.k = k;
    b.style.left = v.x + 'px'; b.style.top = v.y + 'px'; b.style.setProperty('--c', v.c);
    const n = document.createElement('span'); n.className = 'n'; n.textContent = v.n;
    const w = document.createElement('span'), t = document.createElement('span'), o = document.createElement('span');
    t.className = 't'; t.textContent = v.t; o.className = 'o'; o.textContent = v.o;
    w.append(t, document.createElement('br'), o); b.append(n, w);
    b.onclick = () => { stop(); select(k); };
    g.appendChild(b);
  });
  function select(k) {
    document.querySelectorAll('.wf-node').forEach(n => n.classList.toggle('is-selected', n.dataset.k === k));
    svg.querySelectorAll('path[data-a]').forEach(p => p.classList.toggle('is-lit', p.dataset.b === k || (p.dataset.a === 'D' && p.dataset.b === N[k].s)));
    panel.innerHTML = N[k].html; panel.style.setProperty('--c', N[k].c);
  }
  function stage(s) {
    document.querySelectorAll('.wf-btn[data-stage]').forEach(b => b.classList.toggle('is-active', b.dataset.stage === s));
    const on = k => s === 'all' || k === 'D' || N[k].s === s;
    document.querySelectorAll('.wf-node').forEach(n => n.classList.toggle('is-dim', !on(n.dataset.k)));
    svg.querySelectorAll('path[data-a]').forEach(p => p.classList.toggle('is-dim', !on(p.dataset.b)));
    if (s !== 'all') select(s);
  }
  document.querySelectorAll('.wf-btn[data-stage]').forEach(b => { b.onclick = () => { stop(); stage(b.dataset.stage); }; });
  let timer = null;
  const play = document.getElementById('wfPlay');
  function stop() { if (timer) { clearInterval(timer); timer = null; play.textContent = '▶ Reproduzir'; } }
  play.onclick = () => {
    if (timer) { stop(); return; }
    stage('all'); let i = 0; select(M.order[0]); play.textContent = '■ Parar';
    timer = setInterval(() => {
      i++; if (i >= M.order.length) { stop(); return; }
      select(M.order[i]);
      document.querySelector('.wf-node[data-k="' + M.order[i] + '"]').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 3200);
  };
  document.querySelectorAll('[data-goto]').forEach(a => a.addEventListener('click', () => { stop(); stage('all'); select(a.dataset.goto); }));
  select(M.first);
}

// ── Página ──────────────────────────────────────────────────────────────────
const CSS = `
:root{--ink:#0f172a;--muted:#64748b;--line:#e2e8f0;--paper:#fafaf9}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.55 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:#4338ca}p{margin:.5rem 0}h2{font-size:1.5rem;font-weight:600;margin:.25rem 0 1rem;line-height:1.25}
code{font-size:.86em;background:#f1f5f9;border-radius:.3rem;padding:.1rem .3rem}
#nav{position:sticky;top:0;z-index:40;border-bottom:1px solid var(--line);background:rgba(255,255,255,.95);backdrop-filter:blur(6px)}
#nav div{max-width:80rem;margin:0 auto;display:flex;align-items:center;gap:.4rem;overflow-x:auto;padding:.5rem 1rem;font-size:.75rem}
#nav strong{margin-right:.75rem;white-space:nowrap}#nav a{white-space:nowrap;border-radius:.3rem;padding:.25rem .5rem;color:var(--ink);text-decoration:none}#nav a:hover{background:#f1f5f9}
main{max-width:80rem;margin:0 auto;padding:2.5rem 1.5rem;display:grid;gap:2rem}
.report-title{font-family:Georgia,Cambria,"Times New Roman",serif;letter-spacing:-.04em;font-size:clamp(2.2rem,5vw,3.75rem);line-height:1.08;margin:.75rem 0;max-width:60rem;font-weight:400}
.report-underline{text-decoration:underline;text-decoration-thickness:.16em;text-underline-offset:.12em;text-decoration-color:#34d399}
.lead{font-size:1.05rem;color:#475569;max-width:56rem}
.section{border:1px solid var(--line);background:#fff;border-radius:1rem;padding:1.75rem;box-shadow:0 1px 2px rgb(15 23 42/.04);scroll-margin-top:3.5rem}
.warn-border{border-color:#fde68a}.danger-border{border-color:#fecaca}
.eyebrow{font-size:.7rem;font-weight:800;text-transform:uppercase;letter-spacing:.13em;color:var(--muted);margin:0}
.sub{font-size:.95rem;font-weight:700;margin:1.5rem 0 .6rem}.mt{margin-top:.8rem}.unit{font-size:.75rem;color:var(--muted)}.mono{font:.75rem ui-monospace,monospace;color:var(--muted)}
.badges{display:flex;flex-wrap:wrap;gap:.5rem}
.badge{display:inline-flex;align-items:center;border-radius:999px;padding:.2rem .6rem;font-size:.72rem;font-weight:700;white-space:nowrap}
.badge.risk{background:#fee2e2;color:#991b1b}.badge.warn{background:#fef3c7;color:#92400e}.badge.ok{background:#d1fae5;color:#065f46}.badge.info{background:#e0e7ff;color:#3730a3}.badge.unknown{background:#e2e8f0;color:#334155}
.grid{display:grid;gap:.9rem;margin-top:1rem}.g2{grid-template-columns:repeat(auto-fit,minmax(20rem,1fr))}.g3{grid-template-columns:repeat(auto-fit,minmax(15rem,1fr))}.g5{grid-template-columns:repeat(auto-fit,minmax(11rem,1fr))}.g6{grid-template-columns:repeat(auto-fit,minmax(9.5rem,1fr))}.g4{grid-template-columns:repeat(auto-fit,minmax(14rem,1fr))}
.answer{display:block;border:1px solid var(--line);border-top:4px solid #94a3b8;border-radius:.85rem;background:#fff;padding:1rem;text-decoration:none;color:var(--ink)}
.answer:hover{box-shadow:0 4px 0 rgba(15,23,42,.08)}.answer .q{font-weight:700;font-size:.92rem;margin:0}.answer .r{font-size:.72rem;font-weight:800;text-transform:uppercase;letter-spacing:.1em;margin:.35rem 0}
.answer .why{font-size:.84rem;margin:0}.answer .proof{font-size:.74rem;color:var(--muted);margin:.5rem 0 0}
.answer.ok{border-top-color:#10b981}.answer.ok .r{color:#047857}.answer.risk{border-top-color:#ef4444}.answer.risk .r{color:#b91c1c}.answer.warn{border-top-color:#f59e0b}.answer.warn .r{color:#b45309}.answer.unknown .r{color:#475569}
.mede{font-size:.76rem;color:var(--muted);border-top:1px dashed var(--line);padding-top:.6rem;margin-top:1rem}.mede b{color:#475569}
.cmp-bar{border:1px solid var(--line);border-radius:.6rem;margin:1rem 0}.cmp-btn{flex:0 1 auto;text-align:left}.dot{display:inline-block;width:.55rem;height:.55rem;border-radius:99px;margin-right:.4rem;background:#94a3b8}
.dot.ok{background:#10b981}.dot.risk{background:#ef4444}.dot.info{background:#6366f1}
.cmp-head{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem}.cmp-head h3{font-size:1.1rem;margin:0 .4rem 0 0}.side-us{border-top:4px solid #4338ca}.side-them{border-top:4px solid #b45309}
.gap-row{display:grid;grid-template-columns:2rem 4.6rem 1fr;gap:.6rem;align-items:start;border:1px solid var(--line);border-radius:.6rem;padding:.7rem;margin:.4rem 0}.gap-row p{margin:0}.gap-row .what{font-weight:600;font-size:.86rem}.gap-row .meta{font-size:.76rem;color:#475569}
.metric,.card{border:1px solid var(--line);border-radius:.85rem;background:#fff;padding:1rem}.card p{font-size:.85rem}
.big{font-size:1.6rem;font-weight:700;margin:.15rem 0 0}.big.bad{color:#b91c1c}.big.good{color:#047857}
.evidence{border-left:4px solid #818cf8;background:#eef2ff;border-radius:.6rem;padding:.8rem 1rem;font-size:.9rem}
.warning{border-left:4px solid #ef4444;background:#fef2f2;border-radius:.6rem;padding:.8rem 1rem;font-size:.9rem}
.note{border-left:4px solid #f59e0b;background:#fffbeb;border-radius:.6rem;padding:.8rem 1rem;font-size:.85rem;margin-top:1rem}
.deep{background:linear-gradient(135deg,#0f172a,#1e293b);color:#fff;border-radius:.85rem;padding:1rem 1.25rem;margin-top:1rem}.deep .eyebrow,.deep .unit{color:#94a3b8}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%}
th{font-size:.68rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);text-align:left;background:#f8fafc}th,td{padding:.6rem .75rem;border-bottom:1px solid var(--line);vertical-align:top}td{font-size:.82rem;line-height:1.35rem}
.pos{color:#047857;font-weight:700}.neg{color:#b91c1c;font-weight:700}.row-chosen td{background:#ecfdf5}
.bar{height:.7rem;background:#f1f5f9;border-radius:99px;overflow:hidden;margin-top:.35rem}.bar i{display:block;height:100%;border-radius:99px}
.good{color:#047857}.mid{color:#b45309}.bad{color:#b91c1c}.bar i.good,i.good{background:#10b981}.bar i.mid{background:#f59e0b}.bar i.bad{background:#ef4444}
.matrix td{min-width:11rem;background:#fff}.matrix th{white-space:nowrap}.empty{color:#cbd5e1}
.fchip{display:block;border:1px solid var(--line);border-left:4px solid currentColor;border-radius:.4rem;padding:.3rem .5rem;margin:.2rem 0;font-size:.78rem;text-decoration:none;background:#fff}
.fchip b,.fchip{color:inherit}.fchip.good{color:#047857}.fchip.mid{color:#b45309}.fchip.bad{color:#b91c1c}.fchip span{float:right;font-weight:800}.fchip.chosen{box-shadow:0 0 0 2px #34d399}
.heatmap td.heat{text-align:center;font:700 .8rem ui-monospace,monospace;min-width:4.5rem}.heatmap th{white-space:nowrap}.heatmap tbody th,.matrix tbody th{text-transform:none;letter-spacing:0;font-size:.8rem;color:var(--ink);background:#fff}
.list{padding-left:1.1rem;margin:.5rem 0;font-size:.88rem}.list li{margin:.3rem 0}.list.plain{list-style:none;padding-left:0}
.step{border:1px solid var(--line);border-radius:.85rem;padding:1rem}.step .n{font-size:1.4rem;font-weight:800;color:#cbd5e1;margin:0}.step .what{font-weight:600;font-size:.88rem}.step .meta{font-size:.76rem;color:#475569}
.step .okk,.step .gap{font-size:.76rem;border-radius:.35rem;padding:.35rem .5rem}.step .okk{background:#ecfdf5;color:#065f46}.step .gap{background:#fef2f2;color:#991b1b}
details{margin-top:1rem;border:1px solid var(--line);border-radius:.6rem;padding:.6rem .9rem}summary{cursor:pointer;font-size:.82rem;font-weight:700;color:#475569}
pre.code{background:#0f172a;color:#e2e8f0;border-radius:.6rem;padding:.8rem;overflow-x:auto;font-size:.78rem}
.legend{display:flex;flex-wrap:wrap;gap:1rem;font-size:.75rem;color:#475569;margin:.75rem 0}.legend i{display:inline-block;width:.7rem;height:.7rem;border-radius:2px;margin-right:.35rem;vertical-align:middle}.legend i.ring{background:#fff;box-shadow:0 0 0 2px #34d399}
.wf-shell{border:1px solid var(--line);border-radius:.85rem;overflow:hidden;background:var(--paper)}
.wf-bar{display:flex;flex-wrap:wrap;gap:.4rem;padding:.7rem;border-bottom:1px solid var(--line);background:#fff}
.wf-btn{flex:1 1 7rem;min-height:38px;border:1px solid var(--line);border-radius:.4rem;padding:.4rem .6rem;font:600 .75rem inherit;color:var(--muted);background:transparent;cursor:pointer}
.wf-btn:hover,.wf-btn.is-active{color:#fff;background:#0f172a;border-color:#0f172a}
.wf-content{display:grid;grid-template-columns:minmax(0,1fr) 380px}@media(max-width:1100px){.wf-content{grid-template-columns:1fr}}
.wf-scroll{overflow-x:auto}.wf-graph{position:relative;width:780px;margin:0 auto}.wf-graph svg{position:absolute;inset:0;width:780px}
.wf-graph svg path{fill:none;stroke:#cbd5e1;stroke-width:1.6;marker-end:url(#wfA);transition:opacity .2s,stroke .2s}
.wf-graph svg path.chosen{stroke:#047857;stroke-width:2.6;marker-end:url(#wfC)}.wf-graph svg path.is-lit{stroke:#0f172a;stroke-width:2.4}
.wf-node{position:absolute;width:210px;min-height:70px;transform:translate(-50%,-50%);display:grid;grid-template-columns:2.2rem 1fr;gap:.5rem;align-items:center;text-align:left;padding:.55rem .65rem;background:#fff;border:1.5px solid #cbd5e1;border-left:5px solid var(--c);border-radius:.6rem;cursor:pointer;font:inherit;color:inherit;transition:opacity .2s,box-shadow .15s,transform .15s}
.wf-node:hover,.wf-node.is-selected{box-shadow:0 6px 0 rgba(15,23,42,.1);transform:translate(-50%,-50%) translateY(-2px);border-color:var(--c)}
.wf-node.is-chosen{box-shadow:0 0 0 3px #34d399}.wf-node.is-chosen.is-selected{box-shadow:0 0 0 3px #34d399,0 6px 0 rgba(15,23,42,.1)}
.wf-node .n{font:700 .8rem ui-monospace,monospace;color:var(--c)}.wf-node .t{font-size:.8rem;font-weight:700;line-height:1.1rem}.wf-node .o{font:.64rem ui-monospace,monospace;color:var(--muted)}
.is-dim{opacity:.16}
.wf-panel{border-left:1px solid var(--line);background:#fff;padding:1.1rem;font-size:.82rem;max-height:900px;overflow-y:auto}
.wf-panel .eyebrow{color:var(--c)}.wf-panel h3{font-size:1.1rem;font-weight:700;margin:.3rem 0}
.wf-panel dt{font-size:.66rem;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:var(--muted);margin-top:.8rem}.wf-panel dd{margin:.15rem 0 0;line-height:1.3rem}
.wf-panel dd.gap{border-left:4px solid #ef4444;background:#fef2f2;border-radius:.4rem;padding:.5rem .7rem}.wf-panel dd.okk{border-left:4px solid #10b981;background:#ecfdf5;border-radius:.4rem;padding:.5rem .7rem}
.wf-panel ul{margin:0;padding-left:1rem}.wf-panel li{margin:.3rem 0}.wf-panel em{color:var(--muted)}.wf-panel ul.all{font-size:.78rem}
.score{display:flex;align-items:baseline;gap:.7rem;margin:.6rem 0;font:.78rem ui-monospace,monospace;color:var(--muted)}.score strong{font-size:1.5rem}.score em{font-style:normal}
@media print{#nav{display:none}.section{break-inside:avoid;box-shadow:none}body{background:#fff}.wf-panel{max-height:none}}
`;

const top = ranked[0], second = ranked[1];
const chosenF = data.futures.find(f => f.id === data.chosen[0]);
const thesis = positionOnly ? `Onde o projeto está frente ao mercado, e as três apostas para <span class="report-underline">${esc(decisionName)}</span>`
  : verdictKind === 'O UM' && chosenF ? `Entre ${data.alts.filter(a => a.active).length} caminhos, vence <span class="report-underline">${esc(altName(chosenF.alt))}</span>`
  : verdictKind === 'SPLIT' ? `Dois caminhos seguem de pé em <span class="report-underline">${esc(decisionName)}</span>`
  : verdictKind === 'ESCALATED' ? `Uma pergunta separa a análise da decisão em <span class="report-underline">${esc(decisionName)}</span>`
  : `Os caminhos de <span class="report-underline">${esc(decisionName)}</span>`;
const date = preds?.decided ?? field(position, 'Data').slice(0, 10) ?? '';
const measured = field(position, 'Medido em').replace(/\s*·\s*\*\*.*$/, '').replace(/`/g, '');
if (crystal && syn) {
  const gap = top && second ? top.score - second.score : null;
  const cf = data.futures.find(f => f.id === data.chosen[0]);
  const hard = cf ? data.futures.filter(f => f.alt === cf.alt && !f.swan && !/favor/.test(norm(f.clima))) : [];
  const worst = hard.length ? Math.min(...hard.map(f => f.score)) : null;
  const ks = (section(plan ?? '', /^kill switch/i) ?? '').split('\n').filter(l => /^\s*-\s/.test(l)).map(l => l.replace(/^\s*-\s*/, ''));
  answers = [
    { q: 'Um caminho vence?', r: verdictKind === 'O UM' ? 'sim' : verdictKind ? 'em parte' : 'não medido', why: verdictKind === 'O UM' && cf ? `${altName(cf.alt)}, com nota ${cf.score} (${band(cf.score)}).` : verdictKind === 'SPLIT' ? 'Dois finalistas; um experimento barato os separa.' : verdictKind === 'ESCALATED' ? 'Depende de uma resposta do decisor.' : 'A síntese ainda não fechou.', to: 'ranking' },
    { q: 'A folga é confortável?', r: gap === null ? 'não medido' : gap >= 15 ? 'sim' : 'não', why: gap === null ? 'Sem dois futuros no ranking.' : `${gap} ponto${gap === 1 ? '' : 's'} sobre o segundo; o limiar é 15.`, to: 'ranking' },
    { q: 'Aguenta um clima ruim?', r: worst === null ? 'não medido' : worst >= 40 ? 'sim' : worst >= 20 ? 'em parte' : 'não', why: worst === null ? 'O caminho escolhido só foi avaliado em clima favorável.' : `Fora do clima favorável, a pior nota do caminho é ${worst} (${band(worst)}).`, to: 'robustez' },
    { q: 'Sei quando desistir?', r: ks.length ? 'sim' : 'não', why: ks.length ? ks[0] : 'Nenhuma condição de abandono escrita.', to: 'killswitch' },
  ];
}
const metrics = positionOnly ? '' : [
  metric('Caminhos', data.alts.filter(a => a.active).length, `de ${data.alts.length} levantados`),
  metric('Futuros', data.futures.length, `tier ${tier}`),
  metric('Julgamentos', data.futures.reduce((a, f) => a + f.lenses.length, 0), 'futuro × lente'),
  top ? metric('Maior nota', top.score, `${top.id} · ${band(top.score)}`, tone(top.score)) : '',
  top && second ? metric('Distância', top.score - second.score, top.score - second.score < 15 ? 'abaixo do limiar de 15' : 'pontos para o 2º', top.score - second.score < 15 ? 'bad' : '') : '',
  preds?.review_at ? metric('Revisão', preds.review_at, 're-bench das previsões') : '',
].join('');

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(decisionName)} — caminhos e consequências</title><style>${CSS}</style></head><body>
<div id="nav"><div><strong>${esc(decisionName)}</strong>${nav.map(([id, label]) => `<a href="#${id}">${esc(label)}</a>`).join('')}</div></div>
<main>
<header><div class="badges">${verdictKind ? `<span class="badge ${verdictKind === 'O UM' ? 'ok' : 'warn'}">${verdictKind}</span>` : ''}${date ? `<span class="badge info">${esc(date)}</span>` : ''}${positionOnly ? '' : `<span class="badge info">tier ${tier}</span>`}${measured ? `<span class="badge unknown">medido em ${esc(measured)}</span>` : ''}<span class="badge ${gatePass ? 'ok' : 'risk'}">${gatePass ? 'Gate PASS' : 'RASCUNHO · gate FAIL'}</span></div>
<p class="eyebrow" style="margin-top:2rem">Deep Strategic Planning · caminhos → futuros → consequências</p>
<h1 class="report-title">${thesis}</h1>
<p class="lead">${inline(positionOnly ? field(position, 'Decisão que alimenta').replace(/\s*·.*$/, '') : (section(crystal, /^resumo/i) ?? ''))}</p>
${answerCards(answers)}<div class="grid g6">${metrics}</div></header>
${sections.join('\n')}
</main>
<script type="application/json" id="map-data">${JSON.stringify(map).replace(/</g, '\\u003c')}</script>
<script>(${client.toString()})();</script>
</body></html>
`;

const target = out ?? join(dir, 'report.html');
writeFileSync(target, html);
console.log(`${gatePass ? 'OK' : 'RASCUNHO'}  ${resolve(target)}  (${nav.length} seções, ${Object.keys(map.nodes).length} nós no mapa)`);
