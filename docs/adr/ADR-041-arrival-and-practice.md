# ADR-041 — Chegada, página Praticar e páginas dos incidentes

**Aceita em 21/12/2026**

## Contexto

Uma avaliação do site publicado em 21/12/2026 (revisão `0bb0bde`) encontrou cinco problemas:

- **Primeira abertura lenta.** O curso só aparecia depois que todos os scripts terminavam, incluindo o terminal e as perguntas. Num celular com 1,6 Mbps, 150 ms de latência e CPU quatro vezes mais lenta, o texto levava 7,3 s e a tela mudava de lugar no caminho (CLS 0,895). Com a CSP em `<meta>`, o navegador também não antecipava os scripts do `body`: cada arquivo só era pedido depois que o anterior chegava.
- **Prática escondida.** Os 16 incidentes só tinham link na lição de troubleshooting e na Revisão. A busca não encontrava "plantão" nem "simulado".
- **Chegada sem orientação.** Quem vinha por uma prova ou pelos laboratórios caía na lição 1. A Revisão de quem não tinha estudado mostrava três zeros e um formulário de IA.
- **Sem canal para avisar erros** de conteúdo dentro do site.
- **Incidentes fora dos buscadores.** O sitemap tinha só as lições.

## Decisão

### Carregamento em duas etapas

[start.js](../../js/start.js) roda antes dos dados. Ele escolhe o idioma, antecipa o download dos textos e, na lição 1, escreve título, resumo e o texto do primeiro passo a partir de `data/first.js`. O gerador de páginas cria esse arquivo a partir dos textos do curso, e um teste confere se os dois são iguais.

O `<head>` pede os scripts da primeira etapa juntos, com `<link rel="preload">`. A lista precisa seguir a ordem de `index.html` e de `boot.js`, e um teste confere isso.

[boot.js](../../js/boot.js) carrega primeiro o que desenha a lição. Terminal e perguntas vêm depois. Quando chegam, `K8S_extras` os liga ao passo aberto sem redesenhar a tela. Rotas que dependem deles mostram "Carregando…" e abrem sozinhas.

O `body` recebe uma classe por etapa: `on`, `filled`, `painted` e `extras`. O CSS usa essas classes para manter invisível o que ainda não chegou, no lugar que vai ocupar.

`window.__dbg` passa a existir só quando tudo carregou. Os testes E2E esperam por ele.

### Praticar

A aba **Praticar** (`#praticar` ou `#practice`) reúne incidentes, plantões, simuladores e exercícios de YAML. [practice.js](../../js/practice.js) é carregado sob demanda e não guarda estado. O que já foi resolvido vem do registro local da [ADR-014](ADR-014-learning-history.md). Os laboratórios abertos por ela voltam para ela. A busca usa a mesma lista e a baixa no primeiro foco do campo.

O cartão mostra o status do pod, que é o sintoma. O termo que entrega a causa (OOMKilled, por exemplo) fica só na busca e nas páginas estáticas.

### Chegada, revisão e avisos

- A primeira visita oferece três caminhos: do zero, para uma prova ou por incidentes. A faixa some ao escolher, fechar ou avançar (`k8s-start`) e não aparece para quem já tem progresso ou abriu um link direto.
- A Revisão de quem ainda não estudou explica o ciclo e aponta o começo.
- Cada passo e cada incidente têm um link que abre uma issue no GitHub já preenchida com o lugar. O site não envia nada sozinho.

### Páginas dos incidentes

O [gerador](../../scripts/gen-lesson-pages.mjs) cria uma página por incidente em `incidente/` e `en/incident/`, com sinais, comandos e saídas. Causa e correção ficam dentro de `<details>`. As saídas vêm do catálogo do laboratório. Nos casos 01 e 02 o gerador executa o terminal simulado e guarda as linhas que interessam.

### Autoscaling com diagrama

O playground empresta o diagrama das lições, como o laboratório de incidentes já fazia, e o devolve ao sair. Cabem três nodes e seis pods por node. O excedente vira contagem, e a lista em texto continua mostrando tudo.

## Alternativas

| Opção | Por que não |
|---|---|
| Juntar e minificar os arquivos | Traria uma etapa de build. A [ADR-002](ADR-002-file-structure.md) mantém o site sem build, e a ordem de chegada pesava mais que o tamanho. |
| Gerar o HTML completo da lição 1 em `index.html` | Duplicaria o texto nos dois idiomas numa página que serve todas as rotas. |
| Formulário próprio para avisar erros | Exigiria servidor e guardaria dados de quem escreve. |
| Um simulador novo | Os que existem eram difíceis de achar. Falta validação pedagógica dos atuais. |

## Medição

Mediana de três aberturas da página inicial em servidor local com gzip, 150 ms de latência, em 21/12/2026. São valores de laboratório, não de visitantes.

| Perfil | Versão | Texto da lição | Diagrama | Tudo | CLS |
|---|---|---|---|---|---|
| Computador, 10 Mbps | Antes | 5,1 s | 5,1 s | 5,1 s | 0,195 |
| | Só com as duas etapas | 0,7 s | 1,9 s | 2,6 s | 0,007 |
| | Com os pedidos juntos | 0,4 s | 0,8 s | 1,5 s | 0,007 |
| Celular, 1,6 Mbps, CPU 4× | Antes | 7,3 s | 7,3 s | 7,3 s | 0,895 |
| | Só com as duas etapas | 1,0 s | 2,9 s | 4,2 s | 0,015 |
| | Com os pedidos juntos | 1,0 s | 1,9 s | 3,2 s | 0,015 |

## Consequências

- Um script novo na primeira etapa também entra na lista de `preload` do `index.html`.
- Código que usa `K8STERM` ou `RECALLUI` precisa conferir se já chegaram. `stepExtras` concentra essa ligação.
- Mudar o primeiro passo da lição 1, um incidente ou o menu exige rodar `node scripts/gen-lesson-pages.mjs`. O teste de páginas avisa.
- O pacote do Pages e a imagem de prévia incluem `incidente/`.
- O menu passou a ter seis abas. Entre 761 e 1099 px aparecem só os ícones, com o nome acessível e no `title`.
- O impacto nas buscas depende da indexação. Compare as impressões no Search Console antes de criar mais páginas.
