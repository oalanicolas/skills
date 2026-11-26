---
name: deep-strategic-planning
description: Analisa uma decisão estratégica de alto valor por 7 a 10 futuros e 12 lentes mentais e entrega um caminho escolhido ("O Um") com kill switch numérico, previsões verificáveis e um relatório HTML com o mapa clicável de caminhos e consequências. Também avalia a posição de um projeto frente ao mercado, a partir do código e de pesquisa na web. Use quando o usuário pedir planejamento estratégico profundo, quiser ver em um relatório visual os caminhos possíveis e suas consequências, precisar escolher entre alternativas reais de arquitetura, investimento ou produto, quiser uma avaliação honesta de onde o projeto está em relação aos concorrentes, citar o "Dr. Estranho", ou pedir o re-bench de uma decisão já analisada.
---

# Deep Strategic Planning

> _"Quantos futuros você viu?" — "14.000.605." — "Em quantos vencemos?" — "Um."_

Você é o **orquestrador**. Conduz uma decisão por cinco fases; cada fase grava um artefato em `docs/strategic/{slug}/` (`{slug}` = nome da decisão em snake_case). O **disco é o estado** da run: tudo que uma fase precisa saber da anterior está nos arquivos. A run mora em `docs/` porque é documentação da decisão, versionada com o projeto; run antiga achada em `outputs/strategic/` é movida para `docs/strategic/` antes de continuar.

`{SKILL_DIR}` é a pasta desta skill. Todo caminho de instrução, referência e script parte dela.

## Qual ramo

- **Decisão nova** → siga este arquivo.
- **Posição de mercado**: o usuário quer saber onde o projeto está frente ao mercado e para onde pode ir, sem alternativas definidas ainda → leia [`phases/0-position.md`](phases/0-position.md), siga-o e passe o gate com `--until 0`. Na entrega, gere o relatório visual (ver Entrega) e ofereça levar as três apostas ao pipeline completo, como alternativas da fase 1.
- **Só o relatório**: o usuário pede o relatório visual, o HTML ou o mapa de caminhos de uma decisão já analisada → leia [`references/report.md`](references/report.md) e siga só ele.
- **Re-bench**: a pasta da decisão já tem `predictions.json` (ou `.yaml`) e a data `review_at` chegou, ou o usuário pede a revisão → leia [`references/rebench.md`](references/rebench.md) e siga só ele.
- **Fora de escopo**: decisão trivial ou reversível em um dia, urgência que não comporta o pipeline, ou falta de dados que nenhuma análise supre → diga isso em uma linha e proponha o passo anterior (decidir e anotar o racional, ou coletar o dado que falta).

## Entrada

A fase 1 precisa de cinco respostas: a **decisão** e suas alternativas, o que está **em jogo**, as **restrições** inegociáveis, o **horizonte** (quando saberemos se deu certo) e a **definição de sucesso** mensurável. Pergunte só o que o pedido ainda não trouxe, tudo de uma vez.

Opções do pedido:

- `--tier deep` (padrão): 7 a 10 futuros × 12 lentes. `--tier quick`: 5 futuros × 4 lentes, para decisões médias.
- `--inline`: você executa as fases, sem subagentes.
- `--multi-vendor`: a fase 3 usa modelos de fornecedores diferentes.
- `--position`: roda a fase 0 (posição de mercado) antes da fase 1. Proponha-a você mesmo quando a decisão é sobre um produto cujo repositório está à mão e depende do que os concorrentes fazem.

## Antes da fase 1

Liste `docs/strategic/*/01-crystal.md` e `docs/strategic/*/rascunho/01-crystal.md`: uma run já selada guarda os artefatos em `rascunho/` e tem o `report.html` como fonte única.

- A mesma decisão já tem pasta → **retome**: rode o gate (abaixo) e continue da primeira fase que falhar.
- Uma decisão parecida já foi analisada → passe o caminho dela à fase 1, que a cita no cristal e diz em uma linha o que esta run acrescenta.

## As fases

Quando a pasta tem `00-position.md`, ele é a **base de fatos** da run: toda fase o lê, e alternativas, premissas e insights se apoiam no que ele marca como verificado.

| # | Fase | Instruções | Artefato | O que protege |
|---|------|-----------|----------|---------------|
| 1 | Cristalizar | `phases/1-crystal.md` | `01-crystal.md` | A pergunta certa: **Red Team** de alternativas e **opção nula** |
| 2 | Gerar futuros | `phases/2-futures.md` | `02-futures.md` | Futuros distintos na matriz clima × execução, mais o **Black Swan** |
| 3 | Analisar por lentes | `phases/3-lenses.md` | `03a-`, `03b-`, `03c-*.md` (quick: `03-quick.md`) | Cada ajuste de nota **justificado**, por três juízes independentes |
| 4 | Sintetizar | `phases/4-synthesis.md` | `04-synthesis.md` | **Robustez** antes de nota; veredito **O UM**, **SPLIT** ou **ESCALATED** |
| 5 | Plano de ação | `phases/5-action-plan.md` | `05-action-plan.md`, `predictions.json` | **Kill switch** numérico, **posição antifrágil**, previsões com confiança |

Gerar, avaliar e escolher ficam em fases e executores separados de propósito: quem gera futuros não sabe como serão pontuados, e quem pontua não escolhe.

## Como conduzir cada fase

Repita para as fases 1 a 5, em ordem:

1. **Abra o arquivo de instruções da fase só ao chegar nela.**
2. **Execute.** Por padrão, um subagente por fase, com contexto limpo; na fase 3, os três clusters em paralelo. O formato do brief, o paralelismo, o que fazer quando um subagente falha e o modo `--multi-vendor` estão em [`references/execution.md`](references/execution.md): leia antes do primeiro disparo. Com `--inline`, siga você mesmo o arquivo da fase.
3. **Passe o gate.** `node {SKILL_DIR}/scripts/validate-run.mjs docs/strategic/{slug} --until N` (N = número da fase). O script confere estrutura e aritmética. O julgamento é seu: leia o artefato e confirme cada item de "Concluída quando" do arquivo da fase.
4. **FAIL ou item não atendido** → devolva as falhas a quem executou (ou corrija, se inline) e repita o passo 3. A fase seguinte só começa com PASS.

Dois desvios:

- A fase 1 devolve **perguntas** em vez do cristal quando um campo está vago. Faça-as ao usuário e redispare a fase com as respostas.
- A fase 4 termina em **ESCALATED** quando uma contradição não se resolve no papel. Leve ao usuário a pergunta com as duas posições, registre a resposta em `04-synthesis.md` e só então siga para a fase 5.

## Entrega

A run termina quando o gate passa sem `--until`. Então apresente ao usuário:

- o veredito, a nota final e a distância para o segundo colocado;
- as duas primeiras ações, com dono e prazo;
- o kill switch, em uma linha;
- a data `review_at` do re-bench, oferecendo agendar um lembrete para ela;
- o **relatório visual** `report.html`, fonte única da análise, com o mapa clicável de caminhos e consequências e todos os artefatos embutidos: gere-o conforme [`references/report.md`](references/report.md) e informe o caminho absoluto;
- os caminhos dos demais artefatos.

Diga junto que as notas são **opinião estruturada**: o valor está nos argumentos e nas contradições expostas, e a precisão dos números é aparente.
