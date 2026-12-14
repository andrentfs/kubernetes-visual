# ADR-035 — Impacto no cliente e objetivos de serviço

**Piloto local · 14/12/2026** · [Plantões SRE](ADR-033-sre-shifts.md)

## Contexto

A quantidade de pods prontos não comprova que os clientes conseguem comprar. O desafio precisa de sinais de serviço além dos recursos do cluster.

## Decisão

No [primeiro cenário](../../js/sim/shift.js), cada requisição é uma compra. A carga relativa é a demanda de CPU dividida pela soma dos pedidos dos pods prontos. A taxa de sucesso estimada é 100% até uma carga de 1 e o inverso da carga acima desse valor. Sem rota ou sem pod pronto, o sucesso é zero. A latência p95 ilustrativa em milissegundos é `200 + 3700 × max(0, min(carga, 2) − 0,8)`, arredondada ao inteiro mais próximo.

A cada 15 s, contabilizar as compras recusadas e o intervalo fora da meta com os valores anteriores à decisão. A meta de serviço usa sucesso de pelo menos 99% e p95 de até 500 ms. A estabilidade exige também métricas presentes, CPU de até 80% e nenhuma pendência em quatro amostras consecutivas. Recomeçar a contagem na mudança de fase. Exigir uma compra de teste em cada fase.

### Contagem de compras

O painel e o relatório acumulam as solicitações dos intervalos já transcorridos. Em cada ciclo, o número oferecido é o volume da amostra anterior. As recusas são arredondadas uma vez por ciclo e as conclusões são a diferença. O modelo resolve cada compra no próprio intervalo. A fila representa reconexões internas, sem criar compras adicionais. No instante inicial os totais são zero, mesmo com carga instantânea visível. Sem tráfego ou sem métricas a janela de estabilidade não pode ser completada.

### Conexões simuladas no ambiente 02

A demanda simultânea é o menor valor entre a capacidade dos pools dos pods prontos e metade das req/s, arredondada para cima. Até 96 conexões ficam ativas. O excesso representa espera instantânea. A capacidade didática é `max(0, 6 × ativas − 7 × espera)` em req/s. Usar a maior carga entre CPU e `req/s ÷ capacidade + espera ÷ 50`. Com capacidade zero e demanda positiva, nenhuma compra é atendida. Os coeficientes são fictícios.

Com nove pods e 16 conexões por pod, 48 aguardam e a capacidade cai para 240 req/s. Reduzir o pool a oito dá 72 conexões e 432 req/s de capacidade. Reduzir a quatro limita a capacidade a 216 req/s.

Nos ambientes 02, 07 e 10, a fila de reconexões começa vazia. Cada ciclo acumula uma tentativa por conexão em espera e drena `floor(max(0, capacidade − req/s) × 15 / 6)` tentativas. A fila fica entre 0 e 96. Enquanto houver fila, a carga mínima é `1 + fila / 96`. O relatório registra o pico da fila. Esse contador didático representa reconexões e fica separado do total de compras recusadas.

### Novas verificações de recuperação

- **Ambiente 05.** A v2 começa com uma ocorrência de OOMKilled. A cada 15 s, um contêiner representativo passa por 128, 176, 224 e 272 Mi de demanda. Ao exceder o limite de 256 Mi, o modelo simula um ciclo de falhas com carga relativa mínima de 2 e reinicia o contêiner no ciclo seguinte. Reiniciar manualmente ou mudar a versão recomeça a janela de estabilidade. A v1 mantém 128 Mi. Esses valores servem ao exercício e não simulam o consumo de RAM de cada node.
- **Ambiente 06.** O Service envia para 8080 e o processo escuta em 80. Enquanto houver divergência, o tráfego entregue é zero, as compras falham e o modelo usa a latência máxima como tempo de espera. A demanda oferecida continua em 560 req/s. Restaurar o caminho aciona a reconciliação do HPA para 14 pods. Verificar o serviço depois da chegada dos nodes.
- **Ambiente 07.** A 480 req/s, seis pods usam 160% dos pedidos de CPU. Com 12 pods a CPU cai para 80%, mas 16 conexões por pod geram 96 esperas. Um pool de oito em 12 pods respeita as 96 vagas. O aluno pode limitar conexões primeiro e evitar a fila. A recuperação exige as mesmas metas nas duas ordens.

## Consequências

Os valores são estimativas sintéticas do cenário. O p95 não é calculado de uma distribuição observada. O tempo fora da meta não equivale ao consumo de um orçamento mensal de erros. Uma etapa posterior deverá definir a janela, o denominador de solicitações válidas e o tratamento de períodos sem dados antes de exibir esse orçamento.

## Aceite

Com 900 req/s e 12 pods de 250m, reproduzir 66,7% de sucesso e 2790 ms. Com 23 pods prontos, reproduzir 100% e 200 ms. Uma amostra isolada e a perda da telemetria não podem confirmar recuperação.
