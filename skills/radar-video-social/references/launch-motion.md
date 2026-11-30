# Direção de movimento Kaiketsu v1

Extensão de 20/10/2026. Consulte junto com workflow.md; não substitui episode.json, cache, campanha, aprovação ou QA.

## Aplicação

1. Leia o HTML salvo e as edições do Studio. Trabalhe em nova versão. Use 1080 × 1920, 60 fps, fonte Manrope local, identidade Kaiketsu, legendas legíveis e voz aprovada. Não reutilize tempos entre episódios.
2. Construa cenas com responsabilidade única. IDs de host, composição e timeline devem coincidir; IDs internos recebem prefixo da cena. Timeline pausada, registrada após construção. CSS e scripts de cenas ficam dentro de template.
3. Derive gatilhos do manifesto canônico. Passe início, duração e fim explícitos para os helpers. Os helpers nunca recalculam palavras, inventam cues ou modificam o manifesto. Adicione o helper ao conjunto de inputs do cache quando passar a ser uma dependência.
4. Use reveal para apresentar a informação e focus para indicar a mudança de assunto. Preserve a posição do conteúdo já lido. Reduza deslocamento e evite bounce, blur no texto, giro, zoom repetido ou movimento permanente sem função narrativa. Dê tempo real para leitura.
5. Para vídeo dentro do vídeo, use wrapper sem data-start, mídia com id único, data-start local, data-duration e data-media-start. Declare data-has-audio e não duplique o áudio; b-roll deve ser muted. Anime o wrapper na timeline que o contém. Nunca chame play/currentTime; o HyperFrames controla a mídia. Não anime mídia da raiz a partir de uma subcena.
6. Use mediaWindow para recusar NaN, overflow de cena e fonte curta, incluindo playback-rate. O helper só produz atributos: não aprova direitos, seleção de trecho nem corte editorial. Uma mudança no áudio exige revisão dos alinhamentos.
7. Antes de promover: check nativo com navegador efetivamente executado, snapshots início/meio/fim e transições, seek fora de ordem retornando ao mesmo frame. Inspecione o painel de vídeo real; um retângulo vazio não é sucesso. Verifique duração/fps/áudio do MP4 quando a exportação estiver autorizada.
8. Registre origem, commit, licença do código e direitos de cada asset separadamente. Apache do repositório não libera logos, fontes, imagens, narração ou vídeo. Fontes remotas são para inspeção; execução exige autorização específica quando desconhecidas.

## Componentes

`motion.js`: helpers originais reveal, focus, mediaWindow. GSAP continua sendo a dependência local existente. Uso:

```js
KaiketsuMotion.reveal(tl, root.querySelectorAll('.linha'), {
  start: cueLocal, end: sceneDuration, duration: .42, stagger: .055
});
```

Os helpers são opt-in. Não trocar os geradores CA por este protótipo. CA-01/CA-02 continuam com divergências temporais históricas e recibos antigos invalidados. R19-IA01 continua sendo a entrega existente, aguardando revisão. As demos before/after/media-demo são estudos separados, sem aprovação final ou recibo de publicação.

## Áudio de vídeo embutido

Teste de 20/10 encontrou ~21 ms de deslocamento ao reextrair AAC pelo renderizador instalado. Não generalizar para toda mídia: medir a saída. Quando existir WAV original sincronizado, usar o vídeo muted e uma única trilha WAV com início/trim explícitos; validar PCM decodificado e quadros antes de entregar. Demonstrações verificadas em `work/launch-motion-20261020-v1/RELATORIO-EXPORTACAO.md`.
