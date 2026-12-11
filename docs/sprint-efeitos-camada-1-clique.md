# Sprint: Inserção em 1 clique para efeitos em camada

## Objetivo
Tornar imediata a aplicação dos efeitos `live-cursor`, `clone-row`, `orbit-ring` e `code-body` no ponto exato da fala, eliminando cortes manuais na timeline e configuração repetitiva de assets.

## Arquivos envolvidos
- `scripts/dashboard_ui.js` — barra da timeline, função de divisão/inserção de janela no `playheadSec`, legenda clicável e preenchimento automático de parâmetros.
- `scripts/dashboard_ui.css` — estilos do menu/popover **+ Efeito aqui**.
- `scripts/project_editor.mjs` / `scripts/dashboard.mjs` — suporte no `interpretNleCommand` (Chat IA) para comandos de efeitos por tempo ou palavra falada.
- `scripts/person_cutout.mjs` — verificação/disparo de `cutout-auto` (`assets/cutout-packed.mp4` e `assets/clean-bg.png`).
- `scripts/test_studio_features.mjs` — testes automatizados.

---

## Tarefas da Sprint

### 1. Atalho **"+ Efeito aqui"** na barra da timeline (`scripts/dashboard_ui.js`)
- **O que fazer:**
  - Adicionar na `.rm-tl-bar` um seletor/menu rápido **+ Efeito aqui** com as opções: `Live cursor`, `Clone row`, `Orbit ring`, `Code body` e duração padrão (`1.5 s` ou `2.0 s`, editável).
  - Criar função `insertLayerEffectAt(atSec, type, effectDuration)`:
    - Calcula a janela `[start, end]` respeitando `[0, duration]` e evitando sobreposição com outras cenas (recortando/dividindo a cena que ocupa aquele trecho automaticamente, sem o usuário precisar apertar `S` duas vezes).
    - Cria a cena usando `defaultSceneFor(type, start, end)` e já preenche `cursorLabel` com o nome da marca atual (`v.brand`).
    - Seleciona a nova cena no Inspetor, marca `scenesDirty = true` e atualiza a timeline.
- **Critério de aceite:** posicionar a agulha em qualquer segundo da timeline e escolher um efeito insere a janela exata na trilha `Cenas` em 1 clique, sem intervalos inválidos ou sobrepostos.

### 2. Inserção direta a partir da palavra na legenda/transcrição (`scripts/dashboard_ui.js`)
- **O que fazer:**
  - Permitir clicar em um bloco de legenda (`.nle-cap-seg`) ou palavra da transcrição e acionar **"Aplicar efeito neste trecho"** usando `cs` e `ce` (ou `cs + 1.5s`) como janela automática.
- **Critério de aceite:** clicar em uma legenda e escolher o efeito cria a cena exatamente sincronizada com aquela fala.

### 3. Verificação e disparo automático de camadas (`scripts/dashboard_ui.js`, `scripts/person_cutout.mjs`)
- **O que fazer:**
  - Ao aplicar qualquer efeito em camada (`CUTOUT_TYPES`), verificar se o projeto já possui `assets/cutout-packed.mp4` e `assets/clean-bg.png`.
  - Se faltar algum dos dois, exibir confirmação inline/toast com ação direta para rodar `cutout-auto` e aplicar o efeito em seguida.
- **Critério de aceite:** o usuário nunca cai em cena quebrada por falta de `cutout-packed.mp4` ou `clean-bg.png`.

### 4. Suporte no Chat IA (`scripts/project_editor.mjs`)
- **O que fazer:**
  - Atualizar o prompt e o parser de `interpretNleCommand` para reconhecer intenções como:
    - *"coloca live cursor nos primeiros 2 segundos"*
    - *"adiciona clone row quando eu falo [palavra]"*
    - *"coloca orbit ring de 4s a 6s"*
  - Resolver âncoras por palavra via `legendas.json` e dividir/inserir a cena no plano retornado com `buildScenes` em seguida.
- **Critério de aceite:** comandos em português no Chat IA inserem o efeito no trecho falado e reconstroem a prévia sem erro.

### 5. Testes e validação (`scripts/test_studio_features.mjs`)
- **O que fazer:**
  - Adicionar teste para `insertLayerEffectAt` / divisão automática de janela sem sobreposição.
  - Adicionar teste em `interpretNleCommand` inserindo `live-cursor` / `clone-row` ancorado por palavra ou tempo.
  - Rodar `node --check scripts/dashboard_ui.js` e `npm run test:studio`.
- **Critério de aceite:** 100% dos testes passando e verificação visual no Editor em `http://127.0.0.1:4590`.
