import { useState } from 'react'
import type { CSSProperties, DragEvent } from 'react'
import { chaveHorario, diasDaSemana, indexarFaixas, letrasDosBlocos, TIPO_ARRASTE_DISCIPLINA, turnosDoCalendario } from '../../models/Calendario'
import type { RegistroDisciplina } from '../../models/Disciplina'
import IconeCoelho from '../atoms/IconeCoelho'
import EventoCalendario from '../molecules/EventoCalendario'

interface CalendarioSemanalProps {
  registros: readonly RegistroDisciplina[]
  onAdicionar: (chave: string) => void
  onRemover: (chave: string) => void
}

const abreviaturas = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export default function CalendarioSemanal({ registros, onAdicionar, onRemover }: CalendarioSemanalProps) {
  const [diaEscolhido, setDiaEscolhido] = useState<string>()
  const [disciplinaEmFoco, setDisciplinaEmFoco] = useState<string>()
  const [disciplinaSobCursor, setDisciplinaSobCursor] = useState<string>()
  const [disciplinaEmArraste, setDisciplinaEmArraste] = useState<string>()
  const faixasPorInicio = indexarFaixas(registros)
  const diasComAulas = new Set(registros.flatMap(({ disciplina }) =>
    disciplina.horarios.map(({ dia }) => dia),
  ))
  const diaVisivel = diaEscolhido ?? diasDaSemana.find((dia) => diasComAulas.has(dia)) ?? diasDaSemana[0]
  const disciplinasComEventos = new Set<string>()
  const larguraPorDia = new Map(diasDaSemana.map((dia) => [dia, 0]))
  for (const [horario, faixas] of faixasPorInicio) {
    const [dia] = horario.split('/')
    for (const { chave, totalColunas } of faixas) {
      disciplinasComEventos.add(chave)
      if (totalColunas > 3) larguraPorDia.set(dia, Math.max(larguraPorDia.get(dia) ?? 0, totalColunas * 32))
    }
  }
  const disciplinasEmOrdem = registros.filter(({ chave }) => disciplinasComEventos.has(chave))
  const passoDoTom = Math.min(6, 48 / Math.max(1, disciplinasEmOrdem.length - 1))
  const tomPorDisciplina = new Map(disciplinasEmOrdem.map(({ chave }, indice) => [chave, indice * passoDoTom]))
  const largurasDaSemana = [...larguraPorDia.values()]
  const larguraDaSemana = largurasDaSemana.some(Boolean)
    ? largurasDaSemana.reduce((total, largura) => total + Math.max(80, largura), 0)
    : 0
  const larguraDoDia = larguraPorDia.get(diaVisivel) ?? 0

  function aceitarArraste(evento: DragEvent<HTMLDivElement>) {
    if (!evento.dataTransfer.types.includes(TIPO_ARRASTE_DISCIPLINA)) return

    evento.preventDefault()
    evento.dataTransfer.dropEffect = 'copy'
  }

  function receberDisciplina(evento: DragEvent<HTMLDivElement>) {
    const chave = evento.dataTransfer.getData(TIPO_ARRASTE_DISCIPLINA)
    if (!chave) return

    evento.preventDefault()
    onAdicionar(chave)
  }

  return (
    <section aria-labelledby="titulo-calendario" className="weekly-calendar">
      <div className="calendar-toolbar">
        <div className="calendar-heading">
          <h1 id="titulo-calendario">
            <span lang="ko">주간 시간표</span>
            <span className="planner-heading-translation">Cronograma Semanal -
              {
                registros.length === 1
                  ? `${registros.length} disciplina selecionada`
                  : `${registros.length} disciplinas selecionadas`
              }</span>
          </h1>
        </div>
        <div className="calendar-toolbar-end">
          <a className="calendar-index-link" href="#disciplinas">Ver disciplinas</a>
          <IconeCoelho />
        </div>
      </div>
      <div className="calendar-days" role="group" aria-label="Dia da semana">
        {diasDaSemana.map((dia, indice) => (
          <button
            key={dia}
            type="button"
            aria-label={diasComAulas.has(dia) ? `${dia}, com aulas` : dia}
            aria-pressed={diaVisivel === dia}
            aria-controls="grade-horarios"
            onClick={() => setDiaEscolhido(dia)}
          >
            {abreviaturas[indice]}
            {diasComAulas.has(dia) && <span className="calendar-day-dot" aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div
        className="calendar-dropzone"
        onDragOver={aceitarArraste}
        onDrop={receberDisciplina}
      >
        <div id="grade-horarios" className="calendar-grid" role="region" aria-label="Grade de horários" tabIndex={0}>
          <table
            aria-labelledby="titulo-calendario"
            style={{
              '--calendar-week-width': `${larguraDaSemana}px`,
              '--calendar-day-width': `${larguraDoDia}px`,
            } as CSSProperties}
          >
            <colgroup>
              <col className="calendar-shift-col" />
              <col className="calendar-block-col" />
            </colgroup>
            <colgroup>
              {diasDaSemana.map((dia) => (
                <col key={dia} data-day-visible={dia === diaVisivel} style={{
                  '--calendar-column-width': larguraPorDia.get(dia) ? `${larguraPorDia.get(dia)}px` : undefined,
                } as CSSProperties} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="calendar-shift-heading">Turno</th>
                <th scope="col" className="calendar-block"><span className="sr-only">Bloco</span></th>
                {diasDaSemana.map((dia, indice) => (
                  <th scope="col" key={dia} data-day-visible={dia === diaVisivel} data-weekend={indice >= 5}>
                    {dia}
                  </th>
                ))}
              </tr>
            </thead>
            {turnosDoCalendario.map((turno) => (
              <tbody key={turno}>
                {letrasDosBlocos.map((letra, indice) => (
                  <tr key={letra}>
                    {indice === 0 && (
                      <th scope="rowgroup" rowSpan={letrasDosBlocos.length} className="calendar-shift">
                        {turno}
                      </th>
                    )}
                    <th scope="row" className="calendar-block">{letra}</th>
                    {diasDaSemana.map((dia, diaIndice) => {
                      const faixas = faixasPorInicio.get(chaveHorario(dia, turno, letra))

                      return (
                        <td key={dia} tabIndex={-1} data-day-visible={dia === diaVisivel} data-weekend={diaIndice >= 5} aria-label={`${dia}, ${turno}, bloco ${letra}`}>
                          {faixas?.map((faixa) => (
                            <EventoCalendario
                              key={faixa.chave}
                              faixa={faixa}
                              dia={dia}
                              turno={turno}
                              tom={tomPorDisciplina.get(faixa.chave) ?? 0}
                              emFoco={faixa.chave === disciplinaEmFoco}
                              sobCursor={faixa.chave === disciplinaSobCursor}
                              arrastando={faixa.chave === disciplinaEmArraste}
                              onHoverChange={setDisciplinaSobCursor}
                              onFocusChange={setDisciplinaEmFoco}
                              onDragChange={setDisciplinaEmArraste}
                              onRemover={onRemover}
                            />
                          ))}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </div>
    </section>
  )
}
