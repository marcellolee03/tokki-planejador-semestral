import type { Horario } from './Horario'

export interface Disciplina {
  nome: string
  semestre: string
  professor: string
  horarios: Horario[]
  concluida: boolean
}

export interface RegistroDisciplina {
  chave: string
  disciplina: Disciplina
}

const conectivos = new Set(['a', 'as', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'na', 'nas', 'no', 'nos', 'o', 'os', 'para', 'por'])

export function formatarNome(texto: string) {
  return texto.trim().toLocaleLowerCase('pt-BR').replace(/(\p{L})([\p{L}\p{M}]*)/gu, (palavra, inicial, restante, posicao) => {
    if (/^[ivx]+$/.test(palavra)) return palavra.toUpperCase()
    if (posicao > 0 && conectivos.has(palavra)) return palavra
    return inicial.toLocaleUpperCase('pt-BR') + restante
  })
}
