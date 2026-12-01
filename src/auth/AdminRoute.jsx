import { cloneElement, useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Copy, LoaderCircle, ShieldCheck } from 'lucide-react'
import { useAuth } from './AuthContext'
import { api } from '../services/api'
import ThemeToggle from '../components/ThemeToggle'

// A gestão usa um TOTP próprio, separado do fator MFA usado no login da conta.
// O primeiro cadastro exige que a conta já tenha confirmado o MFA normal (aal2).
export default function AdminRoute({ children }) {
  const { user, loading, mfaReady, needsMfa, isAdmin } = useAuth()
  const location = useLocation()
  const [configured, setConfigured] = useState(null)
  const [panelToken, setPanelToken] = useState('')
  const [loadError, setLoadError] = useState('')
  const tokenRef = useRef('')
  tokenRef.current = panelToken

  useEffect(() => {
    if (!user || !isAdmin) return undefined
    let active = true
    api('/admin/totp/status')
      .then(result => { if (active) setConfigured(Boolean(result.configured)) })
      .catch(err => { if (active) setLoadError(err.message || 'Não foi possível verificar o autenticador da gestão.') })
    return () => { active = false }
  }, [user, isAdmin])

  useEffect(() => () => {
    if (tokenRef.current) api('/admin/session', { method: 'DELETE', headers: { 'X-Admin-Session': tokenRef.current } }).catch(() => {})
  }, [])

  const lock = useCallback(() => {
    if (tokenRef.current) api('/admin/session', { method: 'DELETE', headers: { 'X-Admin-Session': tokenRef.current } }).catch(() => {})
    setPanelToken('')
  }, [])

  if (loading || (user && !mfaReady)) return <div className="auth-loading" role="status">Verificando sua sessão…</div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (needsMfa) return <Navigate to="/verificar-2fa" replace state={{ from: location.pathname }} />
  if (!isAdmin) return <Navigate to="/" replace />
  if (loadError) return <GateMessage error={loadError} />
  if (configured === null) return <div className="auth-loading" role="status">Verificando o autenticador exclusivo da gestão…</div>
  if (!configured) return <AdminTotpSetup onConfigured={() => setConfigured(true)} />
  if (!panelToken) return <AdminUnlock onUnlocked={setPanelToken} />
  return cloneElement(children, { panelToken, onLock: lock })
}

function GateMessage({ error }) {
  return <main className="auth-loading"><div className="adm-gate adm-gate--code">
    <div className="adm-gate-heading"><span className="adm-eyebrow">Gestão</span><ThemeToggle /></div>
    <h1>Não foi possível verificar a gestão</h1><p className="auth-error" role="alert">{error}</p>
    <button className="auth-submit" type="button" onClick={() => window.location.reload()}>Tentar novamente</button>
    <Link className="adm-btn" to="/">Voltar ao app</Link>
  </div></main>
}

function AdminTotpSetup({ onConfigured }) {
  const { aal } = useAuth()
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  async function begin() {
    setBusy(true); setError('')
    try {
      const result = await api('/admin/totp/setup', { method: 'POST' })
      setSetup(result)
    } catch (err) {
      setError(err.message || 'Não foi possível criar o autenticador da gestão.')
    } finally { setBusy(false) }
  }

  async function copySecret() {
    try { await navigator.clipboard.writeText(setup.secret); setCopied(true) }
    catch { setError('Não foi possível copiar automaticamente. Selecione e copie a chave exibida.') }
  }

  async function confirm(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await api('/admin/totp/confirm', { method: 'POST', body: JSON.stringify({ code }) })
      onConfigured()
    } catch (err) {
      setCode(''); setError(err.message || 'Não foi possível confirmar o autenticador.')
    } finally { setBusy(false) }
  }

  return <main className="auth-loading"><section className="adm-gate adm-gate--code">
    <div className="adm-gate-heading"><span className="adm-eyebrow">Gestão · configuração inicial</span><ThemeToggle /></div>
    <ShieldCheck size={28} />
    <h1>Crie um autenticador exclusivo para a gestão</h1>
    <p>Este será diferente do autenticador usado para entrar na sua conta Via Livre. Você usará este código somente para abrir o painel administrativo.</p>
    {!setup ? <>
      <p className="adm-muted">Para cadastrar o novo autenticador, primeiro confirme o MFA normal da sua conta. Depois, a gestão terá sua própria chave independente.</p>
      <button className="auth-submit" type="button" onClick={begin} disabled={busy || aal?.currentLevel !== 'aal2'}>{busy ? 'Gerando chave…' : 'Gerar autenticador da gestão'}</button>
      {aal?.currentLevel !== 'aal2' && <p className="auth-error">Confirme primeiro o autenticador da sua conta para habilitar a configuração.</p>}
    </> : <>
      <div className="admin-totp-instructions">
        <b>1. Adicione uma nova conta no aplicativo autenticador</b>
        <p>Escolha “Inserir chave de configuração” (ou “Inserir chave manualmente”). Nome da conta: <b>Via Livre Gestão</b>.</p>
        <b>2. Digite esta chave secreta</b>
        <code className="admin-totp-secret">{setup.secret}</code>
        <button type="button" className="adm-btn" onClick={copySecret}><Copy size={14}/>{copied ? 'Chave copiada' : 'Copiar chave'}</button>
        <small>Tipo: baseado em tempo (TOTP), 6 dígitos, intervalo de 30 segundos. Não compartilhe esta chave.</small>
        <b>3. Confirme com o código que aparecer na nova entrada “Via Livre Gestão”</b>
      </div>
      <form onSubmit={confirm}>
        <label className="adm-mono" htmlFor="admin-setup-code">Código de confirmação</label>
        <input id="admin-setup-code" className="auth-code-input" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required />
        <button className="auth-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Confirmando…' : 'Ativar autenticador da gestão'}</button>
      </form>
    </>}
    {error && <p className="auth-error" role="alert">{error}</p>}
    <Link className="adm-btn" to="/">Voltar ao app</Link>
  </section></main>
}

function AdminUnlock({ onUnlocked }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const { panelToken } = await api('/admin/session', { method: 'POST', body: JSON.stringify({ code }) })
      onUnlocked(panelToken)
    } catch (err) {
      setCode(''); setError(err.message || 'Não foi possível abrir a gestão.')
    } finally { setBusy(false) }
  }

  return <main className="auth-loading"><form className="adm-gate adm-gate--code" onSubmit={submit}>
    <div className="adm-gate-heading"><span className="adm-eyebrow">Gestão</span><ThemeToggle /></div>
    <h1>Acesso do administrador</h1>
    <label className="adm-mono" htmlFor="admin-code">Código de 6 dígitos do autenticador Via Livre Gestão</label>
    <input id="admin-code" className="auth-code-input" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus required />
    <p className="adm-muted">Este código é exclusivo do painel de gestão e não é o mesmo usado no login da sua conta.</p>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <button className="auth-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? <><LoaderCircle className="spin" size={18} /> Verificando…</> : 'Entrar'}</button>
    <Link className="adm-btn" to="/">Voltar ao app</Link>
  </form></main>
}
