# ADR-008: Perguntas durante a lição, revisão espaçada e treino para KCNA/KCSA

- **Status local em 14/12/2026** · Implementada nos sete módulos, com revisão e simulados. O plano abaixo preserva as decisões iniciais.
- **Data:** 04/12/2026
- **Decide:** André Luiz
- **Relacionados:** [ADR-002](ADR-002-file-structure.md) (scripts clássicos, sem build), [ADR-005](ADR-005-lesson-pages.md) (páginas por lição), revisão espaçada já usada no WSO2 MI Visual (andrentfs/wso2-mi)

## Contexto

Hoje a lição é uma sequência de passos para **assistir e ler**: diagrama animado, texto e, no fim, a próxima lição. A única hora em que a pessoa precisa lembrar de algo sozinha é nos simulados KCNA/KCSA, que ficam numa área separada e não voltam ao conteúdo das lições.

Três achados de pesquisa sustentam a proposta (consultados em 04/12/2026):

1. **Testar ensina, além de medir.** Em Roediger & Karpicke (2006, *Psychological Science* 17(3), 249–255), quem fez testes lembrou bem mais depois de 2 dias e de 1 semana do que quem releu o material. No teste feito 5 minutos depois, reler saiu na frente. E reler deixou os alunos mais confiantes, mesmo lembrando menos.
2. **Espaçar ajuda, e o intervalo ideal cresce com o tempo que se quer lembrar.** A meta-análise de Cepeda et al. (2006, *Psychological Bulletin* 132(3), 354–380) reuniu 839 medições, em 317 experimentos de 184 artigos. Conclusão: o intervalo entre revisões que dá a melhor retenção aumenta conforme aumenta o prazo até a prova.
3. **Prever antes de ver ajuda, principalmente quando a previsão está errada.** Em Brod, Hasselhorn & Bunge (2018, *Learning and Instruction* 55, 22–31), gerar uma previsão melhorou o aprendizado. A surpresa ao ver o resultado só apareceu quando havia uma previsão antes, e quanto maior a surpresa, mais se aprendeu.
4. **Prever não é chutar.** A revisão de Brod (2021, *Psychonomic Bulletin & Review*, doi:10.3758/s13423-021-01904-1) explica que o ganho vem de aumentar a surpresa diante de um resultado inesperado. Isso pede alguma familiaridade com o material; sem ela, a previsão vira palpite. Nenhum desses estudos dá um número ideal de previsões por aula.

Também queremos que quem estuda no site chegue **afiado aos simulados KCNA e KCSA**. Os simulados já existem (30 questões de cada prova, com o peso de cada domínio tirado do currículo oficial da CNCF, `cncf/curriculum@f5ab45e`, conferido em 29/11/2026), mas ficam isolados das lições.

Restrições do projeto:

- **Infraestrutura:** GitHub Pages, sem backend e sem serviço pago.
- **Código:** scripts clássicos sem build (ADR-002).
- **Idiomas:** PT e EN com paridade testada.
- **Conteúdo:** nada de fatos novos sem fonte.
- **Animação:** os diagramas sempre animam.
- **Plataforma:** tudo precisa funcionar no celular e no teclado.

## Decisão

Adotar três mecanismos, todos com dados num arquivo novo e sem tocar nas cenas existentes.

### 1. “Adivinhe antes de ver”, dentro da lição

**Regra de onde perguntar** (a partir dos achados 3 e 4): só há previsão num passo em que **(a)** a pessoa já viu o bastante para raciocinar e **(b)** o resultado contraria a intuição. Por exemplo, “o rollout travou: os pods antigos caíram?” (não caíram) ou “o mTLS impede o pod comprometido?” (não impede). Na prática, isso dá cerca de 1 previsão a cada 4 ou 5 passos: 2 na maioria das lições, 3 nas mais longas, e nunca nos 2 primeiros passos.

Nesses passos, **antes** de o diagrama mudar, aparece uma pergunta sobre o próximo passo. O diagrama fica parado no estado anterior. A pessoa escolhe uma resposta, vê na hora se acertou e lê o porquê em uma linha. Depois clica em **“Ver o que acontece ▶”**, e a animação mostra a resposta acontecendo.

Por exemplo, na lição *Por que Kubernetes?*, antes do passo “O servidor cai”: “Um dos 3 servidores cai. O que acontece com os clientes dele?”.

- **Pular:** existe um botão para pular. Quem pula não perde nada e a lição continua normal.
- **Modo Assistir:** a reprodução automática para na pergunta e espera.

### 2. “Aponte no desenho”

Uma vez por lição, em vez de opções, a pergunta pede para **clicar no componente certo do diagrama**. Por exemplo: “Clique em quem decide em qual node o pod vai rodar”, e a resposta é o scheduler.

Isso usa a memória espacial do diagrama, que é o ponto forte do site. No teclado, a pessoa navega pelos blocos com Tab e escolhe com Enter.

### 3. “Confira se ficou” e a página “Revisão”

- **Fim da lição:** de 2 a 3 perguntas sobre a lição inteira, com correção e explicação na hora.
- **Revisão:** cada pergunta respondida (no fim da lição ou na previsão) entra numa fila de **revisão espaçada** em caixas de Leitner. São os mesmos intervalos do WSO2 MI Visual, para os dois sites se comportarem igual:
  - quem errou vê de novo em 10 minutos;
  - quem acertou vê de novo em 1, 3, 7, 14 e depois a cada 30 dias.
- **Página “Revisão”** (`#revisao`): mostra as perguntas vencidas, **misturando lições**, como na prova.
- **Avisos:** um contador discreto no menu e um aviso na página inicial (“8 perguntas para revisar hoje”).
- **Onde fica salvo:** no navegador (`localStorage`, chave `k8s-srs`), como o resto do progresso.

### 4. Treino para KCNA e KCSA

- **Selo de prova:** toda pergunta (de lição, de revisão ou de simulado) leva a prova e o domínio, com o peso oficial. Por exemplo, “KCNA · Kubernetes Fundamentals (44%)” ou “KCSA · Platform Security (16%)”. Uma pergunta pode ter mais de um selo. Assim a pessoa sabe, desde a primeira lição, que está treinando para a prova.
- **Mapa de lacunas:** antes de escrever o banco, cruzamos cada item do currículo oficial com as lições (`docs/exam-coverage.md`). O que não estiver no site ganha uma lição ou um trecho curto **com fonte**, e só depois uma pergunta. O simulado nunca cobra algo que o site não ensina.
- **Banco de 200+ questões por prova**, escrito em lotes por domínio e distribuído pelo peso oficial:

  | Prova | Domínios (peso → questões em 200) |
  | --- | --- |
  | KCNA | Kubernetes Fundamentals 44% → 88 · Container Orchestration 28% → 56 · Cloud Native Application Delivery 16% → 32 · Cloud Native Architecture 12% → 24 |
  | KCSA | Overview 14% → 28 · Cluster Component Security 22% → 44 · Security Fundamentals 22% → 44 · Threat Model 16% → 32 · Platform Security 16% → 32 · Compliance and Security Frameworks 10% → 20 |

- **Questões originais, no estilo da prova.** Nada copiado de provas reais nem de bancos de terceiros, e a página do simulado diz que é material de treino.
- **Cada questão traz:** explicação, link da documentação oficial (como hoje) e **“rever no passo X”**, que leva ao desenho que ensina aquilo. Errar no simulado vira um caminho de volta para a lição.
- **O simulado alimenta a Revisão**, com a mesma fila das perguntas das lições.
- **Antes de começar:** conferir de novo o currículo oficial e registrar a data da consulta. Se os pesos mudaram, a distribuição acima muda junto.

### Conteúdo

As perguntas ficam em `data/recall.js` (PT e EN no mesmo item). Cada item tem:

```js
{ id:'intro-q1', les:'intro', step:6, kind:'predict'|'point'|'check',
  q:{pt,en}, opts:[{pt,en}…] | target:'cp', ans:1, why:{pt,en},
  exam:[['kcna','fund']] }   // selo de prova e domínio (opcional)
```

- **Origem das perguntas:** todas saem do **texto da própria lição**, que já foi verificado. Nenhuma pergunta traz fato que a lição não ensine. Se precisar de algo novo, primeiro entra na lição, com fonte.
- **Distratores:** são erros comuns de verdade (por exemplo: “o pod é recriado no mesmo node”), nunca absurdos.
- **Escopo:** primeiro o módulo 01 como piloto (`intro`, `cluster` e `images`, 31 passos). Depois que você aprovar o piloto, as outras 27 lições, incluindo os Extras.

### Animação (pela skill de design do Emil)

| Momento | Anima? | Como | Por quê |
| --- | --- | --- | --- |
| Pergunta aparece sobre o diagrama | Sim | `opacity` + `transform: scale(.96 → 1)` em 200 ms `cubic-bezier(0.23, 1, 0.32, 1)`, a partir do canto onde estava o botão Próximo. Nunca de `scale(0)` | Evita a troca brusca e mostra de onde a pergunta veio |
| Clique numa opção | Sim | `scale(.97)` em 160 ms ao pressionar | Mostra que o clique foi registrado |
| Certo ou errado | Sim | A opção escolhida muda de cor e ganha ✓ ou ✗; a certa é destacada se a pessoa errou; a explicação abre com altura + `opacity` em 200 ms | Indica o estado; sem tremer a tela, porque isso aparece dezenas de vezes |
| “Ver o que acontece ▶” | Sim | É a animação que o diagrama já tem | É a recompensa da previsão: a pessoa vê a resposta acontecendo |
| “Aponte no desenho” | Sim | Ao passar o mouse, o bloco se destaca (contorno, 150 ms). No acerto, o bloco faz um pulso curto; no erro, o certo pisca uma vez | Liga a pergunta ao lugar no diagrama |
| Teclas 1–4, Enter, Esc | **Não** | Responde na hora | Pela skill, ações de teclado não animam |
| Fim da Revisão do dia | Sim, uma vez | Um selo “Revisão em dia ✓” com mola curta (`bounce` baixo, ~500 ms) | É raro, então pode ter um momento de celebração; sem confete |

Todas as transições listam as propriedades exatas, nunca `transition: all`. O diagrama segue a regra de sempre animar. Os elementos novos de interface seguem a preferência de “reduzir movimento” do sistema, como os outros controles do site (só fade, sem escala).

## Opções consideradas

### A. Só perguntas no fim de cada lição

| Dimensão | Avaliação |
| --- | --- |
| Complexidade | Baixa |
| Custo | Zero |
| Ganho de memória | Médio: testa, mas não espaça nem envolve a pessoa durante a lição |

**Prós:** rápido de fazer.
**Contras:** é esquecido depois de uma semana; não muda a forma de assistir a lição.

### B. Fim da lição + revisão espaçada (o que foi feito no WSO2 MI)

| Dimensão | Avaliação |
| --- | --- |
| Complexidade | Média |
| Custo | Zero (navegador) |
| Ganho de memória | Alto no longo prazo |

**Prós:** já foi validado em outro projeto seu, e dá para reaproveitar a lógica.
**Contras:** durante a lição, a pessoa continua só assistindo.

### C. B + “Adivinhe antes de ver” + “Aponte no desenho” (escolhida)

| Dimensão | Avaliação |
| --- | --- |
| Complexidade | Média-alta: a lição passa a ter um estado de “pergunta aberta” |
| Custo | Zero |
| Ganho de memória | O maior dos três: lembrar, espaçar e prever, tudo no mesmo lugar onde a pessoa aprendeu |

**Prós:** usa o ponto forte do site (o diagrama) como pergunta; a previsão errada vira o momento de mais aprendizado.
**Contras:** mais conteúdo para escrever e revisar (em torno de 4 a 5 perguntas por lição, nos 2 idiomas); a lição fica um pouco mais longa.

### D. Revisão sincronizada na nuvem ou exportar para o Anki

**Rejeitada por agora:** exige backend ou conta, o que vai contra “sem serviço pago e sem backend”. Fica como possível futuro: exportar e importar o progresso em um arquivo JSON, sem servidor.

## Trade-offs

- **Fluxo × esforço:** perguntar no meio da lição interrompe. Por isso há no máximo 2 previsões por lição, um botão “pular” sempre visível e nenhuma penalidade por pular ou errar. Errar a previsão é o que mais ajuda.
- **Quantidade × qualidade:** são cerca de 140 perguntas nas 30 lições, mais 340 novas questões de simulado, tudo nos 2 idiomas. Por isso o trabalho vai em lotes, cada um com testes e revisão do André. Mais vale 200 questões boas do que 400 que ensinam errado. O piloto do módulo 01 serve para calibrar tom e dificuldade antes do resto.
- **Progresso local:** sem servidor, trocar de navegador zera a revisão. É o mesmo comportamento do progresso de hoje; exportar e importar fica para depois.

## Consequências

- **Fica mais fácil:** estudar para a prova revisando só o que está para esquecer, misturando lições.
- **Fica mais difícil:** toda lição nova precisa trazer as suas perguntas (o teste de conteúdo vai cobrar isso).
- **Teclado:** quando há uma pergunta aberta, as setas ← → não trocam de passo (Esc fecha, “pular” continua disponível).
- **Volta e meia vale rever:** os intervalos de revisão e a taxa de acerto. Uma ideia futura é mostrar, na página Revisão, quantas perguntas estão em cada caixa.

## Verificação (o que os testes vão cobrar)

1. **Unitário:** o agendamento da revisão, com relógio injetado (acertou ou errou, em cada caixa, e as perguntas vencidas).
2. **Conteúdo:**
   - cada lição do piloto tem pelo menos 1 previsão, 1 “aponte” e 2 perguntas de fim;
   - todo `target` existe na cena daquele passo;
   - todo `ans` é um índice válido;
   - há paridade PT/EN;
   - todo selo aponta para um domínio que existe naquela prova;
   - o banco de cada prova bate com a distribuição pelos pesos (tolerância de ±2 por domínio);
   - toda questão de simulado tem `ref` (documentação oficial) e `les`/`step` que existem.
3. **E2E:**
   - a previsão para o diagrama no estado anterior e só avança depois da resposta ou do “pular”;
   - o modo Assistir espera na pergunta;
   - “aponte” funciona com mouse e com teclado;
   - a Revisão mostra as vencidas, e o aviso aparece na página inicial;
   - nada disso quebra o teste de sobreposição dos diagramas.
4. **Visual:** capturas das perguntas abertas no desktop e no celular, em PT e EN.

## Fase 2: os demais capítulos (planejada em 04/12/2026, depois do piloto)

Feedback do André sobre o piloto: gostou, mas **quer um pouco mais de perguntas**. As previsões continuam limitadas pela regra (elas interrompem a lição, e a pesquisa liga o ganho à surpresa, não à quantidade). O que cresce são as perguntas que **não interrompem**:

| Tipo | Piloto | Fase 2 (por lição) |
| --- | --- | --- |
| Adivinhe antes de ver | 2 | Pela regra: ~1 a cada 4–5 passos (2 nas lições de 10–13 passos, 3 nas de 14–15; nenhuma na lição curta “Tudo junto”) |
| Aponte no desenho | 1 | 1; **2 nas lições de 12+ passos** |
| Confira se ficou | 3 | **5** (o piloto também ganha +2 por lição) |
| **Revisão do módulo** (novo) | — | No fim do módulo, **6 perguntas novas que juntam lições** (ex.: “o pod não sobe: é o scheduler, o kubelet ou a imagem?”), mais 4 sorteadas do banco do módulo. Lições misturadas, como na prova |

**Estimativa:**
- **Previsões:** cerca de 54.
- **“Aponte”:** cerca de 37.
- **“Confira se ficou”:** cerca de 141, incluindo +6 no piloto.
- **Revisões de módulo:** cerca de 42 perguntas novas.

São **~275 perguntas novas**, nos 2 idiomas, somando-se às 17 do piloto (~290 no total). O banco KCNA/KCSA (passos 6 e 7 do plano) vem à parte.

**Selos de prova por módulo:** toda pergunta tem selo quando o tema está no currículo oficial na data da consulta.
- **Módulos 01–04:** KCNA.
- **Módulos 05–06:** KCSA.
- **Extras:** só onde o currículo cobrir; no resto, “fora da prova”.

Os currículos serão reconferidos antes de cada módulo.

**Ordem e paradas:** um módulo por vez. Em cada um: perguntas → testes de conteúdo e E2E → capturas → **mostrar ao André** → próximo.

| Módulo | Lições (passos) | Previsões / aponte / fim |
| --- | --- | --- |
| 01 Fundamentos (piloto) | intro 11 · cluster 11 · images 9 | já feito; +2 “fim” por lição + revisão do módulo |
| 02 Rodando apps | pods 12 · workloads 12 · config 11 · storage 12 · service 11 · network 11 · netpol 10 | 14 / 10 / 35 |
| 03 Operação | escala 11 · sched 12 · rollout 14 · probes 11 · nodefail 12 · helm 10 · observ 10 | 15 / 10 / 35 |
| 04 Administração | kubeadm 13 · trouble 11 · extend 10 | 6 / 4 / 15 |
| 05 Segurança e visão geral | rbac 12 · tudo 3 | 2 / 2 / 10 |
| 06 Segurança avançada (CKS) | hardening 11 · sistema 10 · isolamento 11 · supply 10 · runtime 10 | 10 / 5 / 25 |
| 07 Extras | istio 15 · cilium 13 · gitops 13 | 7 / 6 / 15 |

**Novos testes:**
- cada lição tem o mínimo da tabela;
- cada módulo tem a sua revisão;
- nenhuma lição passa do limite de previsões.

## Plano de implementação

1. [x] Motor da revisão (`js/recall/srs.js`) e testes unitários.
2. [x] Componente de pergunta (opções e “aponte”) sobre o diagrama, com as animações da tabela.
3. [x] **Piloto: módulo 01** (Por que Kubernetes?, Anatomia de um cluster, Imagens de container): previsões, “aponte” e “Confira se ficou”, em PT e EN. **Parar e mostrar para o André.**
4. [x] Página Revisão, contador no menu e aviso na página inicial.
5. [x] Fase 2 (acima): +2 “fim” no piloto, revisão de módulo e as outras lições, um módulo por vez, cada um com testes e revisão do André.
6. [x] Reconferir os currículos KCNA/KCSA (com data) e fazer o mapa de lacunas currículo × lições; preencher as lacunas com conteúdo e fonte. Feito em 04/12/2026: duas lições novas e passos em quatro lições (`docs/exam-coverage.md`). O passo sobre Storage entrou em 05/12/2026.
7. [x] Banco de questões em lotes por domínio até 200+ por prova, com selo, “rever no passo X” e ligação com a Revisão. Cada lote passa pelos testes e pela sua revisão. Feito em 05/12/2026: 200 questões por prova (6 lotes, cada um com os testes), tentativa de 60 sorteadas pelos pesos em 90 min, link para o passo na correção e erros indo para a Revisão. **Aguarda a revisão do André antes de publicar.**
8. [x] CHANGELOG e publicação (autorizada pelo André em 04/12/2026). README fica para quando o banco 200+ existir.

## E2 · Revisão por certificação · 14/12/2026

A revisão espaçada abre em **Todas**. KCNA e KCSA usam os vínculos das perguntas e dos simulados. Cada contador mostra quantas perguntas ainda faltam naquela seleção. Uma pergunta comum entra nos dois contadores e só uma vez no total. Perguntas sem vínculo continuam em Todas.

Trocar o filtro mantém a ordem, a confiança e as respostas. Só responder altera o prazo da pergunta. O placar reflete a seleção e o contador lateral continua global. Treinos e retestes seguem seus próprios roteiros.
