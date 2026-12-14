# ADR-037 — Relatório do plantão e análise opcional com IA

**Piloto local · 14/12/2026** · [Histórico de estudo](ADR-014-learning-history.md)

## Contexto

O resultado final pode esconder atrasos, gastos desnecessários e atualizações imprecisas. O aluno precisa revisar a sequência de decisões.

## Decisão

Reconstruir o relatório a partir do estado da tentativa e dos eventos da linha do tempo. Incluir reconhecimento, primeira estabilidade, impacto nas compras, custo, respostas inconsistentes e sequência de ações. Usar tempos individuais por incidente. Uma média requer múltiplos casos. A expiração do tempo permite um resumo parcial, sem atribuir sucesso.

Ao escolher **Preparar análise com IA**, apresentar um prompt selecionável com dados do simulador. Tanto o relatório final quanto o parcial oferecem **Copiar**, **Enviar ao ChatGPT** e **Enviar ao Claude**. A prévia inclui a situação, os destinatários fictícios e a avaliação das evidências. O texto livre fica fora do prompt.

O [compartilhamento usado pelo curso](../../js/ai-share.js) pede confirmação antes de copiar e abrir o provedor. O endereço pode ficar no histórico. Se o texto ultrapassar 7.000 caracteres ou o endereço passar de 12.000 caracteres, copiar o prompt completo e abrir uma conversa vazia. Se a cópia falhar, selecionar o texto para cópia manual. A revisão do plantão é independente do contrato de importação de avaliações do curso.

## Consequências e aceite

A tentativa fica na memória da aba. Reiniciar descarta o relatório. A navegação pelo tempo recompõe a sequência válida. Testar comunicação prematura, encerramento correto, relatório parcial e geração de prompt em PT e EN. A integração com Meu desempenho depende de competências e regras de deduplicação validadas. O piloto não registra pontos nem retenção.
