# LAFPE Eventos Esportivos — Motion Reel 9:16 (Reels / Shorts)

Estrutura oficial de vídeo vertical **9:16 (1080×1920, 30 fps, 32 segundos)** criada pela **Digital Lab** (`somosdigitallab.site`) para o lançamento da plataforma da **LAFPE Eventos Esportivos** (`@lafpeeventos`), pronta para revisão, locução em português humanizado, exportação e publicação.

---

## Arquivos desta pasta

| Arquivo | Função |
| --- | --- |
| `script-and-storyboard.json` | Fonte única da verdade: cenas 1 a 5, tempos exatos (`0–32s`), frames (`0–960`), direção visual, coreografia de motion, trilha/SFX e safe zones. |
| `preview-player.html` | Player interativo 9:16 com a identidade visual oficial da LAFPE (preto/ouro `#0A0B0D` + `#F5C400`, fontes Sora/Barlow Condensed/Manrope e dados reais do Iguapense 2026), controle de timeline, overlay de safe zones, prévia de voz PT-BR e modo gravação limpa (`?clean=1&autoplay=1`). |
| `narration-ptbr.txt` | Roteiro de locução em português natural, direto e esportivo (pronto para locutor humano ou estúdio de voz). |
| `narration-ssml.xml` | Versão SSML com pausas respiradas e ênfases para síntese neural PT-BR (Azure Speech / Edge Neural TTS / Google Cloud TTS). |
| `captions-ptbr.srt` / `captions-ptbr.vtt` | Legendas sincronizadas em PT-BR prontas para importar no CapCut, Premiere, DaVinci Resolve, Instagram Reels ou YouTube Shorts. |
| `scripts/generate-voiceover.ps1` | Script PowerShell para gerar áudio de narração local em `renders/` (usa `edge-tts` neural se disponível ou SAPI PT-BR como rascunho de timing). |

> **Versionamento no Git:** arquivos pesados de renderização (`media/**/renders/`, `.mp4`, `.mov`, `.webm`, `.wav`, `.mp3`) são ignorados pelo `.gitignore` para manter o repositório leve e não impactar o build da aplicação principal (Vite + Firebase).

---

## Roteiro Resumido (32 segundos)

1. **Cena 1 — Abertura (0s a 5s)**
   - **Narração:** *"A LAFPE Eventos Esportivos agora tem uma plataforma para quem joga e para quem acompanha cada lance."*
   - **Legenda:** `LAFPE Eventos Esportivos: tudo na palma da mão.`
2. **Cena 2 — Acesso do público e dos atletas (5s a 12s)**
   - **Narração:** *"Aqui, torcedor e atleta acompanham tabela, mata-mata, artilharia, cartões, suspensos e elencos direto no celular, sem complicação."*
   - **Legenda:** `Tabela, mata-mata, artilharia, cartões e elencos no celular.`
3. **Cena 3 — Vários campeonatos em um só lugar (12s a 20s)**
   - **Narração:** *"E não para por aí: dá para acompanhar o campeonato de Iguape e outros campeonatos da liga no mesmo lugar."*
   - **Legenda:** `Iguape e outros campeonatos da liga em um só lugar.`
4. **Cena 4 — Atualizações de jogos e transparência (20s a 27s)**
   - **Narração:** *"Placares, horários e atualizações de partidas, incluindo adiamentos, ficam claros para todo mundo."*
   - **Legenda:** `Placares, agenda e atualizações em tempo real.`
5. **Cena 5 — Encerramento e crédito (27s a 32s)**
   - **Narração:** *"Acompanhe as competições da LAFPE Eventos Esportivos. Plataforma desenvolvida pela Digital Lab."*
   - **Legenda:** `@lafpeeventos • Desenvolvido por Digital Lab (somosdigitallab.site)`

---

## Como pré-visualizar e exportar para Reels / Shorts

1. **Prévia interativa:** abra `media/reel-lafpe-9x16/preview-player.html` diretamente no navegador (ou via servidor local `npm run dev` em `/media/reel-lafpe-9x16/preview-player.html`).
2. **Validar enquadramento:** ative o botão **📐 Safe Zones** para conferir se título, mockup mobile e legenda respeitam as áreas de interface do Instagram Reels e YouTube Shorts.
3. **Gerar ou anexar locução PT-BR:**
   - Execute `.\media\reel-lafpe-9x16\scripts\generate-voiceover.ps1` para gerar a faixa em `media/reel-lafpe-9x16/renders/`, ou grave a locução humana seguindo `narration-ptbr.txt`.
   - Carregue o `.mp3`/`.wav` no player para testar o sincronismo exato.
4. **Exportação 1080×1920 (MP4 H.264):**
   - Abra `preview-player.html?clean=1&autoplay=1` em viewport `1080×1920` (OBS Studio, Playwright ou captura de janela), combine com a faixa de locução + trilha esportiva (-18 LUFS / ducking -22 LUFS) e importe `captions-ptbr.srt` se desejar legenda nativa na plataforma.

---

## Sugestão de legenda de postagem para `@lafpeeventos`

> A LAFPE Eventos Esportivos agora tem uma plataforma feita para quem joga e para quem acompanha cada lance! ⚽📱
>
> Acompanhe tabela, mata-mata, artilharia, cartões, suspensos, elencos, placares e avisos de jogos — do Campeonato de Iguape e de outras competições da liga — direto no celular, com total transparência.
>
> Plataforma desenvolvida pela Digital Lab (somosdigitallab.site).
>
> #LAFPEEventosEsportivos #FutebolAmador #Iguape #ValeDoRibeira #DigitalLab
