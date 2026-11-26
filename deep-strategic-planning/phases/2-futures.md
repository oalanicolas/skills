# Fase 2 — Gerar futuros

Leia `01-crystal.md` e [`../references/scoring-methodology.md`](../references/scoring-methodology.md) (seção "Nota base"). Gere os futuros em que a decisão pode terminar e grave em `outputs/strategic/{slug}/02-futures.md`.

Nesta fase você só **gera**. A avaliação pertence à fase 3; a única nota aqui é a base, que vem da posição na matriz.

## A matriz

Um futuro é uma alternativa ativa do cristal vivida sob um **clima** (o que não controlamos: mercado, tecnologia, regulação) e uma **execução** (o que controlamos).

| Clima \ Execução | Perfeita | Mediana | Falha |
|---|---|---|---|
| **Favorável** | 70–80 | 50–60 | 20–30 |
| **Neutro** | 55–65 | 35–45 | 15–25 |
| **Adverso** | 35–45 | 20–30 | 5–15 |

Além da matriz, um **Black Swan** (base 5–10): o evento imprevisto que muda as regras do jogo. Ele não disputa o ranking; na fase 5 ele define a posição antifrágil.

## Passos

1. **Tier deep**: gere 7 a 10 futuros, cobrindo ao menos 6 das 9 células, mais o Black Swan. **Tier quick**: 5 futuros — melhor caso, base, pior caso, falha de execução e Black Swan.
2. **Cubra toda alternativa ativa**, incluindo a do Red Team e a opção nula se ativas. Sempre que couber no limite, ponha cada alternativa em pelo menos dois climas: é o que permite medir robustez na fase 4. Se alguma ficar em um clima só, registre isso em "Cobertura".
3. **Faça cada futuro distinto.** Dois futuros na mesma célula com a mesma alternativa são o mesmo futuro; funda-os.
4. Para cada futuro, escreva:
   - **Nome** memorável ("O Unicórnio", "A Moagem");
   - **Narrativa**: o que acontece, em 2 ou 3 frases;
   - **Gatilhos**: sinais precoces de que estamos indo para ele;
   - **Premissas**: o que precisa ser verdade para ele ocorrer.

## Formato

```markdown
# Futuros — {nome da decisão}

## Tabela de futuros
| ID | Nome | Alternativa | Clima | Execução | Base |
|----|------|-------------|-------|----------|------|
| F1 | O Unicórnio | A1 | favorável | perfeita | 75 |
| F2 | ... | A2 | neutro | mediana | 40 |
| F10 | ... | A1 | black swan | — | 8 |

## Catálogo

### F1 — O Unicórnio
- **Narrativa:** ...
- **Gatilhos:** ...
- **Premissas:** ...

## Cobertura
- Células preenchidas: X/9
- Alternativas em um clima só: {lista ou "nenhuma"}
```

`Clima` é `favorável`, `neutro`, `adverso` ou `black swan`. `Execução` é `perfeita`, `mediana` ou `falha`. `Base` é um inteiro dentro da faixa da célula.

## Concluída quando

- A quantidade de futuros bate com o tier e há um Black Swan.
- Deep: ao menos 6 das 9 células têm futuro.
- Toda alternativa ativa do cristal aparece em algum futuro.
- Os futuros cobrem do melhor ao pior desfecho, sem se amontoar em uma faixa de nota.
- O Black Swan é de fato imprevisto: não é só o pior caso com outro nome.
- Cada futuro da tabela tem sua entrada no catálogo, com narrativa que nenhum outro repete.
