# Via Livre

Aplicação React + Vite de acessibilidade urbana. O projeto mantém as páginas existentes (Início, Mapa, Ir, Histórico, Perfil, Lugar e Sugerir) e agora inclui autenticação real com Supabase Auth.

## Requisitos e comandos

- Node.js 18 ou superior
- Projeto no Supabase
- Um provedor SMTP transacional para entrega de e-mails em produção

```bash
npm install
cp .env.example .env.local
npm run dev
npm test
npm run test:coverage
npm run build
```

No Windows PowerShell, copie o arquivo com `Copy-Item .env.example .env.local`.

## 1. Conectar ao Supabase

1. Crie um projeto no [Supabase](https://supabase.com/dashboard).
2. Em **Project Settings → API**, copie a Project URL e a chave pública `anon` (ou `publishable`).
3. Preencha `.env.local`:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA
```

4. Reinicie `npm run dev` após alterar o `.env.local`.
5. Em **Authentication → URL Configuration**, configure `Site URL` e adicione URLs permitidas para desenvolvimento (`http://localhost:5173/**`) e para o domínio HTTPS de produção.
6. Em **Authentication → Sign In / Providers → Email**, habilite e-mail/senha e confirme os requisitos mínimos de senha. O projeto valida pelo menos 8 caracteres, com uma letra maiúscula, uma minúscula e um número.

A chave `anon`/`publishable` é pública e deve ser protegida por políticas adequadas no banco. Nunca use `service_role`, tokens administrativos ou segredos do SMTP em variáveis `VITE_` ou no navegador.

## 2. Configurar o login com Google

1. No Google Cloud Console, crie ou selecione um projeto e configure a tela de consentimento OAuth.
2. Crie um OAuth Client ID do tipo **Web application**.
3. No painel Supabase, abra **Authentication → Sign In / Providers → Google** e copie o **Callback URL** exibido pelo Supabase.
4. Adicione esse endereço como **Authorized redirect URI** no cliente OAuth do Google.
5. Copie o Client ID e Client Secret do Google para os campos do provedor Google no painel do Supabase e habilite o provedor.
6. Salve e teste o botão “Entrar com Google” em `http://localhost:5173` e no domínio de produção.

O Client Secret do Google fica somente no painel Supabase. O navegador recebe apenas a URL do projeto e a chave pública do Supabase.

## 3. Recuperação por código de 6 dígitos

O fluxo usa `resetPasswordForEmail`, `verifyOtp` com `type: 'recovery'` e `updateUser({ password })` no Supabase Auth. Não há código fixo, armazenamento de senha/código no navegador ou envio simulado.

1. Em **Authentication → Email Templates → Reset Password**, edite o conteúdo para incluir `{{ .Token }}` (em vez de depender somente do link). Exemplo:

```html
<h2>Redefinir senha - Via Livre</h2>
<p>Use este código para redefinir sua senha:</p>
<h1>{{ .Token }}</h1>
<p>Se você não solicitou a alteração, ignore este e-mail.</p>
```

2. Em **Authentication → Sign In / Providers → Email**, configure **Email OTP expiration** para `300` segundos (5 minutos). O Supabase usa outro valor por padrão, então a validade exibida na interface só corresponde aos 5 minutos depois dessa configuração.
3. Mantenha os limites de requisições/OTP do Supabase habilitados. A tela também aplica um intervalo visual de 60 segundos para reenvio; a proteção real contra abuso deve permanecer no servidor do Supabase.
4. O código é validado pelo endpoint de Auth do Supabase e a troca de senha ocorre somente depois que o serviço cria a sessão de recuperação.

## 4. Entrega de e-mail para Gmail

O Gmail do usuário pode ser o destinatário. Para entregar e-mails a qualquer pessoa em produção, configure um SMTP próprio em **Project Settings → Auth → SMTP Settings** (o caminho pode variar com a versão do painel). Use um provedor transacional que ofereça SMTP, por exemplo Resend, Postmark, Amazon SES ou SendGrid. Informe host, porta, usuário, senha e remetente verificado no painel Supabase. Não coloque credenciais SMTP no frontend.

O SMTP padrão de teste do Supabase é limitado e não é indicado para produção; a documentação informa que ele restringe destinatários e envio. Consulte os limites atuais antes de publicar.

## 5. Sessão e proteção

- Todas as rotas do aplicativo original estão dentro de `ProtectedRoute`.
- Usuários sem sessão são enviados para `/login`; a rota de origem fica guardada para retorno após login.
- A sessão é persistida pelo cliente Supabase. “Lembrar de mim” seleciona `localStorage`; desmarcado, usa `sessionStorage`.
- O botão **Sair da conta** fica em Perfil e encerra a sessão no Supabase.
- O servidor Express valida o Bearer token usando Supabase Auth e limita cada endpoint de dados ao usuário autenticado. Para `npm run server`, o `dotenv` carrega `.env.local`; em produção, configure as variáveis de ambiente diretamente no host.
- O endpoint `/api/health` permanece público; `/api/places`, `/api/history` e `/api/suggestions` exigem sessão válida; `/api/admin/*` exige administrador com 2FA e a sessão do painel.

Os dados demonstrativos de lugares, histórico, notificações e preferências continuam no `localStorage`, agora separados por ID da conta autenticada. Na primeira conta, os dados antigos do navegador são migrados uma única vez. Eles ainda não são sincronizados em nuvem entre dispositivos; a identidade e a sessão da conta ficam no Supabase.

## 6. Autenticador (2FA) e painel de gestão

Além de e-mail/senha e Google, o projeto tem **verificação em duas etapas por aplicativo autenticador (TOTP)** e uma **gestão** com duas páginas: **Usuários** (`/admin`) e **Lugares sugeridos** (`/admin/lugares`), liberadas por um código do autenticador. O passo a passo de configuração está em **[GUIA-SUPABASE.md](GUIA-SUPABASE.md)**.

Resumo rápido:

- `SUPABASE_SERVICE_ROLE_KEY` (somente no servidor) habilita o painel; veja `.env.example`.
- O primeiro administrador é criado com `supabase/first-admin.sql`.
- O login com Apple e o login por celular (SMS) foram removidos; desligue os dois provedores no Supabase (veja a seção 1 do guia).

## 7. Testes

Os testes existentes foram migrados de Vitest para Jest e foram adicionados testes para validação de e-mail/senha, cadastro, duplicidade, recuperação, OTP incorreto/expirado, limite de tentativas, redefinição e proteção de rotas.

```bash
npm test
npm run test:coverage
```

## Estrutura adicionada

(2FA e painel: veja a tabela de arquivos no [GUIA-SUPABASE.md](GUIA-SUPABASE.md).)


- `src/auth/AuthContext.jsx`: sessão global e ações de autenticação.
- `src/auth/ProtectedRoute.jsx`: bloqueio das rotas internas.
- `src/pages/auth/`: login, cadastro, recuperação, verificação OTP, nova senha e confirmação.
- `src/services/supabase.js`: inicialização do cliente Supabase e persistência de sessão.
- `src/services/authService.js`: chamadas Supabase usadas nos fluxos de autenticação.
- `src/services/authRules.js`: validações independentes e mensagens seguras.
- `src/services/auth.test.js`: testes automatizados do fluxo de autenticação.
- `.env.example`: modelo das variáveis públicas necessárias.

## Documentação oficial

- [Supabase: Login com Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- [Supabase: Templates de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates)
- [Supabase: SMTP personalizado](https://supabase.com/docs/guides/auth/auth-smtp)
- [Supabase: Limites de autenticação](https://supabase.com/docs/guides/auth/rate-limits)


## Novidades: Uber, 99 e Comunidade

- Os botões Uber e Google Maps abrem os respectivos destinos com coordenadas. O botão 99 abre o site/app oficial; como a 99 não oferece um deep link público estável para preencher destino, o passageiro informa o local manualmente. Nenhuma corrida é solicitada automaticamente.
- A aba Comunidade permite publicar e ler relatos associados a um local. Para compartilhar conversas entre contas, execute `supabase/community.sql` no SQL Editor do projeto Supabase. Sem Supabase configurado, as conversas ficam apenas no navegador atual.
- Foram adicionados 20 pontos ilustrativos em torno da área demonstrativa de Cariacica. Seus endereços e recursos não são verificados; confirme as informações antes de se deslocar.


## 8. Comunidade com fotos, respostas, curtidas e CPF privado

1. No Supabase, abra **SQL Editor → New query** e execute `supabase/community-social-profile.sql`.
2. Acesse **Storage** e confirme o bucket `community-photos` (o SQL cria o bucket e as políticas).
3. Na Comunidade, usuários autenticados podem publicar fotos JPG/PNG/WEBP de até 5 MB, responder e curtir publicações e respostas.
4. Em Perfil, o campo CPF é opcional e fica em `user_private_profiles`, com RLS para que cada usuário consulte e altere somente o próprio registro.

**Privacidade/LGPD:** a tabela de autenticação `auth.users` já guarda as contas cadastradas. Não é correto coletar “todos os dados” ou registrar IP/dispositivo sem finalidade definida, transparência, retenção e base legal. CPF é dado pessoal: solicite apenas se houver necessidade real, informe a finalidade e restrinja o acesso. Este exemplo restringe por RLS, mas não criptografa o CPF em nível de coluna; para produção com CPF, recomendamos criptografia no servidor e revisão jurídica/segurança. Nunca exponha `service_role` no frontend.

**Administração:** o projeto já possui `/admin`, papel de administrador em `app_metadata` e desafio MFA/TOTP. A conta administrativa é concedida por `supabase/first-admin.sql`; não compartilhe uma chave mestra no navegador. Para cada administrador, crie uma conta individual e conceda o papel no servidor/Supabase. O autenticador individual é a segunda etapa de acesso.


## Publicação na Vercel (API e gestão)

O projeto usa funções serverless para as rotas `/api/*`. O arquivo `api/[...path].js` encaminha essas rotas para o Express em `server/app.js`; `server/index.js` continua servindo o mesmo Express localmente com `npm run server`.

Configure na Vercel, em **Settings → Environment Variables**:

- `VITE_SUPABASE_URL`: URL do projeto Supabase (frontend).
- `VITE_SUPABASE_ANON_KEY`: chave pública anon/publishable (frontend).
- `SUPABASE_URL`: a mesma URL do projeto (servidor).
- `SUPABASE_ANON_KEY`: a chave pública anon (servidor).
- `SUPABASE_SERVICE_ROLE_KEY`: chave `service_role`/secret, somente no servidor; nunca use prefixo `VITE_` e nunca a coloque no código do navegador.

Depois de salvar as variáveis, faça um novo deploy. Se `SUPABASE_SERVICE_ROLE_KEY` estiver ausente, a autenticação do usuário pode funcionar, mas as funções administrativas de usuários retornarão erro de configuração. O código TOTP é validado pelo Supabase; o servidor também exige token `aal2` e uma sessão temporária do painel.

### Autenticador independente da gestão

Execute `supabase/admin-totp.sql` no SQL Editor e configure `ADMIN_TOTP_ENCRYPTION_KEY` na Vercel. Consulte `GUIA-SUPABASE.md` para gerar a chave, publicar e cadastrar o novo TOTP exclusivo do painel.
