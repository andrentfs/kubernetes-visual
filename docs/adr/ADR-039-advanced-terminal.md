# ADR-039 — Terminal de prática com kubectl e Bash básico

**T3.1 e T3.2 disponíveis · T3.3 a T3.5 implementadas no escopo do piloto local** · [Sessões isoladas](ADR-012-terminal-sessions.md) · [Laboratório YAML](ADR-025-deployment-yaml.md) · [Plano de implementação](../IMPLEMENTATION_PLAN.md#fase-3--troubleshooting)

## Contexto

O terminal aparece nas 34 lições interativas. Hoje o [motor](../../js/term/engine.js) lê arquivos didáticos, trata alguns filtros e gera respostas a partir da cena ou de exemplos. O [autocomplete](../../js/term/completion.js) já sugere verbos de `auth can-i`. A primeira entrega permite guardar a lista de pods antes de uma intervenção, filtrar essa lista e comparar o resultado com o estado atual.

## O que já está disponível

O [interpretador de prática](../../js/term/shell.js) funciona nas aulas interativas. Digite `help` para consultar exemplos. Use `-A` para incluir os pods de sistema e exercitar o paginador. Abaixo, a variante sem `-A` consulta o namespace atual.

- Os arquivos ficam na memória da lição. Avançar um passo, trocar o idioma e limpar a tela preservam as cópias. **Reiniciar** pede confirmação antes de apagar a prática. Os YAMLs originais são protegidos.
- Cada linha aceita até 16 etapas. O diretório virtual comporta 32 arquivos e até 65.536 unidades de texto no total. A prática usa linhas de texto. Não há suporte a arquivos binários.
- O paginador avança oito linhas por página. Há sugestões de nomes e filtros por Tab. Também estão disponíveis filtros simples com `grep`, `head`, `tail`, `sort`, `uniq`, `wc -l` e `tee`.
- A raiz virtual é `/`. Os exemplos da aula também ficam em `/examples`. Experimente `mkdir treino`, `cd treino` e `cp /examples/deployment.yaml .` na lição de Pods. A cópia pode ser sobrescrita. A prática admite até 32 diretórios adicionais, sem remoção recursiva.
- Compare `k get pod ausente > tudo.txt 2>&1` com `k get pod ausente 2>&1 > saida.txt`. No primeiro, leia o erro com `cat tudo.txt`. No segundo, o erro aparece no terminal e o arquivo fica vazio. Use `2>>` para acumular erros. Para manter a saída visível, use `k get pods | tee pods.txt`.
- Tab completa caminhos, inclusive arquivos com espaços entre aspas simples ou duplas, filtros e listas de verbos e recursos de uma Role. A lista depende da cena e do argumento. O suporte a opções é parcial. O terminal de incidentes mantém as regras de evidência da ADR-012.

### Consultas guiadas

> Substituída pela [ADR-042](ADR-042-jsonpath-lesson.md) em 21/12/2026: o curso virou uma lição e saiu das outras. O texto abaixo registra a decisão original.

O [roteiro de jq e JSONPath](../guides/jq-jsonpath.md) acompanha a prática em nove etapas. `help jq` começa na leitura do objeto e `help jsonpath` abre a comparação. O terminal pode ocupar a janela inteira sem recriar a sessão. O exercício usa dados da cena e não atribui nota.

O simulador produz JSON para Pods e Deployments, com os campos necessários ao exercício. `kubectl explain` descreve campos do catálogo local. O interpretador de jq recebe um documento JSON por arquivo ou pipe e oferece campos, índices, iteração, `-r`, `keys`, `length` e `select` com comparações simples. JSONPath aceita campos, índices, `[*]`, filtros simples, `range`, separadores e `..image`. As expressões são interpretadas localmente sem executar código. Os laboratórios de incidentes mantêm seu próprio conjunto de comandos e evidências.

### Comparação e histórico

- Use `diff -u antes depois` ou `k get pods | diff -u pods.txt -`. O hífen lê a entrada do pipe. O terminal mostra as linhas removidas com `-` e as adicionadas com `+`. Arquivos iguais não geram saída. A opção `-q` só informa se houver diferença. O formato padrão também é unificado, com um único bloco de contexto completo. Para limitar a memória, diferenças grandes podem aparecer como substituição de um bloco inteiro. O resultado é texto derivado e não comprova a recuperação de um incidente.
- Use `sort -n` para números, `-r` para ordem inversa e `-u` para valores distintos. Em `uniq`, use `-d` para repetições consecutivas, `-u` para linhas isoladas e `-c` para contar. Combine opções como em `sort nomes.txt | uniq -cd | sort -nr`.
- Nas aulas, digite parte de um comando e pressione Ctrl+R para buscar no histórico da lição. Repita para ver uma ocorrência anterior. Esc recupera o rascunho. As setas também preservam o texto original ao percorrer o histórico com as sugestões fechadas.

### Edição de YAML nas lições

Em `#escala-1` e `#pods-7`, abra `k edit deploy/api` ou `kubectl edit deployment api`. O editor mostra o manifesto sem o bloco de status, que pode mudar enquanto os pods ficam prontos. A prévia identifica as alterações de `replicas` (0 a 12) e `image`. Os demais campos e a indentação seguem o modelo da cena. Aplicar valida o documento antes de atualizar o diagrama. Erros preservam a cena e o rascunho. Salvar sem alterações mantém a revisão. Confira o resultado com `k get deploy api`.

Para editar um arquivo da prática, use `vi` ou `vim`. O arquivo só é gravado ao salvar. Os exemplos originais continuam protegidos. Salvar no arquivo não modifica a cena nem valida YAML genérico. Em uma cena compatível, compare e aplique uma cópia do modelo exportado.

```sh
k get deploy api -o yaml > antes.yaml
cp antes.yaml novo.yaml
vim novo.yaml
diff -u antes.yaml novo.yaml
k apply -f novo.yaml
k get deploy api
```

O editor abre em INSERT. Ctrl+S ou Cmd+S salva e fecha. Esc muda para NORMAL, `i` volta a editar. No modo NORMAL, digite `:wq` e pressione Enter para salvar e sair, `:q` para sair com confirmação se houver mudanças ou `:q!` para descartar. Botões oferecem as mesmas ações em telas de toque. Esse subconjunto de atalhos não executa o Vim do sistema. A edição interativa não aceita pipes ou redirecionamentos e fica fora dos laboratórios de incidentes.

### Prática local em validação

Em `#escala-1` ou `#pods-7`, use `help` e experimente os comandos abaixo. Aguarde a prontidão antes de conferir o resultado. A missão aceita a tabela de pods ou a de Deployments exibida diretamente no terminal. Ela não concede pontos.

```sh
k get deploy api -o yaml > antes.yaml
k scale deploy/api --replicas=4
k get deploy api -o yaml | diff -u antes.yaml -
k get pods
k get deploy api
k set image deploy/api api=loja/api:2
k rollout history deploy/api
k rollout undo deploy/api
k patch deploy/api -p '{"spec":{"replicas":3}}'
k apply -f antes.yaml
```

A simulação altera apenas o Deployment `api` no namespace `default` das cenas compatíveis de Pods e Escala. O limite é de 12 réplicas, distribuídas em três nodes. O modelo troca a imagem de uma vez e mantém revisões na memória do passo. O `apply` reconhece o formato do exemplo exportado. O `patch` trata apenas `spec.replicas` em JSON. A mudança de passo encerra a cena editada. **Restaurar cena** mantém arquivos e histórico. **Reiniciar** pede confirmação para apagar a prática da lição.

No laboratório, as linhas guardam as observações da consulta e a revisão do caso. Ao salvar, filtrar e reler um arquivo, só as linhas exibidas podem servir de evidência. `echo`, totais, páginas não abertas e dados anteriores à intervenção não comprovam a recuperação. Cada tentativa tem seus próprios arquivos.

## Decisão do piloto

Ampliar o terminal existente com um subconjunto de Bash executado em memória no navegador. Manter a publicação estática no GitHub Pages. A aula continua disponível por link direto. O aluno pode experimentar comandos, consultar `help` e reiniciar a prática sem mudar o progresso do curso.

### Primeira experiência

Na lição de Pods, selecione ou digite `help pods`. O roteiro usa `-A` para incluir os pods de sistema. Selecione uma linha para editar o comando e pressione Enter para executar. Para praticar só no namespace atual, use a sequência abaixo.

```bash
k get pods --no-headers > pods.txt
cat pods.txt
grep Running pods.txt | wc -l
tac pods.txt | more
```

No passo seguinte, o aluno pode conferir o que mudou. A primeira consulta lê a fotografia salva e a segunda lê a cena atual.

```bash
cat pods.txt
k get pods --no-headers
```

### Comandos e operadores

| Recurso | Comportamento esperado | Exemplo |
|---|---|---|
| `pwd`, `ls`, `cd` | Navegar pelo diretório da prática e pelos exemplos da lição | `ls -l` |
| `echo`, `cat`, `tac` | Escrever texto, concatenar arquivos ou inverter a ordem das linhas de cada arquivo | `tac eventos.txt` |
| `>`, `>>`, `<` | Criar ou truncar, acrescentar ao final ou ler pela entrada padrão | `wc -l < pods.txt` |
| `\|` | Encaminhar a saída padrão para a etapa seguinte | `k get pods \| grep Running \| head -n 3` |
| `more` | Paginar um arquivo ou a saída do comando anterior | `k get pods -A \| more` |
| `head`, `tail`, `grep` | Selecionar linhas por quantidade ou texto. Preservar os filtros existentes, incluindo `-i` e `-v` | `tail -n 5 eventos.txt` |
| `sort`, `uniq`, `wc -l` | Ordenar, remover duplicatas adjacentes e contar quebras de linha | `sort nomes.txt \| uniq -c` |
| `touch`, `cp`, `mv`, `rm` | Manipular apenas os arquivos da prática, sem remoção recursiva | `cp pods.txt antes.txt` |
| `2>`, `2>>`, `2>&1` | Separar erros e normalizar a ordem dos redirecionamentos da esquerda para a direita | `k get pod ausente 2> erros.txt` |
| `tee`, `tee -a` | Salvar uma cópia da saída e continuar o fluxo | `k get nodes \| tee nodes.txt \| more` |

Em `more`, Espaço avança uma página, Enter avança uma linha e Q sai. Oferecer os mesmos controles por toque, com indicação de posição. Se o texto couber, devolver o prompt imediatamente. Ao sair, restaurar o foco e preservar o histórico. As teclas do paginador não devem avançar a aula. Preservar `help`, `history`, `clear`, `less` e os exemplos já existentes.

### Autocomplete e mensagens de erro

Usar o mesmo catálogo para interpretar, sugerir e documentar comandos. Distinguir o que a ferramenta aceita do que a identidade pode fazer. Uma sugestão nunca executa uma consulta, muda o estado ou registra evidência.

- Depois de `k auth can-i `, sugerir os verbos disponíveis. Depois de `watch `, sugerir recursos. Completar namespaces, identidade e sub-recursos suportados, incluindo `--subresource=log` para pods.
- Em `k create role leitor --verb=get,list,`, completar somente o último item, sem duplicar verbos. Oferecer recursos para `--resource=`.
- Em `get`, `describe`, `logs`, `create`, `patch`, `set` e `rollout`, completar os argumentos, nomes e flags implementados para cada operação. Respeitar o namespace selecionado, o alias `k` e a posição do cursor.
- Depois de um pipe, abrir uma nova lista de comandos que aceitam entrada. Após um redirecionamento ou um comando de leitura, sugerir caminhos virtuais. Preservar aspas, prefixos e o restante da linha.
- Tab completa, setas percorrem opções, Enter confirma a seleção e Esc fecha. Mostrar uma explicação curta em português ou inglês para argumentos ausentes, opções desconhecidas, arquivos inexistentes e erros de sintaxe. Distinguir permissão negada de operação ainda indisponível no simulador.

### Estado, arquivos e diagrama

| Escopo | O que permanece | Quando reinicia |
|---|---|---|
| Aula | Arquivos criados e histórico durante a lição. Manter os exemplos originais em uma área somente leitura e permitir cópias editáveis. | Trocar de lição, reiniciar a prática ou recarregar a página |
| Cena | Uma cópia dos recursos do passo para experimentar alterações. | Mudar de passo ou restaurar a cena |
| Laboratório de incidente | Recursos, arquivos e observações exclusivos da tentativa, sujeitos às ações permitidas pelo caso. | Reiniciar ou encerrar a tentativa |

Trocar o idioma mantém a sessão. `clear` limpa somente a saída. Indicar quando a cena divergiu do exemplo e oferecer **Restaurar cena** e **Reiniciar prática** com escopos explícitos.

Começar as alterações de recursos com `scale` e `set image`. Derivar a resposta, as consultas seguintes e o diagrama do mesmo estado. Por exemplo, ao escalar um Deployment de dois para quatro pods, mostrar a criação e a prontidão, atualizar `get pods` e restaurar as duas réplicas ao reiniciar. Reutilizar a [simulação de YAML](ADR-025-deployment-yaml.md) onde houver correspondência. Expandir depois para `apply -f`, `patch` e `rollout undo` nos recursos modelados. O aviso atual de somente leitura permanece válido nos exercícios sem mutação implementada.

### Interpretação e isolamento

1. Analisar a linha inteira antes de executar. Reconhecer aspas simples e duplas, escapes e operadores mesmo sem espaços. Tratar `echo "a|b > c"` como texto literal. Rejeitar aspas abertas, pipes vazios e redirecionamentos incompletos sem efeitos parciais.
2. Cada comando recebe argumentos e entrada padrão e devolve saída padrão, saída de erro, código de saída e observações. Por padrão, só a saída padrão percorre o pipe. Aplicar os redirecionamentos na ordem escrita. Distinguir `> saida.txt 2>&1` de `2>&1 > saida.txt`.
3. Restringir caminhos ao sistema de arquivos virtual. Manter os caminhos didáticos existentes como exemplos locais. Sem acesso a arquivos reais, rede, credenciais, execução de processos ou avaliação de código. Limitar tamanho de arquivos, quantidade de etapas e volume de saída. Avisar antes de perder dados por limite.
4. Preservar a origem das linhas ao filtrar, inverter, salvar e reler. No laboratório, contar apenas evidências efetivamente exibidas, inclusive por página. Texto digitado com `echo`, totais agregados e dados de uma revisão anterior não comprovam recuperação. Ao cancelar ou reiniciar, descartar impressão e operações pendentes da sessão antiga.

Ficam fora do escopo inicial scripts, laços, expansão de variáveis, substituição de comandos e execução geral de sequências com `&&` ou `;`. Manter exemplos compostos já cadastrados como respostas didáticas específicas. Exibir uma mensagem clara quando uma construção não tiver suporte.

## Entregas e critérios de aceite

| Etapa | Entrega | Teste de aceitação |
|---|---|---|
| T3.1 · publicada | Análise de linha, arquivos em memória, `echo`, `cat`, `tac`, `>`, `>>`, `<`, pipes e `more` | Gravar duas linhas, anexar uma terceira, inverter a ordem, paginar e reler o arquivo original intacto. Testar aspas e operadores sem espaços. |
| T3.2 · implementada | Filtros, navegação, cópias, erros e `tee` | Comparar saída na tela e em arquivo, validar os dois sentidos de `2>&1` e proteger os exemplos originais. |
| T3.3 · piloto local | Autocomplete contextual, ajuda e erros | Completar `--verb=get,list,wa`, um nome após `cat` e um filtro após pipe. Garantir que Tab não altere recursos nem evidências. |
| T3.4 · piloto local | Alterações simuladas e diagrama | Escalar, consultar, mudar a imagem, observar o resultado e restaurar a cena sem perder o arquivo salvo. |
| T3.5 · piloto local | Missões de terminal e integração com incidentes | Resolver uma tarefa por dois caminhos equivalentes. Verificar que arquivos antigos, texto inventado e páginas não vistas não concluem a missão. |

Em cada entrega, testar o motor isoladamente e o fluxo no navegador em PT e EN, com teclado e tela estreita. Manter funcionando os comandos das aulas, as três abas de prova e os 16 casos de incidentes. Validar que duas sessões simultâneas não compartilham arquivos ou ações.

## Consequências

A prática continua disponível sem instalar ferramentas ou administrar um cluster. Cada comando adicional exige exemplos, documentação de limites e testes. Um shell completo elevaria o custo de carregamento e dificultaria a associação entre a saída e a cena. O subconjunto proposto prioriza as tarefas que o aluno consegue repetir e verificar durante o curso.
