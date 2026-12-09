# 토끼 · Planejador semestral

O 토끼 é um planejador acadêmico em React e TypeScript. Ele organiza as disciplinas por semestre e ajuda a montar a grade semanal.

## Instalação

Com Node.js 22.12 ou superior, instale as dependências e inicie o servidor na pasta do projeto.

```sh
npm ci
npm run dev
```

Abra [http://localhost:5173](http://localhost:5173).

## Como funciona

Busque disciplinas pelo nome, marque as que já concluiu e arraste as demais para a grade. O calendário bloqueia conflitos de horário. Para remover uma disciplina da grade, arraste-a de volta para a lista ou selecione-a e pressione `Delete`.

O progresso é salvo em `data/disciplinas.json` e a grade em `data/calendario.json`. O arquivo da grade é criado automaticamente no primeiro acesso.
