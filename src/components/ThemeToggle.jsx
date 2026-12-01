import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

export default function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  return <button
    type="button"
    className={`theme-toggle ${className}`.trim()}
    onClick={toggleTheme}
    aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
    title={isDark ? 'Tema escuro — clique para tema claro' : 'Tema claro — clique para tema escuro'}
  >
    {isDark ? <Moon size={19} aria-hidden="true" /> : <Sun size={19} aria-hidden="true" />}
  </button>
}
