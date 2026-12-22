# Roteiro de validação local

14/12/2026 · [Índice das 34 decisões](adr/README.md) · [Plano](IMPLEMENTATION_PLAN.md)

O site de desenvolvimento lê os arquivos da pasta. Com o serviço da porta 8082 ativo, abra os links abaixo. Uma janela privada permite testar sem misturar os resultados do laboratório com o histórico do navegador. Os comandos são exemplos para o terminal simulado.

## 1. Veja os pods aparecerem

Abra [Escala, passo 1](http://localhost:8082/#escala-1). Execute uma linha por vez.

```sh
k get deploy api -o yaml > inicio.yaml
k scale deploy/api --replicas=4
k get pods
```

Observe o contador e a legenda no desenho. Se a consulta ainda mostrar pods em criação, repita após dois segundos. A missão deve ser confirmada com quatro pods prontos. Agora experimente mudar a imagem, acompanhar as revisões e voltar.

```sh
k set image deploy/api api=loja/api:2
k rollout history deploy/api
k rollout undo deploy/api
k apply -f inicio.yaml
```

Clique em **Restaurar cena** e digite `cat ini`. Pressione Tab e depois Enter. O arquivo continua disponível. **Reiniciar** limpa a prática da lição após confirmação. A [ADR-039](adr/ADR-039-advanced-terminal.md) descreve os limites.

## 2. Investigue uma falha com evidências

Abra o [laboratório 01](http://localhost:8082/#sim/incident/01). Compare o seletor do Service e as etiquetas dos pods.

```sh
k describe svc web > antes.txt
cat antes.txt | more
k get po --show-labels | tee pods.txt
```

Avance com Espaço, use Enter para uma linha ou Q para sair. Faça o diagnóstico e corrija o seletor. Reler `antes.txt` não demonstra recuperação. Salve uma consulta nova com `k get endpointslices > depois.txt`, confira com `cat depois.txt` e repita a requisição. O resultado esperado é HTTP 200.

## 3. Assuma o plantão sem olhar a solução

As cinco prévias ficam em **07. Extras → Playground de Autoscaling → Plantão SRE → Prévias**. Abra uma por vez. Investigue, registre hipóteses e use a previsão de custo. Verifique uma compra após quatro ciclos saudáveis, encerre o pico, confira a normalização e avise Produto e Infra. O relatório permite revisar o que aconteceu. As mensagens são simuladas. A análise com IA é opcional.

| Prévia | Pergunta para orientar a decisão |
|---|---|
| [08 · Duas zonas](http://localhost:8082/#sim/oncall/08) | Aumentar o teto do HPA ajuda quando já há pods pendentes? |
| [09 · Orçamento restrito](http://localhost:8082/#sim/oncall/09) | É possível recuperar o serviço e ainda estar acima do orçamento? |
| [10 · Falha em cadeia](http://localhost:8082/#sim/oncall/10) | Por que o checkout ainda falha com todos os pods prontos? |
| [11 · Pods sem destino](http://localhost:8082/#sim/oncall/11) | O que impede o próximo pod de entrar se ainda há CPU livre? |
| [12 · Campanha surpresa](http://localhost:8082/#sim/oncall/12) | Clique em **Iniciar monitoramento**. O que mudou quando o alerta chegou? |

<details>
<summary>Caminhos para conferir o resultado</summary>

- **08** · Confirme a falha de zona e habilite a reserva C. Após o pico, restaure A e B. Confira um pod em cada zona.
- **09** · Compare o custo de 23 réplicas com o teto de US$ 0,40/h. Solicite a exceção de três minutos quando precisar dela. Repita e deixe o prazo vencer sob carga. Compare a estabilidade e o tempo acima do limite.
- **10** · Registre as duas causas. Compare habilitar C antes e depois de reduzir o pool para oito conexões por pod. Veja a fila máxima no relatório. Restaure A e B na normalização.
- **11** · Compare a memória livre com o pedido de um pod. Experimente Cluster Autoscaler, volte ao início e repita com Karpenter. Compare a quantidade de nodes e a tarifa para sustentar os mesmos 12 pods.

</details>

## 4. Confira o que continua separado

O sorteio usa apenas os sete ambientes originais. Os plantões não dão pontos em [Meu desempenho](http://localhost:8082/#desempenho). Os números simulados servem para estudo. A eficácia pedagógica, a tradução para birmanês e a integração dos plantões às notas continuam pendentes.

## Compare duas estratégias

No [plantão 11](http://localhost:8082/#sim/oncall/11), encerre a primeira tentativa com Cluster Autoscaler. No relatório, escolha **Repetir e comparar** e use Karpenter. Mantenha os mesmos intervalos para comparar o gasto. Em outra tentativa, espere um ciclo a mais antes de reconhecer o chamado e observe o impacto nas compras. A referência só vale para o mesmo ambiente e variante na aba atual.


## Validação pedagógica ainda aberta

1. No [plantão 01](http://localhost:8082/#sim/oncall/01), escolha **Hard**. Registre qual sinal justificou a intervenção. Peça uma dica se precisar. Verifique no relatório quantas dicas abriu.
2. Repita no [plantão 02](http://localhost:8082/#sim/oncall/02). Antes de agir, explique por que a mesma intervenção pode piorar as compras. Compare o total de recusas e a fila de reconexões.
3. Use uma variante inédita da [campanha surpresa](http://localhost:8082/#sim/oncall/12/5). Observe se o aluno distingue o sintoma da causa e consegue demonstrar a recuperação sob carga e depois do pico.
4. No laboratório, alterne os casos [01](http://localhost:8082/#sim/incident/01) e [02](http://localhost:8082/#sim/incident/02). Anote qual evidência levou ao diagnóstico e qual nova consulta sustentou o encerramento.

| Registro de observação | Preencher durante a avaliação |
|---|---|
| Ambiente, variante e orientação | |
| Sintoma e evidência citada antes da decisão | |
| Ação, consequência e alternativa considerada | |
| Verificação independente ou assistida | |
| Dúvidas de navegação ou interpretação | |

Esse roteiro não contém resultados de alunos. Um único acerto não comprova retenção. Para avaliar retenção, repita em outro dia com uma variante ainda não praticada.

## Verificação técnica

- `make test` passou com 219 testes unitários, paridade PT/EN e 175 testes de navegador. O teste de layout exclusivo de desktop foi ignorado no projeto mobile.
- `make manifests` validou os 28 manifestos com kubeconform. O pacote temporário contém 105 páginas HTML. As 36 páginas em `/review-my/` exibem o rascunho em birmanês para revisão. Os arquivos-fonte de tradução ficam fora do pacote.
- Esta rodada não repetiu as varreduras de segurança nem publicou o site.

| ADR | O que conferir no piloto local |
| --- | --- |
| 033 e 034 | Reconheça o alerta tarde e volte no tempo. Confira o histórico e a ausência de avisos repetidos. |
| 035 e 036 | Compare p95 e custo de 23 e 28 réplicas. Confira os nós cobrados antes da consolidação. |
| 037 e 038 | Repita uma variante com a mesma semente. Mude a decisão após voltar no tempo e confira as evidências da nova tentativa. |
| 042 | Em **JSONPath na prática**, monte o comando do passo 6 e resolva a tarefa sem pedir dica. Depois confira a pergunta do terminal em RBAC. |
| 039 | Siga o [guia de consultas](guides/jq-jsonpath.md), edite um Deployment e confira o diagrama e a diferença antes de aplicar. |

Para a ADR-011, observe como o aluno distingue os casos 01 e 02 com sintomas semelhantes. Para a ADR-023, repita a tarefa em outro dia sem ajuda. Antes de integrar plantões ao painel, valide com alunos os critérios de competência e a prevenção de crédito duplicado.

## Retomada, favoritos e reinício do curso (E3)

1. Abra [Pods e Deployments](http://localhost:8082/#pods-3) e marque **Favoritar passo** abaixo da barra de passos.
2. Abra [a página inicial](http://localhost:8082/) em outra aba do mesmo navegador. Confira se o curso abre no passo 3.
3. Abra [Fundamentos](http://localhost:8082/#intro-1). O link direto deve prevalecer. Em **Favoritos**, selecione o passo de Pods para voltar.
4. Para verificar o reinício, use uma janela privada com progresso de teste. Em **Revisão → Backup → Recomeçar o curso**, cancele primeiro. Ao confirmar, o curso apaga as conclusões, os checklists e a posição de leitura. Os favoritos e cartões continuam disponíveis.
