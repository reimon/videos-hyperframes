# Modelo: Palco 3D Maestros (`palco-3d-maestros`)

O modelo **Palco 3D Maestros** (também acionado por **`palco 3d`** ou **`maestros 3d`**) é uma arquitetura de vídeo de alta fidelidade baseada em **Three.js + GSAP + HyperFrames**, inspirada diretamente na linguagem visual de edição sênior do canal *Maestros da IA*.

---

## 1. Nome Oficial para Uso
Quando quiser produzir novos vídeos neste estilo, basta pedir:
* *"Gere no modelo **palco 3d**"*
* *"Use o estilo **maestros 3d**"*
* *"Crie uma cena com o template **palco-3d-maestros**"*

---

## 2. Coreografia de Edição Sênior (Estrutura Canônica)

O modelo opera em **16:9 Widescreen (1920×1080 a 60fps)** e resolve a transição entre o apresentador e os recursos visuais através de 4 atos principais:

```mermaid
flowchart LR
    A["Ato 1 (0s-3.5s)<br/>Avatar em Tela Cheia<br/>(100% da viewport)"] --> B["Ato 2 (3.5s-5s)<br/>Pull-Back Cinematográfico<br/>(Câmera afasta + Avatar entra no arco)"]
    B --> C["Ato 3 (5s-11.5s)<br/>Carrossel 3D Dinâmico<br/>(Telas vêm para frente<br/>+ Avatar em PLAY contínuo)"]
    C --> D["Ato 4 (11.5s-fim)<br/>Hero / CTA Final<br/>(Tela do produto ao lado do apresentador)"]
```

### Detalhamento dos Atos:
1. **Ato 1 — Abertura com Avatar em Tela Cheia (100% da tela):**
   * A câmera WebGL inicia colada à tela do avatar (`Z = 2.967`, `FOV = 40°`), cobrindo 100% da tela sem nenhuma borda preta ou verde.
   * Banner de tipografia cinética no topo e legendas dinâmicas no rodapé com destaque na palavra falada.
2. **Ato 2 — Transição Pull-Back (Recuo para o Espaço 3D):**
   * No momento em que a fala muda para o benefício prático (ex: *"Em 30 dias..."*), a câmera afasta suavemente (`Z = 6.35`) revelando o palco virtual 3D.
   * A tela do avatar ganha moldura de janela macOS, indicador de áudio (`▶ AO VIVO`) e onda sonora animada no rodapé.
   * O avatar encolhe para um slot de destaque à esquerda no arco, **mantendo reprodução contínua (lip-sync ativo em tempo real)**.
3. **Ato 3 — Arco 3D e Rotação do Carrossel:**
   * Uma fileira em semicírculo de janelas flutuantes em perspectiva exibe prints reais de páginas, gráficos, vídeos ou códigos.
   * Piso espelhado realista utilizando `Reflector.js`, refletindo todas as janelas e feixes de luz direcionais.
   * **Dinâmica do Carrossel:** Conforme o roteiro avança, a tela correspondente desliza para o primeiro plano (`Z: 0.6`, escala 85%) com traço de callout dourado, enquanto o avatar continua falando ao lado.
4. **Ato 4 — Fechamento Hero / CTA:**
   * A tela principal do produto (landing page, crachá, oferta ou chamada de ação) assume o foco ao lado do apresentador para a frase de encerramento.

---

## 3. Arquitetura Técnica e Regras Críticas

### A. Reprodução Contínua de Vídeo no Three.js dentro do HyperFrames
O HyperFrames renderiza quadro a quadro substituindo elementos de vídeo por proxies `<img class="__render_frame__">`.
Para que o avatar nunca trave nem fique estático:
1. O elemento `<video id="avatarVideo">` deve permanecer no DOM com visibilidade mínima (ex: `opacity: 0.005`), nunca com `display: none`.
2. Um `THREE.CanvasTexture` offscreen captura o frame atual via:
   ```javascript
   const proxyImg = document.querySelector('img.__render_frame__') || avatarVideo.nextElementSibling;
   const frameSource = (proxyImg && proxyImg.tagName === 'IMG' && proxyImg.complete) ? proxyImg : avatarVideo;
   avatarCtx.drawImage(frameSource, 0, 0, 1920, 1080);
   avatarTexture.needsUpdate = true;
   ```
3. Um `MutationObserver` no nó raiz força o renderizador a desenhar cada novo frame capturado pelo renderizador.

### B. Elementos HUD 2D Sobrepostos (Estilo Maestros)
* **Breadcrumb no topo esquerdo:** Número da etapa em laranja/esmeralda + nome da seção técnica (ex: `01 ABERTURA · AVATAR EM TELA CHEIA`).
* **Progress Tracker no topo direito:** Barra de progresso segmentada (ex: `TERMOS [■■■■■□□□] 5/12`).
* **Pill Técnica no rodapé esquerdo:** Badge escuro com ponto pulsante indicando as tecnologias em cena (ex: `FEITO COM THREE.JS · PRINTS E VÍDEO AO VIVO NO ESPAÇO`).
* **Callout 3D no espaço:** Pill dourada com traço de linha 3D (`THREE.Line`) conectando a janela ao texto explicativo.

---

## 4. Onde Encontrar os Arquivos

* **Vídeo Exemplo de Referência:**
  `skills/radar-video-social/assets/exemplos/exemplo-palco-3d-maestros.mp4`
* **Frames de Referência:**
  `skills/radar-video-social/assets/exemplos/v3_frame_*.png`
* **Template e Código-Fonte da Cena:**
  `skills/radar-video-social/assets/components/palco-3d-maestros/index.html`
  `templates/palco-3d-maestros/` (no repositório `devpro/videos-hyperframes`)
* **Dependências Locais Vendor:**
  `three.module.js`, `Reflector.js`, `gsap.min.js` em `assets/vendor/`
