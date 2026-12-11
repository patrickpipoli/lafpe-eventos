# LAFPE Eventos Esportivos — Plataforma Web & Súmula Digital

Plataforma web responsiva (mobile-first) da **LAFPE Eventos Esportivos** (`@lafpeeventos`), desenvolvida pela **Digital Lab** (`somosdigitallab.site`), com arquitetura voltada para **Firebase (Firestore, Auth e Hosting)** — 100% isolada de qualquer setup Supabase.

## Carga Inicial Oficial — Boletim 16 (09/12/2026 — Iguape)

O sistema inicia populado exclusivamente com os dados oficiais do **Boletim 16 — Campeonato Iguapense de Futebol Amador Livre 2026** (Realização: Prefeitura Municipal de Iguape | Organização: LAFPE):
- **Classificação dos Grupos I e II** (4 classificados por grupo).
- **4 jogos das Quartas de Final** no Estádio Mangueirão (12 e 13/12/2026) + chaveamento automático para Semifinais e Final.
- **34 resultados da 1ª fase** listados no boletim.
- **Artilharia, cartões amarelos, cartões vermelhos e suspensos ativos**, cadastrando apenas atletas e membros de comissão técnica nominalmente citados no Boletim 16 (sem inventar elencos).

## Funcionalidades Principais

1. **Portal Público Mobile-First**:
   - Classificação por grupo com faixa de classificação configurável.
   - Próximos jogos das quartas de final com alerta de atletas suspensos, chaveamento vivo do mata-mata e histórico da 1ª fase.
   - Artilharia, cartões amarelos (pendurados e cumpridos), cartões vermelhos e painel de suspensos.
   - Visualização de elenco por equipe.
2. **Painel Admin Responsivo**:
   - Criação de novos campeonatos com **grupos livres**, definição de **quantos classificam e quantos não classificam** por grupo e geração automática do mata-mata.
   - **Inscrição contínua de atletas** antes do início ou a qualquer momento durante o campeonato.
   - Agendamento de partidas e controle de sincronização com Firestore.
3. **Súmula Digital Rápida (Desktop e Celular)**:
   - Exibe os atletas já vinculados às equipes do jogo com alertas visuais de **SUSPENSO** e **PENDURADO (2 CA)**.
   - Permite **inscrever um novo atleta diretamente dentro da súmula** no momento do jogo.
   - Registro rápido de placar, pênaltis (mata-mata), autor do gol, gol contra e cartões amarelo/vermelho, atualizando artilharia, disciplina e chaveamento ao salvar.

## Configuração do Firebase

Copie `.env.example` para `.env` e preencha com as credenciais do Web App do projeto Firebase da LAFPE:

```bash
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Enquanto o `.env` não estiver preenchido, a plataforma opera em **modo local offline-first** (`localStorage` com a carga oficial do Boletim 16). Assim que o Firebase for conectado, utilize o botão **Sincronizar com Firestore** no Painel Admin para enviar a carga inicial para as coleções `championships/{id}/{teams,athletes,matches}`.

## Scripts

```bash
npm run dev      # Servidor de desenvolvimento
npm run build    # Typecheck (tsc -b) + build de produção (Vite)
npm run lint     # Lint estático (oxlint)
```
