# Changelog — deep-strategic-planning

> O histórico fica fora do SKILL.md: o corpo da skill é contrato de execução, e a
> história não deve gastar contexto a cada uso.

| Versão | Data | Mudança |
|--------|------|---------|
| 2.2.0 | 2026-11-26 | **Posição de mercado** mais rigorosa: estado `em uso` separado de `funciona` (uso real × teste com dados de exemplo), regra "não medido nunca vira zero", seções `Respostas diretas`, `Lacunas` dos dois lados com gravidade e `Trechos` com o código real, e a linha `Medido em` com commit e branch. **Relatório**: respostas diretas no topo, comparador clicável por capacidade, lacunas lado a lado e uma linha "Mede / Não mede" em cada bloco de números. A pasta padrão da run passa a ser `docs/strategic/`. |
| 2.1.0 | 2026-11-26 | **Relatório visual** (`scripts/build-report.mjs`, instruções em `references/report.md`): gera `report.html` a partir dos artefatos da run, focado nos caminhos que podem ser tomados e em suas consequências. Mapa clicável decisão → alternativas → futuros, matriz clima × execução, ranking, mapa de calor das lentes, contradições, plano, kill switch, previsões e posição de mercado. Arquivo único, sem rede e sem dependências; só gera com o gate em PASS (`--draft` para rascunho). |
| 2.0.0 | 2026-11-26 | Primeira versão pública. SKILL.md enxuto com o orquestrador e o laço de fases; instruções de cada fase em `phases/`, lidas só ao chegar nela; mecânica de subagentes e re-bench em `references/`. Skill portátil, sem dependências externas. Validador com gate por fase (`--until N`), que confere faixas de nota base, cobertura da matriz, futuros × lentes e recalcula Σ bruto e nota final. Capacidade de **posição de mercado** (`phases/0-position.md`): inventário do que está construído, pesquisa com fontes datadas, comparação por capacidade, copiabilidade das vantagens, futuros e apostas, com cada afirmação marcada como verificado, inferido ou não verificado. |
| 1.x | 2026 | Versões internas: 5 fases e 12 lentes, depois Red Team de alternativas, checagem de robustez, vereditos SPLIT e ESCALATED, previsões com confiança e re-bench. |
