# Revisão adaptativa

Abra **Revisão** no menu lateral ou acesse `#revisao` (`#review` também funciona). A página mostra até três prioridades. É possível ir direto à lição, repetir um incidente ou responder às perguntas vencidas. Tudo isso funciona localmente sem usar um provedor de IA.

## Como escolher o que estudar

Você pode clicar em **Gerar prompt** no primeiro acesso. Sem temas selecionados, a sessão usa a última lição concluída ou, se ainda não houver nenhuma, **Por que Kubernetes?**. Confira a aula sugerida acima do botão. Para trocar, escolha um tema na lista. A escolha entra na sessão imediatamente e substitui a sugestão inicial. Gerar o prompt não registra uma conclusão nem altera os cartões.

O painel **Onde focar hoje** mostra o tema, o motivo e a dimensão. Se você errou uma questão sobre prontidão duas vezes, ela tem prioridade sobre uma dúvida isolada. Se acertar a questão depois, o erro passa a fazer parte do histórico. O cartão volta no prazo normal da revisão espaçada.

| Sinal mais relevante | Peso inicial |
|---|---|
| Último resultado foi erro e há pelo menos dois erros registrados | 90 |
| Último resultado foi erro isolado | 75 |
| Último resultado local com ajuda | 65 |
| Cartão vencido | 55 |
| Relato externo de erro ou ajuda mais recente que o resultado local | 40 |
| Acerto após erro | 15 |
| Lição concluída sem avaliação | 5 |
| Manutenção | 0 |

Um cartão vencido recebe um ponto adicional. Primeiro vêm os pesos maiores e, em caso de empate, o prazo mais antigo e o identificador. O plano usa os itens com pelo menos 40 pontos, priorizando lições distintas na primeira passagem. A pontuação só ordena sugestões. O aluno pode remover itens e escolher até cinco temas, inclusive uma lição ainda sem evidências.

A aba **Evolução** separa conceitos, prática, diagnóstico e correção. Mostra os resultados das últimas 20 tentativas de cada dimensão e uma lista das 20 ações mais recentes. O histórico detalhado começa nesta versão e guarda até 2.000 resultados. Para cartões já existentes, o plano usa as contagens e caixas salvas. Ele usa o maior total de erros entre o histórico e os cartões para evitar dupla contagem. Um simulado não respondido segue a pontuação do simulado na fila de revisão. Somente as respostas dadas entram no histórico detalhado.

No laboratório, chegar ao diagnóstico com evidências registra prática. Pedir a dica durante a investigação registra prática assistida. Uma hipótese incompatível ou uma correção ineficaz registra erro. O acerto de correção só entra após verificar a recuperação. A ajuda se aplica às próximas etapas da tentativa. O app guarda a dimensão e o número do caso, sem armazenar a transcrição do terminal.

## Praticar com ChatGPT ou Claude

1. Revise os temas e abra **Estudar com IA**. Escolha revisão guiada, troubleshooting, entrevista técnica, treino de certificação, correção de YAML ou tutor particular. Selecione 5, 10, 15, 20 ou 30 minutos.
2. Clique em **Gerar prompt**. O navegador registra uma sessão pendente com um identificador próprio. A página tenta copiar o texto e mostra a prévia. Se a cópia for bloqueada, copie manualmente. Ao editar, mantenha os IDs e o contrato de retorno. O texto editado não é salvo. Copie ou baixe o TXT antes de trocar de aba.
3. Clique em **Enviar ao ChatGPT** ou **Enviar ao Claude** e confirme. O texto editado pode ficar no histórico do navegador e ser enviado pelo provedor ao abrir o link. Para evitar isso, use **Copiar** e cole manualmente em uma conversa. Se o endereço ficar longo demais, o app oferece copiar o texto integral e abrir uma conversa vazia. Evite acrescentar informações reais de clusters ou dados pessoais.
4. Ao final da prática, copie apenas o JSON retornado. Abra **Importar avaliação** no mesmo navegador e endereço do curso. Cole o JSON ou leia um arquivo, clique em **Conferir dados** e revise cada evidência. Só **Salvar avaliação** grava o relato.
5. Abra **Evolução** para consultar ou excluir uma sessão. Há espaço para 50 sessões pendentes ou concluídas. A avaliação externa pode sugerir treino. Os cartões e as notas dos simulados continuam sob controle da prática local.

## Contrato de retorno

Este exemplo é ilustrativo. O ID precisa pertencer a uma sessão pendente e as trincas de competência, lição e dimensão precisam vir do prompt gerado.

```json
{
  "schema": "kubernetes-visual/avaliacao-ia",
  "versao": 1,
  "sessao": {
    "id": "ia-0123456789abcdef01234567",
    "modalidade": "troubleshooting",
    "encerrada": true
  },
  "exercicios": [
    {
      "competencia": "lab:01:diagnostico",
      "licao": "trouble",
      "dimensao": "diagnostico",
      "resultado": "assistido",
      "evidencia": "Precisou de uma dica para comparar os rótulos."
    }
  ],
  "recomendacoes": ["Comparar o seletor do Service com os rótulos dos pods."]
}
```

Todos os campos são obrigatórios. São aceitos de 1 a 20 exercícios, resultados `independente`, `assistido` ou `erro` e até 5 recomendações. Cada evidência ou recomendação deve ocupar uma linha de até 240 caracteres. O JSON da sessão aceita até 24.000 caracteres. O aplicativo rejeita campos desconhecidos, versões incompatíveis e reenvios. A validação confirma a estrutura e os vínculos. A avaliação pedagógica continua sendo um relato externo. Nenhuma evidência ou recomendação em texto livre é incorporada a outra sessão.

## Transferir o progresso

Em **Backup**, baixe o JSON e guarde-o em local privado. Para mudar de navegador ou do ambiente local para o GitHub Pages, abra a mesma tela no destino, selecione o arquivo, confira os totais e confirme a substituição. Antes de substituir, salve também uma cópia do destino. Feche outras abas do curso durante a operação.

O esquema `kubernetes-visual/progresso` versão 3 inclui as metas, os totais diários de atividade, o plano, as notas pessoais e a confiança opcional, além de lições concluídas, checklist, melhores notas, caixas e prazos de revisão, histórico local e sessões externas. Arquivos das versões 1 e 2 continuam aceitos. Restaurar substitui todo o progresso, inclusive notas e plano ausentes no arquivo antigo. Preferências, rascunhos e simulados em andamento continuam no navegador original. A leitura valida os vínculos com o curso e rejeita dados alterados entre a prévia e a confirmação. Em caso de falha de gravação o app tenta restaurar os valores anteriores.

## Decisões e validação

- [ADR-014 · Histórico](adr/ADR-014-learning-history.md)
- [ADR-015 · Competências](adr/ADR-015-competencies.md)
- [ADR-016 · Prioridades](adr/ADR-016-adaptive-review.md)
- [ADR-017 · Sessões externas](adr/ADR-017-study-prompts.md)
- [ADR-018 · Contrato JSON](adr/ADR-018-external-feedback.md)
- [ADR-019 · Plano diário](adr/ADR-019-daily-plan.md)
- [ADR-020 · Backup](adr/ADR-020-progress-backup.md)

Os [testes unitários](../tests/unit/study.test.mjs) cobrem pontuação, vínculo dos exercícios e falhas de restauração. Os [testes de navegador](../tests/e2e/study.spec.mjs) usam respostas de exemplo e verificam que não há envio aos provedores.

## Nível e retenção

Em **Estudar com IA**, escolha **Soft** para um conceito por vez, **Médio** para cenários práticos com justificativa ou **Hard** para combinar restrições e validar decisões. O padrão é Médio. O navegador lembra a escolha e cada nova sessão registra o nível solicitado. Sessões anteriores continuam válidas. O nível orienta o prompt e não dá pontos extras.

Em **Evolução → Meu desempenho**, os temas são agrupados por competência. Um ponto forte requer três acertos locais sem ajuda, com intervalo mínimo de 24 horas entre os acertos contabilizados e sete dias entre o primeiro e o último. Havendo dois ou mais erros ou usos de ajuda nas últimas dez tentativas, o mínimo sobe para quatro. Erro ou ajuda reinicia a sequência. Um acerto rápido não avança a contagem. O destaque expira após 30 dias sem novo acerto espaçado. São critérios de acompanhamento, não uma certificação de domínio.

Os prazos dos cartões continuam valendo. Para competências com histórico local sem cartão, o plano sugere testar a retenção (peso 45) após um dia, aguardando o sétimo dia quando faltar apenas a confirmação final. Após consolidar, sugere nova prática em 30 dias. As prioridades de revisão aparecem antes dos pontos fortes. Relatos da IA podem motivar treino, mas não comprovam retenção local.

## Meu desempenho

Abra **Meu desempenho** pelo menu lateral ou acesse `#desempenho`. O painel abre nos últimos 30 dias. Alterne entre 7, 30 e 90 dias e escolha Todos, Local ou IA. Confira o volume diário, a proporção de respostas com e sem ajuda, os dias de prática, o radar e os módulos. Um traço indica que não há amostra. Os detalhes de cada assunto identificam a origem de cada tentativa.

**Praticar meus pontos fracos** prepara uma sessão de reforço com até cinco competências. O painel também oferece avaliação diagnóstica, validação, revisão inteligente e desafio progressivo. Confira o prompt antes de compartilhar. **Testar novamente** abre uma pergunta local, um incidente ou, se a lição não tiver pergunta, a preparação de uma validação por IA. Responder a uma pergunta atualiza o prazo do cartão.

Consulte os critérios de cálculo na [ADR-022](adr/ADR-022-performance.md).


## Treino diário e caderno de erros

Em **Revisão**, escolha 15, 30, 45 ou 60 minutos e clique em **Começar meu treino de hoje**. As questões e lições recebem 5 minutos e os incidentes 10. O plano dá prioridade às dificuldades e revisões. Se ainda não há histórico, oferece prática nova. **Continuar** abre o primeiro bloco pendente. Ao responder uma pergunta do treino, o bloco é concluído e a próxima questão aparece com a explicação da anterior. Lições e incidentes têm conclusão manual. É possível desfazer, trocar atividades e retomar o treino em outro dia. Marcar ou pular um bloco não produz acertos.

Em perguntas da revisão e nos retestes, indique opcionalmente se respondeu com certeza, dúvida ou por chute. Um acerto por chute pode gerar uma variação no próximo plano. A indicação não muda a nota.

Abra **Caderno de erros** para consultar as tentativas por tema. As notas pessoais aceitam até 600 caracteres. Salve a nota antes de navegar. Selecione até cinco temas para montar um treino local ou preparar uma sessão externa.

## Tutor com memória

A memória é opcional. Ao marcar **Incluir memória do tutor**, confira e edite o resumo antes de gerar o prompt. O curso usa contagens por origem, data da última tentativa, conclusão da lição, retenção e sugestão de nível. Notas pessoais e texto de avaliações externas não são incluídos. Desmarcar a opção remove a prévia do prompt. Gere outro para obter uma cópia sem o resumo.

**Automático** usa o último nível manual como referência, inicialmente Médio. Dois erros ou usos de ajuda nas últimas três tentativas locais reduzem a dificuldade em um nível. Aumentar exige retenção vigente, três acertos independentes recentes na competência e variedade de atividades na mesma lição e dimensão. O identificador da atividade distingue as variações. Reabrir a página não acumula ajustes. Para desfazer, selecione um nível manual.

## Mapa de conhecimento

Abra **Mapa de conhecimento** na lateral, em Revisão ou em Meu desempenho. A rota `#mapa` inclui as 35 lições. Expanda um módulo e selecione uma lição para consultar pré-requisitos sugeridos e lições que dependem dela. Também é possível usar Tab e Enter. Selecionar uma relação que o filtro esconde volta a mostrar todos os estados.

Os totais de cada ramo usam o catálogo completo, mesmo quando há um filtro. Cada pergunta de lição ou simulado e cada dimensão de laboratório tem um identificador. A barra mostra a distribuição desses itens pelos cinco estados. Uma avaliação externa da lição inteira aparece separadamente. Abra uma competência para conferir até cinco tentativas recentes ou praticar. O mapa mede a cobertura dos exercícios disponíveis, sem atribuir uma nota à lição inteira.

## Incidentes surpresa

Em **Revisão**, escolha **Incidente surpresa** (`#sim/incident/surprise`) para jogar sem prazo ou **Desafio de 15 min** (`#sim/incident/timed`). O relógio conta o tempo corrido, inclusive quando a aba está em segundo plano. Se o prazo acabar, continue a investigação. Reiniciar mantém o caso e zera o relógio.

O sorteio usa o catálogo de 16 casos e evita repetir o último sorteio na mesma aba. Ao final, verifique o resultado no simulador para revelar o número, a lição e a sequência da investigação. O relatório distingue evidências novas, consultas repetidas, dicas, hipóteses e intervenções. **Outro caso semelhante** escolhe um incidente diferente do mesmo grupo de sintomas. O relatório detalhado só existe enquanto o caso está aberto. O histórico local recebe os resultados por competência, sem comandos livres.

## Consistência de estudos

Em **Revisão** ou **Meu desempenho**, abra **Consistência** (`#consistencia`). As metas iniciais são cinco tentativas por dia e quatro dias por semana. Ajuste os dois valores e clique em **Salvar metas**. A semana começa na segunda-feira. Basta uma tentativa para contar um dia de prática, mesmo que a meta diária ainda esteja incompleta. A sequência inclui ontem se você ainda não praticou hoje. O recorde considera todo o histórico disponível.

O calendário mostra 365 dias no fuso local. Toque em uma célula para consultar o dia. Com o teclado, use Tab para entrar no calendário e as setas para mudar de dia ou semana. Os filtros Todos, Local e IA se aplicam ao calendário, às sequências e aos comparativos. Uma avaliação externa entra na data de importação e sai ao excluir a sessão. O curso guarda apenas os totais diários dos resultados locais que saem do histórico detalhado. As conquistas refletem a retenção local vigente nos marcos de 1, 5, 10, 25, 50 e 100 competências.

O tempo é uma estimativa de atividade no curso. A contagem começa com uma interação e pausa após 60 segundos sem interação, ao trocar de janela, ocultar a aba ou abrir o backup. **Pausar contagem** vale para a aba atual até retomar ou recarregar. As tentativas continuam sendo registradas. O tempo na conversa externa com IA não é medido.

Os relatórios comparam as duas últimas semanas completas e os dois últimos meses completos. Um asterisco indica período com histórico parcial. Não há estimativa de tempo para datas anteriores à instrumentação. A retenção histórica depende de registros detalhados suficientes para reconstruir a situação no fim de cada período.

## Prontidão para certificações

Abra **Prontidão** (`#prontidao`) e escolha KCNA, KCSA, CKAD, CKA ou CKS. Expanda um domínio para consultar cada competência, abrir sua lição ou praticar. Os pesos e as versões são os das matrizes incorporadas ao curso. Confira a fonte indicada em cada tela.

Para KCNA e KCSA, os selos das questões de aula e o [mapeamento dos simulados](../data/recall/readiness.js) agrupam a prática por subtema. Cada subtema conta uma vez, mesmo quando várias perguntas o avaliam. Para CKAD, CKA e CKS, o painel usa as tentativas de correção no simulador. Um acerto exige que a recuperação tenha sido verificada. O rótulo **Falta laboratório** indica uma lacuna na oferta de prática do curso, mesmo que exista uma aula teórica.

A janela considera hoje e os 89 dias anteriores. Leitura, caixas marcadas e relatos da IA não aumentam o indicador. A [ADR-023](adr/ADR-023-personalized-learning.md#método-proposto-para-prontidão) define a amostra mínima, a confiança e o cálculo ponderado. Se faltar uma atividade ou amostra em algum domínio, o painel exibe os indicadores parciais sem calcular o índice geral. O resultado acompanha seu estudo e não prevê a aprovação na prova.
