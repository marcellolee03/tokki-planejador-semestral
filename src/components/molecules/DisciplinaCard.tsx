import { useState } from 'react'
import usePreviaDeArraste from '../../hooks/usePreviaDeArraste'
import { TIPO_ARRASTE_DISCIPLINA } from '../../models/Calendario'
import { formatarNome } from '../../models/Disciplina'
import type { Disciplina } from '../../models/Disciplina'
import Checkbox from '../atoms/Checkbox'
import Tooltip from '../atoms/Tooltip'

interface DisciplinaCardProps {
  chave: string
  disciplina: Disciplina
  calendarioDisponivel: boolean
  desabilitada?: boolean
  nomePreRequisito?: string
  onConclusaoChange: (concluida: boolean) => Promise<void>
}

export default function DisciplinaCard({
  chave, disciplina, calendarioDisponivel, desabilitada = false, nomePreRequisito, onConclusaoChange,
}: DisciplinaCardProps) {
  const { nome, professor, horarios, concluida } = disciplina
  const nomeDisciplina = formatarNome(nome)
  const [gravando, setGravando] = useState(false)
  const [erro, setErro] = useState(false)
  const { cartao, arrastando, iniciarArraste, encerrarArraste } = usePreviaDeArraste<HTMLElement>(TIPO_ARRASTE_DISCIPLINA, chave, 'copy')

  async function atualizarConclusao(marcada: boolean) {
    setGravando(true)
    setErro(false)

    try {
      await onConclusaoChange(marcada)
    } catch {
      setErro(true)
    } finally {
      setGravando(false)
    }
  }

  const mensagemBloqueio = desabilitada && nomePreRequisito
    ? `Bloqueada por: ${formatarNome(nomePreRequisito)}`
    : undefined

  return (
    <Tooltip mensagem={mensagemBloqueio}>
      <article
        ref={cartao}
        className="course-entry"
        aria-disabled={desabilitada || undefined}
        data-dragging={arrastando || undefined}
      >
      <h3 className="course-entry-heading">{nomeDisciplina}</h3>
      <p className="course-instructor">{formatarNome(professor)}</p>
      {horarios.length > 0 ? (
        <ul className="course-times" aria-label="Horários">
          {horarios.map(({ dia, turno, bloco }) => (
            <li key={JSON.stringify([dia, turno, bloco])}>
              {dia} · {turno} · <span className="course-time-block">{bloco}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="planner-note">Nenhum horário informado</p>
      )}
      {!desabilitada && calendarioDisponivel && (
        <div
          className="course-drag-handle"
          draggable
          aria-hidden="true"
          onDragStart={iniciarArraste}
          onDragEnd={encerrarArraste}
        />
      )}
      <Checkbox
        label="Concluída"
        className="course-completion"
        labelProps={{ 'data-complete': concluida }}
        checked={concluida}
        disabled={gravando}
        onChange={(event) => atualizarConclusao(event.currentTarget.checked)}
        aria-label={`Concluída — ${nomeDisciplina}`}
      />
      {erro && <p role="alert" className="planner-error">Não foi possível salvar. Tente novamente.</p>}
      </article>
    </Tooltip>
  )
}
