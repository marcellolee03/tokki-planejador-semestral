import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'

const DURACAO_TOAST = 5000
const DURACAO_SAIDA = 240

interface ToastProps {
  id: number
  mensagem: string
  profundidade: number
  onFechar: (id: number) => void
}

export default function Toast({ id, mensagem, profundidade, onFechar }: ToastProps) {
  const [saindo, setSaindo] = useState(false)

  useEffect(() => {
    if (!saindo) {
      const timer = window.setTimeout(() => setSaindo(true), DURACAO_TOAST)
      return () => window.clearTimeout(timer)
    }

    const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => onFechar(id), reduzirMovimento ? 0 : DURACAO_SAIDA)
    return () => window.clearTimeout(timer)
  }, [id, onFechar, saindo])

  return (
    <div
      className="toast"
      data-saindo={saindo || undefined}
      style={{ '--toast-depth': profundidade, '--toast-exit-duration': `${DURACAO_SAIDA}ms` } as CSSProperties}
    >
      <div className="toast-card">
        <p className="toast-message">{mensagem}</p>
        <button type="button" className="toast-close" aria-label="Fechar notificação" disabled={saindo} onClick={() => setSaindo(true)}>
          <span aria-hidden="true">×</span>
        </button>
        <div className="toast-countdown" aria-hidden="true" style={{ animationDuration: `${DURACAO_TOAST}ms` }} />
      </div>
    </div>
  )
}
