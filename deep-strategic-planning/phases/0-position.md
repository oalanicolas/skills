# Fase 0 — Posição de mercado

Diga onde o projeto está em relação ao mercado e para onde pode ir, e grave em `outputs/strategic/{slug}/00-position.md`. O usuário vai decidir com esta resposta: uma **verdade incômoda** vale mais que um elogio.

Duas regras atravessam a fase inteira:

- **Construído, não prometido.** Vale o que está implementado e funcionando. README, roadmap e docs dizem o que alguém pretendia; onde eles divergem do código, a divergência é um achado.
- **Toda afirmação carrega sua base**: `verificado` (você viu no código, rodou, ou leu na fonte primária), `inferido` (conclusão sua a partir de evidência, que você cita) ou `não verificado` (não deu para conferir, e você diz por quê). Uma lacuna declarada é resultado; uma lacuna preenchida com suposição é defeito.

## Entrada

- **A decisão que a resposta alimenta** (ex.: onde investir os próximos 3 meses).
- **Contexto**: o que o projeto é, para quem, em que estágio.
- **Concorrentes ou categorias** que o usuário já conhece.
- **Horizonte** dos futuros (padrão: 12 meses).

Peça o que faltar, tudo de uma vez. A lista de concorrentes pode vir vazia: achá-los é parte do trabalho.

## Passos

1. **Inventarie o construído.** Explore o repositório a partir do que executa: pontos de entrada, rotas, comandos, testes, o que está ligado de ponta a ponta. Rode testes e build quando for barato. Para cada capacidade, registre o estado e a evidência (`caminho:linha`, ou o comando e sua saída):
   - `funciona`: ligada de ponta a ponta, e você viu rodar ou viu teste que a cobre;
   - `parcial`: existe código, mas falta ligação, teste ou um pedaço do fluxo;
   - `só prometido`: aparece em README, roadmap ou docs e não tem código que a sustente.

   Percorra README, roadmap e docs por último, só para colher promessas: cada capacidade anunciada entra no inventário com um dos três estados.
2. **Pesquise o mercado na web**, capacidade por capacidade, a partir do inventário. Cubra os concorrentes citados e os que a pesquisa revelar. Prefira a fonte que é dona do fato (documentação, changelog, página de preços, release notes, repositório) a um texto de terceiros sobre ela. Registre cada fonte com URL e **data de publicação**; este mercado muda em semanas, então fonte com mais de 90 dias entra marcada como `antiga`, e fonte sem data, como `sem data`. Concorrentes independentes podem ser pesquisados em paralelo por subagentes.
3. **Compare por capacidade.** Uma linha por capacidade que importa para a decisão: nosso estado com evidência, o melhor concorrente com fonte, a posição (`à frente`, `empatado`, `atrás`) e a base. Capacidade que os concorrentes têm e o projeto não tem também entra, como `atrás`.
4. **Teste cada vantagem.** Para cada `à frente`: é **difícil de copiar** ou **replicável em semanas** por um concorrente com mais recurso? Diga o que sustenta a resposta. Dados próprios, distribuição, integrações profundas e conhecimento acumulado demoram a copiar; uma funcionalidade sozinha, não.
5. **Projete os futuros.** Os 2 ou 3 mais prováveis no horizonte. Para cada um: o que precisa ser verdade para acontecer e os sinais precoces de que está acontecendo.
6. **Faça as apostas.** Exatamente 3, em ordem de prioridade. Cada uma com: o que fazer, por que agora, o que ela custa e que evidência a derrubaria.
7. **Abra o relatório pelas verdades incômodas**: os 2 a 4 achados que o usuário menos gostaria de ler e mais precisa saber.

Sem ferramenta de busca na web, faça os passos 1 e 7, diga que a comparação de mercado não pôde ser verificada e pare aí.

## Formato

```markdown
# Posição de mercado — {projeto}

**Data:** YYYY-MM-DD · **Decisão que alimenta:** ... · **Horizonte:** 12 meses

## Verdades incômodas
- ...

## O que o projeto faz hoje
{poucas linhas, só o que está em estado `funciona`}

## Inventário
| Capacidade | Estado | Evidência |
|------------|--------|-----------|
| ... | funciona | `src/x.ts:42`; `npm test` passa |
| ... | só prometido | README § Roadmap; nenhum código |

## Prometido × construído
- {cada divergência, com as duas evidências}

## Comparação por capacidade
| ID | Capacidade | Nós (evidência) | Melhor concorrente (fonte) | Posição | Base |
|----|------------|-----------------|----------------------------|---------|------|
| C1 | ... | funciona — `src/x.ts:42` | {nome}: ... [S1] | à frente | verificado |
| C2 | ... | parcial — `src/y.ts:10` | {nome}: ... [S3] | atrás | inferido |

## Vantagens
| ID | Vantagem | Difícil de copiar? | O que sustenta |
|----|----------|--------------------|----------------|
| C1 | ... | difícil | ... |

## Futuros em {horizonte}
### {nome do futuro}
- **Precisa ser verdade:** ...
- **Sinais precoces:** ...

## Apostas
| ID | Aposta | Por que agora | Custo | O que a derrubaria |
|----|--------|---------------|-------|--------------------|
| B1 | ... | ... | ... | ... |
| B2 | ... | ... | ... | ... |
| B3 | ... | ... | ... | ... |

## Não verificado
- {o que não deu para conferir e por quê; ou "nada"}

## Fontes
| ID | Fonte | URL | Data | Nota |
|----|-------|-----|------|------|
| S1 | ... | https://... | 2026-11-02 | |
| S2 | ... | https://... | 2026-06-10 | antiga |
```

`Posição` é `à frente`, `empatado` ou `atrás`. `Base` é `verificado`, `inferido` ou `não verificado`. Toda fonte citada no texto aparece em Fontes pelo ID.

## Concluída quando

- Toda capacidade anunciada em README, roadmap ou docs está no inventário com estado e evidência.
- Toda linha da comparação tem evidência do nosso lado, fonte do outro, posição e base.
- Toda linha `à frente` tem veredito de copiabilidade com sustentação.
- Há 2 ou 3 futuros, cada um com o que precisa ser verdade, e exatamente 3 apostas ordenadas.
- Toda fonte tem URL e data (ou a marca `sem data`); as com mais de 90 dias estão marcadas `antiga`.
- A seção "Não verificado" lista as lacunas, e nenhuma afirmação do relatório depende de algo que está nela sem dizer isso.
