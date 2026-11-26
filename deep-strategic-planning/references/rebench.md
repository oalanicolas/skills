# Re-bench

Roda na data `review_at`, semanas ou meses depois da decisão. É o que diz se as notas desta skill valem alguma coisa: sem ele, o método produz previsões e nunca aprende com elas.

## Passos

1. Leia `predictions.json` (runs antigas: `predictions.yaml`) e os artefatos da run original em `docs/strategic/{slug}/rascunho/` (run ainda não selada: na raiz). Se só existe o `report.html`, extraia-os antes: `node {SKILL_DIR}/scripts/build-report.mjs --extract docs/strategic/{slug}/report.html`.
2. **Julgue cada previsão**: `HELD`, `FAILED` ou `UNRESOLVED`, com uma linha de evidência lida na `source` declarada. Se a fonte não existe mais, é `UNRESOLVED` e você diz por quê.
3. **Confira o kill switch**: alguma condição foi atingida? A ação comprometida foi executada? Condição atingida sem ação executada é o achado mais valioso do re-bench: registre-o com destaque.
4. **Calibre.**
   - Para cada previsão resolvida, calcule o Brier: `(confiança − resultado)²`, com resultado 1 para HELD e 0 para FAILED. A média da run mostra se o método superestima.
   - Para cada futuro de nota alta que falhou, ou de nota baixa que aconteceu, identifique a **lente** que errou e por quê.
5. **Proponha emendas.** Um erro de lente que se repete entre runs vira proposta de mudança em `scoring-methodology.md`. O usuário aprova antes de qualquer edição.
6. Grave `docs/strategic/{slug}/06-rebench.md` e apresente ao usuário o placar, o Brier médio e as emendas propostas.

## Formato

```markdown
# Re-bench — {nome da decisão}

**Decidido em:** ... · **Revisado em:** ... · **Brier médio:** 0.XX

## Previsões
| ID | Previsão | Confiança | Resultado | Evidência | Brier |
|----|----------|-----------|-----------|-----------|-------|

## Kill switch
| Condição | Atingida? | Ação executada? |
|----------|-----------|-----------------|

## Calibração das notas
- **F? (nota X, resultado real ...):** lente que errou e por quê

## Emendas propostas
- ...
```

## Concluído quando

- Toda previsão tem veredito e evidência.
- Toda condição do kill switch tem as duas respostas.
- O Brier médio está calculado sobre as previsões resolvidas.
- Cada discrepância entre nota e resultado nomeia uma lente.
