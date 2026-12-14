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
- Ler as skills oficiais instaladas (`npx hyperframes skills`): `~/.agents/skills/hyperframes` (contrato de render, movimento, legendas e revisão em `references/`), `hyperframes-cli`, `hyperframes-registry` e `media-use` (voz, trilha e efeitos sonoros).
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

## VSL e skills em qualquer IA
- Aba **VSL** do dashboard (`scripts/vsl.mjs`, `scripts/dashboard_ui_vsl.js`): briefing, plano (big idea, mecanismo, headlines e leads), roteiro por seções, teleprompter, réguas e montagem pelo motor do Clonar Vídeo. Dados em `library/vsl/`. O roteiro é rascunho; provas e números faltantes viram marcadores `[PROVA: ...]`.
- Ferramentas da VSL: pesquisa de comentários (`scripts/vsl_research.mjs`, só YouTube), revisão de políticas, anúncios, kit do player, retenção por CSV, mapa de estrutura dos exemplos (`scripts/vsl_maps.mjs`) e produção de formatos, variantes de lead e provas (`scripts/vsl_production.mjs`). Saídas de IA são rascunho; provas só reais e autorizadas; comentários são dados de terceiros para pesquisa, não para publicar.
- Roteiro `.md` em tabela -> avatar por bloco (`npm run vsl:avatar`, fornecedores `heygen`, `comando` ou `manual`, cache em `work/avatar-cache/`) -> projeto com legendas do texto exato do roteiro (`scripts/vsl_avatar.mjs`). Pendências `[A CONFIRMAR]` e `[NOME]` bloqueiam. Antes de entregar: `npm run qa:premium`. Não rodar `transcribe` nesses projetos; refinar tempos com `npm run captions:script -- <nome> --whisper`.
- As skills `vturb`, `direct-response-copy`, `marketing-skills` e `marketing` entram no prompt por `scripts/skills_kb.mjs`, com qualquer provedor. `npm run skills:sync` as expõe ao Codex em `~/.agents/skills`. Não copiar o conteúdo da vturb para o repositório nem para entregas: a licença é só de consulta interna.

## Orquestração com OpenMontage e Engenharia Reversa com Hypit
- `hypit/` e `openmontage/` são submódulos Git fixados em commits. Se estiverem vazios, rode `npm run setup:submodules`. Não edite arquivos dentro deles.
- O Hypit (`hypit/`) é o motor especializado em engenharia reversa de vídeos de referência e extração de partituras/blueprints temporais ancorados em palavras (`.svml`). Executável local: `./hypit/hypit`.
- O OpenMontage (`openmontage/`) é o framework oficial de orquestração de produção de vídeo, coordenação de pipelines declarativos (`openmontage/pipeline_defs/`) e controle de qualidade (QA com 164 ferramentas em `openmontage/tools/`). Ambiente Python dedicado: `openmontage/.venv/bin/python` com `PYTHONPATH=openmontage`.
- Ao analisar ou processar referências em vídeo (Reels, Shorts, TikTok), usar as diretrizes conjuntas de Hypit e `openmontage/skills/meta/video-reference-analyst.md`.
- O render path de saída permanece sendo HyperFrames + GSAP (`openmontage/tools/video/hyperframes_compose.py` e `openmontage/skills/core/hyperframes.md`), respeitando o preset editorial e timelines determinísticas.

## Pré-edição de gravações brutas com video-use (opcional)
- A skill `video-use` (`~/Developer/video-use`, ligada em `~/.claude/skills` e `~/.agents/skills`) serve para cortar gravações brutas antes da importação: escolher a melhor tomada, remover repetições, vícios de fala e silêncios longos, sempre cortando entre palavras. Usar só quando o usuário pedir ou quando houver várias tomadas a escolher; para silêncio simples, `npm run trim:silence` continua sendo o padrão.
- Rodar os scripts dela com `~/Developer/video-use/.venv/bin/python helpers/<script>.py`.
- Transcrição padrão: local e sem chave, com `npm run video-use:transcribe -- <vídeo ou pasta> [--edit-dir DIR]` (faster-whisper; instalar uma vez com `npm run video-use:setup-local`). Ele grava em `<edit>/transcripts/<nome>.json` no formato do Scribe, então os helpers da skill usam a transcrição sem chamar a ElevenLabs. Rodar sempre antes do `transcribe.py` da skill. Limites: não separa falantes nem marca risos e ruídos, e vícios de fala podem sair limpos; conferir no áudio antes de cortar.
- ElevenLabs Scribe (`helpers/transcribe.py`) é opcional: só com chave em `~/Developer/video-use/.env` e confirmação do usuário, porque é pago. Sem chave, o fluxo segue normalmente pela transcrição local. Não retranscrever um arquivo que já tem transcrição.
- Trabalhar sobre uma cópia em `videos/<slug>/work/bruto/`, com saídas em `videos/<slug>/work/bruto/edit/`; nunca alterar a gravação original. Apresentar o plano de cortes e esperar confirmação, como a própria skill exige.
- O resultado entra no fluxo normal como gravação do usuário (`npm run new` ou substituição da gravação do projeto, seguida de `npm run transcribe`). Não usar o render, as legendas, a correção de cor nem as animações do video-use no vídeo final: o render de saída continua sendo HyperFrames + GSAP com o preset editorial.
