import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ToastProvider from './components/organisms/ToastProvider'
import HomePage from './pages/HomePage'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Elemento raiz não encontrado.')

createRoot(root).render(
  <StrictMode>
    <ToastProvider>
      <HomePage />
    </ToastProvider>
  </StrictMode>,
)
