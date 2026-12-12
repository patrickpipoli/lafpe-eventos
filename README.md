# LAFPE Eventos Esportivos — Plataforma Web & Súmula Digital

Plataforma web responsiva (mobile-first) da **LAFPE Eventos Esportivos** (`@lafpeeventos`), desenvolvida pela **Digital Lab** (`somosdigitallab.site`), com banco principal **Cloud Firestore** no projeto Firebase dedicado `lafpe-eventos-esportivos` — **100% isolado de qualquer setup Supabase**.

## Carga Inicial Oficial — Boletim 16 (09/12/2026 — Iguape)

O sistema inicia populado exclusivamente com os dados oficiais do **Boletim 16 — Campeonato Iguapense de Futebol Amador Livre 2026** (Realização: Prefeitura Municipal de Iguape | Organização: LAFPE):
- **Classificação dos Grupos I e II** (4 classificados por grupo).
- **4 jogos das Quartas de Final** no Estádio Mangueirão (12 e 13/12/2026) + chaveamento automático para Semifinais e Final.
- **34 resultados da 1ª fase** listados no boletim.
- **Artilharia, cartões amarelos, cartões vermelhos e suspensos ativos**, cadastrando apenas atletas e membros de comissão técnica nominalmente citados no Boletim 16 (sem inventar elencos).

## Infraestrutura Firebase (`lafpe-eventos-esportivos`)

- **Cloud Firestore**: banco `(default)` provisionado em `southamerica-east1` (São Paulo), com `firestore.rules` e `firestore.indexes.json` publicados.
- **Firebase Authentication**: provedor **E-mail/Senha** habilitado para proteger o Painel Admin e a Súmula Digital.
- **Firebase Hosting**: site padrão provisionado em `https://lafpe-eventos-esportivos.web.app`.

### Variáveis de Ambiente (`.env`)

Copie `.env.example` para `.env` e preencha com as credenciais do Web App do projeto Firebase da LAFPE (o arquivo `.env` é ignorado pelo Git):

```bash
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

### Como Cadastrar um Administrador (`admins/{uid}`)

As regras em `firestore.rules` liberam leitura pública no portal (`championships`, `teams`, `athletes`, `matches`) e restringem todas as escritas a administradores autenticados validados por:
- Custom claim `role == "admin"`, **ou**
- Existência do documento `/admins/{uid}` no Cloud Firestore (a coleção `admins` não é gravável nem listável pelo cliente — apenas o próprio usuário autenticado pode ler `/admins/{uid}`).

Passo a passo para liberar o primeiro organizador/mesário:
1. No **Firebase Console** (`lafpe-eventos-esportivos`) → **Authentication → Users → Add user**, crie o usuário com E-mail e Senha e copie o **User UID**.
2. Em **Firestore Database → Start collection**, crie a coleção `admins`.
3. Crie um documento cujo **Document ID** seja exatamente o **UID** copiado acima, com os campos recomendados para auditoria:
   ```json
   {
     "email": "organizador@lafpe.com.br",
     "role": "admin",
     "active": true,
     "createdAt": "2026-12-12T00:00:00.000Z"
   }
   ```
4. Faça login na plataforma (aba **Painel Admin** ou **Súmula Rápida**). Caso faça login antes de criar o documento, a própria tela exibirá seu UID com botão **Copiar UID** e **Reverificar permissão**.
5. No **Painel Admin**, clique em **Sincronizar com Firestore** para gravar a carga oficial do Boletim 16 (operação idempotente com IDs determinísticos e `merge: true`, sem duplicar registros).

## Scripts

```bash
npm run dev      # Servidor de desenvolvimento
npm run build    # Typecheck (tsc -b) + build de produção (Vite)
npm run lint     # Lint estático (oxlint)
```
