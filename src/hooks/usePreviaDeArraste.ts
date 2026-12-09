import { useEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'

export default function usePreviaDeArraste<T extends HTMLElement>(tipo: string, chave: string, efeito: 'copy' | 'move') {
  const cartao = useRef<T>(null)
  const limparArraste = useRef<(() => void) | null>(null)
  const [arrastando, setArrastando] = useState(false)

  useEffect(() => () => limparArraste.current?.(), [])

  function iniciarArraste(evento: DragEvent<HTMLElement>, outrosCartoes: readonly HTMLElement[] = [], aoEncerrar?: () => void) {
    const origem = cartao.current
    if (!origem) return

    limparArraste.current?.()
    const { left, top, width, height } = origem.getBoundingClientRect()
    const x = evento.clientX - left
    const y = evento.clientY - top
    const imagem = document.createElement('div')
    imagem.className = 'course-drag-image'
    imagem.inert = true

    const cartoes = document.createElement('div')
    cartoes.className = 'course-drag-cards'
    cartoes.style.transformOrigin = `${x}px ${y}px`

    for (const original of [origem, ...outrosCartoes]) {
      const copia = original.cloneNode(true) as HTMLElement
      copia.removeAttribute('data-dragging')
      copia.removeAttribute('data-hovered')
      copia.removeAttribute('draggable')
      copia.style.insetInlineStart = 'auto'
      copia.style.inlineSize = `${width}px`
      if (original === origem) copia.style.blockSize = `${height}px`
      cartoes.append(copia)
    }

    // Suppress the browser's translucent drag image while retaining native drops.
    const imagemNativa = document.createElement('canvas')
    imagemNativa.width = imagemNativa.height = 1
    imagem.append(cartoes, imagemNativa)
    document.body.append(imagem)

    function acompanharCursor({ clientX, clientY }: MouseEvent) {
      imagem.style.transform = `translate3d(${clientX - x}px, ${clientY - y}px, 0)`
    }

    acompanharCursor(evento.nativeEvent)
    document.addEventListener('dragenter', acompanharCursor, true)
    document.addEventListener('dragover', acompanharCursor, true)
    limparArraste.current = () => {
      document.removeEventListener('dragenter', acompanharCursor, true)
      document.removeEventListener('dragover', acompanharCursor, true)
      imagem.remove()
      aoEncerrar?.()
    }

    evento.dataTransfer.setData(tipo, chave)
    evento.dataTransfer.effectAllowed = efeito
    evento.dataTransfer.setDragImage(imagemNativa, 0, 0)
    setArrastando(true)
  }

  function encerrarArraste() {
    limparArraste.current?.()
    limparArraste.current = null
    setArrastando(false)
  }

  return { cartao, arrastando, iniciarArraste, encerrarArraste }
}
