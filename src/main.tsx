import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { initLocale } from './lib/i18n'
import { applyTheme } from './lib/theme'

applyTheme()
void initLocale().finally(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>))
