# ADR-055 — Central de operações SRE

27/12/2026 · Implementação local · [Índice de decisões](README.md)

## Pergunta

Como relacionar as ações no terminal com o estado dos serviços e permitir uma investigação sem pistas explícitas nos [121 pares de incidentes](ADR-054-incidentes-plantao.md)?

## Debate

- GPT-6.3 Astra propôs tornar o caminho HTTP interativo e preservar uma leitura por evento para reconstruir o que aconteceu entre a falha e a recuperação.
- Claude Opus 5.6 recomendou limitar a interação aos três nós existentes. Selecionar um nó não deve disparar comandos. Defendeu conservar métricas brutas e esconder o código do cenário, as sugestões e os indicadores derivados da correção no modo investigação.
- Gemini 4 Neon propôs distinguir os três estados da sonda por forma e texto, permitir navegação por teclado e verificar se atributos acessíveis revelam dicas. Também sugeriu filtrar o histórico por comando.

## Decisão

A topologia representa client → checkout → payments. Selecionar um nó exibe detalhes sem modificar o cluster. Cada evento preserva as leituras de HTTP, réplicas disponíveis, Pods e endpoints dos dois serviços. O gráfico usa duas faixas em ordem de ocorrência. Cada posição representa um evento, mesmo quando vários têm o mesmo horário. Uma sonda sem origem indica que a requisição não pôde ser iniciada.

Mantemos o limite de 80 eventos em memória da [ADR-049](ADR-049-observabilidade-plantao.md). Cada leitura independe das anteriores. O controle de seleção permite percorrer os eventos do plantão e do relatório. Preferimos preservar a ordem entre intervenções e verificações a filtrar por verbo, o que poderia esconder a passagem ao segundo alerta. Não coletamos argumentos nem a saída do terminal no gráfico.

A investigação é opcional e funciona com sorteio comum e [treino adaptativo](ADR-053-treino-adaptativo.md). As metas e os sintomas continuam disponíveis. O painel omite o comando de inspeção automática, o componente indicado pelo alerta e as sugestões de [recuperação parcial](ADR-050-recuperacao-parcial.md) durante o exercício. A correção continua disponível após o encerramento, com a revisão da [ADR-051](ADR-051-post-mortem-plantao.md).

Os [resumos locais](ADR-052-historico-plantao.md) recebem o campo opcional `investigation: true`. As comparações separam plantões com e sem orientação. Registros anteriores continuam válidos. O cálculo de reforço considera as duas modalidades.

## Limites e evidências

O gráfico mostra observações após ações no simulador. Não permite calcular disponibilidade percentual por tempo nem inferir interrupções entre duas leituras. A proximidade entre um comando e uma mudança não comprova causalidade. A investigação reduz pistas explícitas e mantém as alternativas de diagnóstico. Não é um ambiente de prova inviolável.

GPT-6.2 Sol implementou a [interface](../../js/lab/ui.js) e os [estilos](../../css/app.css). Astra integrou o [motor](../../js/lab/oncall.js), revisou e escreveu [testes unitários](../../tests/unit/lab.test.mjs) de retenção e compatibilidade e [testes de navegador](../../tests/e2e/lab.spec.mjs) para o gráfico, teclado, investigação e uso em tela estreita. A eficácia pedagógica não foi medida.
