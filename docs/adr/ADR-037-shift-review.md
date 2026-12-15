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

## Comparação local de tentativas · 14/12/2026

Ao repetir um plantão concluído, guardar na memória da aba apenas os valores de reconhecimento, primeira estabilidade, tempo fora do SLO, compras recusadas, gasto acumulado, tempo acima do teto e atualizações inconsistentes. O botão **Repetir e comparar** reinicia o ambiente e leva ao início do exercício. O controle **Repetir ambiente** também preserva essa referência quando o chamado já foi encerrado.

A chave combina ambiente, versão e semente. Uma tentativa parcial não substitui a referência. Na próxima conclusão, apresentar o resultado anterior, o atual e a diferença com sinal. O gasto usa quatro casas decimais em dólares para distinguir intervalos curtos. A comparação não atribui nota geral. Um custo menor pode vir acompanhado de mais compras recusadas.

Recarregar a página descarta as referências. O comparativo fica fora do prompt de IA, do backup e do histórico de aprendizagem. A tentativa atual continua com o relatório independente.

## Evidências desta tentativa

O relatório mostra a investigação, causas confirmadas sem duplicação, teste de compra no pico, verificação atual em carga normal, destinatários avisados e tempo acima do orçamento. Ao voltar na linha do tempo, o cálculo considera apenas o trecho ativo. O resumo é calculado em memória e dispensa IA. Nenhum ponto é enviado ao painel.

Os [testes do simulador](../../tests/unit/shift.test.mjs) cobrem o recálculo e os [testes de navegador](../../tests/e2e/shift.spec.mjs) verificam o relatório e os avisos.
