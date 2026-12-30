# Equipe multiagente para OpenCode

Equipe de 4 agentes IA (Planejador, Developer, Reviewer, Tester) que trabalham
em conjunto dentro do OpenCode. O Planejador divide o pedido em tarefas, o
Developer executa, o Reviewer aprova ou reprova, e o Tester usa o programa no
fim. Não tem código de aplicação: são regras + prompts + 1 plugin.

## Como funciona

1. Você pede algo ao **Planejador** (sessão com agente `planejador`).
2. Planejador divide em tarefas com critério de pronto e espera seu OK.
3. Com OK, chama o **Developer** (via ferramenta `conversar`) com uma tarefa por vez.
4. Developer edita código, roda testes, atualiza `ESTADO.md` e responde.
5. Planejador chama o **Reviewer** (lê o diff, responde APROVADO ou REPROVADO). Reprovado volta ao Developer (máx. 3 tentativas).
6. No fim, chama o **Tester** (usa o programa e relata passos, esperado e obtido).
7. Planejador responde ao usuário com o resultado.

## Papéis

| Papel | Arquivo | O que faz |
| --- | --- | --- |
| Planejador | `.opencode/agents/planejador.md` | Divide, espera OK, chama agentes. Não programa. |
| Developer | `.opencode/agents/developer.md` | Único que edita código. Roda testes, atualiza ESTADO.md. |
| Reviewer | `.opencode/agents/reviewer.md` | Lê diff, pode rodar testes, responde APROVADO/REPROVADO. Não corrige. |
| Tester | `.opencode/agents/tester.md` | Usa o programa no fim, relata passos/esperado/obtido. Não corrige. |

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

2. Edite `AGENTS.md`: crie 4 sessões no OpenCode (uma para cada papel) e anote os IDs na tabela de sessões.

3. Edite `ESTADO.md`: limpe o histórico, deixe "Tarefa atual: nenhuma" e "Próximo passo: aguardando pedido".

4. Ajuste o `AGENTS.md` se o projeto tiver regras específicas (stack, comandos de teste, etc.).

5. Abra 5 abas no OpenCode apontando para a pasta do projeto:
   - 1 aba com agente `build` (Central, configuração)
   - 4 abas com os agentes `planejador`, `developer`, `reviewer`, `tester`

6. O plugin `conversar` será carregado automaticamente (está em `.opencode/plugins/central/`).

## Estrutura de arquivos

```
projeto/
  AGENTS.md                          # regras da equipe
  ESTADO.md                          # estado curto (tarefa, feito, decisões)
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

O plugin registra a ferramenta `conversar(sessionID, mensagem, tempoLimiteSegundos?)` que permite ao Planejador enviar mensagens para outras sessões e esperar a resposta. Se a sessão de destino estiver ocupada, a mensagem entra na fila (não interrompe). Recusa mensagem para a própria sessão e ciclos de espera.

## Regras importantes

- Nunca push.
- Nunca afrouxar teste.
- Máximo de 3 tentativas por tarefa; ao atingir o limite, pare e chame o usuário.
- Só o Planejador usa `conversar`; os outros apenas respondem.
- Após compactação, releia AGENTS.md e ESTADO.md.

## Licença

Este projeto está sob a licença MIT. Veja o arquivo LICENSE para mais detalhes.
