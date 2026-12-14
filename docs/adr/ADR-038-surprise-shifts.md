# ADR-038 — Plantões surpresa e incidentes compostos

**Sorteio e primeiro incidente composto locais · 14/12/2026** · [Catálogo](ADR-033-sre-shifts.md) · [Relógio](ADR-004-simulation-engine.md)

## Contexto

Um caso fixo permite memorizar a resposta. Queremos variar causas, momento do alerta e restrições, mantendo a possibilidade de reproduzir cada tentativa.

## Decisão proposta

Definir uma variante por ID, versão e semente. Gerar os eventos externos antes de iniciar o relógio. O aluno começa com um serviço saudável em uma sessão de 15 a 90 minutos. O sorteio só inclui casos validados que caibam no tempo disponível. Se houver alternativas, evitar repetição imediata. Ocultar a causa nos títulos, identificadores públicos e rótulos acessíveis até a investigação.

| Nível | Exercícios candidatos |
|---|---|
| Soft | Pico de tráfego, teto do HPA, CPU insuficiente, capacidade ociosa e métricas ausentes |
| Médio | Conexões do banco, vazamento de memória, regressão de versão, fila RabbitMQ, limites do Karpenter, dimensionamento de recursos e orçamento restrito |
| Hard | Perda de zona, interrupção de máquinas Spot, campanha com crescimento acelerado, banco e infraestrutura simultaneamente, custo descontrolado e recuperação sob teto emergencial |

Os 18 exercícios são candidatos a variantes dos seis grupos da ADR-033. O piloto local oferece sete ambientes com o mesmo sintoma inicial. **Novo plantão** sorteia os outros seis sem reposição. Após esgotar as opções, recomeça excluindo o ambiente atual. O sorteio fica na memória da aba. **Repetir ambiente** conserva os parâmetros e limpa a tentativa. Cada link direto reproduz o estado inicial em uma nova aba. O relógio começa com o alerta já ativo. A prévia 12 testa uma abertura saudável com alerta posterior.

As prévias 08 a 12 da [ADR-033](ADR-033-sre-shifts.md) ficam fora da sequência aleatória. Ao pedir um novo plantão em uma prévia, o aluno volta ao conjunto original.

No ambiente 07, cada hipótese correta fica registrada uma vez. O aluno precisa combinar os diagnósticos de teto do HPA e de conexões do banco. Aumentar o teto primeiro gera um aviso quando a disputa por conexões aparece. Ajustar o pool preventivamente evita esse aviso. As duas ordens devem permitir o encerramento após os testes de compra e a comunicação à equipe.

## Prévia 12 · Campanha surpresa

A versão 1 começa com quatro pods e 120 req/s. O botão **Iniciar monitoramento** aciona o relógio. A primeira amostra do pico dispara o chamado e pausa a reprodução. Antes desse instante não há hipótese, confirmação ou intervenção. O custo inclui o monitoramento. O tempo até o reconhecimento e a primeira estabilidade conta a partir do chamado.

A rota `#sim/oncall/12` inicia a variante 1. **Outra variante** percorre as sementes 1 a 9 com links reproduzíveis como `#sim/oncall/12/2`. Os atrasos alternam entre 30, 45 e 60 segundos simulados. Os picos são 480, 640 ou 720 req/s. O diagnóstico exige distinguir teto de réplicas e métricas ausentes. **Repetir ambiente** mantém a semente. Os nove casos continuam fora do sorteio geral.

## Consequências e aceite

Dois eventos simultâneos compartilham estado, relógio e custo. Resolver apenas uma causa mantém o chamado aberto. Exigir caminho viável, alternativa plausível com consequência diferente e prova de recuperação sob carga. Testar reprodução da semente, alteração de decisão após voltar no tempo e ausência de eventos duplicados. Manter o treino livre disponível.
