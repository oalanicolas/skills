# Relatório visual

`report.html` mostra a run como **caminhos e consequências**: da decisão às alternativas, de cada alternativa aos futuros em que ela pode dar, e de cada futuro ao que as lentes apontaram. É um arquivo único, sem dependência de rede, que abre em qualquer navegador.

O relatório é **derivado** dos artefatos. Para mudar o que ele diz, corrija o artefato e gere de novo; o HTML nunca é editado à mão.

## Gerar

```
node {SKILL_DIR}/scripts/build-report.mjs docs/strategic/{slug}
```

O script roda o gate antes. Com FAIL ele para e lista as falhas: corrija os artefatos. `--draft` gera mesmo assim, com o selo "RASCUNHO" no cabeçalho, para olhar uma run pela metade. `--out arquivo.html` muda o destino.

## O que sai

| Seção | Pergunta que responde | Vem de |
|-------|-----------------------|--------|
| Cabeçalho com **respostas diretas** | As 4 perguntas do decisor, cada uma com sim, não, em parte ou não medido | veredito, ranking, kill switch; na posição de mercado, a seção Respostas diretas |
| Decisão | O que está em disputa e o que foi dispensado? | `01-crystal.md` |
| **Mapa de caminhos** (clicável) | Onde cada caminho pode dar, o que precisa ser verdade e quais consequências ele desencadeia? | cristal, futuros, lentes |
| Matriz clima × execução | O que acontece se o mundo não ajudar? | `02-futures.md` |
| Ranking | Por que este e não outro? | `04-synthesis.md` |
| Consequências por lente | Qual lente derruba ou sustenta cada futuro? | arquivos `03` |
| Padrões, Contradições, Robustez | Onde a análise discorda de si mesma? | `04-synthesis.md` |
| Plano, Kill switch, Previsões | O que fazer, quando desistir, como conferir? | `05-action-plan.md`, `predictions.json` |
| Posição, **Comparador**, Lacunas, Apostas | O que está em uso de verdade, cada capacidade nos dois lados com o trecho real, o que falta em cada lado, para onde ir | `00-position.md` |

Uma run só de posição de mercado gera o relatório só com a última linha. Todo gráfico e toda tabela de números termina com uma linha **Mede / Não mede**, escrita pelo script. As seções aparecem conforme os artefatos existem.

## Concluído quando

- O script terminou com `OK` (ou `RASCUNHO`, se foi isso que o usuário pediu).
- Você abriu o arquivo e conferiu: o título do cabeçalho afirma o veredito da síntese, o mapa tem um nó por alternativa ativa e por futuro, e o futuro escolhido está destacado. Se não pôde abrir em navegador, diga isso na entrega.
- A entrega traz o caminho absoluto do `report.html`.
