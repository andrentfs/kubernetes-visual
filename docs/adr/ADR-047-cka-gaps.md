# ADR-047 — O que falta da CKA nas provas práticas

**Aceita em 23/12/2026** · Completa a [ADR-043](ADR-043-practical-lab.md) e a [ADR-044](ADR-044-node-side-of-the-lab.md)

## Contexto

O currículo da CKA tem 27 competências. Oito não tinham tarefa no laboratório: infraestrutura, alta disponibilidade, extensões (CNI, CSI e CRI), CRDs e operators, rede entre Pods, Gateway API, CoreDNS e tipos de volume. Quem treinava só pelo simulador não via esses assuntos.

O cluster simulado também escondia uma falha comum: os nomes dos Services resolviam mesmo com o CoreDNS parado.

## Decisão

As tarefas saem do currículo público. Relatos de prova, listas de questões e dumps não entram, como já diz a ADR-043.

### Bloco 1 — sem CRD (presente)

| Tarefa | Competência | O que treina |
|---|---|---|
| `dns-down` | CoreDNS | Achar no log o erro do Corefile, corrigir o ConfigMap e confirmar com `nslookup` |
| `late-binding` | Tipos de volume e retenção | PVC que espera o Pod (`WaitForFirstConsumer`) e volume com `Retain` |
| `share-node` | Agendamento | Ler `describe node`, calcular o que sobra e dividir entre as réplicas |

**O DNS depende do CoreDNS.** O pod lê o Corefile do ConfigMap. Com erro, ele entra em `CrashLoopBackOff` com a mensagem do programa real, e `nslookup`, `curl` e `wget` param de resolver nomes. Um pod que já rodava recusa a configuração ruim e continua com a anterior, como faz o plugin `reload`.

**A conta aceita uma faixa.** `share-node` pede de 70% a 90% do que está livre, e a correção calcula o livre pelo estado do cluster. Não há um número único para decorar.

### Bloco 2 — com CRD

O cluster simulado passa a aceitar um CustomResourceDefinition e os objetos dele. Depois entram:

1. Instalar uma CNI por operator, com os nodes em `NotReady` até a rede subir.
2. Instalar um operator e criar o recurso que ele administra.
3. Publicar um Service com Gateway API.

### Só nas lições

Preparar a infraestrutura e montar alta disponibilidade continuam sem tarefa. O laboratório tem um control plane só, e simular mais de um traria pouco para o treino.

## Como sabemos que está certo

- 49 Corefiles, 27 deles com erro, têm a mesma resposta no simulador e no CoreDNS v1.14.6.
- `late-binding` e `share-node` foram resolvidas num Kubernetes v1.37.4 real e deram nota total com os mesmos critérios.
- Em `share-node`, uma primeira tentativa alta demais trava a atualização: as réplicas antigas ocupam o espaço das novas. O cluster real trava igual. A dica explica a saída.

## Limites

- O simulador confere as diretivas do Corefile e as opções de `health`, `cache`, `kubernetes` e `forward`. Erros nos valores, como `ttl abc`, passam.
- A correção do ConfigMap chega ao pod na hora. No cluster real leva até cerca de um minuto, mais a espera do `CrashLoopBackOff`.
- Só nomes de Services são resolvidos. Nomes externos continuam fora.
- Uma NetworkPolicy que bloqueia a porta 53 ainda não impede a resolução no simulador.
