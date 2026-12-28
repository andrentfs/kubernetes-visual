# ADR-064 — Diagnóstico de incidentes do HPA no terminal

**28/12/2026 · Implementação local, validação remota pendente**

## Pergunta e debate

Como distinguir ausência de métrica, falta de espaço no nó e esgotamento da escala quando o checkout não atende à meta de CPU?

O GPT-6.3 Astra propôs três incidentes independentes no pico da [ADR-058](ADR-058-capacidade-hpa.md) com avaliações separadas para diagnóstico e recuperação. O Gemini 4 Neon apontou que o cenário original combina ausência de request de CPU com reserva de 3 GiB por Pod. Também observou que elevar o máximo de réplicas violaria a configuração exigida e sugeriu fixar a hipótese antes da primeira edição. O GPT-6.2 Sol implementou o motor e a interface em escopos separados. O Astra integrou os cenários, preparou os testes e registrou a decisão.

## Escolha

Em **Praticar → Capacidade e HPA no terminal → Diagnosticar incidentes do HPA**, o aluno recebe três alertas em ordem aleatória, sem repetição. Cada sessão inicia com recursos próprios e demanda de 1.200 mCPU. O [motor](../../js/lab/capacity.js) cria o Deployment com a configuração de cada caso para evitar eventos de uma correção artificial.

| Causa inicial | Configuração | Evidência esperada no terminal |
| --- | --- | --- |
| Métrica indisponível | Sem request de CPU, 256 MiB por Pod | Utilização desconhecida no HPA |
| Falta de memória para agendamento | 500 mCPU e 3 GiB por Pod | Quatro desejadas, duas prontas e duas pendentes com Insufficient memory |
| Teto de réplicas | 100 mCPU e 256 MiB por Pod | Seis prontas, utilização de 200% para alvo de 60% |

A primeira hipótese enviada conta para o diagnóstico e permanece registrada ao reiniciar o caso. A [interface](../../js/lab/ui.js) permite verificar a recuperação várias vezes. Para avançar, o aluno precisa recuperar o serviço, mesmo que tenha identificado a causa corretamente. Uma hipótese incorreta não impede a recuperação. O relatório compara as leituras do pico antes e depois do reparo e a rodada termina com o total de diagnósticos corretos.

Preservamos a meta de 60%, o intervalo de duas a seis réplicas e os critérios de recursos, disponibilidade e carga da ADR-058. O exercício aceita múltiplos dimensionamentos. A comparação da [ADR-059](ADR-059-comparacao-pico.md) inspirou a apresentação das evidências. As regras temporais da [ADR-063](ADR-063-hpa-integrado.md) continuam no relatório de capacidade, fora dos incidentes.

## Alternativas e limites

- Aumentar o teto é uma possibilidade operacional em outros ambientes. Neste treino, a restrição de seis réplicas permite praticar ajustes de requests e limits com capacidade fixa.
- A hipótese é solicitada antes da correção, mas o terminal continua editável. Bloquear a primeira mutação exigiria controlar também editores, arquivos e comandos compostos. A pontuação mede a primeira resposta enviada e não comprova que o diagnóstico precedeu o reparo.
- O aluno pode observar o estado do cluster por vários comandos. O exercício avalia o resultado sem exigir uma sequência exata ou pontuar o uso de comandos específicos.
- Cada rodada é temporária. Voltar ao exercício comum inicia uma nova tentativa. O cenário não mede latência, tráfego real ou eficácia pedagógica.

## Evidências e validação

Os [testes unitários preparados](../../tests/unit/lab.test.mjs) especificam os três sintomas, correções alternativas, isolamento e preservação da hipótese. Os [testes de navegador preparados](../../tests/e2e/lab.spec.mjs) cobrem uma rodada em português e inglês, incluindo o terminal e a tela de 360 px. Os números da tabela são expectativas do modelo. A validação deve ocorrer em runners hospedados do GitHub Actions na revisão que incluir as ADRs 063 e 064, sem deploy.
