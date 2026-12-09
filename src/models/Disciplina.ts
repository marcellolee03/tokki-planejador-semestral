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
