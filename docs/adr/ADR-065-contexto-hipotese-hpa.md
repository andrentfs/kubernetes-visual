# ADR-065 — Momento da primeira hipótese no diagnóstico do HPA

**29/12/2026 · Implementação preparada para validação remota**

## Pergunta e participantes

Como diferenciar a hipótese registrada durante a investigação de uma resposta enviada depois de alterar ou recuperar o checkout, preservando o trabalho no terminal?

A [ADR-064](ADR-064-diagnostico-hpa.md) separou acerto e recuperação, mas admitia reparar o serviço antes de responder. O GPT-6.3 Astra propôs comparar duas abordagens. Uma sessão descartável separaria a investigação do reparo. A outra manteria o terminal e registraria as mudanças observadas antes da resposta.

O Gemini 4 Neon observou que trocar de sessão apagaria arquivos, histórico e saídas de comandos sem impedir tentativas anteriores. Preferiu bloquear escritas no cluster até receber a hipótese e sugeriu, como alternativa, observar as alterações efetivas, inclusive reversões. O GPT-6.2 Sol implementou o motor e a interface em tarefas separadas. O Astra integrou as mudanças e preparou a cobertura de testes.

## Decisão

Mantivemos uma sessão por caso. Na [interface](../../js/lab/ui.js), **Registrar hipótese** fixa a primeira escolha e o contexto correspondente. **Verificar recuperação** avalia o estado atual. As duas etapas continuam separadas mesmo quando o serviço já foi corrigido. O resumo mostra o diagnóstico de cada incidente, o total de acertos e, separadamente, quantas hipóteses antecederam uma alteração observada. O momento da resposta não muda a pontuação.

O [motor](../../js/lab/capacity.js) observa o Deployment e o HPA chamados checkout no namespace shop. Após o preparo do pico, guarda a identidade, a versão e a especificação desses objetos. Compara as leituras após comandos, salvamentos no editor e envio da hipótese. Uma versão diferente permite reconhecer uma escrita seguida de reversão mesmo quando a especificação volta ao valor inicial.

| Contexto registrado | Condição na primeira resposta |
| --- | --- |
| Antes de alteração observada | Nenhuma mudança detectada nos dois objetos e recuperação pendente |
| Após alteração observada | Houve mudança e a recuperação continua pendente |
| Após recuperação | Os critérios de recuperação já foram cumpridos |

Recomeçar um caso limpa o cluster e preserva a escolha e o contexto registrados. Se o aluno ainda não respondeu, o reinício mantém a indicação de alteração anterior. Repetir a rodada inicia um novo registro.

## Alternativas e limites

- Bloquear escritas obrigaria a distinguir investigação de intervenção em todas as vias de alteração do simulador. Mantivemos a liberdade de experimentar e explicitamos a ordem observada.
- Filtrar nomes de comandos perderia salvamentos do editor e poderia classificar uma simulação com dry-run como alteração.
- O indicador abrange os dois objetos monitorados, inclusive alterações de metadados que mudam sua versão. Não é uma auditoria de todos os comandos, arquivos, Pods ou nós. Ele não comprova como o aluno chegou à resposta.
- O histórico pertence à rodada em memória. Não há armazenamento de comandos ou resultados adicionais entre sessões.

## Evidências e validação

A [execução da base bfb0a48](https://github.com/andrentfs/kubernetes-visual/actions/runs/52442413295) validou as ADRs 063 e 064 na main. Esta revisão acrescenta [testes do motor](../../tests/unit/lab.test.mjs) para consultas, dry-run, editor, reversão, exclusão, reinício e recuperação antecipada. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) exercitam as três situações, a preservação do terminal e o resumo em português e inglês a 360 px. A validação da ADR-065 depende de execução na nuvem em branch autorizada.
