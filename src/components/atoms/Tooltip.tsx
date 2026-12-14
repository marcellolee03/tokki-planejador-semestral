import { cloneElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent, ReactElement, Ref, DragEvent as ReactDragEvent } from 'react'
import { createPortal } from 'react-dom'

export type TooltipPosicao = 'top' | 'bottom' | 'left' | 'right'

interface TriggerProps {
  ref?: Ref<HTMLElement>
  'aria-describedby'?: string
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  onDragStart?: (event: ReactDragEvent<HTMLElement>) => void
}

interface TooltipProps {
  mensagem?: string
  posicao?: TooltipPosicao
  atraso?: number
  desabilitado?: boolean
  children: ReactElement<TriggerProps>
}

interface Coordenadas {
  top: number
  left: number
  posicaoEfetiva: TooltipPosicao
}

const MARGEM_VIEWPORT = 8
const DISTANCIA_GATILHO = 8
const ATRASO_PADRAO = 250

function combinarRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (instancia: T | null) => {
    for (const ref of refs) {
      if (!ref) continue
      if (typeof ref === 'function') {
        ref(instancia)
      } else {
        ref.current = instancia
      }
    }
  }
}

function calcularCoordenadas(
  alvo: DOMRect,
  flutuante: DOMRect,
  posicaoPreferida: TooltipPosicao,
): Coordenadas {
  const vw = window.innerWidth
  const vh = window.innerHeight

  const cabeEm: Record<TooltipPosicao, boolean> = {
    top: alvo.top - flutuante.height - DISTANCIA_GATILHO >= MARGEM_VIEWPORT,
    bottom: alvo.bottom + flutuante.height + DISTANCIA_GATILHO <= vh - MARGEM_VIEWPORT,
    left: alvo.left - flutuante.width - DISTANCIA_GATILHO >= MARGEM_VIEWPORT,
    right: alvo.right + flutuante.width + DISTANCIA_GATILHO <= vw - MARGEM_VIEWPORT,
  }

  const oposta: Record<TooltipPosicao, TooltipPosicao> = {
    top: 'bottom',
    bottom: 'top',
    left: 'right',
    right: 'left',
  }

  let posicaoEfetiva = posicaoPreferida
  if (!cabeEm[posicaoPreferida] && cabeEm[oposta[posicaoPreferida]]) {
    posicaoEfetiva = oposta[posicaoPreferida]
  }

  let top = 0
  let left = 0

  switch (posicaoEfetiva) {
    case 'top':
      top = alvo.top - flutuante.height - DISTANCIA_GATILHO
      left = alvo.left + (alvo.width - flutuante.width) / 2
      break
    case 'bottom':
      top = alvo.bottom + DISTANCIA_GATILHO
      left = alvo.left + (alvo.width - flutuante.width) / 2
      break
    case 'left':
      top = alvo.top + (alvo.height - flutuante.height) / 2
      left = alvo.left - flutuante.width - DISTANCIA_GATILHO
      break
    case 'right':
      top = alvo.top + (alvo.height - flutuante.height) / 2
      left = alvo.right + DISTANCIA_GATILHO
      break
  }

  const maxLeft = Math.max(MARGEM_VIEWPORT, vw - flutuante.width - MARGEM_VIEWPORT)
  const maxTop = Math.max(MARGEM_VIEWPORT, vh - flutuante.height - MARGEM_VIEWPORT)

  return {
    top: Math.min(Math.max(MARGEM_VIEWPORT, top), maxTop),
    left: Math.min(Math.max(MARGEM_VIEWPORT, left), maxLeft),
    posicaoEfetiva,
  }
}

export default function Tooltip({
  mensagem,
  posicao = 'top',
  atraso = ATRASO_PADRAO,
  desabilitado = false,
  children,
}: TooltipProps) {
  const id = useId()
  const gatilhoRef = useRef<HTMLElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const timerRef = useRef<number | null>(null)
  const [visivel, setVisivel] = useState(false)
  const [coordenadas, setCoordenadas] = useState<Coordenadas | null>(null)

  const ativo = Boolean(mensagem) && !desabilitado

  const cancelarTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const ocultar = useCallback(() => {
    cancelarTimer()
    setVisivel(false)
    setCoordenadas(null)
  }, [cancelarTimer])

  const agendarExibicao = useCallback((imediato = false) => {
    if (!ativo) return
    cancelarTimer()
    if (imediato || atraso <= 0) {
      setVisivel(true)
      return
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      setVisivel(true)
    }, atraso)
  }, [ativo, atraso, cancelarTimer])

  useEffect(() => {
    if (!ativo) ocultar()
    return cancelarTimer
  }, [ativo, cancelarTimer, ocultar])

  useLayoutEffect(() => {
    if (!visivel || !gatilhoRef.current || !tooltipRef.current) return

    const atualizarPosicao = () => {
      if (!gatilhoRef.current || !tooltipRef.current) return
      const alvo = gatilhoRef.current.getBoundingClientRect()
      const flutuante = tooltipRef.current.getBoundingClientRect()
      setCoordenadas(calcularCoordenadas(alvo, flutuante, posicao))
    }

    atualizarPosicao()

    const fecharAoPressionarEscape = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') ocultar()
    }

    window.addEventListener('scroll', ocultar, true)
    window.addEventListener('resize', atualizarPosicao)
    window.addEventListener('keydown', fecharAoPressionarEscape)

    return () => {
      window.removeEventListener('scroll', ocultar, true)
      window.removeEventListener('resize', atualizarPosicao)
      window.removeEventListener('keydown', fecharAoPressionarEscape)
    }
  }, [visivel, posicao, mensagem, ocultar])

  if (!ativo) {
    return children
  }

  const describedByExistente = children.props['aria-describedby']
  const describedBy = visivel
    ? [describedByExistente, id].filter(Boolean).join(' ')
    : describedByExistente

  const gatilho = cloneElement(children, {
    ref: combinarRefs(children.props.ref, gatilhoRef),
    'aria-describedby': describedBy,
    onMouseEnter: (evento) => {
      children.props.onMouseEnter?.(evento)
      agendarExibicao(false)
    },
    onMouseLeave: (evento) => {
      children.props.onMouseLeave?.(evento)
      ocultar()
    },
    onFocus: (evento) => {
      children.props.onFocus?.(evento)
      if (evento.currentTarget.matches(':focus-visible')) {
        agendarExibicao(true)
      }
    },
    onBlur: (evento) => {
      children.props.onBlur?.(evento)
      ocultar()
    },
    onDragStart: (evento) => {
      children.props.onDragStart?.(evento)
      ocultar()
    },
  })

  return (
    <>
      {gatilho}
      {visivel && createPortal(
        <div
          ref={tooltipRef}
          id={id}
          role="tooltip"
          className="tooltip"
          data-placement={coordenadas?.posicaoEfetiva ?? posicao}
          data-ready={coordenadas !== null || undefined}
          style={coordenadas ? { top: coordenadas.top, left: coordenadas.left } : undefined}
        >
          <div className="tooltip-card">{mensagem}</div>
        </div>,
        document.body,
      )}
    </>
  )
}
