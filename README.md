# Equipe multiagente para OpenCode

Equipe de 4 agentes IA (Planejador, Developer, Reviewer, Tester) que trabalham
em conjunto dentro do OpenCode. O Planejador divide o pedido em tarefas, o
Developer executa, o Reviewer aprova ou reprova, e o Tester usa o programa no
fim. Nao tem codigo de aplicacao: sao regras + prompts + 1 plugin.

## Como funciona

1. Voce pede algo ao **Planejador** (sessao com agente `planejador`).
2. Planejador divide em tarefas com criterio de pronto e espera seu OK.
3. Com OK, chama o **Developer** (via ferramenta `conversar`) com uma tarefa por vez.
4. Developer edita codigo, roda testes, atualiza `ESTADO.md` e responde.
5. Planejador chama o **Reviewer** (le o diff, responde APROVADO ou REPROVADO). Reprovado volta ao Developer (max 3 tentativas).
6. No fim, chama o **Tester** (usa o programa e relata passos, esperado e obtido).
7. Planejador responde ao usuario com o resultado.

## Papeis

| Papel | Arquivo | O que faz |
| --- | --- | --- |
| Planejador | `.opencode/agents/planejador.md` | Divide, espera OK, chama agentes. Nao programa. |
| Developer | `.opencode/agents/developer.md` | Unico que edita codigo. Roda testes, atualiza ESTADO.md. |
| Reviewer | `.opencode/agents/reviewer.md` | Le diff, pode rodar testes, responde APROVADO/REPROVADO. Nao corrige. |
| Tester | `.opencode/agents/tester.md` | Usa o programa no fim, relata passos/esperado/obtido. Nao corrige. |

## Requisitos

- OpenCode v2.x (testado em v2.6.7)
- Um modelo de IA gratuito ou pago configurado (ex: `kilogateway/kilo-auto-free`, `opencode/deepseek-v4.1-flash-free`)

## Como instalar em um projeto

1. Copie para a raiz do seu projeto:
   - `AGENTS.md`
   - `ESTADO.md`
   - `.opencode/agents/planejador.md`
   - `.opencode/agents/developer.md`
   - `.opencode/agents/reviewer.md`
   - `.opencode/agents/tester.md`
   - `.opencode/plugins/central/index.ts`

2. Edite `AGENTS.md`: crie 4 sessoes no OpenCode (uma para cada papel) e anote os IDs na tabela de sessoes.

3. Edite `ESTADO.md`: limpe o historico, deixe "Tarefa atual: nenhuma" e "Proximo passo: aguardando pedido".

4. Ajuste o `AGENTS.md` se o projeto tiver regras especificas (stack, comandos de teste, etc.).

5. Abra 5 abas no OpenCode apontando para a pasta do projeto:
   - 1 aba com agente `build` (Central, configuracao)
   - 4 abas com os agentes `planejador`, `developer`, `reviewer`, `tester`

6. O plugin `conversar` sera carregado automaticamente (esta em `.opencode/plugins/central/`).

## Estrutura de arquivos

```
projeto/
  AGENTS.md                          # regras da equipe
  ESTADO.md                          # estado curto (tarefa, feito, decisoes)
  .opencode/
    agents/
      planejador.md                  # prompt do Planejador
      developer.md                   # prompt do Developer
      reviewer.md                    # prompt do Reviewer
      tester.md                      # prompt do Tester
    plugins/
      central/
        index.ts                     # plugin que registra a ferramenta conversar
```

## Ferramenta conversar

O plugin registra a ferramenta `conversar(sessionID, mensagem, tempoLimiteSegundos?)` que permite ao Planejador enviar mensagens para outras sessoes e esperar a resposta. Se a sessao de destino estiver ocupada, a mensagem entra na fila (nao interrompe). Recusa mensagem para a propria sessao e ciclos de espera.

## Regras importantes

- Nunca push.
- Nunca afrouxar teste.
- Maximo de 3 tentativas por tarefa; ao atingir o limite, pare e chame o usuario.
- So o Planejador usa `conversar`; os outros apenas respondem.
- Apos compactacao, releia AGENTS.md e ESTADO.md.

## Requisitos

- OpenCode v2.x
- Um modelo de IA configurado (gratuito ou pago)

## Licenca

Uso livre. Adapte conforme necessidade.