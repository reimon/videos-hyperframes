# Blocos para o plano de cenas

Os exemplos abaixo são ilustrativos. Substitua os textos e horários pelos da sua gravação.

Processo:

```json
{
  "type": "process",
  "start": 2,
  "end": 9,
  "items": [
    {"title": "Pedido", "description": "Chega à fila.", "start": 2},
    {"title": "Processamento", "description": "É atendido.", "start": 4},
    {"title": "Resposta", "description": "Volta ao cliente.", "start": 6}
  ]
}
```

Conceito:

```json
{"type":"words","start":9,"end":13,"label":"IDEIA PRINCIPAL","title":"Uma etapa por vez.","description":"Mostre o processo enquanto explica."}
```

Comparação:

```json
{"type":"comparison","start":13,"end":18,"left":{"label":"ANTES","title":"Tudo junto","description":"Muitos elementos ao mesmo tempo."},"right":{"label":"DEPOIS","title":"Por etapas","description":"Cada elemento no momento certo."}}
```

Número, apenas quando ele fizer parte da explicação:

```json
{"type":"stat","start":18,"end":22,"label":"EXEMPLO ILUSTRATIVO","value":3,"suffix":"etapas","description":"O número acompanha sua explicação."}
```

Gráfico editorial de barras e linha opcional (`chart`), apenas com dados reais fornecidos:

```json
{
  "type": "chart",
  "start": 22,
  "end": 28,
  "label": "EVOLUÇÃO INFORMADA",
  "unit": "%",
  "source": "Fonte informada",
  "items": [
    {"label": "Etapa 1", "value": 24, "highlight": false},
    {"label": "Etapa 2", "value": 48, "highlight": false},
    {"label": "Etapa 3", "value": 76, "highlight": true}
  ],
  "line": [18, 40, 68]
}
```

Árvore de decisão (`tree`), com 2 ou 3 ramos:

```json
{
  "type": "tree",
  "start": 28,
  "end": 34,
  "label": "DECISÃO",
  "root": "Qual caminho seguir?",
  "branches": [
    {"tag": "OPÇÃO A", "title": "Validar antes", "description": "Testar com usuários.", "highlight": true},
    {"tag": "OPÇÃO B", "title": "Escalar direto", "description": "Custo alto sem prova.", "highlight": false}
  ]
}
```

Destaque tipográfico com revelação editorial (`emphasis`):

```json
{
  "type": "emphasis",
  "start": 34,
  "end": 40,
  "label": "PONTO CENTRAL",
  "text": "Clareza na fala vem antes do efeito.",
  "highlight": "antes do efeito",
  "note": "Cada elemento entra na hora da palavra."
}
```

Os blocos são inseridos em `video.json`, dentro de `blocks`. `end` deve ser menor ou igual à duração do vídeo. Não sobreponha dois blocos que usem a mesma área de texto.

## Sistema de cenas vivas (`"composition": "scenes"`)

Padrão recomendado para novos vídeos (gerado automaticamente em `npm run new`). O painel superior inteiro (`1080 × 1080`) recebe cenas que se substituem, com `punchIns` na gravação, legendas curtas com palavras-chave e geração automática de `ritmo.json` e `sfx-cues.json`.

Tipos de cena disponíveis em `scenes`:

- `hook`: abertura de impacto em linhas sincronizadas (`lines: [{ text, at, accent, mark, markAt }]`).
- `brand`: entrada letra a letra de nome ou marca (`name`, `at`, `tagline`).
- `list`: 2 a 4 itens com destaque progressivo (`title`, `items: [{ text, at }]`, `dimPrevious`).
- `statement`: frase forte com sublinhados animados (`text`, `at`, `marks: [{ text, at }]`, `note`).
- `flow`: 2 a 4 etapas conectadas por setas SVG (`nodes: [{ text, at, accent }]`, `note`).
- `swap`: troca dramática de ideia com risco na anterior (`from`, `to`).
- `paths`: bifurcação orgânica com destaque do caminho escolhido (`title`, `origin`, `branches`, `highlightAt`, `highlightLabel`).
- `cta`: fechamento com botão e seta animada (`lines`, `button: { text, at }`).
- `chart`: gráfico editorial SVG com 2 a 6 barras e linha opcional (`items`, `unit`, `line`, `source`), somente com dados reais fornecidos.
- `tree`: árvore de decisão em tela cheia com 2 ou 3 ramos (`root`, `branches: [{ tag, title, description, highlight, at }]`).
- `stat`: número grande animado (`value`, `suffix`, `at`, `description`), somente com dado real.
- `media`: imagem ou captura real em `assets/...` com leve zoom (`src`, `at`, `zoom`, `caption`).

Modos de tela cheia e alternância de enquadramento (inspirados na referência AUVP/Gaveta):

- `person-kinetic`: apresentador em tela cheia com tipografia cinética gigante empilhada (`eyebrow`, `lines: [{ text, at, accent, color }]`).
- `broll-full`: clipe de B-roll (imagem ou vídeo mudo em `assets/...`) em tela cheia por 2 a 4 s (`src`, `kind`, `zoom`, `label`).
- `pip-demo`: tela real do produto em destaque à esquerda com pan/zoom + apresentador em janela PiP arredondada à direita (`eyebrow`, `src`, `zoom`, `panX`, `panY`, `caption`).
- `floating-overlay`: apresentador desfocado ao fundo + tabela ou cartão de dados flutuando em primeiro plano (`eyebrow`, `title`, `headers`, `rows`, `highlightRow`, `source`).
- `captionStyle.variant: "clean"` (com `uppercase: true` opcional): legenda limpa estilo cinema, sem borda pesada, com destaque de cor na palavra-chave.
