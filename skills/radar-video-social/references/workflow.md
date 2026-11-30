# Ferramental do episódio

Python 3.10+, Node e FFmpeg/ffprobe existentes. Não instala pacotes, gera voz paga, publica ou agenda. HyperFrames + GSAP, Charon e Metricool permanecem. Os comandos abaixo usam `SKILL` para a pasta desta skill e `EPISODIO` para a pasta do vídeo. `--help` mostra os argumentos atuais.

## Manifesto e prévia

```sh
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" manifest-import
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" manifest-check
```

`episode.json` contém `schema_version`, identidade do projeto, formato, roteiro, áudio com hash/duração, palavras com IDs/tempos/proveniência, cenas com referências às palavras, grupos de legendas e gatilhos GSAP ancorados em palavras. `input_files` registra os insumos autoritativos; `source_files` preserva os hashes da importação como referência da entrega anterior. O importador lê o formato CA e decodifica os literais dos gatilhos `at(...)`, inclusive acentos escapados. Outros templates precisam de adaptação explícita.

`manifest-check` valida o registro canônico e seus insumos; o QA também compara esse registro com os JSONs e o HTML salvos. A validação exige palavras contidas nas cenas/legendas, cobertura completa e tempos finitos. A tolerância de comparação é de 1 ms apenas para arredondamento. Um manifesto válido não prova que a composição salva já o implementa.

`manifest-materialize --out derived/revisao-2` deriva `video.json`, `legendas.json` e `timing.js` em pasta nova e compara os dados produzidos com o manifesto. Os `build.py` dos CA-01/CA-02 consomem diretamente `episode.json`: cenas, áudio, legendas, palavras e gatilhos GSAP. `python3 build.py --out builds/revisao-2` gera uma nova composição nessa pasta; sem `--out`, usa `builds/<hash-do-manifesto>/`. Não sobrescreve a pasta de saída existente nem o HTML entregue. JSONs legados não são usados para decidir os tempos do build.

Abra a pasta gerada para revisão e execute o check nativo antes de promover uma composição ao episódio. Mudanças no Studio precisam ser reconciliadas, sem sobrescrever suas edições. As fontes/receitas CA preservam o layout 1080×1920/60 fps e recusam outro formato até sua adaptação explícita. O preset de prévia existente continua usando o HTML e o áudio salvos.

## Etapas persistentes e cache

```sh
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" pipeline-config --media exports/video.mp4
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" pipeline-run --wait 30
```

O preset executa validação de manifesto e QA do MP4 existente, sem render. `pipeline.json` tem `schema_version: 1`, `project_id` e `stages`. Cada etapa declara `id`, `deps`, `inputs`, `outputs`, `effect: local` e `argv` (lista, sem shell). Tokens: `{project}`, `{job}` e `{dep:ID}`. Outputs são relativos à pasta da tentativa. Inclua scripts/ferramentas externos em inputs quando seus bytes influírem no resultado. Não ponha publicação, uploads, geração paga ou aquisição de credenciais nesse executor.

Estado: `.radar/pipeline.json`; tentativas e logs: `.radar/jobs/`. A chave inclui projeto, definição, toolkit, insumos e resultados das dependências. Pedidos repetidos verificam os hashes e reutilizam resultados concluídos. Insumos alterados invalidam os dependentes. O worker continua se a conversa/coordenador cair e grava um recibo atômico. Locks impedem dupla execução. Erro de lock significa execução em andamento, não autorização para abrir outro job.

O preset usa `input_set: {"kind":"episode","manifest":"episode.json"}`. Esse conjunto é recalculado em cada execução e inclui arquivos registrados nas aprovações, inventário de assets/composições (fontes, logos, GSAP), manifesto, roteiro/áudio, `index.motion.json`, gerador, identidade e relatório nativo histórico, quando presentes. Também inclui a projeção `id/files/approvals` da campanha: uma reaprovação invalida o cache, mas acrescentar um recibo/evento não provoca um ciclo de reexecução. O worker verifica o conjunto antes e depois do comando; QA/recibos verificam a mesma impressão dos insumos.

Sem recibo e sem worker confirmado: `unknown`, nunca reexecução cega. Confira processo filho, logs e arquivos. Somente depois de confirmar falha/ausência de efeito, registre `pipeline-reconcile --stage ID --evidence 'observação real'` e use `pipeline-run --retry-failed`. Isso não se aplica a publicação, que usa os controles próprios de `campaign.py`. Não altere um job ativo; aguarde/reconcilie primeiro. O cache fica separado por projeto e não substitui uma revisão humana.

## QA, exportação e aprovação exata

```sh
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" qa --media exports/video.mp4
python3 "$SKILL/scripts/campaign.py" --project "$EPISODIO" verify-export --export-id entrega-v1 --media exports/video.mp4 --qa exports/qa-standard.json
python3 "$SKILL/scripts/campaign.py" --project "$EPISODIO" guard-export --export-id entrega-v1
```

Não exige plano de postagem. Registra fingerprint dos insumos aprovados, SHA-256 do MP4, manifesto, QA e revisão pendente. Os campos antigos `--duration/--width/--height/--fps` são compatibilidade de CLI; a especificação validada é `episode.json`. Para QA produzido pelo pipeline, use o `qa.json` da tentativa concluída.

O QA diferencia `passed`, `failed` e `not_run`: manifesto, identidade, codecs, duração, decodificação integral, transporte do áudio e cobertura das legendas são automáticos. `frame.md` com outro CA falha. Check HyperFrames histórico é identificado como histórico, sem alegação de nova execução; inspeção visual e escuta não são substituídas por correlação. Use o check nativo para novas composições e registre sua evidência. Não apague os scripts/relatórios antigos de episódios entregues.

Uma decisão efetivamente recebida pode ser vinculada com `approve-export --export-id entrega-v1 --actions review --evidence 'mensagem real'`. Use `--actions publish` somente quando a decisão cobre postagem do pacote idêntico; não é necessário solicitar novamente uma autorização já existente. Para entrega apenas para revisão, deixe `review: null`. Publicar ainda exige a aprovação final de `publish`, destino concreto, exportação registrada para a rede e bytes/revisão válidos. Upload ou timeout nunca são prova de publicação. Não há publicador neste toolkit.

Cada destino guarda apenas `artifact_id` e `receipt_fingerprint`. O guard resolve o recibo canônico único e confere arquivo, SHA, QA, manifesto, insumos, plano e aprovação desse mesmo recibo. Reutilizar um ID para outro arquivo invalida o destino anterior; aprovar o arquivo novo não libera o antigo. Recibos/copias de exportação anteriores a esse formato exigem novo registro com QA atual.

Na correção de 19/10, a validação estrita encontrou tempos preexistentes fora dos limites nos CA: legendas terminando antes da última palavra e uma palavra atravessando a troca de cena. O manifesto foi corrigido para futuros builds, com `timing_reconciliation`; a entrega anterior foi preservada e seu QA atual marca a divergência como falha. Não use o QA histórico como aprovação dos novos tempos. Primeiro revise uma composição gerada do manifesto, depois registre uma nova entrega quando a renderização correspondente for autorizada.

## Cortes por transcrição, pausas e tomadas

```sh
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" edit-plan --media assets/gravação.mp4 --transcript transcricao-original.json --out edits/plano-v1.json --options '{"cutSilence":0.8}'
```

O helper instalado `media-use/scripts/transcript-cut.mjs` e seu compilador produzem intervalos mantidos. Opções: `remove` (intervalos de segundos), `removeWords` (índices), `removeFillers` (lista), `cutSilence` (intervalos entre palavras) ou `keep`. O arquivo mostra intervalos, fontes/hashes, tooling e sugestões não selecionadas. Pausas podem ser expressivas; quatro palavras iguais podem ser repetição intencional. A ferramenta não identifica a melhor tomada. Compare os candidatos e revise o plano. Para aceitar sugestões, altere opções numa nova versão do plano, sem editar a aprovação.

Somente após revisão real:

```sh
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" plan-approve --plan edits/plano-v1.json --evidence 'Decisão real sobre estes intervalos'
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" edit-apply --plan edits/plano-v1.json
python3 "$SKILL/scripts/workflow.py" --project "$EPISODIO" edit-undo
```

Gera derivado em `edits/<hash>/`, preserva original e transcrição, retorna transcrição recalculada para revisão. Não altera áudio/HTML/final existentes. A seleção do derivado fica em `.radar/active-edit.json`; desfazer restaura a seleção anterior, mantendo os arquivos para recuperação. Reaplicar plano concluído retorna o mesmo recibo. Alteração de bytes, plano ou ferramenta invalida a autorização. Tentativa interrompida fica preservada e exige inspeção antes de novo plano. Depois de cortes, realinhe roteiro/cenas/gatilhos e aprove a revisão necessária antes de renderizar; o resultado marca `requires_manifest_realignment`.

## Histórico e captura de sites

`native-history --cli /caminho/instalado/hyperframes --action begin --who radar --label 'ajuste'`, depois `--action end`; `--action undo` usa o histórico instalado e respeita seus conflitos. Não executa `npx`, atualização ou instalação.

Para arquivos auxiliares: `checkpoint --files frame.md --label 'corrigir identidade'`, depois `checkpoint-commit --id ID`; `checkpoint-undo --id ID` recusa alterações posteriores. Um undo interrompido pode ser retomado por `checkpoint-recover-undo`. Os snapshots contêm os bytes anteriores; não são apenas hashes.

`capture-plan --url https://... --cli /caminho/instalado/hyperframes --out capture-plan.json` prepara a captura. Revise URL/escopo e registre `plan-approve`; `capture-run --plan capture-plan.json` executa com visão opcional paga desativada, telemetria desligada para essa chamada e diretório novo. Exige `ok:true`, composição, imagens e ausência de `BLOCKED.md`. Falha/timeout preserva a tentativa e bloqueia repetição; confira o resultado antes de criar outro plano. Não contorne login ou bloqueio do site. Nenhuma captura real é necessária para instalar este fluxo.

## Catálogo e testes

`catalog-add --library /.../library --id nome --files index.html compositions/frames/f01.html --preview exports/qa-contact-sheet.jpg --description 'comportamento adaptável'` guarda versão pelo hash do conjunto, cópia dos recursos e proveniência. Inclua todos os recursos referenciados necessários. Prévias existentes podem ser usadas sem nova exportação. `catalog-reuse --library /.../library --id nome --version HASH --out components/nome` verifica cache e copia para pasta nova do episódio. Não monta nem aprova automaticamente as cenas. Adapte identidade, texto, mídia e tempos.

Os pacotes CA-01/CA-02 são referências de cenas com previews existentes, fontes e licenças/proveniência, não roteiros universais. Rodar os testes: `python3 -m unittest discover -s "$SKILL/tests" -v`. Usam diretórios temporários e sinal sintético FFmpeg; não usam TTS, contas, publicações nem os MP4s entregues. Captura externa é simulada. As limitações devem acompanhar a entrega.
