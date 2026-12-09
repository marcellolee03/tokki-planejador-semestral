import { createContext, useContext } from 'react'

export const ToastContext = createContext<((mensagem: string) => void) | null>(null)

export default function useToast() {
  const notificar = useContext(ToastContext)
  if (!notificar) throw new Error('useToast precisa estar dentro de ToastProvider.')
  return notificar
}
