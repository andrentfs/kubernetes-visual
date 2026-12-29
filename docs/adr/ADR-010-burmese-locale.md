# ADR-010 — Terceiro idioma: birmanês (`my`), com revisão da comunidade

- **Status:** proposto (05/12/2026)
- **Data:** 05/12/2026
- **Origem:** issue #1 ("Add Burmese my localization"), aberta por `lwin-99` em 30/11/2026

## Contexto

`lwin-99` perguntou se o projeto aceitaria uma tradução para o birmanês, feita pela comunidade, ou se ele deveria manter uma versão num fork. Decisão do André em 05/12/2026: **a tradução é feita aqui, e `lwin-99` (falante nativo) é convidado a revisá-la e a ser creditado como revisor.** O André responde a issue pessoalmente.

Tamanho do trabalho em 05/12/2026:

- 34 lições, 390 passos (`i18n/pt.js` e `i18n/en.js`, cerca de 290 KB cada);
- 307 perguntas de revisão (`data/recall/*.js`, pares `[pt, en]` no próprio arquivo);
- 400 perguntas de simulado (`data/quiz/kcna.js` e `kcsa.js`, campos `pt` e `en`);
- rótulos dos diagramas (`i18n/labels.js`), textos da interface e páginas estáticas por lição (ADR-005).

O código supõe dois idiomas em vários pontos:

| Onde | O que supõe |
| --- | --- |
| `js/content.js` | `LANG` só aceita `pt` ou `en`; fora disso, cai no idioma do navegador |
| `js/boot.js` (ADR-003) | carrega `i18n/<idioma>.js`; a troca alterna entre dois |
| `js/ui.js` (3 pontos) | `lang` do HTML, data da referência, roteiro |
| `js/recall/ui.js` (2 pontos) | `lang()` devolve `pt` ou `en`; `tx()` cai para `pt` |
| `js/term/engine.js` (19 pontos) | notas do terminal simulado escritas como `LANG==='pt'?…:…` |
| `scripts/gen-lesson-pages.mjs` | `PATH`, `STR` e `hreflang` só para `pt` e `en` |
| `tests/tools/i18n-parity.mjs` | paridade estrita entre os dois |
| CSS | a fonte do site não tem os caracteres birmaneses |

## Decisão (proposta)

1. **Lista de idiomas em um lugar só** (`pt`, `en`, `my`), com o **inglês como reserva** para qualquer texto que falte em `my`. Os pontos acima passam a consultar essa lista ou um dicionário por idioma, em vez de `LANG==='pt'?…:…`.
2. **Perguntas de revisão em birmanês num arquivo à parte** (`i18n/my-data.js`, carregado só para `my`), indexado pelo id de cada pergunta. Os pares `[pt, en]` atuais não mudam.
3. **Simulados (KCNA e KCSA) ficam em inglês no idioma `my`** (decisão do André em 05/12/2026): a prova é em inglês, e quem estuda precisa treinar com a língua da prova. Conferido em 05/12/2026 no handbook da Linux Foundation: as provas têm objetivos em inglês e, conforme a prova, em alemão, japonês ou chinês simplificado; birmanês não existe (https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2/language). Os botões e textos da tela do simulado seguem o idioma do site, com um aviso de que as questões ficam em inglês, como na prova. Isso tira as 400 perguntas do simulado da tradução.
4. **CI:** a paridade continua estrita entre PT e EN. Para `my`, o teste **lista o que falta, mas não falha**. Assim, uma lição nova em PT/EN não fica travada esperando a tradução.
5. **Páginas estáticas** em `my/lesson/<id>/`, com `hreflang="my"` e sitemap.
6. **Fonte:** Noto Sans Myanmar (SIL Open Font License, gratuita), carregada só no idioma `my`. Conferir altura de linha nos cards, no diagrama e na barra de passos.
7. **Tradução por módulo**, um PR por módulo com `lwin-99` marcado para revisar. Comandos, YAML e nomes de recursos do Kubernetes ficam em inglês. Até a revisão de um módulo, as lições dele mostram o aviso "tradução em revisão".
8. **Crédito:** `lwin-99` como revisor do birmanês no README e no site, **só depois de ele aceitar e dizer como quer ser creditado**.

## Opções consideradas

| Opção | Prós | Contras |
| --- | --- | --- |
| 1. Só um fork mantido por `lwin-99` | Nenhum trabalho de manutenção aqui | O site principal não ganha o idioma; as versões se afastam com o tempo |
| 2. PR de tradução feito por `lwin-99` | Tradução de falante nativo | Muito trabalho para um voluntário (o pedido dele falava em 27 lições; hoje são 34, mais 700 perguntas); a mudança de arquitetura ficaria com ele |
| **3. Tradução feita aqui + revisão de `lwin-99` (escolhida)** | Arquitetura e conteúdo sob controle do projeto; revisão de falante nativo; crédito para quem revisa | Até a revisão, o texto não foi conferido por ninguém que leia birmanês; cada lição nova pede também a versão `my` |

## Consequências

- Mais fácil: um quarto idioma depois disso é só traduzir.
- Mais difícil: cada lição nova passa a ter três textos. Enquanto não houver revisão, o aviso "tradução em revisão" deixa isso claro para quem lê.
- A rever: se a revisão não acontecer (sem resposta da issue), decidir com o André se o birmanês fica publicado com o aviso ou sai do seletor de idiomas.

## Preparação local em 14/12/2026

O [registro de idiomas](../../js/locales.js) alimenta o seletor, a escolha inicial, as datas e o [gerador de páginas](../../scripts/gen-lesson-pages.mjs). Somente PT e EN estão habilitados. A revisão usa inglês como reserva quando falta um texto. Um código desconhecido na URL ou no armazenamento não seleciona scripts arbitrários. A segunda etapa permanece parcial. Faltam o conteúdo traduzido, as adaptações da interface, a fonte e as páginas do novo idioma.

A [conferência do rascunho](../../tests/tools/locale-audit.mjs) usa o inglês de referência para listar lacunas da interface, lições e perguntas. Execute `npm run test:i18n -- --missing` para ver cada campo. A contagem inclui strings técnicas. Ela mede presença e preservação de variáveis, sem avaliar qualidade linguística. Uma lacuna em MY não reprova PT ou EN.

Quando houver tradução, `i18n/my-data.js` definirá `window.RECALL_MY` com uma entrada por identificador. O leitor aceita `q` e `why` textuais e uma lista `opts` na ordem original. Alternativas parciais, vazias ou duplicadas mantêm a lista de origem. Campos de gabarito, destino e certificação são ignorados. Os simulados permanecem fora desse catálogo.

## Plano

1. [ ] André responde a issue #1 (convite para revisar e pergunta sobre o crédito).
2. [ ] Preparar o código para N idiomas (itens 1–5), sem tradução, com todos os testes passando. PT e EN não mudam.
3. [ ] Traduzir módulo a módulo (interface e rótulos primeiro, depois os módulos 01–07, depois as perguntas de revisão; os simulados ficam em inglês), um PR por módulo para `lwin-99` revisar.
4. [ ] Crédito no README e no site depois do aceite.
5. [ ] Publicar só com autorização do André.

## Prévia pública para revisão

Os arquivos [my.js](../../drafts/my/my.js) e [my-data.js](../../drafts/my/my-data.js) ficam fora do pacote do Pages. O empacotamento gera apenas HTML estático para a prévia pública (`/review-my/`), sem scripts e fora do sitemap. Cada campo tem um link para compartilhar com a sugestão de correção. O rascunho cobre 374 campos da interface auditada, títulos das 34 lições e a introdução com 11 passos e 9 perguntas. Restam 7.209 campos na auditoria das demais lições. A cobertura mede apenas o catálogo verificado.

Execute `node scripts/review-my.mjs` e abra `build/review-my/index.html`. Compare cada módulo com a fonte em inglês. A marca “EN fallback” identifica lacunas. Confira a legibilidade em um dispositivo com fonte birmanesa, a terminologia, as variáveis e a ordem das alternativas. Gere novamente a prévia após cada correção.

O texto ainda precisa de revisão linguística. André deve responder à [issue #1](https://github.com/andrentfs/kubernetes-visual/issues/1) e confirmar a participação de lwin-99 antes de atribuir crédito. Mantenha um PR por módulo e aguarde autorização para ativar o idioma no curso. O seletor público continua em PT e EN.

## Primeira revisão da comunidade · 29/12/2026

André [convidou lwin-99 para revisar a prévia](https://github.com/andrentfs/kubernetes-visual/issues/1#issuecomment-7719759871). Na [primeira resposta](https://github.com/andrentfs/kubernetes-visual/issues/1#issuecomment-7984920705), o revisor considerou o texto natural no geral e indicou ambiguidades e omissões.

O [rascunho](../../drafts/my/my.js) adota os termos sugeridos para mapas eBPF, certificados, versão, navegação e queue. A introdução recupera a origem do nome Container, o isolamento entre containers lado a lado e a necessidade de mais de uma cópia de cada componente. O texto do simulador usa registro formal e os objetivos da introdução usam tom de conversa.

As novas frases ainda precisam de confirmação linguística. O revisor pretende enviar outra rodada de comentários. O convite para revisão já foi feito e a preferência de crédito continua em aberto.
