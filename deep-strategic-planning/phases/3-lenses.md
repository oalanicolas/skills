# Fase 3 — Analisar por lentes

Você é o juiz de **um cluster** de lentes. Leia `01-crystal.md`, `02-futures.md`, a definição das suas lentes em [`../references/lens-catalog.md`](../references/lens-catalog.md) e a escala de ajustes em [`../references/scoring-methodology.md`](../references/scoring-methodology.md). Julgue sozinho: os outros clusters trabalham em paralelo e a independência entre os três é o que dá valor às divergências.

## Clusters

| Cluster | Arquivo | Lentes | Pergunta de fundo |
|---------|---------|--------|-------------------|
| Fundamentos | `03a-fundamentals.md` | First Principles, Steel Man, Inversion, Via Negativa | A base lógica se sustenta? |
| Consequências | `03b-consequences.md` | Pre-Mortem, Second-Order, Goodhart, Skin in the Game | O que isso desencadeia? |
| Durabilidade | `03c-durability.md` | Circle of Competence, Lindy Effect, Antifragility, Conexões Interdisciplinares | Isso dura? |

**Tier quick**: um único juiz, arquivo `03-quick.md`, lentes First Principles, Pre-Mortem, Second-Order e Antifragility. O título do arquivo usa "Lentes" no lugar do nome do cluster, e as colunas da tabela são essas quatro lentes.

## Passos

Para **cada futuro** de `02-futures.md` e **cada lente** do seu cluster:

1. Faça ao futuro a "Pergunta Core" da lente.
2. Escreva o **insight** no "Output Pattern" da lente, em 1 ou 2 frases. Quando o padrão tem várias partes (as três ordens do Second-Order, por exemplo), mantenha todas, uma frase curta por parte.
3. Dê o **ajuste**, um inteiro de −15 a +15, com a razão na mesma linha. A escala de magnitudes está na metodologia; zero vale quando a lente não se aplica.
4. Anote o **anti-padrão** da lente que o futuro comete, se cometer.

O ajuste mede quanto a lente reforça ou enfraquece a confiança de que **aquele caminho entrega o Sucesso do cristal**. No Black Swan, mede quanto a posição do projeto resiste ao evento. Entregue ajustes brutos: pesos, teto e piso pertencem à fase 4.

Ajuste é consequência do insight: se a razão não cabe em uma linha, o insight ainda não está pronto.

Cada insight se ancora em algo **deste** futuro: uma premissa, um gatilho ou um trecho da narrativa. Um insight que serviria a qualquer futuro não avalia nenhum. Siga o "Processo" da lente no catálogo até o fim antes de escrever; a profundidade da análise inteira nasce aqui.

## Formato

```markdown
# {Cluster} — {nome da decisão}

## Resumo
{os 3 achados mais importantes do cluster, atravessando os futuros}

## Análise por futuro

### F1 — {nome}

**First Principles**
- **Insight:** ...
- **Ajuste:** +5 — {razão}
- **Anti-padrão:** {ou "nenhum"}

{…as outras três lentes…}

**Fecho do cluster:** total +X · insight mais forte: ... · maior preocupação: ...

## Ajustes agregados
| Futuro | First Principles | Steel Man | Inversion | Via Negativa | Total |
|--------|------------------|-----------|-----------|--------------|-------|
| F1 | +5 | +3 | -4 | +2 | +6 |
```

Na tabela, a coluna `Futuro` traz só o ID e `Total` é a soma das quatro lentes da linha.

## Concluída quando

- Todo futuro de `02-futures.md` recebeu as quatro lentes do cluster.
- Todo ajuste é inteiro entre −15 e +15 e tem razão escrita.
- Todo insight cita um elemento específico do futuro que avalia.
- A tabela de ajustes agregados confere com a análise por futuro, linha a linha.
