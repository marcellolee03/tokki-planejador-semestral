import { randomUUID } from 'node:crypto'
import { link, mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { dirname, resolve } from 'node:path'
import { applyEdits, modify } from 'jsonc-parser'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { motivoParaRecusarInclusao, type CalendarioSalvo } from '../src/models/Calendario.ts'
import {
  codigosDasDisciplinasConcluidas,
  mesmoCodigo,
  motivoParaRecusarConclusao,
  type Disciplina,
  type RegistroDisciplina,
} from '../src/models/Disciplina.ts'

type DisciplinaSalva = Omit<Disciplina, 'concluida'> & { concluida?: unknown }
type CampoMarcacao = 'concluida' | 'selecionada'
type RecusaOperacao = { erro: string; codigo: 'inclusao_recusada' | 'conclusao_recusada' }
type DadosResposta = RegistroDisciplina[] | CalendarioSalvo | { concluida: boolean } | { selecionada: boolean } | { erro: string } | RecusaOperacao
type StatusGravacao = 200 | 404 | 409
type ResultadoGravacao = StatusGravacao | RecusaOperacao

const rotaDisciplinas = '/api/disciplinas'
const rotaCalendario = '/api/calendario'
const nomeArquivoCalendario = 'calendario.json'

function chaveDaDisciplina({ nome, semestre, professor, horarios }: DisciplinaSalva): string {
  return JSON.stringify([nome, semestre, professor, horarios.map(({ dia, turno, bloco }) => [dia, turno, bloco])])
}

function criarRegistroDisciplina(disciplina: DisciplinaSalva): RegistroDisciplina {
  return {
    chave: chaveDaDisciplina(disciplina),
    disciplina: { ...disciplina, concluida: disciplina.concluida === true },
  }
}

function responder(resposta: ServerResponse, status: number, dados: DadosResposta): void {
  resposta.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  resposta.end(JSON.stringify(dados))
}

async function lerPedido(requisicao: IncomingMessage, campo: CampoMarcacao): Promise<{ chave: string; marcada: boolean } | null> {
  let corpo = ''

  requisicao.setEncoding('utf8')
  for await (const trecho of requisicao.iterator({ destroyOnReturn: false })) {
    corpo += trecho
    if (Buffer.byteLength(corpo) > 8192) return null
  }

  try {
    const pedido: unknown = JSON.parse(corpo)
    if (
      typeof pedido === 'object' && pedido !== null &&
      'chave' in pedido && typeof pedido.chave === 'string'
    ) {
      const valor = (pedido as Record<string, unknown>)[campo]
      if (typeof valor === 'boolean') return { chave: pedido.chave, marcada: valor }
    }
  } catch {
    // O corpo recebido não contém JSON válido.
  }

  return null
}

function temCodigo(erro: unknown, codigo: string): boolean {
  return erro instanceof Error && 'code' in erro && erro.code === codigo
}

async function gravarArquivo(arquivo: string, atualizado: string, operacao: 'criar' | 'substituir' = 'substituir'): Promise<void> {
  const temporario = `${arquivo}.${randomUUID()}.tmp`
  const modo = operacao === 'substituir' ? (await stat(arquivo)).mode & 0o777 : undefined

  try {
    await writeFile(temporario, atualizado, { flag: 'wx', mode: modo })
    if (operacao === 'criar') {
      await link(temporario, arquivo)
    } else {
      await rename(temporario, arquivo)
    }
  } finally {
    await unlink(temporario).catch((erro: unknown) => {
      if (!temCodigo(erro, 'ENOENT')) throw erro
    })
  }
}

async function gravarConclusao(
  arquivo: string,
  arquivoCalendario: string,
  chave: string,
  concluida: boolean,
): Promise<ResultadoGravacao> {
  const original = await readFile(arquivo, 'utf8')
  const disciplinas = JSON.parse(original) as DisciplinaSalva[]
  const registros = disciplinas.map(criarRegistroDisciplina)
  const indices = registros.flatMap((registro, indice) => (
    registro.chave === chave ? [indice] : []
  ))

  if (indices.length === 0) return 404
  if (indices.length > 1) return 409

  const calendario = await lerCalendario(arquivoCalendario)
  const selecionadas = new Set(calendario.disciplinas)
  const registrosNoCalendario = registros.filter((registro) => selecionadas.has(registro.chave))
  const registroAlvo = registros[indices[0]]
  const erro = motivoParaRecusarConclusao(registroAlvo, concluida, registros, registrosNoCalendario)
  if (erro) return { erro, codigo: 'conclusao_recusada' }

  const indicesParaAtualizar = registros.flatMap((registro, indice) => (
    indice === indices[0] || mesmoCodigo(registro.disciplina, registroAlvo.disciplina) ? [indice] : []
  ))

  let atualizado = original
  for (const indice of indicesParaAtualizar) {
    atualizado = applyEdits(atualizado, modify(atualizado, [indice, 'concluida'], concluida, {}))
  }
  if (atualizado !== original) await gravarArquivo(arquivo, atualizado)

  return 200
}

async function lerCalendario(arquivo: string): Promise<CalendarioSalvo> {
  const conteudo = await readFile(arquivo, 'utf8').catch(async (erro: unknown) => {
    if (!temCodigo(erro, 'ENOENT')) throw erro

    await mkdir(dirname(arquivo), { recursive: true })
    await gravarArquivo(arquivo, '{\n  "disciplinas": []\n}\n', 'criar').catch((erro: unknown) => {
      if (!temCodigo(erro, 'EEXIST')) throw erro
    })
    return readFile(arquivo, 'utf8')
  })
  const dados: unknown = JSON.parse(conteudo)

  if (
    typeof dados === 'object' && dados !== null && 'disciplinas' in dados &&
    Array.isArray(dados.disciplinas) && dados.disciplinas.every((chave) => typeof chave === 'string')
  ) {
    return { disciplinas: dados.disciplinas }
  }

  throw new Error(`Formato inválido em ${nomeArquivoCalendario}.`)
}

async function gravarSelecao(arquivo: string, arquivoDisciplinas: string, chave: string, selecionada: boolean): Promise<ResultadoGravacao> {
  const calendario = await lerCalendario(arquivo)
  const selecionadas = new Set(calendario.disciplinas)
  if (selecionadas.has(chave) === selecionada) return 200

  if (selecionada) {
    const disciplinas = JSON.parse(await readFile(arquivoDisciplinas, 'utf8')) as DisciplinaSalva[]
    const registros = disciplinas.map(criarRegistroDisciplina)
    const correspondencias = registros.filter((registro) => registro.chave === chave)
    if (correspondencias.length === 0) return 404
    if (correspondencias.length > 1) return 409

    const registrosNoCalendario = registros.filter((registro) => selecionadas.has(registro.chave))
    const codigosConcluidos = codigosDasDisciplinasConcluidas(registros)
    const erro = motivoParaRecusarInclusao(correspondencias[0], registrosNoCalendario, codigosConcluidos, registros)
    if (erro) return { erro, codigo: 'inclusao_recusada' }

    selecionadas.add(chave)
  } else {
    selecionadas.delete(chave)
  }

  await gravarArquivo(arquivo, `${JSON.stringify({ disciplinas: [...selecionadas] }, null, 2)}\n`)

  return 200
}

export default function disciplinasApi(): Plugin {
  let gravacaoAnterior: Promise<ResultadoGravacao | void> = Promise.resolve()

  function configurar(servidor: ViteDevServer | PreviewServer): void {
    const arquivoDisciplinas = resolve(servidor.config.root, 'data', 'disciplinas.json')
    const arquivoCalendario = resolve(servidor.config.root, 'data', nomeArquivoCalendario)

    servidor.middlewares.use(async (requisicao, resposta, next) => {
      const rota = requisicao.url?.split('?')[0]
      if (rota !== rotaDisciplinas && rota !== rotaCalendario) return next()
      const calendario = rota === rotaCalendario

      try {
        if (requisicao.method === 'GET') {
          await gravacaoAnterior
          if (calendario) {
            return responder(resposta, 200, await lerCalendario(arquivoCalendario))
          }

          const disciplinas = JSON.parse(await readFile(arquivoDisciplinas, 'utf8')) as DisciplinaSalva[]
          return responder(resposta, 200, disciplinas.map(criarRegistroDisciplina))
        }

        if (requisicao.method !== 'PUT') {
          resposta.setHeader('Allow', 'GET, PUT')
          return responder(resposta, 405, { erro: 'Método indisponível.' })
        }

        const { origin, host, 'content-type': tipo } = requisicao.headers
        if (origin && origin !== `http://${host}` && origin !== `https://${host}`) {
          return responder(resposta, 403, { erro: 'Origem inválida.' })
        }
        if (tipo?.split(';')[0].trim() !== 'application/json') {
          return responder(resposta, 415, { erro: 'Envie os dados em JSON.' })
        }

        const pedido = await lerPedido(requisicao, calendario ? 'selecionada' : 'concluida')
        if (!pedido) return responder(resposta, 400, { erro: 'Marcação inválida.' })

        const { chave, marcada } = pedido
        const gravacao = gravacaoAnterior.then(() => calendario
          ? gravarSelecao(arquivoCalendario, arquivoDisciplinas, chave, marcada)
          : gravarConclusao(arquivoDisciplinas, arquivoCalendario, chave, marcada))
        gravacaoAnterior = gravacao.catch(() => {})
        const resultado = await gravacao

        if (typeof resultado === 'object') return responder(resposta, 409, resultado)
        if (resultado === 404) return responder(resposta, resultado, { erro: 'Disciplina não encontrada.' })
        if (resultado === 409) return responder(resposta, resultado, { erro: 'Há mais de uma disciplina com os mesmos dados.' })

        return responder(resposta, 200, calendario ? { selecionada: marcada } : { concluida: marcada })
      } catch (erro) {
        const mensagem = erro instanceof Error ? erro.message : String(erro)
        const nomeArquivo = calendario ? nomeArquivoCalendario : 'disciplinas.json'
        servidor.config.logger.error(`Falha ao acessar ${nomeArquivo}: ${mensagem}`)
        return responder(resposta, 500, { erro: calendario
          ? 'Não foi possível acessar o arquivo do calendário.'
          : 'Não foi possível acessar o arquivo de disciplinas.' })
      }
    })
  }

  return {
    name: 'academia-disciplinas',
    configureServer: configurar,
    configurePreviewServer: configurar,
  }
}
