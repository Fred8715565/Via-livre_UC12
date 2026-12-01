import dotenv from 'dotenv'
import express from 'express'
import cors from 'cors'
import { requireAuth } from './authMiddleware.js'
import { adminRouter } from './admin.js'
import { cleanSuggestion, suggestionStore } from './suggestions.js'

// Carrega .env.local para o servidor local. Em produção, configure as variáveis no host.

dotenv.config({ path: process.env.ENV_FILE || '.env.local' })

const app = express()
app.use(cors())
app.use(express.json())

// Compatibilidade com URLs antigas/duplicadas geradas pelo frontend ou por rewrites
// da hospedagem: /api/api/admin/session passa a ser tratado como /api/admin/session.
// A normalização ocorre antes das rotas e não altera os demais caminhos.
app.use((req, _res, next) => {
  if (req.url === '/api/api' || req.url.startsWith('/api/api/')) {
    req.url = req.url.replace(/^\/api\/api(?=\/|$)/, '/api')
  }
  next()
})

let places = []
let history = []

app.get('/api/health', (_, res) => res.json({ ok: true }))

// Painel de gestão: exige token válido + papel admin + 2FA (ver server/admin.js).
app.use('/api/admin', adminRouter)

// Todos os endpoints de dados exigem um access token válido do Supabase.
app.use('/api/places', requireAuth)
app.get('/api/places', (req, res) => res.json(places.filter(place => place.ownerId === req.user.id)))
app.post('/api/places', (req, res) => {
  const { name, features = [] } = req.body || {}
  if (!name) return res.status(400).json({ error: 'name é obrigatório' })
  const place = { id: 'srv' + Date.now(), name, features, ownerId: req.user.id }
  places.push(place)
  return res.status(201).json(place)
})

// Sugestões de lugares: qualquer usuário logado envia; só a gestão (/api/admin/suggestions) lê e decide.
app.use('/api/suggestions', requireAuth)
app.post('/api/suggestions', (req, res) => {
  const result = cleanSuggestion(req.body)
  if (result.error) return res.status(400).json({ error: result.error })
  const added = suggestionStore.add(result.value, { id: req.user.id, label: req.user.email || req.user.id })
  if (added.error) return res.status(429).json({ error: added.error })
  return res.status(201).json({ id: added.item.id, status: added.item.status })
})

app.use('/api/history', requireAuth)
app.get('/api/history', (req, res) => res.json(history.filter(item => item.ownerId === req.user.id)))
app.post('/api/history', (req, res) => {
  const item = { id: 'h' + Date.now(), ...req.body, ownerId: req.user.id }
  history.push(item)
  return res.status(201).json(item)
})
app.delete('/api/history/:id', (req, res) => {
  history = history.filter(item => !(item.id === req.params.id && item.ownerId === req.user.id))
  return res.status(204).end()
})

export default app
