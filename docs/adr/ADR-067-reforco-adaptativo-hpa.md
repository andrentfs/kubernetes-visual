# ADR-067 — Reforço adaptativo para incidentes do HPA

**29/12/2026 · Decisão implementada**

## Pergunta e debate

Como oferecer prática adicional quando o mesmo diagnóstico volta a falhar sem revelar a causa do próximo alerta ou distorcer a avaliação?

O GPT-6.3 Astra propôs usar os erros das últimas cinco rodadas completas para oferecer dois casos em ordem aleatória. O Gemini 4 Neon observou que erros antigos podem manter uma recomendação depois de o aluno melhorar. Sugeriu exigir um erro nas duas rodadas mais recentes, ocultar o convite após o reforço, manter todas as hipóteses disponíveis e guardar apenas identificadores locais. O GPT-6.2 Sol implementou a seleção e a interface em tarefas separadas. O Astra integrou o armazenamento opcional, a suspensão do convite e os testes.

## Decisão

A rodada normal da [ADR-064](ADR-064-diagnostico-hpa.md) mantém os três incidentes sem repetição. Ao abrir o resumo de uma rodada completa, o [motor](../../js/lab/capacity.js) registra as causas dos diagnósticos incorretos. Uma rodada perfeita conta como uma lista vazia. Sair antes do resumo não altera o histórico.

O reforço aparece quando uma causa acumula pelo menos dois erros nas últimas cinco rodadas normais, incluindo um nas duas mais recentes. Dois acertos consecutivos nessa causa suspendem a indicação. Entre causas elegíveis, prevalece a mais frequente, depois a de erro mais recente. Se o empate persistir, a ordem é métrica, memória e teto de réplicas.

A [interface](../../js/lab/ui.js) oferece o reforço na entrada do exercício de capacidade e no resumo. O par contém o foco e uma das outras duas causas, sorteados em ordem aleatória. As três hipóteses permanecem disponíveis. O foco e sua frequência aparecem somente no resumo do reforço, junto com o [momento da hipótese](ADR-065-contexto-hipotese-hpa.md) e as [leituras por incidente](ADR-066-evidencias-hipotese-hpa.md).

Como no [treino do plantão SRE](ADR-053-treino-adaptativo.md), a prática dirigida não entra no cálculo. Concluir o par oculta o convite até outra rodada normal completa ou até reabrir o exercício. Essa suspensão fica em memória.

## Privacidade e limites

- Por padrão o histórico dura enquanto a tela de capacidade permanece aberta. Salvar no navegador é opcional. A chave local `k8s-hpa-training-v1` guarda até cinco listas de causas erradas. Como cada rodada cobre os três casos, também é possível inferir quais foram acertados.
- O histórico não inclui comandos, horários, hipóteses escolhidas ou leituras. Limpar remove apenas o registro de HPA e desativa o salvamento. Uma falha ao gravar mantém o treino em memória e gera um aviso.
- Descartamos escolher sempre o último erro, que pode ser isolado. Repetir apenas uma causa facilitaria adivinhar a resposta. O caso de contraste reduz essa pista, mas os valores fixos dos incidentes ainda favorecem a memorização.
- O momento da resposta continua separado da precisão. Considerar a intervenção prévia como erro mudaria a pontuação da ADR-065. Os limiares são escolhas didáticas e ainda não medimos ganho de aprendizagem.

## Evidências

A [execução de 92ab240](https://github.com/andrentfs/kubernetes-visual/actions/runs/52447677790) validou a base da ADR-066. Os [testes unitários](../../tests/unit/lab.test.mjs) desta decisão cobrem registros inválidos, limite de cinco rodadas, recorrência, desempate e seleção do par. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) exercitam português e inglês a 360 px, ativação e exclusão do histórico, gravação bloqueada e isolamento do reforço. Consulte as [execuções da branch de CI](https://github.com/andrentfs/kubernetes-visual/actions/workflows/ci-cd.yml?query=branch%3Aci%2Fadr-067).
