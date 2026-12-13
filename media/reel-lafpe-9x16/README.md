# LAFPE Eventos Esportivos — Motion Reel 9:16 em Remotion (32s)

Composição oficial em **Remotion** no formato vertical **9:16 (1080×1920, 30 fps, 960 frames / 32 segundos)** criada pela **Digital Lab** (`somosdigitallab.site`) para o lançamento da plataforma da **LAFPE Eventos Esportivos** (`@lafpeeventos`), mantendo 100% do isolamento do Supabase e o Firebase como banco principal da aplicação.

---

## Estrutura de Arquivos

| Arquivo / Pasta | Função |
| --- | --- |
| `remotion.config.ts` | Configuração do Remotion apontando `publicDir` para `../../public` (reaproveita `lafpe-logo.png` e `iguape-brasao.png` sem duplicar assets). |
| `src/index.ts` & `src/Root.tsx` | Entrypoint e registro da composição `LafpeReel9x16` (`1080×1920`, `30fps`, `960 frames`). |
| `src/theme.ts` | Tokens oficiais da LAFPE (`#0A0B0D`, `#F5C400`, `#15945D`, `#DC2626`, `#F59E0B`), tipografia (`Sora`, `Barlow Condensed`, `Manrope`) e timeline das 5 cenas. |
| `src/LafpeReel9x16.tsx` | Composição principal com fundo de estádio animado, barra de progresso de 5 segmentos, marca `@lafpeeventos` e legenda sincronizada na safe zone 9:16. |
| `src/scenes/Scene1Opening.tsx` | **Cena 1 (0–5s):** Abertura LAFPE + acesso imediato no celular + assinatura Digital Lab. |
| `src/scenes/Scene2AccessAndStats.tsx` | **Cena 2 (5–12s):** Tela mobile espaçosa alternando Classificação (Grupo I), Confrontos Mata-Mata, Artilharia, Cartões, Suspensos e Elencos. |
| `src/scenes/Scene3MultiLeague.tsx` | **Cena 3 (12–20s):** Hub unificado com Campeonato Iguapense 2026 em destaque + outros campeonatos da liga LAFPE. |
| `src/scenes/Scene4ScoresAndUpdates.tsx` | **Cena 4 (20–27s):** Placar broadcast simétrico (3 colunas, numerais `Barlow Condensed` 82px) + card de transparência `JOGO ADIADO`. |
| `src/scenes/Scene5Outro.tsx` | **Cena 5 (27–32s):** Encerramento `@lafpeeventos` + crédito discreto e claro `Digital Lab (somosdigitallab.site)`. |
| `script-and-storyboard.json` | Especificação completa do roteiro, tempos, safe zones e direção de som. |
| `narration-ptbr.txt` & `narration-ssml.xml` | Narração em português brasileiro natural/esportivo e SSML para síntese neural. |
| `captions-ptbr.srt` & `captions-ptbr.vtt` | Legendas sincronizadas em PT-BR para importação direta em Reels/Shorts/editores. |
| `scripts/generate-voiceover.ps1` | Script PowerShell para gerar faixa de locução local em `renders/`. |

> **Git & Build:** A pasta `renders/` (`.mp4`, `.wav`, `.mp3`, stills) e `node_modules/` ficam fora do Git via `.gitignore`, mantendo o repositório leve e o build Vite/Firebase intocado.

---

## Como rodar o Studio e renderizar o vídeo

Dentro de `media/reel-lafpe-9x16`:

```powershell
# 1. Instalar dependências (primeira vez)
npm.cmd install

# 2. Abrir o Remotion Studio interativo no navegador
npm.cmd run studio

# 3. Renderizar o preview MP4 1080x1920 (salvo em renders/lafpe-reel-9x16-preview.mp4)
npm.cmd run render

# 4. (Opcional) Gerar faixa de locução local em PT-BR em renders/
.\scripts\generate-voiceover.ps1
```

---

## Sugestão de legenda de postagem para `@lafpeeventos`

> A LAFPE Eventos Esportivos agora tem uma plataforma feita para quem joga e para quem acompanha cada lance! ⚽📱
>
> Acompanhe tabela, mata-mata, artilharia, cartões, suspensos, elencos, placares e avisos de jogos — do Campeonato de Iguape e de outras competições da liga — direto no celular, com total transparência.
>
> Plataforma desenvolvida pela Digital Lab (somosdigitallab.site).
>
> #LAFPEEventosEsportivos #FutebolAmador #Iguape #ValeDoRibeira #DigitalLab
