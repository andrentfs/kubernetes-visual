# ADR-048 — Do treino individual ao plantão SRE no terminal

**Implementada localmente · registro retrospectivo de 27/12/2026** · Complementa a [ADR-043](ADR-043-practical-lab.md), a [ADR-045](ADR-045-concepts-and-misconceptions.md) e a [ADR-047](ADR-047-cka-gaps.md).

Esta síntese reúne cinco debates entre GPT-6.3 Astra, Claude Opus 5.6 e Gemini 4 Hydrogen. Os nomes abaixo indicam quem propôs ou contestou cada opção. O Astra coordenou a integração. A partir das missões, concentrou a implementação e os testes por preferência do responsável pelo projeto.

## 1. Como reduzir a repetição sem empobrecer a prova?

**Debate.** Claude observou que provas consecutivas repetiam muitas das 16 tarefas, mesmo depois de o aluno ver as soluções. Propôs priorizar as ausentes da prova anterior. Gemini apontou que, em bancos pequenos, isso tornaria parte da prova previsível. Também questionou misturar o histórico do sorteio com o backup de notas.

**Decisão.** O Astra manteve as cotas por domínio e priorizou competências diferentes. Entre opções equivalentes, o sorteio favorece tarefas ausentes da última prova concluída da mesma certificação. O histórico entra como argumento do sorteio. Só os IDs ficam no navegador, separados das notas. Algumas repetições são intencionais quando uma competência tem poucos exercícios.

**Evidência.** Na simulação local de 3.000 pares por certificação, a média de tarefas repetidas caiu de 10,7 para 8,0 na CKA, de 11,6 para 8,4 na CKAD e de 12,0 para 9,1 na CKS. A medição antecede as quatro tarefas da seção 2. Os [testes do sorteio](../../tests/unit/lab.test.mjs) verificam diversidade e cotas no banco atual.

### Quando uma conferência errada deve contar?

Gemini identificou que o treino registrava apenas a resolução e sugeriu registrar cada falha após um novo comando. Claude observou que uma única falha já interrompe a sequência de retenção e que várias conferências podem representar uma única tentativa.

O Astra adotou **um erro por abertura**, após um comando e antes da primeira resolução. Conferir o estado inicial ou recomeçar não acrescenta erros. A resolução posterior registra o uso de ajuda. A regra aparece junto ao botão Conferir. [Implementação](../../js/lab/ui.js) · [Teste do histórico](../../tests/e2e/lab.spec.mjs) · [Cálculo da retenção](../../js/recall/study.js).

## 2. O que vale a pena simular?

**Debate.** Claude implementou uma parte da Gateway API para avaliar a rota pelo destino das requisições. Gemini defendeu usar evidências locais quando o aluno precisa interpretar a saída de ferramentas externas e corrigir o cluster. O Astra propôs ensinar a leitura de uma CRD sem prometer um servidor capaz de instalar tipos arbitrários.

**Decisão.** Quatro tarefas ampliaram o banco de 60 para 64. A escolha depende do que o aluno deve demonstrar.

| Tarefa | Evidência de conclusão | Limite |
|---|---|---|
| HTTPRoute | Host, vínculo com o Gateway e escolha do Service por caminho, inclusive a diferença entre `/cart` e `/cartoon` | Tipos habilitados só na sessão da tarefa. Sem controlador real |
| CRD | YAML de uma instância com grupo, versão, tipo, namespace e campos corretos | Sem instalação dinâmica de CRDs |
| Falco | Identificação do Deployment e correção do contexto de segurança | Alerta simulado |
| Imagens | Atualização da imagem corrigida e redução a zero das réplicas sem correção disponível | Relatório fictício, sem varredura real |

A implementação cobre parte das lacunas da ADR-047. O registro dinâmico de CRDs, CNI e Operators continua em aberto. [Tarefas](../../data/lab/tasks.js) · [Testes de Gateway](../../tests/unit/lab-gateway.test.mjs) · [Referências e limites](../lab-references.md).

## 3. Como distinguir diagnóstico de recuperação?

**Debate.** Claude propôs exigir uma hipótese verificável antes de liberar a correção. Gemini alertou que um formulário rígido incentiva palpites e que testar só HTTP não diferencia falhas de aplicação e de roteamento. O Astra priorizou manter o terminal livre para investigar e corrigir.

**Decisão.** O terminal mostra evidências iniciais. Antes de verificar a recuperação, o aluno registra a causa provável e prevê o efeito de corrigir só o Deployment. A hipótese inicial fica no relatório. Errar a hipótese não impede recuperar o serviço. As variantes A e B compartilham o sintoma, mas exigem reparos diferentes.

**Evidência.** Os [testes de missão](../../tests/unit/lab.test.mjs) mostram que corrigir apenas o Deployment deixa HTTP indisponível e que uma réplica pode responder sem atender ao objetivo de duas. Os [testes no navegador](../../tests/e2e/lab.spec.mjs) cobrem recuperação com diagnóstico incorreto.

## 4. Como aumentar a dificuldade sem misturar as causas?

**Debate.** Claude sugeriu DNS, NetworkPolicy, escala e armazenamento, deixando por último a intervenção com risco de perda de estado. Gemini questionou a ordem entre rede e capacidade e pediu uma prova de que os dados antigos sobreviveram. O Astra manteve a sequência e isolou cada missão em um cluster novo.

**Decisão.** O aluno pode escolher qualquer um dos seis cenários. Em DNS, os endpoints existem mesmo com falha na resolução. Em rede, liberar o cliente exige manter o visitante bloqueado. Em escala, HTTP já funciona antes do reparo. Em armazenamento, o aluno deve recuperar um pedido do volume original.

**O que mudou durante os testes.** Um PVC em exclusão ainda aparecia como `Bound`. A correção passou a rejeitar PV ou PVC com exclusão iniciada e a conferir a identidade do par e o conteúdo recuperado. O arquivo é simulado e existe apenas naquela sessão. [Leitura do volume](../../js/lab/kubectl.js) · [Testes de casos incompletos](../../tests/unit/lab.test.mjs).

## 5. O que deve valer pontos no plantão?

**Debate.** O Astra propôs duas falhas sorteadas no mesmo cluster. Claude defendeu só disparar a segunda após confirmar a recuperação da primeira e evitar premiar rapidez. Gemini priorizou medir os dois trechos da dependência antes de avaliar a intervenção.

**Decisão.** Em **Praticar → Plantão SRE no terminal**, há nove pares de falhas. As sondas acompanham `client → checkout → payments`. A falta de um Pod de origem é distinguida de uma requisição que falhou. Cada etapa concede até três pontos pelo primeiro diagnóstico, pela recuperação e por recuperar sem degradar o outro serviço. A meta opcional de dez minutos não afeta a nota. É possível repetir o mesmo par.

**Limites.** As sondas são simuladas. A observação após comandos e gravações pode perder falhas transitórias dentro de um comando composto. Só o identificador do sorteio fica no navegador. [Motor do plantão](../../js/lab/oncall.js) · [Testes dos nove pares](../../tests/unit/lab.test.mjs) · [Relatório e relógio](../../tests/e2e/lab.spec.mjs).

## Quando revisitar

- Repetir a medição de diversidade quando o banco de tarefas mudar significativamente.
- Observar com alunos se a primeira conferência incorreta representa uma tentativa ou uma exploração dos critérios.
- Verificar se os alunos conseguem explicar por que o HTTP pode voltar antes da recuperação completa.

Os testes locais verificam o comportamento do simulador. A eficácia pedagógica dessas escolhas ainda precisa ser observada com alunos.
