import type { Horario } from './Horario'

export interface Disciplina {
  codigo: string | null
  prereq: string | null
  prereqNome?: string
  nome: string
  semestre: string
  professor: string
  horarios: Horario[]
  concluida: boolean
}

export interface RegistroDisciplina {
  chave: string
  disciplina: Disciplina
}

export function mesmoCodigo(
  disciplinaA: Pick<Disciplina, 'codigo'>,
  disciplinaB: Pick<Disciplina, 'codigo'>,
) {
  return disciplinaA.codigo != null && disciplinaA.codigo === disciplinaB.codigo
}

export function codigosDasDisciplinasConcluidas(registros: readonly RegistroDisciplina[]) {
  const codigos = new Set<string>()

  for (const { disciplina: { codigo, concluida } } of registros) {
    if (concluida && codigo != null) codigos.add(codigo)
  }

  return codigos
}

export function temPreRequisitoPendente({ prereq }: Disciplina, codigosConcluidos: ReadonlySet<string>) {
  return prereq != null && !codigosConcluidos.has(prereq)
}

export function nomeDoPreRequisito(
  disciplina: Disciplina,
  registros: readonly RegistroDisciplina[],
) {
  if (disciplina.prereq == null) return undefined
  const encontrada = registros.find((registro) => registro.disciplina.codigo === disciplina.prereq)
  return encontrada?.disciplina.nome ?? disciplina.prereqNome
}

export function mensagemPreRequisitoPendente(
  disciplina: Disciplina,
  registros: readonly RegistroDisciplina[],
) {
  const codigo = disciplina.prereq ?? ''
  const nome = nomeDoPreRequisito(disciplina, registros)
  return nome
    ? `É preciso concluir a disciplina de pré-requisito: ${formatarNome(nome)} (${codigo})`
    : `É preciso concluir a disciplina de pré-requisito: ${codigo}`
}

function nomesUnicos(registros: readonly RegistroDisciplina[]) {
  return [...new Set(registros.map(({ disciplina }) => formatarNome(disciplina.nome)))]
}

export function motivoParaRecusarConclusao(
  registro: RegistroDisciplina,
  concluida: boolean,
  todosRegistros: readonly RegistroDisciplina[],
  registrosNoCalendario: readonly RegistroDisciplina[],
) {
  if (concluida) {
    const codigosConcluidos = codigosDasDisciplinasConcluidas(todosRegistros)
    if (temPreRequisitoPendente(registro.disciplina, codigosConcluidos)) {
      return mensagemPreRequisitoPendente(registro.disciplina, todosRegistros)
    }

    const noCalendario = registrosNoCalendario.some((item) => (
      item.chave === registro.chave || mesmoCodigo(item.disciplina, registro.disciplina)
    ))
    if (noCalendario) {
      return 'Remova esta disciplina do calendário antes de marcá-la como concluída.'
    }

    return ''
  }

  const codigo = registro.disciplina.codigo
  if (codigo == null) return ''

  const dependentesNoCalendario = nomesUnicos(
    registrosNoCalendario.filter(({ disciplina }) => disciplina.prereq === codigo),
  )
  if (dependentesNoCalendario.length > 0) {
    return `Não é possível desmarcar: esta disciplina é pré-requisito de ${dependentesNoCalendario.join(', ')} no calendário.`
  }

  const dependentesConcluidas = nomesUnicos(
    todosRegistros.filter(({ disciplina }) => disciplina.concluida && disciplina.prereq === codigo),
  )
  if (dependentesConcluidas.length > 0) {
    return `Não é possível desmarcar: esta disciplina é pré-requisito de ${dependentesConcluidas.join(', ')} já concluída${dependentesConcluidas.length > 1 ? 's' : ''}.`
  }

  return ''
}

const conectivos = new Set(['a', 'as', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'na', 'nas', 'no', 'nos', 'o', 'os', 'para', 'por'])

export function formatarNome(texto: string) {
  return texto.trim().toLocaleLowerCase('pt-BR').replace(/(\p{L})([\p{L}\p{M}]*)/gu, (palavra, inicial, restante, posicao) => {
    if (/^[ivx]+$/.test(palavra)) return palavra.toUpperCase()
    if (posicao > 0 && conectivos.has(palavra)) return palavra
    return inicial.toLocaleUpperCase('pt-BR') + restante
  })
}
