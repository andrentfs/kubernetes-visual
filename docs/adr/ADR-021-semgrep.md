# ADR-021 — Análise estática no Docker e no CI

**Implementada localmente em 12/12/2026** · [ADR-001](ADR-001-docker-first.md)

## Contexto

O primeiro relatório do Semgrep continha 347 avisos. Seis apontavam para o terminal simulado. Os outros 341 vinham de 69 links canônicos, 204 alternativas de idioma e 68 ícones. Esses links não carregam código ou folhas de estilo. Remover as URLs absolutas prejudicaria a descrição das páginas para buscadores.

## Decisão

Usar `make semgrep` localmente e no GitHub Actions. Qualquer achado, erro de análise ou execução sem alvos reprova a verificação. A imagem é fixa, e os pacotes de regras são atualizados pelo registro do Semgrep.

Substituir apenas a regra genérica `html.security.audit.missing-integrity.missing-integrity` pela [regra local de integridade](../../.semgrep/integrity.yml). Ela exige o atributo de integridade em scripts e links externos, com exceções para metadados canônicos, ícones e alternativas de idioma. Os [casos de teste](../../.semgrep/integrity.html.txt) incluem uma folha de estilo alternativa, que continua sujeita à verificação. O analisador verifica a presença do atributo. A validação do conteúdo contra o hash cabe ao navegador.

Servir a JetBrains Mono variável do Google Fonts pelo próprio site. O arquivo latino WOFF2 da versão 24 atende aos quatro pesos usados na interface. A licença acompanha a fonte. O teste de navegador confere o carregamento em uma requisição local.

No terminal, usar comparações literais para o filtro de linhas e o nome do Deployment. Criar nós de texto e elementos de destaque para que comandos e respostas permaneçam texto.

## Consequências

A equipe precisa acompanhar atualizações da fonte e da regra local. Uma mudança nos pacotes remotos pode reprovar o CI mesmo com a imagem fixa. O GitHub Pages continua publicando a partir da main independentemente do resultado da análise.
