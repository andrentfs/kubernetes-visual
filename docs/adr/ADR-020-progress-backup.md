# ADR-020 — Backup e restauração do progresso

**Implementada localmente em 12/12/2026** · [Revisão adaptativa](../adaptive-review.md) · [ADR-008](ADR-008-retrieval-and-spaced-review.md)

## Contexto

O progresso local pode se perder ao mudar de navegador ou domínio.

## Decisão

Exportar um JSON versionado com lições concluídas, checklist, melhores notas, cartões, resultados locais e sessões de IA. Validar a estrutura e as referências antes de mostrar uma prévia. Substituir apenas essas chaves após confirmação, com restauração dos valores anteriores em caso de falha de escrita.

## Consequências

Tentativas de prova em andamento e preferências do navegador ficam fora do arquivo. O backup pode conter relatos pessoais e deve ser guardado pelo estudante. O armazenamento local não oferece transações entre abas.
