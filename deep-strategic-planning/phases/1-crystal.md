# Fase 1 — Cristalizar

Transforme o pedido em um **cristal**: a decisão enunciada com precisão suficiente para que as fases seguintes não gastem esforço na pergunta errada. Grave em `outputs/strategic/{slug}/01-crystal.md`.

## Passos

1. **Preencha os cinco campos** a partir do pedido e do contexto recebido.
   - **Decisão**: a escolha concreta entre alternativas, em pelo menos 50 caracteres.
   - **Em jogo**: o que se perde ao errar, quantificado onde der (tempo, dinheiro, reputação).
   - **Restrições**: limites inegociáveis. Preferência não é restrição.
   - **Horizonte**: em quanto tempo saberemos se deu certo, com número.
   - **Sucesso**: critério mensurável, com número.
2. **Campo vago ou ausente → devolva perguntas ao orquestrador** e pare, sem gravar o cristal. Perguntas que destravam: "quais são as 2 ou 3 alternativas reais?", "qual o pior desfecho se errarmos?", "o que é absolutamente inegociável?", "daqui a um ano, que número prova que acertamos?".
3. **Faça o Red Team das alternativas.** As alternativas vêm de quem propõe a decisão, que em geral já tem uma preferida. Antes de fechar:
   - gere ao menos uma alternativa que o proponente não considerou, perguntando "o que um outsider sem apego à solução atual proporia?" e "qual premissa comum a todas as alternativas pode estar errada?";
   - inclua a **opção nula**: não fazer nada por N dias, com N explícito.
4. **Dê destino a cada alternativa**: `ativa` (segue para as próximas fases) ou `dispensada`, com a razão em uma linha. Toda alternativa listada tem um dos dois.
5. **Escreva a frase de decisão**: "Decidir entre [A1] vs [A2] vs [A3], onde sucesso = [métrica], em [prazo]."

## Formato

```markdown
# Cristal — {nome da decisão}

**Tier:** deep

## Resumo
{um parágrafo com a essência da decisão}

## Cristal
- **Decisão:** ...
- **Em jogo:** ...
- **Restrições:** ...
- **Horizonte:** ...
- **Sucesso:** ...

## Alternativas
| ID | Alternativa | Origem | Status |
|----|-------------|--------|--------|
| A1 | ... | proponente | ativa |
| A2 | ... | proponente | ativa |
| A3 | ... | red team | ativa |
| A4 | Não fazer nada por 30 dias | opção nula | dispensada: {razão em uma linha} |

## Frase de decisão
...

## Análises anteriores
{caminho e o que esta run acrescenta, ou "nenhuma"}
```

`Tier` é `deep` ou `quick`, conforme o pedido. `Origem` é `proponente`, `red team` ou `opção nula`.

## Concluída quando

- Os cinco campos estão preenchidos; Horizonte e Sucesso trazem número.
- A tabela tem ao menos uma alternativa de origem `red team` e a `opção nula`.
- Toda alternativa está `ativa` ou `dispensada` com razão escrita.
- A frase de decisão cita só alternativas ativas.
