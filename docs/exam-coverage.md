# Mapa de cobertura KCNA e KCSA × lições

Passo 6 do plano da [ADR-008](adr/ADR-008-retrieval-and-spaced-review.md). Para cada item do currículo oficial, este mapa diz em que lição e passo o site ensina aquilo. Regra da ADR: **o banco de questões só cobra o que o site ensina**. Uma lacuna primeiro ganha conteúdo, com fonte, e só depois perguntas.

## Fonte

Currículos oficiais da CNCF, conferidos em **04/12/2026**:

| Prova | Arquivo | SHA-256 do PDF baixado |
|---|---|---|
| KCNA | [KCNA_Curriculum.pdf](https://raw.githubusercontent.com/cncf/curriculum/master/KCNA_Curriculum.pdf) | `2141ce75db8c67a72588775345d3b8448e4a6d3f3b46c37f86f4b388c153b8ff` |
| KCSA | [KCSA Curriculum.pdf](https://raw.githubusercontent.com/cncf/curriculum/f5ab45e/KCSA%20Curriculum.pdf) | `2855eb7db729ab9ad0136b87d002560f82297e66e811026159df946227d5114a` |

Domínios, pesos e subtemas são os mesmos de `data/recall/exams.js`. O currículo lista só os nomes dos subtemas, sem detalhe. Por isso a coluna "o que o site ensina" é o nosso recorte de cada tema, e a fonte de cada conteúdo novo vem da documentação oficial do projeto.

## Legenda

| Marca | Significado |
|---|---|
| ✅ | Coberto: há passos que ensinam o tema |
| ◐ | Parcial: o tema aparece, mas falta uma parte que a prova costuma pedir |
| ✗ | Lacuna: nenhuma lição ensina |

Os passos estão no formato `lição-passo`, por exemplo `cluster-5` para o passo 5 de *Anatomia de um cluster*. É o mesmo endereço da página (`#cluster-5`).

## KCNA

| Domínio (peso) | Subtema | | Onde o site ensina | O que falta |
|---|---|---|---|---|
| Kubernetes Fundamentals (44%) | Kubernetes Core Concepts | ✅ | intro, cluster, pods, service, workloads, config-2..6, storage, extend-5..7 | — |
| | Administration | ✅ | kubeadm, sched-10..11, helm, observ-8 | — |
| | Scheduling | ✅ | cluster-5, escala-5, sched | — |
| | Containerization | ✅ | intro-2..4, images, extend-2 | — |
| Container Orchestration (28%) | Networking | ✅ | service, network, netpol | — |
| | Security | ✅ | rbac, config-7..10, netpol | — |
| | Troubleshooting | ✅ | trouble, observ, nodefail | — |
| | Storage | ✅ | storage, extend-3 | — |
| Cloud Native Application Delivery (16%) | Application Delivery | ✅ | rollout, helm, workloads-10..11, gitops, entrega | — (o módulo 07 agora diz "fora da CKA, CKAD e CKS", e as perguntas do GitOps têm selo KCNA) |
| | Debugging | ✅ | observ, trouble, probes | — |
| Cloud Native Architecture (12%) | Observability | ✅ | observ-1..9, observ-10..12 (três sinais, Prometheus, OpenTelemetry), istio-9, cilium-8 | — |
| | Cloud Native Ecosystem and Principles | ✅ | ecossistema-1..7, intro-10 | — |
| | Cloud Native Community and Collaboration | ✅ | ecossistema-8..10 | — |

## KCSA

| Domínio (peso) | Subtema | | Onde o site ensina | O que falta |
|---|---|---|---|---|
| Overview of Cloud Native Security (14%) | The 4Cs of Cloud Native Security | ✅ | ameacas-2..3 | — |
| | Cloud Provider and Infrastructure Security | ✅ | hardening-7..8, sistema-2..5 | — |
| | Controls and Frameworks | ✅ | hardening-2..3, ameacas-11 | — |
| | Isolation Techniques | ✅ | isolamento-6..8, sistema-6..9, netpol | — |
| | Artifact Repository and Image Security | ✅ | images-5..8, supply | — |
| | Workload and Application Code Security | ✅ | config-7..10, images-8, runtime-6 | — |
| Kubernetes Cluster Component Security (22%) | API Server | ✅ | rbac-3, hardening-3..5 | — |
| | Controller Manager | ✅ | cluster-6, hardening-11 | — |
| | Scheduler | ✅ | cluster-5, sistema-3, hardening-11 | — |
| | Kubelet | ✅ | cluster-7, sistema-3, hardening (pergunta sobre NodeRestriction) | — |
| | Container Runtime | ✅ | cluster-8, extend-2, isolamento-7..8 | — |
| | KubeProxy | ✅ | network-3, hardening-11 | — |
| | Pod | ✅ | config-7..10 | — |
| | Etcd | ✅ | cluster-4, kubeadm-9..10, isolamento-3..4, sistema-3 | — |
| | Container Networking | ✅ | network-2, netpol, cilium, istio | — |
| | Client Security | ✅ | kubeadm-6, hardening-12 | — |
| | Storage | ✅ | storage-3, storage-12 (volumes com segurança), isolamento-3 | — |
| Kubernetes Security Fundamentals (22%) | Pod Security Standards | ✅ | config-10, isolamento-6 | — |
| | Pod Security Admissions | ✅ | config-10..11 | — |
| | Authentication | ✅ | rbac-3..4, hardening-5, kubeadm-12 | — |
| | Secrets | ✅ | config-5..6, isolamento-2..5, rbac-11 | — |
| | Isolation and Segmentation | ✅ | isolamento-6, netpol | — |
| | Audit Logging | ✅ | runtime-7..9 | — |
| | Network Policy | ✅ | netpol, hardening-8, cilium-6 | — |
| Kubernetes Threat Model (16%) | Kubernetes Trust Boundaries and Data Flow | ✅ | ameacas-4..5 | — |
| | Persistence | ✅ | ameacas-7, runtime-5 | — |
| | Denial of Service | ✅ | ameacas-8, sched-3..4, isolamento-6 | — |
| | Malicious Code Execution and Compromised Applications in Containers | ✅ | runtime-1..6, isolamento-7..8 | — |
| | Attacker on the Network | ✅ | ameacas-9, netpol, isolamento-9 | — |
| | Access to Sensitive Data | ✅ | hardening-7..8, rbac-11, isolamento-2..5 | — |
| | Privilege Escalation | ✅ | config-7..9, sistema-6..9, rbac-11 | — |
| Platform Security (16%) | Supply Chain Security | ✅ | supply | — |
| | Image Repository | ✅ | images-5, supply-8 | — |
| | Observability | ✅ | runtime, cilium-8, istio-9 | — |
| | Service Mesh | ✅ | istio, cilium-10 | — |
| | PKI | ✅ | kubeadm-12, istio-4 | — |
| | Connectivity | ✅ | istio, cilium-9, hardening-9 | — |
| | Admission Control | ✅ | rbac-3, config-10..11, supply-8, supply-10 | — |
| Compliance and Security Frameworks (10%) | Compliance Frameworks | ✅ | hardening-2, ameacas-11 | — |
| | Threat Modeling Frameworks | ✅ | ameacas-6, ameacas-10, runtime-5 | — |
| | Supply Chain Compliance | ✅ | supply-5, supply-7, ameacas-12 | — |
| | Automation and Tooling | ✅ | hardening-2, supply-3, supply-6, runtime-2, ameacas-13 | — |

## Resumo

| Prova | ✅ | ◐ | ✗ |
|---|---|---|---|
| KCNA (13 subtemas) | 13 | 0 | 0 |
| KCSA (42 subtemas) | 42 | 0 | 0 |

Atualizado em 04/12/2026, depois das lições *Ecossistema e comunidade cloud native* (módulo 05) e *Modelo de ameaças* (módulo 06) e dos passos acrescentados em observ, hardening, config e supply. Fontes em [`kcna-kcsa-references.md`](kcna-kcsa-references.md).

Na primeira versão do mapa (mesma data) eram KCNA 10/1/2 e KCSA 26/14/2. Em 05/12/2026, Storage (KCSA, Cluster Component Security) ganhou o passo *Volumes com segurança* (storage-12), e o mapa fechou sem lacunas.

## Banco dos simulados

Com o mapa completo, cada prova ganhou um banco de **200 questões** (`data/quiz/kcna.js` e `data/quiz/kcsa.js`), distribuídas pelos pesos oficiais. Toda questão aponta para o passo da lição que ensina o tema (`les`/`step`), e um teste confere que o passo existe.
