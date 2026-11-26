#!/usr/bin/env node
/**
 * Gera o relatório visual (report.html) de uma run do deep-strategic-planning.
 * O report.html é a fonte única da análise: carrega todos os artefatos embutidos, com hash e versão.
 * Com o gate em PASS, os artefatos de trabalho saem da raiz da run e ficam em rascunho/.
 *
 * Uso: node build-report.mjs <pasta-da-run> [--draft] [--keep] [--out arquivo.html]
 *      node build-report.mjs --extract <report.html> [--to pasta]
 *   --draft    gera mesmo que o gate (validate-run.mjs) falhe, marcando o relatório como rascunho
 *   --keep     deixa os artefatos onde estão, sem mover para rascunho/
 *   --extract  devolve os artefatos embutidos em um report.html (padrão: rascunho/ ao lado dele)
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2);
let dir, draft = false, out, keep = false, extract, to;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--draft') draft = true;
  else if (argv[i] === '--out') out = argv[++i];
  else if (argv[i] === '--keep') keep = true;
  else if (argv[i] === '--extract') extract = argv[++i];
  else if (argv[i] === '--to') to = argv[++i];
  else dir = argv[i];
}
if (extract) {
  const m = existsSync(extract) && readFileSync(extract, 'utf8').match(/<script type="application\/json" id="ssot-data">([\s\S]*?)<\/script>/);
  if (!m) { console.error('este arquivo não tem os artefatos embutidos (id="ssot-data")'); process.exit(2); }
  const S = JSON.parse(m[1]), dest = to ?? join(dirname(resolve(extract)), 'rascunho');
  mkdirSync(dest, { recursive: true });
  for (const [n, a] of Object.entries(S.artifacts)) writeFileSync(join(dest, n), a.content);
  console.log(`OK  ${Object.keys(S.artifacts).length} artefatos da versão ${S.rev} extraídos em ${resolve(dest)}`);
  process.exit(0);
}
if (!dir || !existsSync(dir)) { console.error('uso: build-report.mjs <pasta-da-run> [--draft] [--keep] [--out arquivo.html] | --extract <report.html> [--to pasta]'); process.exit(2); }

const read = f => { const hit = [join(dir, f), join(dir, 'rascunho', f)].find(existsSync); return hit ? readFileSync(hit, 'utf8') : null; };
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
const short = (t, n) => { t = String(t ?? '').replace(/[*`]/g, '').trim(); if (t.length <= n) return t; const c = t.slice(0, n - 1); return c.slice(0, Math.max(c.lastIndexOf(' '), n * 0.6 | 0)).replace(/[\s,;:.(–—-]+$/, '') + '…'; };
const signed = n => (n > 0 ? `+${n}` : String(n).replace('-', '−'));
const inline = s => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:]|$)/g, '$1<em>$2</em>')
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
  .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');

/** Títulos de nível 2 já apresentados, por artefato: o que sobra entra no relatório no fim (ver "Nada fica de fora"). */
const USED = new Map();
function section(md, re) {
  if (!md) return null;
  const lines = md.split('\n');
  const start = lines.findIndex(l => /^#{1,6}\s/.test(l) && re.test(l.replace(/^#+\s*/, '').trim()));
  if (start < 0) return null;
  const used = USED.get(md) ?? USED.set(md, new Set()).get(md);
  for (let i = start; i >= 0; i--) if (/^##\s/.test(lines[i])) { used.add(i); break; }
  const level = lines[start].match(/^#+/)[0].length;
  const body = [];
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s/);
    if (m && m[1].length <= level) break;
    body.push(lines[i]);
  }
  return body.join('\n').trim();
}
/** Texto entre o título do artefato e a primeira seção, sem as linhas de ficha (**Campo:** valor). */
const preamble = md => { const out = []; for (const l of (md ?? '').split('\n').slice(1)) { if (/^##\s/.test(l)) break; if (!/^\*\*[^*]+:\*\*/.test(l.trim())) out.push(l); } return out.join('\n').trim(); };
function leftovers(md) {
  const lines = (md ?? '').split('\n'), used = USED.get(md) ?? new Set(), res = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^##\s/.test(lines[i]) || used.has(i)) continue;
    const body = [];
    for (let j = i + 1; j < lines.length && !/^##\s/.test(lines[j]); j++) body.push(lines[j]);
    if (body.join('').trim()) res.push({ title: lines[i].replace(/^##\s*/, '').trim(), body: body.join('\n').trim() });
  }
  return res;
}
/** Mesma lente com nome mais curto ou mais longo: "Goodhart" e "Goodhart's Law", "Lindy" e "Lindy Effect". */
const sameLens = (a, b) => { const k = t => norm(t).replace(/[^a-z0-9]/g, ''); return k(a).startsWith(k(b)) || k(b).startsWith(k(a)); };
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
const data = { alts: [], futures: [], lensNames: [], chosen: [], clusters: [] };
const CLUSTER = { '03-quick.md': 'Lentes', '03a-fundamentals.md': 'Fundamentos', '03b-consequences.md': 'Consequências', '03c-durability.md': 'Durabilidade' };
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
    const cl = { label: CLUSTER[lf], file: lf, pre: preamble(md), resumo: section(md, /^resumo/i) ?? '', lenses: head ? cellsOf(head).slice(1, -1) : [] };
    data.clusters.push(cl);
    for (const f of data.futures) {
      const sec = section(md, new RegExp(`^${f.id}\\b`));
      if (!sec) continue;
      let cur = null;
      for (const line of sec.split('\n')) {
        const lens = line.match(/^\*\*([^*:]+)\*\*\s*$/);
        if (lens) { cur = { lens: lens[1].trim(), cluster: cl.label, insight: '', adj: null, reason: '', anti: '' }; f.lenses.push(cur); continue; }
        const fecho = line.match(/^\*\*Fecho[^*]*:\*\*\s*(.*)$/);
        if (fecho) { (f.fechos ??= {})[cl.label] = fecho[1]; continue; }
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
  ? `<section id="${id}" class="${extra}" data-kind="${esc(eyebrow)}"><h2>{{N}}${heading}</h2>${body}</section>` : '';
const metric = (label, value, unit, cls = '') => `<div class="metric"><p class="eyebrow">${esc(label)}</p><p class="big ${cls}">${esc(value)}</p><p class="unit">${esc(unit)}</p></div>`;
const nav = [], sections = [];
const add = (id, label, html) => { if (html) { nav.push([id, label]); sections.push(html.replace('{{N}}', nav.length + '. ')); } };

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
    const stageBtns = activeAlts.map(a => `<button class="stage-button" data-stage="${a.id}" type="button" title="${esc(a.name)}">${a.id} · ${esc(short(a.name, 24))}</button>`).join('');
    add('caminhos', 'Caminhos', sec('caminhos', 'Mapa de caminhos', `Da decisão ao desfecho: ${activeAlts.length} caminhos e ${data.futures.length} futuros`,
      `<p class="meta">Clique em um caminho ou em um futuro para ver o que acontece, o que precisa ser verdade e as consequências que as lentes apontaram. Os botões isolam um caminho; Reproduzir percorre os futuros da maior nota para a menor.</p>
<div class="legend"><span><i class="swatch" style="background:var(--human)"></i>Decisão e caminhos</span><span><i class="swatch" style="background:var(--machine)"></i>Futuro de nota 60 ou mais</span><span><i class="swatch" style="background:var(--cond)"></i>Nota 40 a 59</span><span><i class="swatch" style="background:var(--reject)"></i>Nota abaixo de 40</span><span><i class="swatch" style="background:var(--ink)"></i>Black Swan</span></div>
<div class="dag-shell"><div class="stage-bar"><button id="wfPlay" class="stage-play" type="button"><span id="wfPlayLabel">▶ Reproduzir</span><span class="stage-play__progress"></span></button><button class="stage-button is-active" data-stage="all" type="button">Visão completa</button>${stageBtns}</div>
<div class="dag-content"><div class="graph-scroll"><div class="graph" id="wfGraph"><svg class="flow-lines" id="wfLines" aria-hidden="true"><defs>
<marker id="arrow" markerWidth="5" markerHeight="5" viewBox="0 0 8 8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="rgba(23,24,20,.45)"/></marker>
<marker id="arrowChosen" markerWidth="5" markerHeight="5" viewBox="0 0 8 8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#0b6b55"/></marker></defs></svg></div></div>
<aside class="inspector" id="wfPanel" aria-live="polite"></aside></div></div>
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
    const heat = v => (v === null || v === undefined ? '' : `background:${v > 0 ? `rgba(18,165,130,${Math.min(0.85, 0.12 + v / 18)})` : v < 0 ? `rgba(192,24,72,${Math.min(0.85, 0.12 - v / 18)})` : '#efe9da'}`);
    const body = ranked.filter(f => f.lenses.length).map(f => `<tr><th><a href="#caminhos" data-goto="${f.id}">${f.id}</a> ${esc(f.name)}</th>${names.map(n => { const l = f.lenses.find(x => sameLens(x.lens, n)); return `<td class="heat" data-jf="${f.id}" data-jl="${norm(n).replace(/[^a-z0-9]+/g, '-')}" style="${heat(l?.adj)}" title="${esc(l?.reason ?? '')}">${l && l.adj !== null ? signed(l.adj) : '·'}</td>`; }).join('')}<td class="${(f.sigma ?? 0) >= 0 ? 'pos' : 'neg'}"><strong>${f.sigma === null ? '—' : signed(f.sigma)}</strong></td></tr>`).join('');
    const worst = withLenses.flatMap(f => f.lenses.map(l => ({ ...l, f }))).filter(l => l.adj !== null).sort((a, b) => a.adj - b.adj).slice(0, 4);
    const best = withLenses.flatMap(f => f.lenses.map(l => ({ ...l, f }))).filter(l => l.adj !== null).sort((a, b) => b.adj - a.adj).slice(0, 4);
    const item = l => `<li><span class="badge ${l.adj >= 0 ? 'ok' : 'risk'}">${signed(l.adj)}</span> <strong>${l.f.id} · ${esc(l.lens)}</strong> — ${inline(l.insight)}</li>`;
    // Julgamentos completos: por futuro e por lente
    const slug = t => norm(t).replace(/[^a-z0-9]+/g, '-');
    const catalog = (() => { try { return readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'references', 'lens-catalog.md'), 'utf8'); } catch { return ''; } })();
    const ask = name => { const m = [...catalog.matchAll(/^###\s*\d+\.\s*(.+)\n(?:.*\n){0,3}?\*\*Pergunta Core:\*\*\s*"?([^"\n]+)"?/gm)].find(x => norm(x[1]).slice(0, 5) === norm(name).slice(0, 5)); return m ? m[2] : ''; };
    const chip = v => `<span class="adj ${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${v === null ? '·' : signed(v)}</span>`;
    const jcard = (l, head, sub, id) => `<article class="judg ${l.adj > 0 ? 'up' : l.adj < 0 ? 'down' : ''}"${id ? ` id="${id}"` : ''}><header>${chip(l.adj)}<div><p class="judg__lens">${head}</p>${sub ? `<p class="judg__ask">${sub}</p>` : ''}</div></header>
<p class="judg__insight">${inline(l.insight)}</p>${l.reason ? `<p class="judg__why"><b>Por que este ajuste</b>${inline(l.reason)}</p>` : ''}${l.anti ? `<p class="judg__anti"><b>Anti-padrão detectado</b>${inline(l.anti)}</p>` : ''}</article>`;
    const clustersOf = f => [...new Set(f.lenses.map(l => l.cluster))];
    const order = ranked.filter(f => f.lenses.length), firstF = (order.find(f => data.chosen.includes(f.id)) ?? order[0]).id;
    const fPanels = order.map(f => `<div class="tab-panel" data-g="jf" data-c="${f.id}"${f.id === firstF ? '' : ' hidden'}>
<div class="jhead"><span class="jhead__id node--${f.swan ? 'swan' : { good: 'machine', mid: 'cond', bad: 'reject' }[tone(f.score)]}">${f.id}</span><div><h3>${esc(f.name)}</h3><p class="meta">Caminho ${f.alt}: ${esc(altName(f.alt))} · clima ${esc(f.clima)}${f.swan ? '' : ' · execução ' + esc(f.exec)}</p></div>
<div class="jscore"><span>base ${f.base}</span><span>Σ ${f.sigma === null ? '—' : signed(f.sigma)}</span><strong class="${tone(f.score)}">${f.score}</strong><em>${band(f.score)}</em></div></div>
<p>${inline(f.narrative)}</p>
${clustersOf(f).map(c => { const ls = f.lenses.filter(l => l.cluster === c), tot = ls.reduce((x, l) => x + (l.adj ?? 0), 0); return `<h4 class="sub">${esc(c)} ${chip(tot)}</h4>${f.fechos?.[c] ? `<p class="meta"><strong>Fecho do juiz:</strong> ${inline(f.fechos[c])}</p>` : ''}<div class="grid gj">${ls.map(l => jcard(l, esc(l.lens), esc(ask(l.lens)), `j-${f.id}-${slug(names.find(n => sameLens(n, l.lens)) ?? l.lens)}`)).join('')}</div>`; }).join('')}</div>`).join('');
    const lPanels = names.map((n, i) => { const js = order.map(f => ({ f, l: f.lenses.find(x => sameLens(x.lens, n)) })).filter(x => x.l && x.l.adj !== null).sort((p, q) => q.l.adj - p.l.adj), vs = js.map(x => x.l.adj), sum = vs.reduce((p, q) => p + q, 0);
      return `<div class="tab-panel" data-g="jl" data-c="${slug(n)}"${i ? ' hidden' : ''}><div class="jhead"><div><h3>${esc(n)}</h3><p class="meta">${esc(js[0]?.l.cluster ?? '')}${ask(n) ? ` · pergunta da lente: “${esc(ask(n))}”` : ''}</p></div>
<div class="jscore"><span>${vs.filter(v => v > 0).length} a favor</span><span>${vs.filter(v => v < 0).length} contra</span><span>de ${signed(Math.min(...vs))} a ${signed(Math.max(...vs))}</span><strong>${signed(sum)}</strong><em>soma nos ${vs.length} futuros</em></div></div>
<div class="grid gj">${js.map(({ f, l }) => jcard(l, `${f.id} · ${esc(f.name)}`, `nota final ${f.score} · caminho ${f.alt}`)).join('')}</div></div>`; }).join('');
    const mean = n => { const vs = order.map(f => f.lenses.find(x => sameLens(x.lens, n))?.adj).filter(v => v !== null && v !== undefined); return vs.length ? vs.reduce((p, q) => p + q, 0) : 0; };
    const judges = data.clusters.filter(c => c.pre || c.resumo).map(c => `<div class="card judge"><p class="eyebrow">Juiz de ${esc(c.label)}${c.lenses.length ? ' · ' + c.lenses.map(esc).join(', ') : ''}</p>${md2html(c.pre)}${md2html(c.resumo)}</div>`).join('');
    add('consequencias', 'Julgamentos', sec('consequencias', 'Consequências por lente', `${args} julgamentos: cada futuro visto por ${names.length} lente${names.length === 1 ? '' : 's'}`,
      `<p class="meta">Cada julgamento tem três partes: o que a lente enxergou naquele futuro, quanto isso moveu a nota e por quê, e o anti-padrão que ela detectou, quando houve. O mapa de calor dá a visão geral; abaixo dele estão os ${args} julgamentos por extenso, por futuro e por lente.</p>
<div class="scroll"><table class="heatmap"><thead><tr><th>Futuro</th>${names.map(n => `<th>${esc(n)}</th>`).join('')}<th>Σ</th></tr></thead><tbody>${body.replace(/<td class="heat"/g, '<td class="heat" role="button" tabindex="0"')}</tbody></table></div>
<p class="unit mt">Verde reforça a confiança no caminho, vermelho enfraquece. Clique em uma célula para abrir o julgamento completo.</p>${mede('quanto cada lente moveu a nota de cada futuro, de −15 a +15', 'o peso relativo das lentes; "·" é lente não aplicada, e não zero')}
<div class="grid g2"><div class="card"><p class="eyebrow">As consequências mais graves</p><ul class="list plain">${worst.map(item).join('')}</ul></div><div class="card"><p class="eyebrow">Os argumentos mais fortes a favor</p><ul class="list plain">${best.map(item).join('')}</ul></div></div>
${judges ? `<h3>O que cada juiz concluiu</h3><div class="grid g1">${judges}</div>` : ''}
<h3 id="julgamentos">Os ${args} julgamentos, por extenso</h3>
<div class="cmp-bar"><button class="tab-btn is-active" type="button" data-g="jview" data-c="futuro">Por futuro: as ${names.length} lentes de cada um</button><button class="tab-btn" type="button" data-g="jview" data-c="lente">Por lente: os ${order.length} futuros de cada uma</button></div>
<div class="tab-panel" data-g="jview" data-c="futuro"><div class="cmp-bar">${order.map(f => `<button class="tab-btn${f.id === firstF ? ' is-active' : ''}" type="button" data-g="jf" data-c="${f.id}" title="${esc(f.name)}">${f.id} · ${f.score}</button>`).join('')}</div>${fPanels}</div>
<div class="tab-panel" data-g="jview" data-c="lente" hidden><div class="cmp-bar">${names.map((n, i) => `<button class="tab-btn${i ? '' : ' is-active'}" type="button" data-g="jl" data-c="${slug(n)}">${esc(n)} ${signed(mean(n))}</button>`).join('')}</div>${lPanels}</div>`));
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
<div class="cmp-bar">${caps.map((c, i) => `<button class="cmp-btn${i ? '' : ' is-active'}" type="button" data-c="${esc(c[0])}"><span class="dot ${POS[norm(c[4])] ?? 'unknown'}"></span>${esc(c[0])} · ${esc(c[1])}</button>`).join('')}</div>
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

// ── Mapa: posições e painéis ────────────────────────────────────────────────
const map = { nodes: {}, edges: [], order: [], h: 300 };
if (data.futures.length) {
  const COLOR = { good: '#12a582', mid: '#d97757', bad: '#c01848' }, KIND = { good: 'machine', mid: 'cond', bad: 'reject' };
  const alts = data.alts.filter(a => data.futures.some(f => f.alt === a.id));
  let y = 60;
  for (const a of alts) {
    const fs = ranked.filter(f => f.alt === a.id), ys = [];
    for (const f of fs) {
      ys.push(y);
      const pos = f.lenses.filter(l => l.adj > 0).sort((p, q) => q.adj - p.adj), neg = f.lenses.filter(l => l.adj < 0).sort((p, q) => p.adj - q.adj);
      const li = l => `<li><b>${signed(l.adj)}</b> <strong>${esc(l.lens)}</strong> — ${inline(l.insight)}${l.anti ? ` <em>Anti-padrão: ${inline(l.anti)}</em>` : ''}</li>`;
      map.nodes[f.id] = {
        n: f.id, s: a.id, x: 590, w: 250, y, c: f.swan ? '#3d3a32' : COLOR[tone(f.score)], kind: f.swan ? 'swan' : KIND[tone(f.score)], own: `${a.id} · ${f.swan ? 'black swan' : `${f.clima} · ${f.exec}`}`, t: f.name, full: f.name, o: `nota ${f.score} · ${band(f.score)}`, chosen: data.chosen.includes(f.id),
        html: `<p class="inspector__label">Futuro selecionado</p><span class="inspector__id">${f.id}</span><h3>${esc(f.name)}</h3><p class="inspector__owner">Caminho ${a.id}: ${esc(a.name)} · clima ${esc(f.clima)}${f.swan ? '' : ' · execução ' + esc(f.exec)}</p>
<div class="score"><span>Base ${f.base}</span><span>${f.sigma === null ? '' : 'Σ ' + signed(f.sigma)}</span><strong class="${tone(f.score)}">${f.score}</strong><em>${band(f.score)}</em></div><dl>
<dt>O que acontece</dt><dd>${inline(f.narrative)}</dd><dt>Precisa ser verdade</dt><dd>${inline(f.premises)}</dd><dt>Sinais precoces</dt><dd>${inline(f.triggers)}</dd>
${neg.length ? `<dt>Consequências contra</dt><dd class="gap"><ul>${neg.slice(0, 3).map(li).join('')}</ul></dd>` : ''}${pos.length ? `<dt>O que sustenta</dt><dd class="okk"><ul>${pos.slice(0, 3).map(li).join('')}</ul></dd>` : ''}</dl>
${f.lenses.length > 3 ? `<p><a href="#julgamentos" data-jf="${f.id}" style="color:#f0b429">Ler os ${f.lenses.length} julgamentos deste futuro por extenso ↓</a></p><details><summary>Todas as ${f.lenses.length} lentes, em resumo</summary><ul class="all">${f.lenses.map(l => `<li><b>${l.adj === null ? '·' : signed(l.adj)}</b> <strong>${esc(l.lens)}</strong> — ${inline(l.insight)} <em>${inline(l.reason)}</em></li>`).join('')}</ul></details>` : ''}<p class="inspector__hint">Clique em outro nó, ou passe o mouse no mapa e use as setas ↑ ↓ do teclado.</p>`,
      };
      map.edges.push([a.id, f.id, data.chosen.includes(f.id) ? 'chosen' : '']);
      y += 100;
    }
    const scores = fs.map(f => f.score), byClima = {};
    for (const f of fs.filter(f => !f.swan)) (byClima[f.clima] ??= []).push(f.score);
    map.nodes[a.id] = {
      n: a.id, s: a.id, x: 315, w: 230, y: ys.reduce((p, q) => p + q, 0) / ys.length, c: '#f0b429', kind: 'human', own: `caminho · ${a.origin}`, t: a.name, full: a.name, o: `${fs.length} futuro${fs.length === 1 ? '' : 's'} · notas ${Math.min(...fs.map(f => f.score))} a ${Math.max(...fs.map(f => f.score))}`, chosen: fs.some(f => data.chosen.includes(f.id)),
      html: `<p class="inspector__label">Caminho selecionado</p><span class="inspector__id">${a.id}</span><h3>${esc(a.name)}</h3><p class="inspector__owner">Origem: ${esc(a.origin)}</p><div class="score"><span>pior ${Math.min(...scores)}</span><span>melhor ${Math.max(...scores)}</span></div><dl>
<dt>Onde este caminho pode dar</dt><dd><ul>${fs.map(f => `<li><b>${f.score}</b> <strong>${f.id} · ${esc(f.name)}</strong> — ${esc(f.swan ? 'black swan' : `${f.clima}, execução ${f.exec}`)}</li>`).join('')}</ul></dd>
<dt>Por clima</dt><dd>${Object.entries(byClima).map(([c, v]) => `${esc(c)}: ${Math.min(...v)}${v.length > 1 ? '–' + Math.max(...v) : ''}`).join(' · ') || '—'}</dd>
<dt>Leitura</dt><dd class="${Object.keys(byClima).length >= 2 ? 'okk' : 'gap'}">${Object.keys(byClima).length >= 2 ? `Avaliado em ${Object.keys(byClima).length} climas: dá para medir robustez.` : 'Avaliado em um clima só: o resultado é aposta em previsão.'}</dd></dl><p class="inspector__hint">Clique em outro nó, ou passe o mouse no mapa e use as setas ↑ ↓ do teclado.</p>`,
    };
    y += 26;
  }
  const dropped = data.alts.filter(a => !a.active);
  map.h = y + 20;
  map.nodes.D = {
    n: '◆', s: 'all', x: 85, w: 150, y: (60 + y - 126) / 2, c: '#f0b429', kind: 'human', own: 'início', t: 'A decisão', full: decisionName, o: 'ponto de partida', chosen: false,
    html: `<p class="inspector__label">Ponto de partida</p><span class="inspector__id">◆</span><h3>${esc(decisionName)}</h3><dl><dt>Decisão</dt><dd>${inline(field(crystal, 'Decisão'))}</dd><dt>Em jogo</dt><dd>${inline(field(crystal, 'Em jogo'))}</dd><dt>Sucesso</dt><dd class="okk">${inline(field(crystal, 'Sucesso'))}</dd><dt>Horizonte</dt><dd>${inline(field(crystal, 'Horizonte'))}</dd>
${dropped.length ? `<dt>Caminhos dispensados</dt><dd><ul>${dropped.map(a => `<li><strong>${a.id} · ${esc(a.name)}</strong> — ${inline(a.status.replace(/^dispensada\s*[:—-]?\s*/i, ''))}</li>`).join('')}</ul></dd>` : ''}</dl><p class="inspector__hint">Clique em outro nó, ou passe o mouse no mapa e use as setas ↑ ↓ do teclado.</p>`,
  };
  for (const a of alts) map.edges.push(['D', a.id, map.nodes[a.id].chosen ? 'chosen' : '']);
  map.order = ['D', ...ranked.map(f => f.id)];
  map.first = data.chosen[0] && map.nodes[data.chosen[0]] ? data.chosen[0] : 'D';
}

/** Roda no navegador: desenha o mapa, liga os cliques, o comparador e a exportação. */
function client() {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // navegação: marca a seção visível
  const links = $$('.subnav a');
  const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-20% 0px -70% 0px' });
  $$('main section').forEach(s => spy.observe(s));
  // comparador
  $$('.cmp-btn').forEach(b => { b.onclick = () => {
    $$('.cmp-btn').forEach(x => x.classList.toggle('is-active', x === b));
    $$('.cmp-panel').forEach(pn => { pn.hidden = pn.dataset.c !== b.dataset.c; });
  }; });
  // abas (julgamentos por futuro e por lente)
  const tab = (g, c) => { $$('.tab-btn[data-g="' + g + '"]').forEach(x => x.classList.toggle('is-active', x.dataset.c === c)); $$('.tab-panel[data-g="' + g + '"]').forEach(pn => { pn.hidden = pn.dataset.c !== c; }); };
  $$('.tab-btn').forEach(b => { b.onclick = () => tab(b.dataset.g, b.dataset.c); });
  const openJ = (f, l) => { tab('jview', 'futuro'); tab('jf', f); const t = (l && document.getElementById('j-' + f + '-' + l)) || document.getElementById('julgamentos'); t.scrollIntoView({ block: l ? 'center' : 'start', behavior: 'smooth' }); if (l) { t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); } };
  $$('td.heat[data-jf]').forEach(td => { td.onclick = () => openJ(td.dataset.jf, td.dataset.jl); td.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openJ(td.dataset.jf, td.dataset.jl); } }; });
  document.addEventListener('click', e => { const a = e.target.closest('a[data-jf]'); if (a) { e.preventDefault(); openJ(a.dataset.jf); } });
  // fonte única: baixar os artefatos embutidos
  const S = JSON.parse($('#ssot-data').textContent);
  const save = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  $$('[data-dl]').forEach(b => { b.onclick = () => {
    const k = b.dataset.dl;
    if (k === '*') save(S.slug + '-v' + S.rev + '.md', '# ' + S.title + '\n\nFonte única v' + S.rev + ' · gerada em ' + S.generated + '\n\n' + Object.entries(S.artifacts).map(([n, a]) => '\n\n---\n\n<!-- ' + n + ' · sha256 ' + a.sha256 + ' -->\n\n' + (n.endsWith('.json') ? '```json\n' + a.content + '\n```' : a.content)).join(''));
    else save(k, S.artifacts[k].content);
  }; });
  // mapa de caminhos
  const M = JSON.parse($('#map-data').textContent), g = $('#wfGraph');
  if (!g) return;
  const svg = $('#wfLines'), panel = $('#wfPanel'), N = M.nodes;
  g.style.height = M.h + 'px'; svg.setAttribute('viewBox', '0 0 720 ' + M.h);
  M.edges.forEach(([a, b, k]) => {
    const A = N[a], B = N[b], p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const x1 = A.x + A.w / 2, x2 = B.x - B.w / 2 - 3, m = (x1 + x2) / 2;
    p.setAttribute('d', `M${x1} ${A.y} C${m} ${A.y}, ${m} ${B.y}, ${x2} ${B.y}`);
    if (k) p.setAttribute('class', k);
    p.dataset.a = a; p.dataset.b = b; svg.appendChild(p);
  });
  const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  Object.entries(N).forEach(([k, v]) => {
    const b = el('button', 'node node--' + v.kind + (v.chosen ? ' is-chosen' : ''));
    b.type = 'button'; b.dataset.k = k; b.title = v.full;
    b.style.setProperty('--x', v.x + 'px'); b.style.setProperty('--y', v.y + 'px'); b.style.setProperty('--w', v.w + 'px');
    const w = el('span', '');
    w.append(el('span', 'node__owner', v.own), el('span', 'node__title', v.t), el('span', 'node__mode', v.o));
    b.append(el('span', 'node__id', v.n), w);
    b.onclick = () => { stop(); select(k); };
    g.appendChild(b);
  });
  let cur = M.first;
  function select(k) {
    cur = k;
    $$('.node').forEach(n => n.classList.toggle('is-selected', n.dataset.k === k));
    $$('path[data-a]', svg).forEach(p => p.classList.toggle('is-lit', p.dataset.b === k || (p.dataset.a === 'D' && p.dataset.b === N[k].s)));
    panel.innerHTML = N[k].html; panel.style.setProperty('--inspector-color', N[k].c);
    panel.classList.toggle('on-light', N[k].kind === 'human');
  }
  function stage(s) {
    $$('.stage-button').forEach(b => b.classList.toggle('is-active', b.dataset.stage === s));
    const on = k => s === 'all' || k === 'D' || N[k].s === s;
    $$('.node').forEach(n => n.classList.toggle('is-dimmed', !on(n.dataset.k)));
    $$('path[data-a]', svg).forEach(p => p.classList.toggle('is-dimmed', !on(p.dataset.b)));
    if (s !== 'all') select(s);
  }
  $$('.stage-button').forEach(b => { b.onclick = () => { stop(); stage(b.dataset.stage); }; });
  let timer = null;
  const play = $('#wfPlay'), label = $('#wfPlayLabel');
  function stop() { if (timer) { clearInterval(timer); timer = null; label.textContent = '▶ Reproduzir'; play.classList.remove('is-counting'); } }
  function step(i) { select(M.order[i]); play.classList.remove('is-counting'); void play.offsetWidth; play.classList.add('is-counting'); $('.node[data-k="' + M.order[i] + '"]').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  play.onclick = () => {
    if (timer) { stop(); return; }
    stage('all'); let i = 0; step(0); label.textContent = '■ Parar';
    timer = setInterval(() => { i++; if (i >= M.order.length) { stop(); return; } step(i); }, 4500);
  };
  document.addEventListener('keydown', e => {
    if (!/^Arrow(Up|Down)$/.test(e.key) || !g.matches(':hover') && !panel.matches(':hover')) return;
    e.preventDefault(); stop();
    const i = M.order.indexOf(cur); select(M.order[Math.max(0, Math.min(M.order.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]);
  });
  $$('[data-goto]').forEach(a => a.addEventListener('click', () => { stop(); stage('all'); select(a.dataset.goto); }));
  select(M.first);
}

// ── Página ──────────────────────────────────────────────────────────────────
const CSS = `
:root{--ink:#171814;--ink-soft:#3d3a32;--ink-muted:#6b675c;--paper:#f3eee2;--panel:#fff;--cream:#efe9da;--hairline:#ddd4c0;
--human:#f0b429;--human-deep:#8a6d33;--human-soft:#f6efdc;--machine:#12a582;--machine-deep:#0b6b55;--machine-soft:#e8f8f3;
--cond:#d97757;--cond-deep:#8f3f28;--cond-soft:#fff4e8;--reject:#c01848;--reject-soft:#fdecec;
--font:"Manrope","Inter",system-ui,-apple-system,"Segoe UI",sans-serif;--display:Georgia,"Times New Roman",serif;--mono:ui-monospace,"SF Mono",Menlo,monospace;--max:1180px;--ease:cubic-bezier(.16,1,.3,1)}
*{box-sizing:border-box;min-width:0}html{scroll-behavior:smooth}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{margin:0;color:var(--ink);background:var(--paper);font-family:var(--font);font-size:15px;line-height:1.55;-webkit-font-smoothing:antialiased;overflow-wrap:break-word}
:focus-visible{outline:2px solid var(--human);outline-offset:3px}a{color:var(--human-deep);font-weight:600}p{margin:.5rem 0}
code{font-family:var(--mono);font-size:.84em;background:var(--cream);padding:.1em .35em;border:1px solid var(--hairline);border-radius:4px}
.chrome{background:var(--ink);color:#fff;padding:1.15rem 1.25rem 1rem}.chrome-inner{max-width:var(--max);margin:0 auto}
.chrome .eyebrow{display:flex;align-items:center;gap:.45rem;margin:0 0 .4rem;color:var(--human);font-size:.7rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.chrome .dot{width:8px;height:8px;border-radius:50%;background:var(--human);box-shadow:0 0 0 .28rem rgba(240,180,41,.16)}
.chrome h1{margin:0;font-family:var(--display);font-size:clamp(1.7rem,4vw,2.4rem);font-weight:500;letter-spacing:-.03em;line-height:1.15;max-width:30ch}
.chrome h1 em{font-style:normal;color:var(--human)}
.chrome p{margin:.5rem 0 0;max-width:82ch;color:rgba(255,255,255,.72);font-size:.88rem}
.chrome code{background:rgba(255,255,255,.1);color:rgba(255,255,255,.9);border-color:rgba(255,255,255,.14)}
.chrome .stamp{font-size:.74rem;color:rgba(255,255,255,.5)}.chrome .stamp b{color:rgba(255,255,255,.85);font-weight:700}
.subnav{position:sticky;top:0;z-index:30;background:var(--ink);border-top:1px solid rgba(255,255,255,.1);border-bottom:1px solid rgba(255,255,255,.14);padding:.45rem 1.25rem}
.subnav-inner{max-width:var(--max);margin:0 auto;display:flex;flex-wrap:wrap;gap:.35rem}
.subnav a{color:rgba(255,255,255,.75);text-decoration:none;font-size:.75rem;font-weight:500;padding:.35rem .7rem;border:1px solid transparent;border-radius:999px;white-space:nowrap}
.subnav a:hover{color:#fff;border-color:rgba(255,255,255,.2)}.subnav a.is-active{color:var(--human);background:rgba(240,180,41,.12);border-color:rgba(194,160,90,.4);font-weight:700}
main{max-width:var(--max);margin:0 auto;padding:1.35rem 1.25rem 2.4rem}
section{background:var(--panel);border:1px solid var(--hairline);border-radius:12px;padding:1.1rem 1.2rem 1.35rem;margin-bottom:1rem;scroll-margin-top:5.2rem}
section h2{margin:0 0 .35rem;font-family:var(--display);font-size:clamp(1.35rem,3vw,1.85rem);font-weight:500;letter-spacing:-.02em;line-height:1.15}
section h3,.sub{margin:1.15rem 0 .45rem;padding-top:.75rem;border-top:1px solid var(--hairline);color:var(--human-deep);font-size:.92rem;font-weight:700}
.meta,.lead{margin:0 0 .9rem;color:var(--ink-muted);font-size:.84rem;max-width:90ch}
.eyebrow{margin:0;color:var(--ink-muted);font-size:.64rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.mt{margin-top:.8rem}.unit{font-size:.74rem;color:var(--ink-muted)}.mono{font:.74rem var(--mono);color:var(--ink-muted)}
.badge{display:inline-block;padding:.12rem .5rem;border:1px solid var(--hairline);border-radius:999px;color:var(--ink-muted);background:var(--panel);font-size:.68rem;font-weight:700;letter-spacing:.02em;vertical-align:middle}
h2 .badge{margin-left:.35rem;font-family:var(--font)}
.badge.ok{color:var(--machine-deep);background:var(--machine-soft);border-color:rgba(18,165,130,.35)}.badge.risk{color:#7a1f2b;background:var(--reject-soft);border-color:rgba(192,24,72,.25)}
.badge.warn{color:var(--cond-deep);background:var(--cond-soft);border-color:rgba(217,119,87,.35)}.badge.info{color:var(--human-deep);background:var(--human-soft);border-color:rgba(194,160,90,.4)}.badge.unknown{background:var(--cream)}
.grid{display:grid;gap:.65rem;margin-top:.8rem}.g2{grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr))}.g3{grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))}
.g4{grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))}.g5{grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr))}.g6{grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr))}
.metric,.card{padding:.75rem;border:1px solid var(--hairline);border-radius:5px;background:var(--cream)}.card p{font-size:.84rem;color:var(--ink-soft)}
.big{font-family:var(--display);font-size:1.7rem;line-height:1.1;margin:.2rem 0 0}.big.bad{color:var(--reject)}.big.good{color:var(--machine-deep)}.big.mid{color:var(--cond-deep)}
.answer{display:block;padding:.8rem .85rem;border:1px solid var(--hairline);border-left:4px solid var(--ink-muted);border-radius:3px;background:var(--panel);text-decoration:none;color:var(--ink);font-weight:400;transition:transform 180ms var(--ease),box-shadow 180ms var(--ease)}
.answer:hover{transform:translateY(-2px);box-shadow:0 6px 0 rgba(23,24,20,.1)}.answer .q{font-weight:800;font-size:.9rem;margin:0}.answer .r{font-size:.66rem;font-weight:800;text-transform:uppercase;letter-spacing:.1em;margin:.3rem 0;color:var(--ink-muted)}
.answer .why{font-size:.82rem;margin:0;color:var(--ink-soft)}.answer .proof{font-size:.72rem;color:var(--ink-muted);margin:.45rem 0 0}
.answer.ok{border-left-color:var(--machine)}.answer.ok .r{color:var(--machine-deep)}.answer.risk{border-left-color:var(--reject)}.answer.risk .r{color:var(--reject)}.answer.warn{border-left-color:var(--cond)}.answer.warn .r{color:var(--cond-deep)}
.evidence,.warning,.note,.callout{margin:.8rem 0;padding:.8rem .9rem;border-left:3px solid var(--machine);background:var(--machine-soft);color:var(--ink-soft);font-size:.84rem}
.warning{border-left-color:var(--reject);background:var(--reject-soft)}.note{border-left-color:var(--cond);background:var(--cond-soft)}
.evidence :is(p,ul):last-child,.warning :is(p,ul):last-child,.note :is(p,ul):last-child{margin-bottom:0}
.deep{background:var(--ink);color:#fff;border-radius:5px;padding:.9rem 1rem;margin-top:.8rem;font-size:.86rem}.deep .eyebrow{color:var(--human)}.deep .unit{color:rgba(255,255,255,.5)}
.mede{font-size:.74rem;color:var(--ink-muted);border-top:1px dashed var(--hairline);padding-top:.55rem;margin:.9rem 0 0}.mede b{color:var(--ink-soft)}
.scroll{max-width:100%;overflow-x:auto}table{width:100%;border-collapse:collapse;margin-top:.75rem;font-size:.86rem}
th,td{border:1px solid var(--hairline);padding:.45rem .6rem;text-align:left;vertical-align:top}
th{background:var(--cream);color:var(--ink-muted);font-size:.74rem;font-weight:700;letter-spacing:.03em;text-transform:uppercase;white-space:nowrap}td{color:var(--ink-soft)}
ul{margin:.5rem 0 .75rem;padding-left:1.2rem;color:var(--ink-soft);font-size:.88rem}li{margin:.25rem 0}.list.plain{list-style:none;padding-left:0}
.pos{color:var(--machine-deep);font-weight:800}.neg{color:var(--reject);font-weight:800}.row-chosen td{background:var(--machine-soft)}
.bar{height:.7rem;background:var(--cream);border:1px solid var(--hairline);border-radius:2px;overflow:hidden;margin-top:.3rem}.bar i{display:block;height:100%}
.good{color:var(--machine-deep)}.mid{color:var(--cond-deep)}.bad{color:var(--reject)}.bar i.good{background:var(--machine)}.bar i.mid{background:var(--cond)}.bar i.bad{background:var(--reject)}
.matrix td{min-width:11rem;background:var(--panel)}.matrix tbody th,.heatmap tbody th{text-transform:none;letter-spacing:0;font-size:.8rem;color:var(--ink);background:var(--panel)}.empty{color:var(--hairline)}
.fchip{display:block;border:1px solid var(--hairline);border-left:4px solid currentColor;border-radius:3px;padding:.3rem .5rem;margin:.2rem 0;font-size:.78rem;text-decoration:none;background:var(--panel);font-weight:500}
.fchip span{float:right;font-weight:800}.fchip.chosen{box-shadow:0 0 0 2px var(--human)}
.heatmap td.heat{text-align:center;font:800 .8rem var(--mono);min-width:4.2rem;color:var(--ink)}.heatmap thead th{font-size:.62rem;white-space:normal}.heatmap tbody th{min-width:11rem}
.step{padding:.8rem;border:1px solid var(--hairline);border-radius:3px;background:var(--panel)}.step .n{display:inline-grid;place-items:center;min-width:2.2rem;height:2.2rem;padding:0 .4rem;margin:0 0 .5rem;border-radius:2px;background:var(--ink);color:#fff;font-size:.72rem;font-weight:800}
.step .what{font-weight:800;font-size:.88rem;margin:0 0 .3rem;color:var(--ink)}.step .meta{font-size:.76rem;margin:.15rem 0;color:var(--ink-muted)}.step p{font-size:.82rem}
.okk,.gap{font-size:.78rem;padding:.4rem .55rem;border-left:3px solid var(--machine);background:var(--machine-soft);color:var(--ink-soft)}.gap{border-left-color:var(--reject);background:var(--reject-soft)}
details{margin-top:.9rem;border:1px solid var(--hairline);border-radius:5px;padding:.55rem .8rem;background:var(--panel)}summary{cursor:pointer;font-size:.78rem;font-weight:800;color:var(--ink-muted);text-transform:uppercase;letter-spacing:.04em}
pre.code{background:var(--ink);color:#f3eee2;border-radius:5px;padding:.8rem;overflow-x:auto;font:.76rem/1.5 var(--mono);margin:.4rem 0 0}
.legend{display:flex;flex-wrap:wrap;gap:.7rem 1.1rem;margin:0 0 1rem;font-size:.78rem;font-weight:700}.swatch{display:inline-block;width:.75rem;height:.75rem;margin-right:.35rem;border-radius:2px;vertical-align:-1px}
.dag-shell{overflow:hidden;border:1px solid var(--hairline);border-radius:10px;background:var(--cream)}
.stage-bar{display:flex;flex-wrap:wrap;gap:.4rem;padding:.8rem;border-bottom:1px solid var(--hairline);background:var(--panel)}
.stage-button,.stage-play,.cmp-btn{flex:1 1 7.5rem;min-height:40px;border:1px solid var(--hairline);border-radius:2px;padding:.5rem .65rem;color:var(--ink-muted);background:transparent;cursor:pointer;font:inherit;font-size:.68rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stage-button:hover,.stage-button.is-active,.stage-play:hover,.cmp-btn:hover,.cmp-btn.is-active{color:#fff;border-color:var(--ink);background:var(--ink)}
.stage-play{position:relative;color:#fff;border-color:var(--ink);background:var(--ink)}.stage-play__progress{position:absolute;left:0;bottom:0;width:0;height:3px;background:var(--human);pointer-events:none}
.stage-play.is-counting .stage-play__progress{animation:countdown 4.5s linear forwards}@keyframes countdown{from{width:0}to{width:100%}}
.dag-content{display:grid;grid-template-columns:minmax(0,1fr) 340px}.graph-scroll{padding:1rem;overflow-x:auto}
.graph{position:relative;width:720px;margin:0 auto}.flow-lines{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.flow-lines>path{fill:none;stroke:rgba(23,24,20,.28);stroke-width:2;marker-end:url(#arrow);transition:opacity 180ms var(--ease)}
.flow-lines>path.chosen{stroke:var(--machine-deep);stroke-width:3;marker-end:url(#arrowChosen)}.flow-lines>path.is-lit{stroke:var(--ink);stroke-width:3}.flow-lines>path.is-dimmed{opacity:.15}
.graph .node{position:absolute;left:var(--x);top:var(--y);width:var(--w,248px);min-height:78px;transform:translate(-50%,-50%);display:grid;grid-template-columns:2.5rem 1fr;gap:.65rem;align-items:center;padding:.65rem .7rem;border:1px solid var(--hairline);border-radius:3px;background:var(--panel);cursor:pointer;text-align:left;font:inherit;color:var(--ink);transition:transform 180ms var(--ease),opacity 180ms var(--ease),box-shadow 180ms var(--ease)}
.graph .node:hover,.graph .node.is-selected{transform:translate(-50%,-50%) translateY(-2px);box-shadow:0 8px 0 rgba(23,24,20,.12)}.graph .node.is-selected{border-color:var(--node-color,var(--ink))}.graph .node.is-dimmed{opacity:.2}
.graph .node.is-chosen{border:2px solid var(--machine-deep)}.graph .node.is-chosen::after{content:"escolhido";position:absolute;top:-.6rem;right:.5rem;padding:.1rem .45rem;border-radius:999px;background:var(--machine-deep);color:#fff;font-size:.56rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.node--human{--node-color:var(--human)}.node--machine{--node-color:var(--machine)}.node--cond{--node-color:var(--cond)}.node--reject{--node-color:var(--reject)}.node--swan{--node-color:var(--ink)}
.node__id{width:2.5rem;height:2.5rem;display:grid;place-items:center;border-radius:2px;color:#fff;background:var(--node-color,var(--ink));font-size:.72rem;font-weight:800}.node--human .node__id{color:var(--ink)}
.node__owner{display:block;margin-bottom:.1rem;color:var(--node-color,var(--ink-muted));font-size:.58rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.node--human .node__owner{color:var(--human-deep)}.node--swan .node__owner{color:var(--ink-muted)}
.node__title{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:.84rem;font-weight:800;line-height:1.2}
.node__mode{display:block;margin-top:.18rem;color:var(--ink-muted);font-size:.64rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.inspector{position:sticky;top:3.3rem;align-self:start;max-height:calc(100dvh - 4.4rem);overflow-y:auto;padding:1.2rem;border-left:1px solid var(--hairline);background:var(--ink);color:#fff}
.inspector__label{margin:0 0 1rem;color:rgba(255,255,255,.45);font-size:.66rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
.inspector__id{display:inline-grid;place-items:center;min-width:2.8rem;height:2.8rem;margin-bottom:.85rem;padding:0 .5rem;border-radius:2px;background:var(--inspector-color,var(--machine));font-weight:800}.inspector.on-light .inspector__id{color:var(--ink)}
.inspector h3{margin:0 0 .35rem;border:0;padding:0;color:#fff;font-size:1.2rem;font-family:var(--display);font-weight:500;line-height:1.2}
.inspector__owner{margin:0 0 .6rem;color:rgba(255,255,255,.55);font-size:.8rem}
.inspector dt{margin-top:.85rem;color:rgba(255,255,255,.42);font-size:.64rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.inspector dd{margin:.25rem 0 0;color:rgba(255,255,255,.86);font-size:.84rem}.inspector ul{margin:0;padding-left:1rem;color:inherit;font-size:.82rem}.inspector li{margin:.35rem 0}
.inspector dd.gap,.inspector dd.okk{padding:.5rem .65rem;border-left:3px solid var(--reject);background:rgba(192,24,72,.16);color:rgba(255,255,255,.9)}.inspector dd.okk{border-left-color:var(--machine);background:rgba(18,165,130,.16)}
.inspector em{color:rgba(255,255,255,.5)}.inspector code{background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.14)}.inspector b{color:var(--human)}
.inspector details{background:transparent;border-color:rgba(255,255,255,.14)}.inspector summary{color:rgba(255,255,255,.6)}
.inspector__hint{margin-top:1.3rem;padding-top:.9rem;border-top:1px solid rgba(255,255,255,.12);color:rgba(255,255,255,.42);font-size:.72rem}
.score{display:flex;flex-wrap:wrap;align-items:baseline;gap:.4rem .8rem;margin:.2rem 0 .4rem;font:.76rem var(--mono);color:rgba(255,255,255,.55)}.score strong{font:500 2rem var(--display);color:#fff}.score em{font-style:normal}
.g1{grid-template-columns:1fr}.gj{grid-template-columns:repeat(2,minmax(0,1fr))}@media(max-width:760px){.gj{grid-template-columns:1fr}}.judge{background:var(--panel);border-left:4px solid var(--human)}.judge ul{font-size:.84rem}
.tab-btn{min-height:38px;border:1px solid var(--hairline);border-radius:2px;padding:.45rem .7rem;color:var(--ink-muted);background:var(--panel);cursor:pointer;font:800 .68rem var(--font);letter-spacing:.04em;text-transform:uppercase}
.tab-btn:hover,.tab-btn.is-active{color:#fff;border-color:var(--ink);background:var(--ink)}
.jhead{display:flex;flex-wrap:wrap;align-items:center;gap:.8rem 1rem;padding:.9rem 1rem;border:1px solid var(--hairline);border-radius:5px;background:var(--cream);margin:.6rem 0}
.jhead>div:first-of-type{flex:1 1 20rem}.jhead h3{margin:0;padding:0;border:0;font-family:var(--display);font-size:1.3rem;font-weight:500;color:var(--ink)}.jhead .meta{margin:.2rem 0 0}
.jhead__id{display:grid;place-items:center;min-width:3rem;height:3rem;padding:0 .5rem;border-radius:2px;background:var(--node-color,var(--ink));color:#fff;font-weight:800}
.jscore{display:flex;flex-wrap:wrap;align-items:baseline;gap:.3rem .8rem;font:.76rem var(--mono);color:var(--ink-muted)}.jscore strong{font:500 2rem var(--display);color:var(--ink)}.jscore strong.good{color:var(--machine-deep)}.jscore strong.bad{color:var(--reject)}.jscore strong.mid{color:var(--cond-deep)}.jscore em{font-style:normal}
.adj{display:inline-grid;place-items:center;min-width:2.5rem;height:1.7rem;padding:0 .4rem;border-radius:2px;background:var(--cream);border:1px solid var(--hairline);color:var(--ink-soft);font:800 .78rem var(--mono);vertical-align:middle}
.adj.up{background:var(--machine);border-color:var(--machine);color:#fff}.adj.down{background:var(--reject);border-color:var(--reject);color:#fff}
.judg{padding:.85rem .9rem;border:1px solid var(--hairline);border-top:3px solid var(--ink-muted);border-radius:3px;background:var(--panel)}.judg.up{border-top-color:var(--machine)}.judg.down{border-top-color:var(--reject)}
.judg header{display:flex;gap:.65rem;align-items:flex-start;margin-bottom:.5rem}.judg__lens{margin:0;font-weight:800;font-size:.92rem;color:var(--ink)}.judg__ask{margin:.1rem 0 0;font-size:.74rem;color:var(--ink-muted);font-style:italic}
.judg__insight{margin:0 0 .55rem;font-size:.9rem;color:var(--ink)}.judg__why,.judg__anti{margin:.45rem 0 0;padding:.5rem .65rem;font-size:.82rem;color:var(--ink-soft);background:var(--cream);border-left:3px solid var(--hairline)}
.judg__anti{background:var(--cond-soft);border-left-color:var(--cond)}.judg b{display:block;margin-bottom:.15rem;font-size:.6rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-muted)}
.judg.flash{animation:flash 1.6s var(--ease)}@keyframes flash{0%{box-shadow:0 0 0 4px var(--human)}100%{box-shadow:0 0 0 4px transparent}}
td.heat[data-jf]{cursor:pointer}td.heat[data-jf]:hover{outline:2px solid var(--ink);outline-offset:-2px}
.cmp-bar{display:flex;flex-wrap:wrap;gap:.4rem;margin:.8rem 0}.cmp-btn{flex:0 1 auto;text-align:left}.dot{display:inline-block;width:.55rem;height:.55rem;border-radius:99px;margin-right:.4rem;background:var(--ink-muted)}
.dot.ok{background:var(--machine)}.dot.risk{background:var(--reject)}.dot.info{background:var(--human)}
.cmp-head{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}.cmp-head h3{font-family:var(--display);font-size:1.2rem;font-weight:500;color:var(--ink);margin:0 .4rem 0 0;padding:0;border:0}
.side-us{border-top:3px solid var(--machine)}.side-them{border-top:3px solid var(--cond)}
.gap-row{display:grid;grid-template-columns:2rem 4.8rem 1fr;gap:.6rem;align-items:start;border:1px solid var(--hairline);border-radius:3px;padding:.65rem;margin:.4rem 0;background:var(--panel)}.gap-row p{margin:0}.gap-row .what{font-weight:800;font-size:.86rem}.gap-row .meta{font-size:.76rem}
.source-card{padding:.75rem;border:1px solid var(--hairline);border-radius:5px;background:var(--cream)}.source-card b{display:block;margin-bottom:.25rem;font-size:.78rem}.source-card p{margin:0;color:var(--ink-muted);font-size:.74rem}
.btn{display:inline-block;margin:.5rem .4rem 0 0;padding:.45rem .8rem;border:1px solid var(--ink);border-radius:2px;background:var(--ink);color:#fff;font:800 .68rem var(--font);letter-spacing:.04em;text-transform:uppercase;cursor:pointer}
.btn.ghost{background:transparent;color:var(--ink-muted);border-color:var(--hairline);padding:.2rem .5rem;margin:.4rem 0 0}
footer{max-width:var(--max);margin:0 auto 2rem;padding:0 1.25rem;color:var(--ink-muted);font-size:.8rem}
@media(max-width:920px){.dag-content{grid-template-columns:1fr}.inspector{position:relative;top:0;max-height:none;border-left:0;border-top:1px solid var(--hairline)}}
@media print{.tab-panel[hidden]{display:block!important}.tab-btn,.cmp-btn,.stage-bar{display:none}.subnav{position:static}.inspector{background:#fff;color:var(--ink);max-height:none;position:static}.inspector dd,.inspector h3{color:var(--ink)}section{break-inside:avoid}}
`;

const top = ranked[0], second = ranked[1];
const chosenF = data.futures.find(f => f.id === data.chosen[0]);
const thesis = positionOnly ? `Onde <em>${esc(short(decisionName, 50))}</em> está frente ao mercado, e as três apostas`
  : verdictKind === 'O UM' && chosenF ? `Entre ${data.alts.filter(a => a.active).length} caminhos, vence <em>${esc(short(altName(chosenF.alt), 78))}</em>`
  : verdictKind === 'SPLIT' ? `Dois caminhos seguem de pé em <em>${esc(short(decisionName, 60))}</em>`
  : verdictKind === 'ESCALATED' ? `Uma pergunta separa a análise da decisão em <em>${esc(short(decisionName, 60))}</em>`
  : `Os caminhos de <em>${esc(short(decisionName, 60))}</em>`;
const date = preds?.decided ?? field(position, 'Data').slice(0, 10) ?? '';
const measured = field(position, 'Medido em').replace(/\s*·\s*\*\*.*$/, '');
const commit = (measured.match(/\b[0-9a-f]{7,40}\b/) ?? [])[0] ?? '';
if (crystal && syn) {
  const gap = top && second ? top.score - second.score : null;
  const cf = data.futures.find(f => f.id === data.chosen[0]);
  const hard = cf ? data.futures.filter(f => f.alt === cf.alt && !f.swan && !/favor/.test(norm(f.clima))) : [];
  const worst = hard.length ? Math.min(...hard.map(f => f.score)) : null;
  const ks = (section(plan ?? '', /^kill switch/i) ?? '').split('\n').filter(l => /^\s*-\s/.test(l)).map(l => l.replace(/^\s*-\s*/, ''));
  answers = [
    { q: 'Um caminho vence?', r: verdictKind === 'O UM' ? 'sim' : verdictKind ? 'em parte' : 'não medido', why: verdictKind === 'O UM' && cf ? `${short(altName(cf.alt), 90)}, com nota ${cf.score} (${band(cf.score)}).` : verdictKind === 'SPLIT' ? 'Dois finalistas; um experimento barato os separa.' : verdictKind === 'ESCALATED' ? 'Depende de uma resposta do decisor.' : 'A síntese ainda não fechou.', to: 'ranking' },
    { q: 'A folga é confortável?', r: gap === null ? 'não medido' : gap >= 15 ? 'sim' : 'não', why: gap === null ? 'Sem dois futuros no ranking.' : `${gap} ponto${gap === 1 ? '' : 's'} sobre o segundo; o limiar é 15.`, to: 'ranking' },
    { q: 'Aguenta um clima ruim?', r: worst === null ? 'não medido' : worst >= 40 ? 'sim' : worst >= 20 ? 'em parte' : 'não', why: worst === null ? 'O caminho escolhido só foi avaliado em clima favorável.' : `Fora do clima favorável, a pior nota do caminho é ${worst} (${band(worst)}).`, to: 'robustez' },
    { q: 'Sei quando desistir?', r: ks.length ? 'sim' : 'não', why: ks.length ? short(ks[0], 170) : 'Nenhuma condição de abandono escrita.', to: 'killswitch' },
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

// ── Nada fica de fora: toda seção de artefato ainda não apresentada entra na seção do seu assunto ──
const ROUTE = { '00-position.md': 'posicao', '01-crystal.md': 'cristal', '02-futures.md': 'matriz', '03-quick.md': 'consequencias', '03a-fundamentals.md': 'consequencias', '03b-consequences.md': 'consequencias', '03c-durability.md': 'consequencias', '04-synthesis.md': 'robustez', '05-action-plan.md': 'plano' };
const SKIP = /^(cristal|an[aá]lise por futuro|cat[aá]logo)$/i, orphans = [];
const inject = (id, html, top) => { const i = sections.findIndex(x => x.startsWith(`<section id="${id}"`)); if (i < 0) return false; sections[i] = top ? sections[i].replace('</h2>', '</h2>' + html) : sections[i].replace(/<\/section>$/, html + '</section>'); return true; };
for (const [file, id] of Object.entries(ROUTE)) {
  const md = read(file);
  if (!md) continue;
  const parts = leftovers(md).filter(x => !SKIP.test(x.title));
  if (!/^03/.test(file) && !/^(00|01|04|05)/.test(file) && preamble(md)) parts.unshift({ title: 'Como estes futuros foram montados', body: preamble(md) });
  for (const x of parts) {
    const isSummary = /^resumo$/i.test(x.title);
    const html = isSummary ? `<div class="meta">${md2html(x.body)}</div>` : `<h3>${inline(x.title)}</h3>${md2html(x.body)}`;
    if (!inject(id, html, isSummary)) orphans.push(`<h3>${inline(x.title)} <span class="badge unknown">${file}</span></h3>${md2html(x.body)}`);
  }
}
if (orphans.length) add('complementos', 'Complementos', sec('complementos', 'Complementos', 'O restante do que a análise registrou', orphans.join('')));

// ── Fonte única: os artefatos viajam dentro do HTML ─────────────────────────
const sha = s => createHash('sha256').update(s).digest('hex');
const embedded = Object.fromEntries(artifacts.filter(f => read(f) !== null).map(f => [f, { sha256: sha(read(f)), bytes: Buffer.byteLength(read(f)), content: read(f) }]));
const digest = sha(Object.entries(embedded).map(([n, a]) => n + a.sha256).join('|'));
const target = out ?? join(dir, 'report.html');
let rev = 1, history = [];
if (existsSync(target)) {
  const prev = (readFileSync(target, 'utf8').match(/<script type="application\/json" id="ssot-data">([\s\S]*?)<\/script>/) ?? [])[1];
  try { const p = JSON.parse(prev); history = p.history ?? []; rev = p.digest === digest ? p.rev : p.rev + 1; } catch { /* relatório anterior sem fonte única */ }
}
const generated = new Date().toISOString().slice(0, 16).replace('T', ' ');
if (!history.some(h => h.rev === rev)) history.push({ rev, generated, digest: digest.slice(0, 12), gate: gatePass ? 'PASS' : 'FAIL' });
const ssot = { slug: resolve(dir).split('/').pop(), title: decisionName, rev, generated, digest, gate: gatePass ? 'PASS' : 'FAIL', measured: measured.replace(/`/g, ''), history, artifacts: embedded };

const lead = positionOnly ? field(position, 'Decisão que alimenta').replace(/\s*·.*$/, '') : (section(crystal, /^resumo/i) ?? '');
const first = sec('respostas', 'respostas diretas', positionOnly ? 'O que o decisor pergunta primeiro' : 'A resposta, antes da análise',
  `<p class="meta">${inline(lead)}</p>${answerCards(answers)}${metrics ? `<div class="grid g6">${metrics}</div>` : ''}`).replace('{{N}}', '');
const last = sec('ssot', 'fonte única', `Este arquivo é a fonte única da análise: versão ${rev}, ${Object.keys(embedded).length} artefatos embutidos`,
  `<p class="meta">Tudo o que a análise produziu está dentro deste HTML, com o hash de cada parte. Para corrigir, extraia os artefatos, edite e gere de novo: a versão sobe sozinha quando o conteúdo muda.</p>
<button class="btn" type="button" data-dl="*">Baixar tudo em Markdown</button>
<div class="grid g3">${Object.entries(embedded).map(([n, a]) => `<div class="source-card"><b>${n}</b><p>${(a.bytes / 1024).toFixed(1)} KB · sha256 <code>${a.sha256.slice(0, 12)}</code></p><button class="btn ghost" type="button" data-dl="${n}">baixar</button></div>`).join('')}
<div class="source-card"><b>Gate ${gatePass ? 'PASS' : 'FAIL'}</b><p>${esc((gateRun.stdout || gateRun.stderr).trim().split('\n').slice(-1)[0])}</p></div></div>
${measured ? `<h3>Medido em</h3><p class="meta">${inline(measured)}</p>` : ''}
<h3>Versões</h3><div class="scroll"><table><thead><tr><th>Versão</th><th>Gerada em</th><th>Conteúdo</th><th>Gate</th></tr></thead><tbody>${history.map(h => `<tr><td>v${h.rev}</td><td>${esc(h.generated)}</td><td><code>${esc(h.digest)}</code></td><td>${esc(h.gate)}</td></tr>`).join('')}</tbody></table></div>
<p class="unit mt">Extrair os artefatos: <code>node build-report.mjs --extract report.html</code></p>`).replace('{{N}}', (nav.length + 1) + '. ');
const navAll = [['respostas', 'Respostas'], ...nav, ['ssot', 'Fonte única']];

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(decisionName)} — caminhos e consequências</title><style>${CSS}</style></head><body>
<header class="chrome"><div class="chrome-inner">
<p class="eyebrow"><span class="dot"></span>Estratégia / ${esc(short(decisionName, 70))}</p>
<h1>${thesis}</h1>
<p class="stamp">${[verdictKind && `<b>${verdictKind}</b>`, date && esc(date), !positionOnly && `tier ${tier}`, commit && `medido no commit <code>${esc(commit.slice(0, 9))}</code>`, `fonte única <b>v${rev}</b>`, gatePass ? 'gate PASS' : '<b>RASCUNHO · gate FAIL</b>'].filter(Boolean).join(' · ')}</p>
</div></header>
<nav class="subnav" aria-label="Seções"><div class="subnav-inner">${navAll.map(([id, label], i) => `<a href="#${id}"${i ? '' : ' class="is-active"'}>${i ? i + ' ' : ''}${esc(label)}</a>`).join('')}</div></nav>
<main>
${first}
${sections.join('\n')}
${last}
</main>
<footer>Deep Strategic Planning · fonte única v${rev} · gerada em ${esc(generated)} · os artefatos estão embutidos neste arquivo</footer>
<script type="application/json" id="map-data">${JSON.stringify(map).replace(/</g, '\\u003c')}</script>
<script type="application/json" id="ssot-data">${JSON.stringify(ssot).replace(/</g, '\\u003c')}</script>
<script>(${client.toString()})();</script>
</body></html>
`;

writeFileSync(target, html);
// Selar: com o gate em PASS, os artefatos de trabalho saem da raiz e ficam em rascunho/
let sealed = 0;
if (gatePass && !keep && !out) {
  mkdirSync(join(dir, 'rascunho'), { recursive: true });
  for (const f of Object.keys(embedded)) if (existsSync(join(dir, f))) { renameSync(join(dir, f), join(dir, 'rascunho', f)); sealed++; }
}
console.log(`${gatePass ? 'OK' : 'RASCUNHO'}  ${resolve(target)}  (fonte única v${rev}, ${navAll.length} seções, ${Object.keys(map.nodes).length} nós no mapa${sealed ? `, ${sealed} artefatos movidos para rascunho/` : ''})`);
