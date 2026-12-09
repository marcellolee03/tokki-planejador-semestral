import { useCallback, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ToastContext } from '../../hooks/useToast'
import Toast from '../molecules/Toast'

interface Notificacao {
  id: number
  mensagem: string
}

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([])
  const proximoId = useRef(0)

  const notificar = useCallback((mensagem: string) => {
    const id = proximoId.current++
    setNotificacoes((anteriores) => [{ id, mensagem }, ...anteriores])
  }, [])

  const fechar = useCallback((id: number) => {
    setNotificacoes((anteriores) => anteriores.filter((notificacao) => notificacao.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={notificar}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-relevant="additions">
        {notificacoes.map(({ id, mensagem }, profundidade) => (
          <Toast key={id} id={id} mensagem={mensagem} profundidade={profundidade} onFechar={fechar} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}
