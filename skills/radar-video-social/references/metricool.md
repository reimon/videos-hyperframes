# Metricool pelo site autenticado

## Destinos verificados em 15/10/2026

O usuário confirmou que configurou o Metricool pelo site. A sessão autenticada foi verificada no Google Chrome do Mac, perfil Reimon. O navegador integrado abriu a tela de login. O catálogo de plugins e a consulta de permissões retornaram `not_installed` para Metricool nesta sessão. Isso não invalida as conexões do site e não exige instalar o plugin para usar o fluxo por interface.

Marca observada: `kaiketsu_mentoring`, `blogId=7444990`. Caminho de conexões observado: `https://app.metricool.com/evolution/settings/connections?blogId=7444990&userId=5788032`.

| Rede | Identidade observada | Evidência e limite |
| --- | --- | --- |
| Instagram | `@kaiketsu_mentoring`, conta profissional | Conectada e selecionável no editor; publicação automática habilitada. |
| LinkedIn | `Kaiketsu Mentoring`, página de empresa `112830976` | Página ligada em `https://www.linkedin.com/company/112830976`; selecionável no editor. Promoção com mais 14 dias indicada pela interface em 15/10/2026. Revalidar disponibilidade antes de publicar. |
| TikTok | `@profissao_futuro`, conta pessoal | Conectada e selecionável no editor; publicação automática habilitada; visibilidade Público e controles de comentários, duet e costuras apresentados. |

Facebook, YouTube e Meta Ads também foram vistos, mas não são destinos automáticos deste fluxo. Não selecionar todas as redes da marca por conveniência.

O planejador mostrou fuso `America/Bahia` e contador de 0 de 20 publicações usadas no mês. Trate isso como uma observação datada, sem presumir como a franquia é consumida por post ou rede. Consulte o saldo de novo no momento do envio. Nenhuma assinatura foi comprada, permissão alterada, mídia enviada ou publicação salva durante a conferência.

O acesso às conexões, métricas e editor foi observado. Escopos OAuth brutos, validade futura de tokens e sucesso de postagem não foram testados. Não descreva o teste do editor como prova de publicação.

## Como o Dot deve operar

1. Leia `editorial/profile.json` e `editorial/connections/metricool.json` na raiz de produção. São um inventário, não credenciais nem prova de sessão futura.
2. Descubra se ferramentas autenticadas do Metricool estão disponíveis. Quando estiverem, consulte as marcas e resolva os IDs de conta pelo resultado real. Não invente nomes de ferramentas, endpoints ou IDs.
3. Sem conector, use a interface do site pelo Google Chrome no Mac conectado. Use somente a ferramenta de controle de computador disponível e leia a documentação dela. Não extraia cookies, tokens, perfis do Chrome ou bancos internos do aplicativo para imitar uma API.
4. Confirme na interface a marca `7444990`, o nome `kaiketsu_mentoring` e o perfil de cada rede. A sessão do Chrome não é compartilhada com o navegador integrado nem com o navegador de nuvem do Dot. Se o ambiente do Dot não acessar o Chrome local, solicite apenas o acesso/login que estiver faltando e continue a pesquisa e produção independentes.
5. Antes da revisão final, leve ao plano os perfis verificados e apresente os destinos ao usuário. A escolha desses destinos para o perfil editorial não autoriza um vídeo específico a ser publicado.
6. Depois da aprovação do pacote final, revalide conexão, plano, fuso, saldo e eventuais avisos. No editor, selecione exclusivamente a rede aprovada. O formulário observado abriu com Facebook selecionado por padrão; retire redes não solicitadas e confira a prévia antes do envio.
7. Instagram: escolha Reel pelo controle de formato atual, valide a capa e o vídeo processado. LinkedIn: confirme que a prévia corresponde à empresa, não ao perfil pessoal. TikTok: apresente e aplique privacidade, comentários, duet, costuras e divulgações pertinentes ao pacote aprovado. A opção Público observada não é uma escolha permanente de privacidade pelo usuário.
8. Configure a data atual/futura: a inspeção de um editor aberto por alguns minutos mostrou erro de data passada. Não confunda esse erro de formulário vazio com revogação da conexão. Diferencie publicar agora, agendar e salvar rascunho.
9. Execute `campaign.py guard publish` e `begin-publish` antes do primeiro upload. Faça o envio só uma vez. Confirme o item na lista de publicações e, quando concluído, no link real da plataforma. Registre processamento/agendamento/publicação separadamente. Se o resultado for incerto, reconcilie antes de repetir.

## Conta identificada pela interface

O site permite escolher a conta pela marca e pela rede sem expor o ID de conta usado por uma API. Deixe `account_id` nulo nesse caso. `campaign.py` aceita um `account_selector` explícito para esse transporte; ele não deve ser apresentado como ID remoto:

```json
{
  "platform": "instagram",
  "account_id": null,
  "handle": "@kaiketsu_mentoring",
  "account_selector": {
    "provider": "metricool",
    "transport": "browser-ui",
    "brand_id": "7444990",
    "brand_name": "kaiketsu_mentoring",
    "platform": "instagram",
    "profile_label": "@kaiketsu_mentoring",
    "verified_at": "2026-10-15",
    "evidence": "Conta profissional e prévia do editor verificadas no Chrome autenticado"
  }
}
```

O destino final também precisa de legenda, capa, arquivo, visibilidade e modo, conforme `publicacao.md`. Atualize a data/evidência após conferir a sessão antes da revisão do pacote. Para LinkedIn e TikTok, use a identidade própria e a mesma marca confirmada. A aprovação cobre o seletor exato e o helper o inclui no hash. Antes da ação externa, o agente ainda deve comparar o seletor com o que está visível no site. Se usar API/conector, resolva o `account_id` verdadeiro e remova o seletor de interface.
