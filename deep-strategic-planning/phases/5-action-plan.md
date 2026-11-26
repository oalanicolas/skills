# Fase 5 — Plano de ação

Leia todos os artefatos da pasta. Converta o veredito de `04-synthesis.md` em um plano executável (`05-action-plan.md`) e em previsões verificáveis (`predictions.json`), ambos em `outputs/strategic/{slug}/`.

Veredito **SPLIT**: as ações imediatas são o experimento que separa os dois finalistas, e o primeiro marco é o resultado dele. Veredito **ESCALATED**: planeje sobre a resposta do decisor registrada na síntese.

## Passos

1. **Ações imediatas (48 a 72 horas)**: 3 a 5 ações, cada uma com dono, prazo e "feito quando".
2. **Marcos de validação**: pelo menos 3, cada um com o sinal de sucesso e o sinal de pivô. O último usa a métrica de Sucesso do cristal.
3. **Contingência**: os gatilhos mensuráveis que ativam o segundo colocado da síntese, os passos do pivô e o que muda em recursos.
4. **Kill switch**: as condições que mandam abandonar o caminho por completo, cada uma com número ou data e com a ação já comprometida. Modelos: "CAC acima de R$ 250 após 30 dias de dados consistentes", "churn acima de 15% por 2 meses seguidos".
5. **Posição antifrágil**: derive do Black Swan as ações e os ativos que valem nas duas direções do evento (dados estruturados, opcionalidade barata, portas de saída). Elas executam qualquer que seja o veredito: são o prêmio de seguro do plano.
6. **Previsões**: pelo menos 3 afirmações que o tempo vai confirmar ou derrubar, no formato métrica + comparador + valor + data. Cada uma com a **fonte** onde o dado será lido e a **confiança** (0.6, 0.8 ou 0.95), que é o que permite medir calibração no re-bench.
7. **`review_at`**: a data do marco decisivo. É quando o re-bench roda.

## Formato

```markdown
# Plano de ação — {nome da decisão}

**Caminho:** {veredito e futuro escolhido}

## Resumo
...

## Ações imediatas
- [ ] **{ação}** — dono: ... · prazo: ... · feito quando: ...

## Marcos de validação
| ID | Marco | Quando | Sinal de sucesso | Sinal de pivô |
|----|-------|--------|------------------|---------------|
| M1 | ... | semana 1 | ... | ... |

## Contingência
- **Gatilhos:** ...
- **Pivô:** ...
- **Recursos:** ...

## Kill switch
- {condição com número ou data} → {ação comprometida}

## Posição antifrágil
- ...

## Recursos e riscos
- **Time / orçamento / prazo:** ...
- **Riscos da análise de consequências e como tratar:** ...
```

```json
{
  "run": "{slug}",
  "decided": "YYYY-MM-DD",
  "o_um": "F3 — {nome}",
  "review_at": "YYYY-MM-DD",
  "predictions": [
    {
      "id": "P1",
      "claim": "{métrica} {comparador} {valor} até {data}",
      "check_by": "YYYY-MM-DD",
      "source": "{arquivo, registro ou consulta onde o dado será lido}",
      "confidence": 0.8
    }
  ],
  "kill_switch": [
    { "condition": "{condição numérica exata}", "action": "{ação comprometida}" }
  ],
  "scores_snapshot": { "F1": 86, "F2": 54 }
}
```

`scores_snapshot` copia a coluna `Final` do ranking, um valor por futuro.

## Concluída quando

- Toda ação imediata tem dono, prazo e "feito quando".
- Há pelo menos 3 marcos e a contingência aponta para o segundo colocado da síntese.
- Toda condição do kill switch tem número ou data e uma ação comprometida.
- A posição antifrágil lista ao menos uma ação que independe do veredito.
- `predictions.json` tem `review_at`, pelo menos 3 previsões completas e o `scores_snapshot` de todos os futuros.
