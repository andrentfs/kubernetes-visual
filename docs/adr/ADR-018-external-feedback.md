# ADR-018 — Avaliação externa em JSON

**Implementada localmente em 12/12/2026** · [Revisão adaptativa](../adaptive-review.md) · [ADR-008](ADR-008-retrieval-and-spaced-review.md)

## Contexto

Texto gerado por um modelo pode conter avaliações erradas, campos inesperados ou marcação.

## Decisão

Validar esquema e versão, sessão pendente, modalidade, competências selecionadas, lição, dimensão, limites e resultados. Mostrar a prévia escapada e exigir confirmação. Revalidar antes da gravação e consumir o identificador uma única vez. Calcular totais pelos exercícios.

## Consequências

O identificador relaciona o retorno ao plano, sem autenticar a autoria. O relato pode ser excluído e não altera resultados locais.
