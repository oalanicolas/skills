# Fase 4 — Sintetizar

Leia todos os artefatos da pasta (`01`, `02` e os `03`) e [`../references/scoring-methodology.md`](../references/scoring-methodology.md) inteira. Produza o ranking, exponha as contradições e dê o veredito em `outputs/strategic/{slug}/04-synthesis.md`.

O veredito legítimo é um de três: **O UM** (um caminho vence com robustez), **SPLIT** (dois finalistas e o experimento barato que os separa) ou **ESCALATED** (uma contradição que só o decisor resolve). Um SPLIT honesto ajuda mais a decisão real do que um vencedor forçado pelo formato.

## Passos

1. **Agregue as notas** pela fórmula da metodologia: base + soma de todos os ajustes, com o teto e o piso aplicados uma única vez, no fim. Mantenha a coluna **Σ bruto** (a soma antes do teto), que é o desempate oficial.
2. **Aplique os pesos por tipo de decisão.** Classifique a decisão (técnica, negócio, carreira ou mista) e monte também o ranking ponderado, como a metodologia define. Decisão mista usa só o não ponderado, e você declara isso.
3. **Leia os padrões**: fatores presentes nos futuros de nota alta, riscos comuns aos de nota baixa, onde as lentes convergem e onde divergem. Vários futuros no teto ou no piso são um sinal, descrito na metodologia.
4. **Confronte as contradições.** Para cada conflito entre lentes, entre clusters, entre os rankings ponderado e não ponderado, ou entre fornecedores (modo multi-vendor): enuncie o conflito, a causa da discordância e a resolução.
   - Divergência de **8 pontos ou mais** sobre o mesmo futuro pede um **mini-debate** antes da resolução: o argumento mais forte de cada lado, por escrito (com subagentes, um defensor por lado, uma rodada).
   - Sem convergência em uma rodada → o item vira **ESCALATED**: a pergunta ao decisor, com as duas posições na versão mais forte.
5. **Faça o rollup por alternativa.** Para cada alternativa ativa, liste seus futuros e a nota mínima, mediana e máxima em cada clima. Uma alternativa que vence em todos os climas tem **dominância robusta**: a decisão deixa de ser "qual alternativa" e passa a ser "como fasear e blindar a execução".
6. **Teste a robustez do candidato.** O futuro de maior nota é o candidato. Ele precisa vencer em pelo menos dois climas. Vencendo em um só, é **aposta em previsão**: justifique por escrito por que aquele clima é quase certo, ou troque para uma posição que vença em vários climas (híbrida, faseada ou barbell).
7. **Meça a distância para o segundo colocado.** Com menos de 15 pontos, um vencedor único não se sustenta. Escolha uma destas saídas e justifique:
   - **Híbrida**: combinar os pontos fortes de dois ou mais futuros.
   - **Faseada**: começar pelo caminho conservador e evoluir para o agressivo conforme os marcos confirmam.
   - **Barbell**: dividir o investimento entre o extremo muito seguro e o extremo muito ousado, evitando o meio.
   - **SPLIT**: entregar os dois finalistas e o experimento barato que os separa.
8. **Confirme o plano B**: o segundo colocado serve de contingência?

## Formato

```markdown
# Síntese — {nome da decisão}

**Veredito:** O UM — F3 {nome}
**Tipo de decisão:** técnica

## Resumo
{o veredito e por quê, em um parágrafo; termina lembrando que as notas são opinião estruturada, não medição}

## Ranking
| Pos | Futuro | Base | Fund. | Cons. | Dur. | Σ bruto | Final |
|-----|--------|------|-------|-------|------|---------|-------|
| 1 | F3 | 60 | +12 | +5 | +9 | +26 | 86 |

## Ranking ponderado
{mesma tabela com os pesos, ou "decisão mista: não se aplica"}

## Padrões
- **Fatores de sucesso:** ...
- **Fatores de fracasso:** ...
- **Convergência das lentes:** ...
- **Divergência das lentes:** ...

## Contradições
### {conflito em uma frase}
- **Lados:** ...
- **Causa:** ...
- **Mini-debate:** {se ≥ 8 pontos}
- **Resolução:** {ou ESCALATED + a pergunta}

## Rollup por alternativa
| Alternativa | Favorável | Neutro | Adverso | Leitura |
|-------------|-----------|--------|---------|---------|

## Robustez
{em quais climas o candidato vence; se um só, a justificativa ou a troca}

## Veredito
- **Escolha:** ...
- **Classificação:** {banda de confiança da metodologia}
- **Distância para o 2º:** X pontos
- **Contingência:** F? — {por que serve}
- **Resposta do decisor:** {só em ESCALATED, preenchida pelo orquestrador}
```

Em `Ranking`, a coluna `Futuro` traz só o ID; no tier quick, as três colunas de cluster viram uma (`Lentes`). Ordene por `Final` e desempate por `Σ bruto`. O veredito na primeira linha é `O UM`, `SPLIT` ou `ESCALATED`.

## Concluída quando

- Todo futuro está no ranking e os números conferem com `02` e os `03`.
- Toda divergência entre lentes sobre o mesmo futuro aparece em Contradições; nenhuma é resolvida por omissão.
- Toda contradição de 8 pontos ou mais tem mini-debate escrito e termina resolvida ou ESCALATED.
- A seção Robustez diz em quais climas o candidato vence.
- O veredito tem justificativa numérica: nota, Σ bruto e distância para o segundo.
