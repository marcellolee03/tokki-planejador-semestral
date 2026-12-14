import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import recolherConteudo from './recolherConteudo'

interface BuscaDisciplinasProps {
  busca: string
  setBusca: Dispatch<SetStateAction<string>>
  children: ReactNode
}

export default function BuscaDisciplinas({ busca, setBusca, children }: BuscaDisciplinasProps) {
  const id = useId()
  const [aberta, setAberta] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  const corpo = useRef<HTMLDivElement>(null)
  const recolhimento = useRef<Animation | null>(null)

  const abrirBusca = useCallback(() => {
    recolhimento.current?.cancel()
    recolhimento.current = null
    setAberta(true)
    campo.current?.focus()
  }, [])

  const fecharBusca = useCallback(() => {
    if (!corpo.current || recolhimento.current) return

    function concluir() {
      setAberta(false)
      setBusca('')
    }

    const animacao = recolherConteudo(corpo.current)
    if (!animacao) {
      concluir()
      return
    }

    recolhimento.current = animacao
    animacao.onfinish = concluir
  }, [setBusca])

  useLayoutEffect(() => {
    if (aberta) {
      campo.current?.focus()
      return
    }

    // Keep the collapsed height until React has hidden the panel.
    recolhimento.current?.cancel()
    recolhimento.current = null
  }, [aberta])

  useEffect(() => () => recolhimento.current?.cancel(), [])

  useEffect(() => {
    function lidarComTecla(evento: KeyboardEvent) {
      if (evento.defaultPrevented || evento.isComposing) return
      if (evento.key === 'Escape' && aberta) {
        evento.preventDefault()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
        fecharBusca()
        return
      }

      if (evento.metaKey || ((evento.ctrlKey || evento.altKey) && !evento.getModifierState('AltGraph'))) return
      if ([...evento.key].length !== 1 || !evento.key.trim()) return

      const alvo = evento.target
      if (alvo instanceof HTMLElement && (
        alvo.isContentEditable || alvo.matches('input:not([type="checkbox"]), textarea, select')
      )) return

      evento.preventDefault()
      abrirBusca()
      setBusca((anterior) => anterior + evento.key)
    }

    function fecharAoClicarFora(evento: MouseEvent) {
      const alvo = evento.target
      if (alvo instanceof Node && !botao.current?.contains(alvo) && !corpo.current?.contains(alvo)) {
        fecharBusca()
      }
    }

    document.addEventListener('keydown', lidarComTecla)
    if (aberta && !busca.trim()) document.addEventListener('click', fecharAoClicarFora)
    return () => {
      document.removeEventListener('keydown', lidarComTecla)
      document.removeEventListener('click', fecharAoClicarFora)
    }
  }, [aberta, abrirBusca, busca, fecharBusca, setBusca])

  return (
    <>
      <div className="course-index-heading">
        {children}
        <button
          ref={botao}
          type="button"
          className="course-search-button"
          aria-label={aberta ? 'Fechar busca' : 'Buscar disciplinas'}
          aria-expanded={aberta}
          aria-controls={id}
          onClick={() => {
            if (aberta && !recolhimento.current) fecharBusca()
            else abrirBusca()
          }}
        >
          <span className="course-search-icon" aria-hidden="true" />
        </button>
      </div>
      <div ref={corpo} id={id} className="course-search-body" hidden={!aberta}>
        <div className="course-search-field">
          <input
            ref={campo}
            type="search"
            className="course-search-input"
            aria-label="Buscar disciplinas pelo nome"
            placeholder="Buscar disciplinas"
            value={busca}
            onChange={(evento) => setBusca(evento.currentTarget.value)}
          />
          <button
            type="button"
            className="course-search-clear"
            aria-label="Fechar busca"
            onClick={fecharBusca}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
    </>
  )
}
