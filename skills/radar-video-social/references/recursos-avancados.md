# Recursos Avançados de Produção Audiovisual (Padrão Maestros da IA)

Este documento descreve os 3 novos módulos de produção de alta fidelidade integrados à skill `radar-video-social`:

---

## 1. Pipeline de Áudio: Ducking Dinâmico, SFX e Masterização (-14 LUFS)

Localizado em: `scripts/audio_pipeline.py`

### O que faz:
* **Audio Ducking dinâmico:** Aplica compressão sidechain (`sidechaincompress`) via FFmpeg na música de fundo. A música reduz de volume automaticamente (-14dB a -18dB) quando a voz fala e sobe suavemente nas pausas.
* **Inserção de SFX com precisão de milissegundos:** Mapeia efeitos sonoros (`whoosh`, `pop`, `click`, `impact`, `ding`, `riser`) disparados no frame exato de transições ou ênfases.
* **Biblioteca Procedural Resiliente:** Gera sons sintetizados em `assets/sfx/` caso arquivos de áudio externos não estejam disponíveis.
* **Masterização Broadcast (-14 LUFS):** Aplica o filtro `loudnorm` para garantir volume profissional de YouTube, Instagram e TikTok sem distorção.

### Como executar:
```bash
python3 scripts/audio_pipeline.py \
  --voice videos/<slug>/audio/narracao.wav \
  --bgm library/third-party/bgm.mp3 \
  --cues videos/<slug>/audio/sfx_cues.json \
  --output videos/<slug>/audio/audio_masterizado.aac
```

Exemplo de `sfx_cues.json`:
```json
[
  { "time_ms": 1200, "sfx": "whoosh", "volume": 0.7 },
  { "time_ms": 3400, "sfx": "pop", "volume": 0.6 },
  { "time_ms": 7800, "sfx": "impact", "volume": 0.8 }
]
```

---

## 2. Aquisição Automática de B-Roll (Pexels API)

Localizado em: `scripts/fetch_broll.py`

### O que faz:
* Pesquisa clipes de alta qualidade em 1080p usando a API do Pexels baseando-se nas palavras-chave do roteiro.
* Recorta e ajusta a resolução e aspecto automaticamente para **Vertical 9:16 (1080×1920)** ou **Horizontal 16:9 (1920×1080)**.
* **Modo Offline/Mock Procedural:** Caso a chave de API ainda não esteja configurada ou a máquina esteja offline, gera instantaneamente um background cinematográfico com grid tecnológico dinâmico.

### Configuração da Chave da API (Gratuita):
Crie o arquivo `~/.config/videos-hyperframes/pexels.env` com:
```env
PEXELS_API_KEY=sua_chave_aqui
```

### Como executar:
```bash
# Busca clipe de 4 segundos no formato vertical 9:16
python3 scripts/fetch_broll.py \
  --query "artificial intelligence code" \
  --orientation portrait \
  --duration 4.0 \
  --output videos/<slug>/assets/broll_cena1.mp4

# Teste procedural (sem gastar API)
python3 scripts/fetch_broll.py --query "futuristic server" --duration 3.0 --mock
```

---

## 3. Depth Layering (Texto Atrás de Pessoas e Safe Zones)

Localizado em:
* Script: `scripts/segment_depth.py`
* Componente HTML/CSS/GSAP: `skills/radar-video-social/assets/components/depth-layer/depth-layer.html`

### Arquitetura de 4 Camadas no DOM:
1. **Camada 1 (`z-index: 1`) - Fundo / B-Roll:** Clipes Pexels, gradientes ou cenários 3D.
2. **Camada 2 (`z-index: 2`) - Título Gigante & Motion:** Textos com tipografia bold/condensed e animações de física GSAP (`back.out(1.6)`). Passam fisicamente por trás da pessoa.
3. **Camada 3 (`z-index: 3`) - Apresentador / Avatar Recortado:** Vídeo WebM com transparência (`yuva420p`) ou silhueta extraída com chroma key / segmentação.
4. **Camada 4 (`z-index: 4`) - HUD, Tracker e Legendas:** Marcadores de progresso pedagógico (`TERMOS 3/12`), badges técnicos e legendas com sincronia de palavras ativas.

### Safe Zones Calculadas:
O script `scripts/segment_depth.py` gera o arquivo `assets/depth/face_safe_zone.json` delimitando as coordenadas da face e do corpo para impedir que cartões, badges ou popups encubram o rosto do apresentador.

---

## 4. Palco 3D Maestros (`palco-3d-maestros`)

Localizado em:
* Documentação dedicada: `references/palco-3d-maestros.md`
* Componente e Template: `assets/components/palco-3d-maestros/index.html` e `templates/palco-3d-maestros/`
* Vídeo de exemplo final: `assets/exemplos/exemplo-palco-3d-maestros.mp4`

### Características principais:
* **Formato Widescreen:** 16:9 (`1920×1080` a `60fps`).
* **Abertura Fullscreen (100% da tela):** Inicia com o avatar ocupando todo o quadro com tipografia cinética, evitando esticar ou cortar formatos verticais.
* **Transição Pull-Back e Arco 3D:** Recua para um palco Three.js com piso espelhado (`Reflector.js`), exibindo carrossel semicircular de janelas macOS em perspectiva.
* **Avatar em Play Contínuo:** O vídeo do avatar continua rodando e falando com lip-sync em tempo real dentro do palco 3D enquanto outras janelas rotacionam para o centro.
* **Traços de Callout 3D:** Linhas douradas no espaço WebGL apontam para o recurso em destaque com pills e legendas sincronizadas.
