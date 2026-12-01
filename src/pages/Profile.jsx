import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { MOBILITY } from '../data/places'
import { MODES } from '../services/trip'
import { toggle, validPhone } from '../services/places'
import { useAuth } from '../auth/AuthContext'
import MfaSettings from '../components/MfaSettings'
import ThemeToggle from '../components/ThemeToggle'
import { supabase, isSupabaseConfigured } from '../services/supabase'
const Switch = ({ on, set, label }) => <button type="button" role="switch" aria-checked={on} aria-label={label} className={'tg' + (on ? ' on' : '')} onClick={() => set(!on)} />
export default function Profile() {
  const { profile, setProfile, notify } = useApp(); const { user, signOut, isAdmin } = useAuth(); const [d, setD] = useState(() => ({ ...profile, name: profile.name === 'Marina Alves' ? '' : profile.name, ecName: profile.ecName === 'Fulano' ? '' : profile.ecName, ecPhone: profile.ecPhone === '(27) 99999-0000' ? '' : profile.ecPhone, mobility: profile.name === 'Marina Alves' ? [] : profile.mobility })); const [err, setErr] = useState(''); const [cpf, setCpf] = useState(''); const [cpfBusy, setCpfBusy] = useState(false); const [cpfMsg, setCpfMsg] = useState('')
  const up = (k, v) => setD(x => ({ ...x, [k]: v }))
  const missing = [
    !d.name.trim() && 'seu nome',
    !d.mobility.length && 'sua mobilidade',
    !d.ecName.trim() && 'nome do contato de emergência',
    !validPhone(d.ecPhone) && 'telefone do contato de emergência'
  ].filter(Boolean)
  useEffect(() => {
    if (!missing.length) return
    try {
      const key = `vl_profile_missing_notice_${user?.id || 'guest'}`
      if (!sessionStorage.getItem(key)) {
        notify('Seu perfil tem dados faltando. Confira os campos sinalizados na página Perfil e ajustes.')
        sessionStorage.setItem(key, '1')
      }
    } catch {}
  }, [user?.id, missing.length, notify])
  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return
    supabase.from('user_private_profiles').select('cpf').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => { if (data?.cpf) setCpf(data.cpf) })
  }, [user?.id])
  const handleSignOut = async () => {
    try { await signOut() }
    catch { setErr('Não foi possível encerrar a sessão. Verifique sua conexão e tente novamente.') }
  }
  const save = e => { e.preventDefault()
    if (!d.name.trim()) return setErr('Informe seu nome.')
    if (!validPhone(d.ecPhone)) return setErr('Telefone inválido. Use DDD + número, por exemplo (27) 99999-0000.')
    setErr(''); setProfile(d); notify('Configurações salvas.') }
  return (<form className="page t-perfil" onSubmit={save} noValidate>
    <header className="topo p"><h1>Perfil e ajustes</h1><ThemeToggle /><img className="senac" src="/img/senac-p.png" alt="Senac" width="33" height="21" /></header>
    {missing.length > 0 && <div className="profile-missing" role="alert"><b>Complete seu perfil</b><span>Estão faltando: {missing.join(", ")}. Preencha os campos abaixo para completar seu cadastro.</span></div>}
    <fieldset className="box p1"><legend>Seu perfil de mobilidade</legend><div className="pills">{MOBILITY.map(m => (
      <button type="button" key={m} className={'pill' + (d.mobility.includes(m) ? ' on' : '')} aria-pressed={d.mobility.includes(m)} onClick={() => up('mobility', toggle(d.mobility, m))}>{m}</button>))}</div></fieldset>
    <section className="box b2"><h2>Preferências de viagem</h2>
      {[['confirm', 'Confirmar antes de abrir', 'Avisa antes de sair para o Uber ou o Maps'], ['wav', 'Lembrar do carro acessível', 'Dica para escolher a opção acessível no Uber']].map(([k, t, s]) => (
        <div className="lin" key={k}><span><b>{t}</b><small>{s}</small></span><Switch on={d[k]} set={v => up(k, v)} label={t} /></div>))}
      <div className="lin"><span><b>Como ir pelo Maps</b><small>Modo usado ao abrir o Maps</small></span>
        <select aria-label="Como ir pelo Maps" value={d.mapsMode} onChange={e => up('mapsMode', e.target.value)}>{Object.entries(MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div></section>
    <section className="box b3"><h2>Contato de emergência</h2>
      <label>Nome<input value={d.ecName} onChange={e => up('ecName', e.target.value)} autoComplete="name" /></label>
      <label>Telefone<input type="tel" inputMode="tel" value={d.ecPhone} onChange={e => up('ecPhone', e.target.value)} placeholder="(27) 99999-0000" autoComplete="tel" /></label></section>
    <section className="box"><h2>Documento (opcional)</h2>
      <p className="community-intro">O CPF é opcional e ficará em uma tabela privada, acessível somente pela própria conta. Não será exibido na comunidade.</p>
      <label>CPF<input inputMode="numeric" autoComplete="off" maxLength={14} value={cpf} onChange={e=>setCpf(e.target.value.replace(/[^0-9.\\-]/g, '').slice(0,14))} placeholder="000.000.000-00"/></label>
      <button type="button" className="btn" disabled={cpfBusy || !isSupabaseConfigured} onClick={async()=>{setCpfBusy(true);setCpfMsg('');const digits=cpf.replace(/\\D/g,'');if(cpf && digits.length!==11){setCpfMsg('Informe um CPF com 11 números.');setCpfBusy(false);return}const {error}=await supabase.from('user_private_profiles').upsert({user_id:user.id,cpf:cpf || null,updated_at:new Date().toISOString()},{onConflict:'user_id'});setCpfMsg(error?'Não foi possível salvar. Execute o SQL de atualização no Supabase.':'CPF atualizado com segurança.');setCpfBusy(false)}}>{cpfBusy?'Salvando…':'Salvar CPF'}</button>
      {cpfMsg && <small role="status">{cpfMsg}</small>}
      {!isSupabaseConfigured && <small>Configure o Supabase para salvar esse dado com segurança.</small>}
    </section>
    <section className="box"><h2>Conta</h2>
      <div className="auth-account-row"><div><small>{user?.email || ''}</small></div><button type="button" className="auth-logout" onClick={handleSignOut}>Sair da conta</button></div>
      <MfaSettings />
      {isAdmin && <Link className="lk" to="/admin"><span>Painel de gestão (admin)</span><ChevronRight size={16} aria-hidden="true" /></Link>}
      <Link className="lk" to="/historico"><span>Ver histórico completo</span><ChevronRight size={16} aria-hidden="true" /></Link>
      <label>Seu nome<input value={d.name} onChange={e => up('name', e.target.value)} /></label>
      <label>Tamanho do texto<select value={d.textSize} onChange={e => up('textSize', +e.target.value)}><option value={100}>Padrão</option><option value={115}>Grande</option><option value={130}>Muito grande</option></select></label></section>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="btn save">Salvar configurações</button>
  </form>)
}
