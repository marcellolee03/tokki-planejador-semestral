import { mensagemPreRequisitoPendente, mesmoCodigo, temPreRequisitoPendente, type RegistroDisciplina } from './Disciplina.ts'

export const TIPO_ARRASTE_DISCIPLINA = 'application/x-academia-disciplina'
export const TIPO_ARRASTE_EVENTO = 'application/x-academia-evento'

export const diasDaSemana = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

export const turnosDoCalendario = ['manhã', 'tarde', 'noite']
export const letrasDosBlocos = ['A', 'B', 'C', 'D', 'E', 'F']

export function chaveHorario(dia: string, turno: string, letra: string) {
  return `${dia}/${turno}/${letra}`
}

type DisciplinasDoHorario = Map<string, RegistroDisciplina['disciplina']>

export interface CalendarioSalvo {
  disciplinas: string[]
}

export interface FaixaDoCalendario extends RegistroDisciplina {
  inicio: number
  fim: number
  coluna: number
  totalColunas: number
}

function indexarHorarios(registros: readonly RegistroDisciplina[]) {
  const horarios = new Map<string, DisciplinasDoHorario>()

  for (const { chave, disciplina } of registros) {
    for (const { dia, turno, bloco } of disciplina.horarios) {
      for (const letra of bloco) {
        const horario = chaveHorario(dia, turno, letra)
        const disciplinasDoHorario: DisciplinasDoHorario = horarios.get(horario) ?? new Map()
        disciplinasDoHorario.set(chave, disciplina)
        horarios.set(horario, disciplinasDoHorario)
      }
    }
  }

  return horarios
}

function temConflitoDeHorario(registro: RegistroDisciplina, registrosNoCalendario: readonly RegistroDisciplina[]) {
  const horariosOcupados = indexarHorarios(registrosNoCalendario)
  return [...indexarHorarios([registro]).keys()].some((horario) => horariosOcupados.has(horario))
}

export function motivoParaRecusarInclusao(
  registro: RegistroDisciplina,
  registrosNoCalendario: readonly RegistroDisciplina[],
  codigosConcluidos: ReadonlySet<string>,
  todosRegistros: readonly RegistroDisciplina[] = [],
) {
  const motivos = []
  const codigo = registro.disciplina.codigo
  const jaConcluida = registro.disciplina.concluida || (codigo != null && codigosConcluidos.has(codigo))
  if (jaConcluida) motivos.push('A disciplina já está concluída.')
  if (registrosNoCalendario.some((item) => item.chave !== registro.chave && mesmoCodigo(item.disciplina, registro.disciplina))) {
    motivos.push('Outra turma desta disciplina já está no calendário.')
  }
  if (temPreRequisitoPendente(registro.disciplina, codigosConcluidos)) {
    motivos.push(mensagemPreRequisitoPendente(registro.disciplina, todosRegistros))
  }
  if (temConflitoDeHorario(registro, registrosNoCalendario)) {
    motivos.push('Há conflito de horário com outra disciplina no calendário.')
  }
  return motivos.length ? motivos.join(' ') : ''
}

function unirLetras(horarios: ReturnType<typeof indexarHorarios>, dia: string, turno: string) {
  const faixas: FaixaDoCalendario[] = []
  const ultimaPorDisciplina = new Map<string, FaixaDoCalendario>()

  for (const [indice, letra] of letrasDosBlocos.entries()) {
    const disciplinas = horarios.get(chaveHorario(dia, turno, letra))

    for (const [chave, disciplina] of disciplinas ?? []) {
      const anterior = ultimaPorDisciplina.get(chave)

      if (anterior?.fim === indice) {
        anterior.fim = indice + 1
      } else {
        const faixa = { chave, disciplina, inicio: indice, fim: indice + 1, coluna: 0, totalColunas: 1 }
        faixas.push(faixa)
        ultimaPorDisciplina.set(chave, faixa)
      }
    }
  }

  return faixas
}

function distribuirSobreposicoes(faixas: FaixaDoCalendario[]) {
  let grupo: FaixaDoCalendario[] = []
  let finsDasColunas: number[] = []
  let fimDoGrupo = 0

  for (const faixa of faixas) {
    if (faixa.inicio >= fimDoGrupo) {
      for (const sobreposta of grupo) sobreposta.totalColunas = finsDasColunas.length
      grupo = []
      finsDasColunas = []
    }

    const colunaLivre = finsDasColunas.findIndex((fim) => fim <= faixa.inicio)
    faixa.coluna = colunaLivre === -1 ? finsDasColunas.length : colunaLivre
    finsDasColunas[faixa.coluna] = faixa.fim
    grupo.push(faixa)
    fimDoGrupo = Math.max(fimDoGrupo, faixa.fim)
  }

  for (const sobreposta of grupo) sobreposta.totalColunas = finsDasColunas.length
}

export function indexarFaixas(registros: readonly RegistroDisciplina[]) {
  const horarios = indexarHorarios(registros)
  const faixasPorInicio = new Map<string, FaixaDoCalendario[]>()

  for (const dia of diasDaSemana) {
    for (const turno of turnosDoCalendario) {
      const faixas = unirLetras(horarios, dia, turno)
      distribuirSobreposicoes(faixas)

      for (const faixa of faixas) {
        const inicio = chaveHorario(dia, turno, letrasDosBlocos[faixa.inicio])
        const faixasNaCelula = faixasPorInicio.get(inicio) ?? []
        faixasNaCelula.push(faixa)
        faixasPorInicio.set(inicio, faixasNaCelula)
      }
    }
  }

  return faixasPorInicio
}
