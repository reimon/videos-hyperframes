# Produção de vídeos

## Preferências do usuário

- Trabalhar todos os vídeos deste fluxo na raiz deste repositório (pasta com o `package.json` do estúdio).
- Usar HyperFrames e GSAP. Não usar Arcads, nem para análise, salvo pedido explícito posterior.
- Português brasileiro natural. Não usar travessões. Não inventar experiências, opiniões, números ou histórias do usuário.
- Visual: tela vertical dividida; animações explicativas acima e gravação do usuário abaixo; movimentos suaves e sincronização com a fala.

## Trabalho autorizado

Pode importar, transcrever, planejar, preparar prévias e corrigir os arquivos necessários quando o usuário pedir um vídeo. Preserve gravações originais e trabalhos anteriores.
Apresente o plano e o enquadramento antes de implementar o vídeo real, conforme o fluxo aceito. A autorização existente na conversa prevalece e não deve ser pedida novamente. Faça a revisão final antes da exportação quando aplicável. Não publicar sem pedido.

## Estrutura e comandos

- Cada vídeo: `videos/<slug>`; nunca sobrescrever outro trabalho.
- Composição gerada: `index.html`; fonte editável: `video.json` e `legendas.json`.
- Ler as skills oficiais instaladas: `~/.agents/skills/hyperframes`, `hyperframes-core`, `hyperframes-animation`, `hyperframes-keyframes`, `hyperframes-cli`.
- GSAP e fonte locais, timeline pausada, duração explícita, mídia controlada pelo HyperFrames.
- Antes de reconstruir, preservar ou transferir edições feitas no Studio para a fonte do template.
- Rodar `npm run check -- <slug>` e inspecionar quadros no primeiro, meio e último trecho.
- A transcrição automática não é aprovação do texto nem dos tempos. Preservar `transcricao-original.json` e revisar `legendas.json`.
- O arquivo de demonstração contém narração sintética; nunca tratá-la como fala ou experiência do usuário.

## Padrão aprovado para os próximos vídeos

- Usar `template/style.json` e `template/video.json`: preset `split-screen-editorial-v1`, com `composition: "scenes"` (`scripts/scenes.mjs`) como motor padrão para evitar geradores avulsos por vídeo.
- Referências: aba **Canais** (perfis do Instagram com Instaloader + sessão do Chrome, conferência diária com pausas; `npm run setup:canais`) e **Roteiros** (`library/roteiros/`). Análises são hipóteses da IA; nunca copiar falas de terceiros nem republicar vídeos alheios.
- Atalho guiado no dashboard: tela **Criar vídeo** (tipo + assunto → roteiro da IA → confirmação → vídeo montado com cenas sob medida no estilo; ver README). O roteiro gerado é rascunho: revisar fala, números e "Confira antes" antes de publicar.
- Fluxo padrão por vídeo: `npm run new` -> (`npm run trim:silence` opcional) -> `npm run transcribe` (gera automaticamente `DIRECAO.md` e `direcao.json`) -> definir cenas em `video.json` a partir de `DIRECAO.md` -> `npm run build` -> (`npm run audio:master` opcional para SFX nos beats, trilha com ducking e −14 LUFS) -> `npm run check` (técnico + `QA-RITMO.md`) -> `npm run preview` -> `npm run render` ou `npm run export:zip`.
- Cenas disponíveis em `composition: "scenes"` (painel superior inteiro `1080 × 1080`): `hook`, `brand`, `list`, `statement`, `flow`, `swap`, `paths`, `cta`, `chart`, `tree`, `stat` e `media`, além de `codigo` (cena sob medida desenhada em canvas pela IA, validada por selos; ver README). Modos de tela cheia disponíveis para alternar o enquadramento ao longo do vídeo: `person-kinetic`, `broll-full`, `pip-demo` e `floating-overlay`, além de legenda limpa opcional (`captionStyle.variant: "clean"`). Sempre incluir variedade (nunca 3 cenas iguais seguidas), primeira mudança visual até `1,5 s`, janelas estáticas menores que `3,5 s`, `punchIns` nos momentos de ênfase e legendas curtas (até 3 palavras, com palavras-chave destacadas).
- Herdar o enquadramento ampliado do Studio, paleta, Manrope, legendas por palavra e movimentos suaves. Referência: `template/references/approved-style/`.
- Adaptar textos, desenhos, sequência e tempos à fala de cada gravação; não reutilizar os 80,99 segundos nem os tempos de Kaiketsu.
- `layout.recordingFrame` guarda a caixa e o deslocamento aprovados; não substituir por contain central sem os valores de recorte.
- Prévia, check, snapshot e render devem ler o HTML salvo, sem reconstruir nem perder edições do Studio. `build` é explícito e requer preservar essas edições primeiro.

## Orquestração com OpenMontage e Engenharia Reversa com Hypit
- `hypit/` e `openmontage/` são submódulos Git fixados em commits. Se estiverem vazios, rode `npm run setup:submodules`. Não edite arquivos dentro deles.
- O Hypit (`hypit/`) é o motor especializado em engenharia reversa de vídeos de referência e extração de partituras/blueprints temporais ancorados em palavras (`.svml`). Executável local: `./hypit/hypit`.
- O OpenMontage (`openmontage/`) é o framework oficial de orquestração de produção de vídeo, coordenação de pipelines declarativos (`openmontage/pipeline_defs/`) e controle de qualidade (QA com 164 ferramentas em `openmontage/tools/`). Ambiente Python dedicado: `openmontage/.venv/bin/python` com `PYTHONPATH=openmontage`.
- Ao analisar ou processar referências em vídeo (Reels, Shorts, TikTok), usar as diretrizes conjuntas de Hypit e `openmontage/skills/meta/video-reference-analyst.md`.
- O render path de saída permanece sendo HyperFrames + GSAP (`openmontage/tools/video/hyperframes_compose.py` e `openmontage/skills/core/hyperframes.md`), respeitando o preset editorial e timelines determinísticas.
