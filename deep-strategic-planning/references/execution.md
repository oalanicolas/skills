# Execução com subagentes

Como o orquestrador dispara as fases, o que faz quando um disparo falha e como funciona o modo `--multi-vendor`.

## O brief

Cada subagente começa do zero. O brief leva só o que ele não acha no disco:

```
Você executa a fase {N} de uma análise estratégica.
Pasta da run: {caminho absoluto de outputs/strategic/{slug}}
Instruções: leia {SKILL_DIR}/phases/{arquivo da fase} e siga-o por inteiro.
{Se a pasta tem 00-position.md: "Leia também 00-position.md: é a base de fatos da run."}
{Fase 0: a decisão que a resposta alimenta, o contexto do projeto, o caminho do repositório, os concorrentes conhecidos e o horizonte.}
{Fase 1: o pedido do usuário, as respostas já coletadas, o tier e o caminho de análises anteriores.}
{Fase 3: "Seu cluster é {nome}."}
Ao terminar, responda com o caminho do artefato e três linhas de resumo.
```

O arquivo da fase já aponta para as referências que ela usa. Mantenha o brief curto assim: um brief que resume as instruções vira uma segunda versão delas.

## Fase 0 em duas frentes

O inventário do repositório vem primeiro e sozinho: quem lê o código não deve estar olhando o mercado, para não enxergar no projeto o que os concorrentes têm. Com o inventário gravado, a pesquisa de mercado pode se dividir em subagentes paralelos, um por concorrente ou categoria, cada um devolvendo fatos com URL e data. A comparação, as vantagens, os futuros e as apostas ficam com um único executor, que lê tudo.

## Fase 3 em paralelo

Dispare os três clusters na mesma mensagem e espere os três terminarem antes do gate. Cada cluster recebe só o cristal e os futuros; nenhum vê o arquivo do outro.

## Quando um disparo falha

O disco é a verdade, o status do subagente não.

1. **Primeira falha** → confira a pasta: o artefato pode ter sido gravado antes de o subagente cair. Se existe, rode o gate. Se não, dispare de novo.
2. **Segunda falha igual** → o problema costuma ser o ambiente, não o brief (contexto herdado grande demais, limite de API). Troque para um executor de contexto limpo.
3. **Terceira falha igual** → execute a fase você mesmo (`--inline`). O método vale mais que o encanamento.

Uma run pode misturar fases por subagente e fases inline; o que a mantém coerente são os arquivos.

## Modo `--multi-vendor`

Três instâncias do mesmo modelo compartilham vieses: clusters diferentes não são juízes diferentes. Neste modo, rode a fase 3 com mais de um fornecedor, usando a CLI de outro modelo disponível na máquina (Codex, Gemini e similares):

- um fornecedor por cluster, ou
- o mesmo cluster em dois fornecedores, gravando o segundo como `03a-fundamentals.{fornecedor}.md`.

**Divergência entre fornecedores é sinal.** Todo par de ajustes com sinais opostos sobre o mesmo futuro entra na seção Contradições da síntese, com o mesmo tratamento das demais.

Sem outra CLI disponível, diga isso ao usuário e siga com um fornecedor só.
