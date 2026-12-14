import { useEffect, useId, useRef } from 'react'
import type { Dispatch, DragEvent, ReactNode, SetStateAction } from 'react'
import { TIPO_ARRASTE_EVENTO } from '../../models/Calendario'
import Checkbox from '../atoms/Checkbox'
import BuscaDisciplinas from '../molecules/BuscaDisciplinas'

interface SidebarProps {
  titulo: string
  subtitulo: string
  total?: number
  concluidas: number
  mostrarConcluidas: boolean
  onMostrarConcluidasChange: (mostrar: boolean) => void
  busca: string
  setBusca: Dispatch<SetStateAction<string>>
  onRemoverDoCalendario: (chave: string) => void
  children: ReactNode
}

export default function Sidebar({
  titulo, subtitulo, total, concluidas, mostrarConcluidas, onMostrarConcluidasChange, busca, setBusca, onRemoverDoCalendario, children,
}: SidebarProps) {
  const id = useId()
  const tituloId = `${id}-titulo`
  const lista = useRef<HTMLDivElement>(null)

  useEffect(() => {
    lista.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [busca])

  function aceitarArraste(evento: DragEvent<HTMLDivElement>) {
    if (!evento.dataTransfer.types.includes(TIPO_ARRASTE_EVENTO)) return

    evento.preventDefault()
    evento.dataTransfer.dropEffect = 'move'
  }

  function receberEvento(evento: DragEvent<HTMLDivElement>) {
    const chave = evento.dataTransfer.getData(TIPO_ARRASTE_EVENTO)
    if (!chave) return

    evento.preventDefault()
    onRemoverDoCalendario(chave)
  }

  return (
    <aside
      aria-labelledby={tituloId}
      id="disciplinas"
      className="course-index"
      tabIndex={-1}
    >
      <BuscaDisciplinas busca={busca} setBusca={setBusca}>
        <h2 id={tituloId}>
          <span lang="ko">{titulo}</span>
          <span className="planner-heading-translation">{subtitulo}</span>
        </h2>
      </BuscaDisciplinas>
      <div className="course-index-dropzone" onDragOver={aceitarArraste} onDrop={receberEvento}>
        {total !== undefined && total > 0 && (
          <div className="course-progress">
            <span id={`${id}-progresso`} className="sr-only">
              Progresso de disciplinas concluídas
            </span>
            <div
              className="course-progress-track"
              role="progressbar"
              aria-labelledby={`${id}-progresso`}
              aria-valuenow={concluidas}
              aria-valuemax={total}
            >
              <div className="course-progress-fill" style={{ inlineSize: `${concluidas / total * 100}%` }} />
            </div>
            <Checkbox
              label="Mostrar concluídas"
              checked={mostrarConcluidas}
              onChange={(evento) => onMostrarConcluidasChange(evento.currentTarget.checked)}
            />
          </div>
        )}
        <div ref={lista} className="course-index-body">
          {children}
        </div>
      </div>
    </aside>
  )
}
