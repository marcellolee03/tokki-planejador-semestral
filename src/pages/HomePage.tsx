import { useEffect, useRef, useState } from 'react'
import CalendarioSemanal from '../components/organisms/CalendarioSemanal'
import DisciplinaSemestres from '../components/organisms/DisciplinaSemestres'
import Sidebar from '../components/organisms/Sidebar'
import useToast from '../hooks/useToast'
import { motivoParaRecusarInclusao } from '../models/Calendario'
import type { CalendarioSalvo } from '../models/Calendario'
import {
  codigosDasDisciplinasConcluidas,
  mesmoCodigo,
  motivoParaRecusarConclusao,
  type RegistroDisciplina,
} from '../models/Disciplina'
import PageLayout from '../templates/PageLayout'

export default function HomePage() {
  const [registros, setRegistros] = useState<RegistroDisciplina[] | null>(null)
  const [erro, setErro] = useState(false)
  const [noCalendario, setNoCalendario] = useState<Set<string> | null>(null)
  const [remocoesPendentes, setRemocoesPendentes] = useState(() => new Set<string>())
  const [falhaAoCarregarCalendario, setFalhaAoCarregarCalendario] = useState(false)
  const [mostrarConcluidas, setMostrarConcluidas] = useState(true)
  const [busca, setBusca] = useState('')
  const notificar = useToast()
  const gravacoesDoCalendario = useRef(new Set<string>())
  const registrosPorChave = new Map(registros?.map((registro) => [registro.chave, registro]))
  const registrosNoCalendario = [...(noCalendario ?? [])]
    .filter((chave) => !remocoesPendentes.has(chave))
    .map((chave) => registrosPorChave.get(chave))
    .filter((registro) => registro !== undefined)
  const carregandoCalendario = noCalendario === null && !falhaAoCarregarCalendario
  const concluidas = registros?.filter(({ disciplina }) => disciplina.concluida).length ?? 0
  const codigosConcluidos = codigosDasDisciplinasConcluidas(registros ?? [])

  useEffect(() => {
    const controller = new AbortController()

    async function carregarDisciplinas() {
      try {
        const resposta = await fetch('/api/disciplinas', { signal: controller.signal })
        if (!resposta.ok) throw new Error('Falha ao carregar disciplinas.')
        const dados: RegistroDisciplina[] = await resposta.json()
        setRegistros(dados)
      } catch {
        if (controller.signal.aborted) return
        setErro(true)
        notificar('Não foi possível carregar os horários das disciplinas. Recarregue a página para tentar novamente.')
      }
    }

    async function carregarCalendario() {
      try {
        const resposta = await fetch('/api/calendario', { signal: controller.signal })
        if (!resposta.ok) throw new Error('Falha ao carregar calendário.')
        const { disciplinas }: CalendarioSalvo = await resposta.json()
        if (!controller.signal.aborted) setNoCalendario(new Set(disciplinas))
      } catch {
        if (controller.signal.aborted) return
        setFalhaAoCarregarCalendario(true)
        notificar('Não foi possível carregar o calendário. Recarregue a página para tentar novamente.')
      }
    }

    carregarDisciplinas()
    carregarCalendario()
    return () => controller.abort()
  }, [notificar])

  async function atualizarConclusao(chave: string, concluida: boolean) {
    const registroAlvo = registrosPorChave.get(chave)
    if (registroAlvo && registros) {
      const motivo = motivoParaRecusarConclusao(registroAlvo, concluida, registros, registrosNoCalendario)
      if (motivo) {
        notificar(motivo)
        return
      }
    }

    const resposta = await fetch('/api/disciplinas', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chave, concluida }),
      keepalive: true,
    })

    if (resposta.status === 409) {
      const { erro, codigo }: { erro: string; codigo?: string } = await resposta.json()
      if (codigo === 'conclusao_recusada') {
        notificar(erro)
        return
      }
      throw new Error(erro)
    }

    if (!resposta.ok) {
      const { erro }: { erro: string } = await resposta.json()
      throw new Error(erro)
    }

    setRegistros((anteriores) => anteriores?.map((registro) => (
      registro.chave === chave || (registroAlvo !== undefined && mesmoCodigo(registro.disciplina, registroAlvo.disciplina))
        ? { ...registro, disciplina: { ...registro.disciplina, concluida } }
        : registro
    )) ?? null)
  }

  async function salvarNoCalendario(chave: string, selecionada: boolean) {
    const pendentes = gravacoesDoCalendario.current
    if (!noCalendario || pendentes.has(chave) || noCalendario.has(chave) === selecionada) return

    const registro = registrosPorChave.get(chave)
    if (selecionada && registro) {
      const motivo = motivoParaRecusarInclusao(registro, registrosNoCalendario, codigosConcluidos, registros ?? [])
      if (motivo) {
        notificar(motivo)
        return
      }
    }

    pendentes.add(chave)
    if (!selecionada) setRemocoesPendentes((anteriores) => new Set(anteriores).add(chave))

    try {
      const resposta = await fetch('/api/calendario', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chave, selecionada }),
        keepalive: true,
      })
      if (selecionada && resposta.status === 409) {
        const { erro, codigo }: { erro: string; codigo?: string } = await resposta.json()
        if (codigo === 'inclusao_recusada') {
          notificar(erro)
          return
        }
      }
      if (!resposta.ok) throw new Error('Falha ao salvar calendário.')

      setNoCalendario((anteriores) => {
        const atualizadas = new Set(anteriores)
        if (selecionada) atualizadas.add(chave)
        else atualizadas.delete(chave)
        return atualizadas
      })
    } catch {
      notificar('Não foi possível salvar a alteração no calendário. Tente novamente.')
    } finally {
      pendentes.delete(chave)
      if (!selecionada) {
        setRemocoesPendentes((anteriores) => {
          const atualizadas = new Set(anteriores)
          atualizadas.delete(chave)
          return atualizadas
        })
      }
    }
  }

  function adicionarAoCalendario(chave: string) {
    return salvarNoCalendario(chave, true)
  }

  function removerDoCalendario(chave: string) {
    return salvarNoCalendario(chave, false)
  }

  return (
    <PageLayout>
      <div className="planner-workspace">
        <CalendarioSemanal
          registros={registrosNoCalendario}
          onAdicionar={adicionarAoCalendario}
          onRemover={removerDoCalendario}
        />
        <Sidebar
          titulo="과목"
          subtitulo="Disciplinas"
          total={registros?.length}
          concluidas={concluidas}
          mostrarConcluidas={mostrarConcluidas}
          onMostrarConcluidasChange={setMostrarConcluidas}
          busca={busca}
          setBusca={setBusca}
          onRemoverDoCalendario={removerDoCalendario}
        >
          {erro && <p className="planner-error" role="alert">Não foi possível carregar as disciplinas. Recarregue a página para tentar novamente.</p>}
          {!erro && (!registros || carregandoCalendario) && <p className="planner-note" role="status">Carregando disciplinas…</p>}
          {registros && !carregandoCalendario && (
            <DisciplinaSemestres
              registros={registros}
              noCalendario={noCalendario ?? new Set()}
              calendarioDisponivel={noCalendario !== null}
              codigosConcluidos={codigosConcluidos}
              mostrarConcluidas={mostrarConcluidas}
              busca={busca}
              onConclusaoChange={atualizarConclusao}
            />
          )}
        </Sidebar>
        <footer className="planner-credit" lang="pt-BR">
          <span lang="ko">토끼</span> Planejador Semestral por{' '}
          <a href="https://github.com/marcellolee03">@marcellolee03</a>
        </footer>
      </div>
    </PageLayout>
  )
}
