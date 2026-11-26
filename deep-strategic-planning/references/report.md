# Relatório visual

`report.html` mostra a run como **caminhos e consequências**: da decisão às alternativas, de cada alternativa aos futuros em que ela pode dar, e de cada futuro ao que as lentes apontaram. É um arquivo único, sem dependência de rede, que abre em qualquer navegador.

## Fonte única

`report.html` é a **fonte única** da análise: carrega todos os artefatos embutidos, cada um com seu hash, mais a versão, a data de geração e o commit em que a posição foi medida. É o arquivo que se lê, compartilha e versiona.

- Com o gate em PASS, o script **sela** a run: move os artefatos de trabalho da raiz para `rascunho/`. A raiz fica só com `report.html`. `--keep` deixa os artefatos onde estão.
- Para mudar o que o relatório diz, edite o artefato em `rascunho/` e gere de novo. A versão sobe sozinha quando o conteúdo muda, e a seção "Fonte única" guarda o histórico de versões. O HTML nunca é editado à mão.
- Sem a pasta `rascunho/` (só o HTML foi compartilhado), recupere os artefatos: `node {SKILL_DIR}/scripts/build-report.mjs --extract report.html`.
- O validador e o gerador leem a raiz da run e, na falta do arquivo, `rascunho/`.

## Gerar

```
node {SKILL_DIR}/scripts/build-report.mjs docs/strategic/{slug}
```

O script roda o gate antes. Com FAIL ele para e lista as falhas: corrija os artefatos. `--draft` gera mesmo assim, com o selo "RASCUNHO" no cabeçalho, para olhar uma run pela metade. `--out arquivo.html` muda o destino e não sela a run.

## O que sai

| Seção | Pergunta que responde | Vem de |
|-------|-----------------------|--------|
| Cabeçalho com **respostas diretas** | As 4 perguntas do decisor, cada uma com sim, não, em parte ou não medido | veredito, ranking, kill switch; na posição de mercado, a seção Respostas diretas |
| Decisão | O que está em disputa e o que foi dispensado? | `01-crystal.md` |
| **Mapa de caminhos** (clicável) | Onde cada caminho pode dar, o que precisa ser verdade e quais consequências ele desencadeia? | cristal, futuros, lentes |
| Matriz clima × execução | O que acontece se o mundo não ajudar? | `02-futures.md` |
| Ranking | Por que este e não outro? | `04-synthesis.md` |
| **Julgamentos** | O que cada lente viu em cada futuro, quanto moveu a nota e por quê? Mapa de calor clicável, a conclusão de cada juiz e todos os julgamentos por extenso, **por futuro** e **por lente**, com a pergunta da lente, o insight, a razão do ajuste e o anti-padrão | arquivos `03`, `references/lens-catalog.md` |
| Padrões, Contradições, Robustez | Onde a análise discorda de si mesma? | `04-synthesis.md` |
| Plano, Kill switch, Previsões | O que fazer, quando desistir, como conferir? | `05-action-plan.md`, `predictions.json` |
| **Fonte única** | Qual versão é esta, de onde veio cada parte, como baixar os artefatos? | todos os artefatos, embutidos |
| Posição, **Comparador**, Lacunas, Apostas | O que está em uso de verdade, cada capacidade nos dois lados com o trecho real, o que falta em cada lado, para onde ir | `00-position.md` |

Uma run só de posição de mercado gera o relatório com as respostas diretas, a linha de posição e a fonte única. **Nada fica de fora**: o relatório apresenta o conteúdo inteiro dos artefatos, para ser lido sem abrir os Markdown. Toda seção `##` de um artefato que nenhuma parte do relatório apresentou entra no fim da seção do seu assunto (cristal em Decisão, futuros em Matriz, lentes em Julgamentos, síntese em Robustez, plano em Plano, posição em Posição); o que não tem seção de destino vai para "Complementos". Por isso uma seção nova em um artefato aparece no relatório sem mudar o script.

Todo gráfico e toda tabela de números termina com uma linha **Mede / Não mede**, escrita pelo script. As seções aparecem conforme os artefatos existem.

## Concluído quando

- O script terminou com `OK` (ou `RASCUNHO`, se foi isso que o usuário pediu) e informou a versão da fonte única.
- Você abriu o arquivo e conferiu: o título do cabeçalho afirma o veredito da síntese, o mapa tem um nó por alternativa ativa e por futuro, e o futuro escolhido está destacado. Se não pôde abrir em navegador, diga isso na entrega.
- O número de julgamentos por extenso bate com futuros × lentes, e nenhuma coluna do mapa de calor está inteira com "·" (isso indica nome de lente diferente entre a tabela e os blocos do arquivo `03`).
- A entrega traz o caminho absoluto do `report.html`.
