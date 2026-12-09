import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import disciplinasApi from './server/disciplinas.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), disciplinasApi()],
})
