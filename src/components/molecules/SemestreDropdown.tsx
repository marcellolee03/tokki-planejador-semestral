import { useEffect, useRef } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import recolherConteudo from './recolherConteudo'

interface SemestreDropdownProps {
  semestre: string
  grupo: string
  concluidas: number
  total: number
  children: ReactNode
}

function alinharSemestre(semestre: HTMLDetailsElement) {
  const lista = semestre.closest<HTMLElement>('.course-index-body')
  if (!lista) return

  // Measure the details element because its sticky header may already have moved.
  const topoDoSemestre = semestre.getBoundingClientRect().top + semestre.clientTop
  const topoDaLista = lista.getBoundingClientRect().top + lista.clientTop
  lista.scrollTop += topoDoSemestre - topoDaLista
}

export default function SemestreDropdown({ semestre, grupo, concluidas, total, children }: SemestreDropdownProps) {
  const completo = total > 0 && concluidas === total
  const recolhimento = useRef<Animation | null>(null)
  const corpo = useRef<HTMLDivElement>(null)

  useEffect(() => () => recolhimento.current?.cancel(), [])

  function recolherSemestre(evento: MouseEvent<HTMLElement>) {
    const menu = evento.currentTarget.closest('details')
    const conteudo = corpo.current
    if (!menu?.open || !conteudo) return

    if (recolhimento.current) {
      evento.preventDefault()
      return
    }

    // Keep the native disclosure open until its contents have finished shrinking.
    const animacao = recolherConteudo(conteudo)
    if (!animacao) return

    evento.preventDefault()
    recolhimento.current = animacao
    animacao.onfinish = () => {
      menu.open = false
      animacao.cancel()
      recolhimento.current = null
    }
  }

  return (
    <details
      name={grupo}
      className="semester"
      onToggle={(evento) => {
        const menu = evento.currentTarget
        if (menu.open) {
          alinharSemestre(menu)
        } else {
          recolhimento.current?.cancel()
          recolhimento.current = null
        }
      }}
    >
      <summary className="semester-heading" onClick={recolherSemestre}>
        <span>{semestre ? `Semestre ${semestre}` : 'Semestre não informado'}</span>
        <span className="semester-meta">
          <span data-complete={completo} aria-live="polite" aria-atomic="true" className="semester-count">
            <span className="sr-only">Concluídas </span>{concluidas}/{total}
          </span>
          <span
            aria-hidden="true"
            className="semester-chevron"
          />
        </span>
      </summary>
      <div ref={corpo} className="semester-body">
        {children}
      </div>
    </details>
  )
}
