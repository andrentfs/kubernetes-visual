# ADR-014 — Histórico local de aprendizagem

**Implementada localmente em 12/12/2026** · [Revisão adaptativa](../adaptive-review.md) · [ADR-008](ADR-008-retrieval-and-spaced-review.md)

## Contexto

A revisão espaçada guarda totais e a última data. Esses dados não permitem reconstruir a ordem das respostas antigas.

## Decisão

Manter o formato da ADR-008. Registrar no navegador os últimos 2.000 resultados locais com competência, instante e resultado. Incluir respostas das aulas, revisão, questões respondidas dos simulados e transições do laboratório. Uma omissão no simulado continua seguindo as regras de pontuação da prova. Guardar apenas identificadores e resultados, sem transcrições.

## Consequências

Os totais anteriores continuam disponíveis. A linha do tempo começa na instalação desta versão. O armazenamento é local a cada navegador e origem.
