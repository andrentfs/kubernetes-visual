# ADR-019 — Painel de evolução e plano diário

**Implementada localmente em 12/12/2026** · [Revisão adaptativa](../adaptive-review.md) · [ADR-008](ADR-008-retrieval-and-spaced-review.md)

## Contexto

Quem retorna ao curso precisa de uma próxima ação e de uma forma de conferir o progresso.

## Decisão

Integrar o plano à tela de revisão. Exibir a evidência, a dimensão e o motivo de cada prioridade, o histórico recente e os resultados externos em áreas distintas. Permitir treinar sem IA ou selecionar uma sessão externa.

Manter a geração disponível mesmo com a lista vazia. Mostrar a última lição concluída ou a introdução como sugestão explícita e usar essa sugestão apenas quando nenhum tema estiver selecionado. A seleção manual entra na sessão em um único passo.

## Consequências

A tela usa o idioma do curso e carrega sob demanda. Na ausência de evidências oferece um ponto de partida, sem inventar dificuldades.
