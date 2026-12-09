import { useId } from 'react'
import type { RegistroDisciplina } from '../../models/Disciplina'
import DisciplinaCard from '../molecules/DisciplinaCard'
import SemestreDropdown from '../molecules/SemestreDropdown'

interface ListaDeDisciplinasProps {
  registros: readonly RegistroDisciplina[]
  calendarioDisponivel: boolean
  onConclusaoChange: (chave: string, concluida: boolean) => Promise<void>
}

interface DisciplinaSemestresProps extends ListaDeDisciplinasProps {
  noCalendario: ReadonlySet<string>
  mostrarConcluidas: boolean
  busca: string
}

function normalizarBusca(texto: string) {
  return texto.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '')
}

function ListaDeDisciplinas({ registros, calendarioDisponivel, onConclusaoChange }: ListaDeDisciplinasProps) {
  return (
    <ul role="list" className="course-list">
      {registros.map(({ chave, disciplina }) => (
        <li key={chave}>
          <DisciplinaCard
            chave={chave}
            disciplina={disciplina}
            calendarioDisponivel={calendarioDisponivel}
            onConclusaoChange={(concluida) => onConclusaoChange(chave, concluida)}
          />
        </li>
      ))}
    </ul>
  )
}

export default function DisciplinaSemestres({
  registros, noCalendario, calendarioDisponivel, mostrarConcluidas, busca, onConclusaoChange,
}: DisciplinaSemestresProps) {
  const grupo = useId()
  const termo = normalizarBusca(busca)

  if (busca) {
    const resultados = registros.filter(({ chave, disciplina }) => (
      termo.length > 0 &&
      !noCalendario.has(chave) &&
      (mostrarConcluidas || !disciplina.concluida) &&
      normalizarBusca(disciplina.nome).includes(termo)
    ))

    return resultados.length > 0 ? (
      <div className="course-search-results">
        <ListaDeDisciplinas
          registros={resultados}
          calendarioDisponivel={calendarioDisponivel}
          onConclusaoChange={onConclusaoChange}
        />
      </div>
    ) : (
      <p className="planner-note" role="status">Nenhuma disciplina encontrada.</p>
    )
  }

  const disciplinasPorSemestre = new Map<string, RegistroDisciplina[]>()

  for (const registro of registros) {
    const { semestre } = registro.disciplina
    const grupoDoSemestre = disciplinasPorSemestre.get(semestre)

    if (grupoDoSemestre) {
      grupoDoSemestre.push(registro)
    } else {
      disciplinasPorSemestre.set(semestre, [registro])
    }
  }

  const semestresOrdenados = [...disciplinasPorSemestre.entries()].sort(
    ([semestreA], [semestreB]) => Number(semestreA || Infinity) - Number(semestreB || Infinity),
  )

  return (
    <div>
      {semestresOrdenados.map(([semestre, registrosDoSemestre]) => {
        const concluidas = registrosDoSemestre.filter(({ disciplina }) => disciplina.concluida).length
        const disponiveis = registrosDoSemestre.filter(({ chave }) => !noCalendario.has(chave))
        const visiveis = mostrarConcluidas ? disponiveis : disponiveis.filter(({ disciplina }) => !disciplina.concluida)

        return (
          <SemestreDropdown
            key={semestre}
            semestre={semestre}
            grupo={grupo}
            concluidas={concluidas}
            total={registrosDoSemestre.length}
          >
            {visiveis.length > 0 ? (
              <ListaDeDisciplinas
                registros={visiveis}
                calendarioDisponivel={calendarioDisponivel}
                onConclusaoChange={onConclusaoChange}
              />
            ) : (
              <p className="planner-note">
                {disponiveis.length === 0
                  ? 'Todas as disciplinas deste semestre estão no calendário.'
                  : 'Nenhuma disciplina pendente disponível neste semestre.'}
              </p>
            )}
          </SemestreDropdown>
        )
      })}
    </div>
  )
}
