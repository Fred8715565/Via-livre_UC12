import { createAdminTotpSecret, decryptAdminTotpSecret, encryptAdminTotpSecret, makeOtpAuthUrl, verifyTotpCode } from './adminTotp.js'

describe('autenticador TOTP exclusivo da gestão', () => {
  beforeAll(() => { process.env.ADMIN_TOTP_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' })

  test('gera uma chave Base32 compatível com autenticadores', () => {
    expect(createAdminTotpSecret()).toMatch(/^[A-Z2-7]{32}$/)
  })

  test('criptografa e descriptografa a chave sem alterar o valor', () => {
    const secret = createAdminTotpSecret()
    expect(decryptAdminTotpSecret(encryptAdminTotpSecret(secret))).toBe(secret)
  })

  test('gera URI otpauth com emissor próprio da gestão', () => {
    const url = makeOtpAuthUrl('JBSWY3DPEHPK3PXP', 'admin@vialivre.app')
    expect(url).toContain('otpauth://totp/')
    expect(url).toContain('Via+Livre+Gest%C3%A3o')
    expect(url).toContain('period=30')
  })

  test('valida código TOTP RFC 6238 e rejeita código malformado', () => {
    // RFC 6238 SHA1, timestamp 59 s: oito dígitos 94287082; seis dígitos 287082.
    expect(verifyTotpCode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', '287082', 59_000)).toBe(true)
    expect(verifyTotpCode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', '123', 59_000)).toBe(false)
  })
})
