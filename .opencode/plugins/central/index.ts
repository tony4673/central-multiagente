import { Plugin } from "@opencode/plugin"

// Tempo maximo padrao esperando a resposta de outra sessao: 10 minutos.
const TEMPO_LIMITE_PADRAO_SEGUNDOS = 600

// Session.prompt devolve a mensagem de usuario criada (Session.Inbox.User).
    // Guardamos o id que ela devolveu para localizar EXATAMENTE a minha mensagem no
    // contexto; nunca usamos a ultima mensagem generica, para nao devolver texto de outra.
    function idDaMensagemEnviada(retorno: any): string {
      const direto = retorno?.id
      const dentro = retorno?.data?.id
      if (typeof direto === "string" && direto) return direto
      if (typeof dentro === "string" && dentro) return dentro
      return ""
    }

    function eUsuario(mensagem: any): boolean {
      return mensagem?.type === "user" || mensagem?.role === "user"
    }

    // Ultimo texto do assistente apos a minha mensagem e antes da proxima mensagem de usuario.
    function textoDaUltimaAssistant(mensagens: any[], indiceMinha: number): string {
      let ultimo = ""
      for (let i = indiceMinha + 1; i < mensagens.length; i++) {
        const mensagem = mensagens[i]
        if (!mensagem) continue
        if (eUsuario(mensagem)) break
        if (mensagem.type !== "assistant" && mensagem.role !== "assistant") continue
        if (!Array.isArray(mensagem.content)) continue
        const partes = mensagem.content
          .filter((parte: any) => parte?.type === "text" && typeof parte.text === "string" && parte.text.trim())
          .map((parte: any) => parte.text.trim())
        if (partes.length) ultimo = partes.join("\n")
      }
      return ultimo
    }

export default Plugin.define({
  id: "central",
  async setup(ctx) {
    // Contagem de esperas por par origem-destino: origem -> destino -> quantas chamadas
    // estao esperando por aquele destino. Serve para recusar chamadas que criariam
    // espera circular (ex.: A espera B e B tenta falar com A) e para liberar a contagem
    // quando ela chega a zero.
    const esperas = new Map<string, Map<string, number>>()

    function adicionarEspera(de: string, para: string) {
      const porDestino = esperas.get(de) ?? new Map<string, number>()
      porDestino.set(para, (porDestino.get(para) ?? 0) + 1)
      esperas.set(de, porDestino)
    }

    function removerEspera(de: string, para: string) {
      const porDestino = esperas.get(de)
      if (!porDestino) return
      const atual = porDestino.get(para) ?? 0
      if (atual <= 1) porDestino.delete(para)
      else porDestino.set(para, atual - 1)
      if (porDestino.size === 0) esperas.delete(de)
    }

    // true se adicionar "de -> para" fecharia um ciclo no grafo de esperas.
    function criaCiclo(de: string, para: string): boolean {
      if (de === para) return true
      const vistos = new Set<string>([para])
      const fila = [para]
      while (fila.length > 0) {
        const atual = fila.shift() as string
        if (atual === de) return true
        const porDestino = esperas.get(atual)
        if (!porDestino) continue
        for (const [alvo, contagem] of porDestino) {
          if (contagem <= 0) continue
          if (!vistos.has(alvo)) {
            vistos.add(alvo)
            fila.push(alvo)
          }
        }
      }
      return false
    }

    await ctx.tool.transform((editor) => {
      editor.add({
        name: "conversar",
        description:
          "Envia uma mensagem para outra sessao do OpenCode (pelo sessionID) e espera a resposta final dela. " +
          "Se a sessao de destino estiver ocupada, a mensagem entra na fila e so e entregue quando ela terminar o trabalho atual, sem interromper. " +
          "Recusa mensagem para a propria sessao e mensagem que criaria espera circular (destino esperando voce ou cadeia de esperas). " +
          "Tempo limite padrao de 600 segundos (10 minutos), ajustavel em tempoLimiteSegundos (1 a 600). " +
          "Use esta ferramenta para conversar com outra sessao, sem rodar comandos no shell.",
        input: {
          type: "object",
          properties: {
            sessionID: {
              type: "string",
              description: "ID da sessao de destino (formato ses_...)",
            },
            mensagem: {
              type: "string",
              description: "Mensagem a enviar para a outra sessao",
            },
            tempoLimiteSegundos: {
              type: "integer",
              minimum: 1,
              maximum: TEMPO_LIMITE_PADRAO_SEGUNDOS,
              description: "Tempo maximo de espera em segundos (padrao 600, maximo 600)",
            },
          },
          required: ["sessionID", "mensagem"],
          additionalProperties: false,
        },
        execute: async (input: any, context: any) => {
          const sessionID = String(input?.sessionID ?? "")
          const mensagem = String(input?.mensagem ?? "")
          const minhaSessao = String(context?.sessionID ?? "")
          if (!sessionID.startsWith("ses_") || !mensagem.trim()) {
            return { content: "Informe sessionID (ses_...) e mensagem." }
          }
          if (!minhaSessao) {
            return { content: "Erro: nao consegui identificar a sessao de origem; nao enviei a mensagem." }
          }
          if (sessionID === minhaSessao) {
            return { content: "Recusado: nao envio mensagem para a propria sessao; nada foi enviado." }
          }
          if (criaCiclo(minhaSessao, sessionID)) {
            return {
              content: `Recusado: a sessao ${sessionID} esta esperando por voce (ou a cadeia de esperas ficaria circular); nada foi enviado.`,
            }
          }

          const tempoLimiteSegundos =
            typeof input?.tempoLimiteSegundos === "number" && Number.isFinite(input.tempoLimiteSegundos)
              ? Math.min(Math.max(Math.floor(input.tempoLimiteSegundos), 1), TEMPO_LIMITE_PADRAO_SEGUNDOS)
              : TEMPO_LIMITE_PADRAO_SEGUNDOS

          const controle = new AbortController()
          let estourouTempo = false
          const aoCancelarContexto = () => controle.abort()
          context?.signal?.addEventListener?.("abort", aoCancelarContexto, { once: true })
          const relogio = setTimeout(() => {
            estourouTempo = true
            controle.abort()
          }, tempoLimiteSegundos * 1000)
          const opcoes = { signal: controle.signal }

          adicionarEspera(minhaSessao, sessionID)
          try {
            // delivery "queue": se a sessao estiver ocupada, espera ela ficar livre.
            const criada = await ctx.session.prompt({ sessionID, text: mensagem, delivery: "queue" }, opcoes)

            // Guarda o que prompt devolveu e localiza a MINHA mensagem no contexto
            // pelo id que ele devolveu (nao a ultima mensagem, para nao misturar).
            const idEnviada = idDaMensagemEnviada(criada)
            if (!idEnviada) {
              return {
                content: `Erro: session.prompt devolveu uma mensagem sem id, nao consegui identificar a minha mensagem na sessao ${sessionID}; nada foi devolvido.`,
              }
            }

            await ctx.session.wait({ sessionID }, opcoes)
            const depois = await ctx.session.context({ sessionID }, opcoes)
            const indiceMinha = depois.findIndex((m: any) => (m?.id ?? "") === idEnviada)
            if (indiceMinha < 0) {
              return {
                content: `Erro: nao encontrei a minha mensagem (id ${idEnviada}) no contexto da sessao ${sessionID}; nao devolvo texto de outra.`,
              }
            }
            const resposta = textoDaUltimaAssistant(depois, indiceMinha)
            if (!resposta) {
              return {
                content: `Erro: a sessao ${sessionID} nao devolveu texto depois da minha mensagem; nao devolvo texto de outra.`,
              }
            }
            return { content: resposta }
          } catch (erro: any) {
            if (estourouTempo) {
              return {
                content: `Tempo limite de ${tempoLimiteSegundos} segundo(s) esperando a resposta da sessao ${sessionID}. A mensagem pode ainda ser executada na sessao de destino e nao deve ser reenviada sem conferir a sessao de destino.`,
              }
            }
            if (context?.signal?.aborted) {
              return {
                content: `Cancelado: a espera foi interrompida. A mensagem pode ainda ser executada na sessao de destino e nao deve ser reenviada sem conferir a sessao de destino.`,
              }
            }
            return { content: `Erro ao conversar com a sessao ${sessionID}: ${erro?.message ?? String(erro)}` }
          } finally {
            clearTimeout(relogio)
            context?.signal?.removeEventListener?.("abort", aoCancelarContexto)
            removerEspera(minhaSessao, sessionID)
          }
        },
      })
    })
  },
})
