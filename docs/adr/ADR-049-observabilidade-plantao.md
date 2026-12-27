# ADR-049 — Observabilidade do plantão no terminal

27/12/2026 · Aceita e implementada localmente · [Índice de decisões](README.md)

## Pergunta

Como mostrar o efeito das intervenções no plantão da [ADR-048](ADR-048-debates-laboratorio.md) e permitir que o aluno revise tentativas que falharam, sem revelar a causa do próximo incidente?

## Debate e alternativas

- GPT-6.3 Astra propôs mostrar o caminho HTTP e registrar as mudanças observadas no cluster. Uma linha do tempo restrita às mudanças esconderia tentativas sem efeito.
- Claude Haiku 5.5 sugeriu manter os comandos em um registro separado para reconstruir o raciocínio. O terminal já tem histórico temporário. Duplicá-lo no relatório também copiaria valores digitados pelo aluno.
- Gemini 4 Hydrogen destacou que opções e alvos ajudam a explicar resultados idênticos. Propôs mascarar dados sensíveis. Descartamos essa opção porque o simulador não identifica com segurança todos os valores sensíveis em argumentos e comandos compostos.

## Decisão

Astra incorporou as objeções mantendo erros, verificações e operações reconhecidas mesmo quando nenhuma métrica muda. A linha do tempo guarda o tempo decorrido, o alerta ativo, o tipo de evento, a operação quando reconhecida e as diferenças observadas. O alerta identifica a etapa do exercício. Uma intervenção pode afetar qualquer serviço. Argumentos e saída ficam fora desse registro.

O [simulador](../../js/lab/oncall.js) mede cada trecho de client → checkout → payments, além de réplicas disponíveis, Pods prontos e endpoints. Sem Pod de origem, a sonda indica “sem origem”. O [painel](../../js/lab/ui.js) distingue a resposta HTTP dos requisitos de recuperação. A primeira etapa conserva sua última leitura antes da injeção da segunda falha. A pontuação permanece a da ADR-048.

## Limites e evidências

O histórico mantém os últimos 80 eventos em memória por plantão. As leituras inicial e mais recente de cada etapa sobrevivem ao descarte de eventos. As medições ocorrem em alertas, comandos, salvamentos e verificações. Não medimos latência nem atribuímos causalidade a cada comando. A linha do tempo não permite reconstruir um comando completo.

O [teste unitário](../../tests/unit/lab.test.mjs) verifica uma tentativa com erro, a omissão do argumento, o aumento de zero para dois Pods prontos, a separação das etapas e o limite de eventos. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) exercitam o painel em português e inglês, o relatório e a repetição. O ganho pedagógico e a economia de tokens ainda não foram medidos.
