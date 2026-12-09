import type { CSSProperties, DragEvent } from 'react'
import usePreviaDeArraste from '../../hooks/usePreviaDeArraste'
import { letrasDosBlocos, TIPO_ARRASTE_EVENTO } from '../../models/Calendario'
import type { FaixaDoCalendario } from '../../models/Calendario'

const conectivos = new Set(['a', 'as', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'na', 'nas', 'no', 'nos', 'o', 'os', 'para', 'por'])

function formatarNome(texto: string) {
  return texto.trim().toLocaleLowerCase('pt-BR').replace(/(\p{L})([\p{L}\p{M}]*)/gu, (palavra, inicial, restante, posicao) => {
    if (/^[ivx]+$/.test(palavra)) return palavra.toUpperCase()
    if (posicao > 0 && conectivos.has(palavra)) return palavra
    return inicial.toLocaleUpperCase('pt-BR') + restante
  })
}

interface EventoCalendarioProps {
  faixa: FaixaDoCalendario
  dia: string
  turno: string
  tom: number
  emFoco: boolean
  sobCursor: boolean
  arrastando: boolean
  onHoverChange: (chave?: string) => void
  onFocusChange: (chave?: string) => void
  onDragChange: (chave?: string) => void
  onRemover: (chave: string) => void
}

export default function EventoCalendario({
  faixa: { chave, disciplina: { nome, professor }, inicio, fim, coluna, totalColunas },
  dia,
  turno,
  tom,
  emFoco,
  sobCursor,
  arrastando,
  onHoverChange,
  onFocusChange,
  onDragChange,
  onRemover,
}: EventoCalendarioProps) {
  const { cartao, iniciarArraste, encerrarArraste } = usePreviaDeArraste<HTMLDivElement>(TIPO_ARRASTE_EVENTO, chave, 'move')
  const blocos = letrasDosBlocos.slice(inicio, fim)
  const duracao = fim - inicio
  const nomeDisciplina = formatarNome(nome)
  const nomeProfessor = formatarNome(professor)
  const nomeCurtoProfessor = nomeProfessor.split(/\s+/, 2).join(' ')

  function iniciarArrasteDaDisciplina(evento: DragEvent<HTMLDivElement>) {
    const origem = evento.currentTarget
    const eventos = origem.closest('.calendar-grid')?.querySelectorAll<HTMLElement>('.calendar-event') ?? []
    const outrosEventos = Array.from(eventos).filter((item) => item !== origem && item.dataset.disciplina === chave)

    iniciarArraste(evento, outrosEventos, () => onDragChange(undefined))
    onHoverChange(undefined)
    onDragChange(chave)
  }

  return (
    <div
      ref={cartao}
      className="calendar-event"
      role="group"
      tabIndex={arrastando ? -1 : 0}
      draggable
      data-disciplina={chave}
      data-dragging={arrastando || undefined}
      data-hovered={sobCursor && !arrastando || undefined}
      data-focused={emFoco || undefined}
      data-single={duracao === 1}
      aria-label={`${nomeDisciplina} com ${nomeProfessor}`}
      aria-keyshortcuts="Delete"
      aria-description={`${dia}, ${turno}, ${blocos.join(', ')}${totalColunas > 1 ? ', horário sobreposto' : ''}. Pressione Delete para remover do calendário.`}
      title={`${nomeDisciplina} · ${nomeProfessor} · ${blocos.join('')} · Arraste para Disciplinas ou pressione Delete para remover`}
      style={{
        '--event-shade': `${tom}%`,
        insetInlineStart: `calc(${coluna / totalColunas * 100}% + 2px)`,
        inlineSize: `calc(${100 / totalColunas}% - 4px)`,
        blockSize: `calc(var(--calendar-row) * ${duracao} - 4px)`,
      } as CSSProperties}
      onMouseEnter={() => onHoverChange(chave)}
      onMouseLeave={() => onHoverChange(undefined)}
      onFocus={() => onFocusChange(chave)}
      onBlur={() => onFocusChange(undefined)}
      onDragStart={iniciarArrasteDaDisciplina}
      onDragEnd={encerrarArraste}
      onKeyDown={(evento) => {
        if (evento.key !== 'Delete') return

        evento.preventDefault()
        onHoverChange(undefined)
        evento.currentTarget.closest('td')?.focus({ preventScroll: true })
        onRemover(chave)
      }}
    >
      <span className="calendar-event-card">
        <span className="calendar-event-name">{nomeDisciplina}</span>
        {nomeCurtoProfessor && <span className="calendar-event-instructor">{nomeCurtoProfessor}</span>}
      </span>
    </div>
  )
}
