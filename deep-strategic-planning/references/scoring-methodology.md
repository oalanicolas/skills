# Metodologia de notas

Fonte única dos números da skill: nota base, escala de ajustes, fórmula, desempate, pesos e leitura das notas.

A nota de um futuro é a confiança de que aquele caminho entrega o Sucesso definido no cristal. Ela é **opinião estruturada** de quem julgou, não medição: ordena argumentos, e a precisão dos números é aparente.

## Nota base

Cada futuro começa com a nota da sua célula na matriz clima × execução:

| Clima \ Execução | Perfeita | Mediana | Falha |
|---|---|---|---|
| **Favorável** | 70–80 | 50–60 | 20–30 |
| **Neutro** | 55–65 | 35–45 | 15–25 |
| **Adverso** | 35–45 | 20–30 | 5–15 |

Black Swan: 5–10.

## Ajuste por lente

Cada lente move a nota de um futuro em um inteiro de −15 a +15:

| Ajuste | Significado | Exemplo |
|--------|-------------|---------|
| +10 a +15 | Forte validação | First Principles confirma fundamentos sólidos |
| +5 a +9 | Validação moderada | Steel Man revela força não óbvia |
| +1 a +4 | Leve validação | Sem alertas relevantes |
| 0 | Neutro | A lente não se aplica ou é inconclusiva |
| −1 a −4 | Leve preocupação | Pontos de atenção menores |
| −5 a −9 | Preocupação moderada | Riscos identificados e gerenciáveis |
| −10 a −15 | Forte invalidação | Pre-Mortem revela falha fatal |

## Fórmula

```
Σ bruto = soma dos ajustes de todas as lentes, de todos os clusters
Final   = Base + Σ bruto, limitado ao intervalo de 5 a 95
```

O piso (5: nada é impossível) e o teto (95: nada é garantido) se aplicam **uma única vez**, sobre o total. Limitar cluster por cluster produz números diferentes e errados.

Exemplo — "A Moagem", clima neutro, execução mediana, base 40:

```
Fundamentos    +5 +3 −4 +2 =  +6
Consequências  −8 −3  0 +7 =  −4
Durabilidade   +4 −2 −5 +3 =   0
Σ bruto = +2  →  Final = 42
```

## Desempate e saturação

Doze lentes de ±15 somam até ±180 sobre bases de 5 a 80, então notas presas no teto ou no piso são esperadas quando há vencedores e perdedores claros.

- **Σ bruto é o desempate oficial** entre futuros com a mesma nota final. Por isso a coluna é obrigatória em todo ranking.
- **Vários futuros no teto** costumam ser variantes do mesmo caminho em climas diferentes. A decisão real passa a ser faseamento e execução, não escolha excludente.
- **Vários futuros no piso** costumam estar condenados pela mesma razão de fundo. Nomeie essa razão: ela é um fator de fracasso da síntese.

## Pesos por tipo de decisão

| Tipo | 1,5× | 1,3× |
|------|------|------|
| **Técnica** (arquitetura, stack) | First Principles, Pre-Mortem | Lindy Effect, Circle of Competence |
| **Negócio** (produto, mercado) | Skin in the Game, Second-Order | Goodhart, Antifragility |
| **Carreira** (pessoal) | Inversion, Via Negativa | Circle of Competence, Antifragility |

O peso multiplica o ajuste de cada lente **antes da soma**, arredondando para inteiro. Apresente sempre os dois rankings, ponderado e não ponderado; se divergirem no topo, isso é uma contradição a resolver na síntese. Decisão de tipo misto usa só o não ponderado.

## Leitura das notas

| Final | Classificação | Recomendação |
|-------|---------------|--------------|
| 80–95 | Alta confiança | Executar com vigor |
| 60–79 | Confiança moderada | Executar com checkpoints frequentes e plano B pronto |
| 40–59 | Zona de incerteza | Pilotar com escopo limitado antes do compromisso total |
| 20–39 | Baixa confiança | Só na falta de alternativa melhor; investir em reduzir a incerteza |
| 5–19 | Evitar | Descartar |

Distância entre dois futuros: acima de 20 pontos, escolha clara; de 10 a 20, moderada; abaixo de 10, comparáveis. O limiar que decide o veredito na síntese é **15 pontos** entre o primeiro e o segundo.

## Checagens de sanidade

Antes de fechar um ranking:

- A nota bate com a intuição? Se não, revise as premissas, não a nota.
- **Teste do travesseiro**: o decisor dormiria tranquilo com o vencedor?
- **Viés de confirmação**: o vencedor é o caminho que o proponente já queria? Se for, releia os ajustes dele com desconfiança dobrada.
