import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const STEP_SECONDS = 30

function encryptionKey() {
  const value = String(process.env.ADMIN_TOTP_ENCRYPTION_KEY || '').trim()
  if (!/^[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error('ADMIN_TOTP_ENCRYPTION_KEY precisa ser configurada no servidor como 64 caracteres hexadecimais (32 bytes).')
  }
  return Buffer.from(value, 'hex')
}

export function createAdminTotpSecret() {
  return encodeBase32(randomBytes(20))
}

export function encryptAdminTotpSecret(secret) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(String(secret), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [iv, tag, encrypted].map(part => part.toString('base64url')).join('.')
}

export function decryptAdminTotpSecret(value) {
  const [ivPart, tagPart, encryptedPart] = String(value || '').split('.')
  if (!ivPart || !tagPart || !encryptedPart) throw new Error('Segredo do autenticador administrativo inválido.')
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivPart, 'base64url'))
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(encryptedPart, 'base64url')), decipher.final()]).toString('utf8')
}

export function makeOtpAuthUrl(secret, account) {
  const label = encodeURIComponent(`Via Livre Gestão:${account}`)
  const params = new URLSearchParams({ secret, issuer: 'Via Livre Gestão', algorithm: 'SHA1', digits: '6', period: String(STEP_SECONDS) })
  return `otpauth://totp/${label}?${params.toString()}`
}

export function verifyTotpCode(secret, code, now = Date.now()) {
  if (!/^\d{6}$/.test(String(code || ''))) return false
  const counter = Math.floor(now / 1000 / STEP_SECONDS)
  // Janela de ±1 ciclo tolera pequenos desvios de relógio, sem aceitar códigos antigos.
  for (let offset = -1; offset <= 1; offset++) {
    const expected = hotp(secret, counter + offset)
    const a = Buffer.from(expected)
    const b = Buffer.from(String(code))
    if (a.length === b.length && timingSafeEqual(a, b)) return true
  }
  return false
}

function hotp(secret, counter) {
  const message = Buffer.alloc(8)
  message.writeBigUInt64BE(BigInt(counter))
  const digest = createHmac('sha1', decodeBase32(secret)).update(message).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const binary = ((digest[offset] & 0x7f) << 24) | ((digest[offset + 1] & 0xff) << 16) | ((digest[offset + 2] & 0xff) << 8) | (digest[offset + 3] & 0xff)
  return String(binary % 1_000_000).padStart(6, '0')
}

function encodeBase32(buffer) {
  let bits = 0
  let value = 0
  let output = ''
  for (const byte of buffer) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += BASE32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) output += BASE32[(value << (5 - bits)) & 31]
  return output
}

function decodeBase32(value) {
  const clean = String(value).toUpperCase().replace(/=+$/g, '').replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let buffer = 0
  const output = []
  for (const char of clean) {
    const index = BASE32.indexOf(char)
    if (index < 0) throw new Error('Chave TOTP inválida.')
    buffer = (buffer << 5) | index
    bits += 5
    if (bits >= 8) {
      output.push((buffer >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(output)
}
