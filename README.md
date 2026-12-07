# Estúdio de vídeos

Pasta de trabalho: a raiz deste repositório (onde está o `package.json`).

HyperFrames e GSAP para vídeos verticais com animações acima, gravação abaixo e legendas sincronizadas com a fala. Sem Arcads.

## Como começar

Você pode enviar sua gravação nesta conversa e dizer o tema e o nome do vídeo. Cada trabalho fica em `videos/<nome>`, preservando os anteriores.

1. Importar a gravação, preservando uma cópia do original.
2. Transcrever localmente com Whisper e revisar palavras e tempos.
3. Criar e apresentar o plano de cenas.
4. Aprovar o plano e o enquadramento.
5. Implementar as animações a partir dos tempos reais da fala.
6. Revisar no HyperFrames Studio.
7. Exportar em MP4 quando solicitado.

O template de demonstração tem 10 segundos e narração sintética identificada. O espaço inferior é uma área reservada para sua gravação, sem pessoa inventada.

## Comandos

Execute na pasta do estúdio:

```bash
cd caminho/para/videos-hyperframes
npm run doctor
npm run preview
```

Para um vídeo novo:

```bash
npm run new -- meu-primeiro-video "/caminho/da/minha-gravacao.mov"
# opcional: remover pausas mortas antes da transcrição
npm run trim:silence -- meu-primeiro-video
# transcreve com Whisper local e gera DIRECAO.md automaticamente
npm run transcribe -- meu-primeiro-video
# edite as cenas em videos/meu-primeiro-video/video.json e construa
npm run build -- meu-primeiro-video
# opcional: masterizar áudio (-14 LUFS) com SFX dos beats e trilha opcional
npm run audio:master -- meu-primeiro-video "/caminho/da/trilha.mp3"
npm run build -- meu-primeiro-video
npm run check -- meu-primeiro-video
npm run preview -- meu-primeiro-video
```

Para exportar em MP4 ou gerar pacote ZIP compatível com OpenMotion/HyperFrames:

```bash
npm run render -- meu-primeiro-video
npm run export:zip -- meu-primeiro-video
```

O exemplo de caminho precisa ser substituído pelo arquivo real. O nome deve conter letras minúsculas, números e hífens. Um nome que já existe é recusado para evitar sobrescrita.

Transcrição: o modelo padrão é `small` (baixado pelo Whisper no primeiro uso). Para usar outro:

```bash
npm run transcribe -- meu-primeiro-video medium
```

Modelos ainda ausentes são baixados pelo Whisper. Todo o reconhecimento ocorre localmente. Os tempos por palavra são estimativas e precisam ser revisados.

Depois de revisar a prévia:

```bash
npm run check -- meu-primeiro-video
npm run render -- meu-primeiro-video
```

A exportação usa 1080 × 1920, 60 fps e qualidade `delivery`. O áudio vem uma única vez da gravação. Uma exportação recebe nome próprio em `exports/`, preservando as anteriores.

Para fechar a prévia:

```bash
npm run stop -- meu-primeiro-video
```

## macOS e Linux

- Gravações HDR (HLG ou PQ, como as de iPhone) são convertidas para SDR BT.709 na importação: pelo VideoToolbox no macOS e por `zscale` + `tonemap` nos demais sistemas. O ffmpeg precisa ter esses filtros (`ffmpeg -filters | grep -E "zscale|tonemap"`).
- O recorte de pessoa (`npm run cutout:auto`) usa Apple Vision no macOS. Em Linux usa `scripts/segment_person.py`, que precisa de um destes pacotes Python: `pip install mediapipe opencv-python` (versão do MediaPipe que ainda ofereça `mp.solutions`) ou `pip install "rembg[cpu]"`.
- O enquadramento automático usa Apple Vision no macOS e OpenCV (`opencv-python`) nos demais; sem ele, centraliza a gravação.

## O que editar

| Arquivo | Conteúdo |
|---|---|
| `video.json` | Títulos, cores, proporção da tela, gravação e blocos de animação |
| `legendas.json` | Legendas revisáveis, com início e fim por palavra. É a fonte das legendas: a cada `build` o conteúdo é copiado para `video.json.captions`, e alterações feitas direto em `video.json.captions` são substituídas (com aviso e backup em `work/`) |
| `transcricao-original.json` | Saída original do Whisper, preservada |
| `transcricao.txt` | Texto da fala para revisão |
| `plano.json` | Plano de cenas e estado da aprovação |
| `assets/gravacao-original.*` | Cópia da gravação recebida |
| `assets/gravacao.mp4` | Cópia H.264 compatível com prévia e renderização |
| `index.html` | Composição principal que organiza o vídeo |
| `compositions/split-screen.html` | Tela dividida e timeline GSAP geradas |

Edite `video.json` e rode `npm run build -- nome`. O HTML é gerado de novo, portanto alterações feitas diretamente nele podem ser sobrescritas. Edições no Studio também modificam esse HTML; transfira os ajustes permanentes para `video.json` ou para o gerador antes de reconstruir.

## Trilha da pessoa (`personTrack`)

Mudanças na gravação presas às palavras da fala, em `video.json` (requer `composition: "scenes"`). Cada entrada tem uma janela e uma operação:

```json
"personTrack": [
  {"from": "word:12", "to": "word:40:end", "grade": "quente"},
  {"at": {"palavra": "agora", "ocorrencia": 2}, "to": 30, "grade": {"preset": "cinema", "brilho": 1.05}},
  {"range": "all", "face": {}},
  {"from": 41, "to": 55, "wardrobe": {"roupa": "camisa-azul", "modelo": "kling-flash"}}
]
```

- Âncoras: segundos, `"word:N"` (início da N-ésima palavra das legendas), `"word:N:end"`, `{"palavra": "...", "ocorrencia": N, "borda": "start"|"end"}`, `"start"`, `"end"` ou `"range": "all"`.
- `grade` (sem custo): cor e luz da gravação aplicadas no build por filtro animado no GSAP, com transição (`"transicao"`, padrão 0,6 s). Presets: `natural`, `quente`, `frio`, `contraste`, `suave`, `vivo`, `pb`, `cinema`; ajuste fino com `brilho`, `contraste`, `saturacao`, `sepia` e `matiz`. Janelas de cor não podem se sobrepor.
- `face`, `wardrobe`, `avatar` e `set` dependem de APIs pagas: o build as lista como pendentes e não as aplica.
- `npm run custo -- <projeto>` orça essas operações sem chamar nenhuma API, com preços e margens de `config/precos-api.json` (edite quando os fornecedores mudarem a tabela). `--json` devolve o orçamento em JSON.

## Ajustar o enquadramento

Em `video.json`, `layout.topHeight` controla a altura da área superior: o padrão é 1080 pixels. A área inferior ocupa o restante dos 1920 pixels.

- `fit: "contain"`: mostra toda a gravação, podendo criar espaço nas bordas. Mostra o quadro inteiro quando `recordingFrame` está ausente.
- `fit: "cover"`: preenche toda a área inferior com recorte. Use depois de revisar o enquadramento.
- `objectPosition: "50% 50%"`: ponto central do recorte. Exemplo `"50% 30%"` favorece a região superior da imagem.

## Blocos reutilizáveis

- `process`: um a três cards, cada um entrando em seu próprio tempo.
- `words`: uma ideia ou frase principal.
- `comparison`: duas alternativas lado a lado.
- `stat`: número animado, unidade e explicação.

Os tempos são em segundos e medidos a partir do início da versão já cortada da gravação. `start` e `end` definem a janela do bloco. Em processos, cada item tem seu próprio `start`. Os valores e textos devem vir da gravação ou de fontes fornecidas, sem inventar números.

Veja `template/video.json` e `EXEMPLOS.md`. A animação fica em uma cena reutilizável, com timeline GSAP pausada e controlada pelo HyperFrames. Fontes e GSAP ficam no projeto para evitar dependências de rede na composição.

## Organização

`template/` é a base reutilizável. `videos/` recebe os trabalhos. `scripts/` importa, transcreve e gera as composições. As dependências ficam instaladas uma vez na raiz e são fixadas no `package-lock.json`.

`hypit/` e `openmontage/` são submódulos Git fixados em commits dos projetos originais ([hypit-ai/hypit](https://github.com/hypit-ai/hypit) e [calesthio/OpenMontage](https://github.com/calesthio/OpenMontage)). Ao clonar, use `git clone --recurse-submodules`; num checkout existente, rode `npm run setup:submodules`. Para atualizar um deles, entre na pasta, faça `git checkout <commit>` e registre a nova versão com `git add hypit` (ou `openmontage`) no repositório do estúdio. Não edite arquivos dentro dos submódulos: as alterações não entram no repositório do estúdio.

Não altere o template para um vídeo específico. Crie uma pasta nova e faça os ajustes nela.

## Padrão visual aprovado

O preset `split-screen-editorial-v1` é aplicado automaticamente em `npm run new`. A base está em `template/style.json` e `template/video.json`. Ele salva o enquadramento ampliado do Studio, tela dividida em 1080/840 px, Manrope, fundo escuro, dourado, verde suave, legendas por palavra e entradas de 0,45 s com `power3.out`.

`layout.recordingFrame` contém largura, altura e deslocamento da caixa de gravação em pixels do canvas: 2466 × 1919, X -693, Y -669.762. O vídeo fica recortado na área inferior. Textos e tempos devem ser planejados a partir de cada nova gravação; o corte final do primeiro vídeo não é herdado. As referências ficam em `template/references/approved-style/`.

`preview`, `check`, `snapshot` e `render` preservam o HTML salvo pelo Studio. Use `build` apenas depois de transferir ou preservar os ajustes manuais.
