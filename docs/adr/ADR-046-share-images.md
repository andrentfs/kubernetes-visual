# ADR-046 — Imagem e link de compartilhamento por lição

**Aceita em 23/12/2026** · Completa a [ADR-005](ADR-005-lesson-pages.md) e ajusta a CSP da [ADR-024](ADR-024-pages-security.md)

## Contexto

Quem compartilha uma lição copia o endereço da barra, como `/#rollout-1`. WhatsApp, LinkedIn e outros robôs de prévia ignoram o que vem depois do `#`. Para eles, todo link do curso é a página inicial, com a mesma imagem.

A ADR-005 já criou uma página por lição e idioma, com título e descrição próprios. Faltavam três coisas: a imagem ainda era a genérica, nada no curso oferecia esse endereço, e a página abre em texto, sem voltar ao passo que a pessoa estava vendo.

## Decisão

- **Uma imagem por lição e idioma.** Mostra a marca, o módulo, o título, o número de passos, a duração e o diagrama de um passo representativo. O passo de cada lição fica em [og-cards.mjs](../../scripts/og-cards.mjs).
- **Geradas a partir do site.** [gen-og-images.mjs](../../scripts/gen-og-images.mjs) abre a lição num navegador sem tela, fotografa o diagrama e monta o cartão de 1200×630. Rode `make og`. Ele refaz só o que mudou.
- **Versionadas no repositório**, em `assets/og/`, como as páginas da ADR-005. O arquivo `manifest.json` guarda uma chave por imagem, calculada com o texto do cartão e o diagrama. Um teste avisa quando a lição mudou e a imagem não.
- **Botão Compartilhar** junto dos controles do diagrama. No celular, abre as opções do aparelho. No computador, copia o link. Se a cópia for bloqueada, mostra o link selecionado.
- **O link leva ao passo.** `licao/rollout/#5` abre a lição interativa no passo 5. Sem número, a página em texto continua igual para quem chega pela busca.

### Um script nas páginas de lição

A ADR-024 proibia qualquer script nessas páginas. Agora elas aceitam arquivos do próprio site (`script-src 'self'`) e usam um só, [open-step.js](../../js/open-step.js). Ele lê o número depois do `#` e troca de página. Não lê nem grava dados e não faz requisições. Script embutido na página continua bloqueado. As páginas de incidentes continuam sem nenhum script.

Sem JavaScript, o link abre a página em texto já no passo certo, porque cada passo tem o próprio número como `id`.

A ADR-005 descartou o redirecionamento porque o Google indexaria só a raiz. Isso continua valendo: o endereço sem número, que é o canônico e o do sitemap, não redireciona.

## Alternativas

| Opção | Por que não |
|---|---|
| Uma imagem por passo | Seriam 806 imagens, perto de 65 MB, e mais 736 páginas. O ganho sobre a imagem da lição é pequeno. |
| Gerar a imagem na hora do pedido | Exigiria um servidor. |
| Gerar no CI, fora do repositório | O site também é servido direto da pasta, e a revisão perderia a comparação das imagens. |
| Páginas só para compartilhar, com redirecionamento | Dobraria o número de páginas para resolver o que um número no fim do link resolve. |
| Trocar o endereço da barra pelo da página da lição | Quebraria os links com `#` que já circulam. |

## Consequências

- O link copiado da barra de endereço continua com a imagem genérica. Só o botão resolve.
- O repositório ganha cerca de 6 MB. Cada imagem refeita soma perto de 80 KB ao histórico.
- Lição nova precisa de um passo em `OG_STEP` e de `make og`.
- Os aplicativos guardam a prévia por um tempo. Links já compartilhados podem demorar a mudar.
- Falta conferir a prévia no WhatsApp e no LinkedIn, o que só dá para fazer com o site publicado.
- As páginas de incidentes continuam com a imagem genérica.
