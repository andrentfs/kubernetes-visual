# Mapa de cobertura KCNA e KCSA × lições

Passo 6 do plano da [ADR-008](adr/ADR-008-retrieval-and-spaced-review.md). Para cada item do currículo oficial, este mapa diz em que lição e passo o site ensina aquilo. Regra da ADR: **o banco de questões só cobra o que o site ensina**. Uma lacuna primeiro ganha conteúdo, com fonte, e só depois perguntas.

## Fonte

Currículos oficiais da CNCF, conferidos em **04/12/2026**:

| Prova | Arquivo | SHA-256 do PDF baixado |
|---|---|---|
| KCNA | [KCNA_Curriculum.pdf](https://raw.githubusercontent.com/cncf/curriculum/master/KCNA_Curriculum.pdf) | `2141ce75db8c67a72588775345d3b8448e4a6d3f3b46c37f86f4b388c153b8ff` |
| KCSA | [KCSA Curriculum.pdf](https://raw.githubusercontent.com/cncf/curriculum/master/KCSA%20Curriculum.pdf) | `2855eb7db729ab9ad0136b87d002560f82297e66e811026159df946227d5114a` |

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
| Cloud Native Application Delivery (16%) | Application Delivery | ✅ | rollout, helm, workloads-10..11, gitops | GitOps está no módulo 07, marcado "fora das provas". Ele vale para a KCNA, então o selo do módulo precisa dizer isso |
| | Debugging | ✅ | observ, trouble, probes | — |
| Cloud Native Architecture (12%) | Observability | ◐ | observ (logs, events, `kubectl top`), istio-9 (tracing), cilium-8 (Hubble) | Os três sinais (logs, métricas e traces), Prometheus (coleta por *pull*, exporters, PromQL básico) e OpenTelemetry |
| | Cloud Native Ecosystem and Principles | ✗ | intro-10 (estado desejado) | O que é cloud native, a CNCF, os níveis de maturidade dos projetos (sandbox, incubating, graduated), o landscape e os princípios (automação, imutabilidade, microsserviços) |
| | Cloud Native Community and Collaboration | ✗ | — | Governança aberta, SIGs, KEPs, ciclo de releases do Kubernetes e como contribuir |

## KCSA

| Domínio (peso) | Subtema | | Onde o site ensina | O que falta |
|---|---|---|---|---|
| Overview of Cloud Native Security (14%) | The 4Cs of Cloud Native Security | ✗ | hardening-1 (entradas do cluster), runtime-4 (ameaças por camada) | As camadas Cloud, Cluster, Container e Code, e o que proteger em cada uma |
| | Cloud Provider and Infrastructure Security | ✅ | hardening-7..8, sistema-2..5 | — |
| | Controls and Frameworks | ◐ | hardening-2..3 (CIS Benchmark) | Outros controles e frameworks além do CIS |
| | Isolation Techniques | ✅ | isolamento-6..8, sistema-6..9, netpol | — |
| | Artifact Repository and Image Security | ✅ | images-5..8, supply | — |
| | Workload and Application Code Security | ✅ | config-7..10, images-8, runtime-6 | — |
| Kubernetes Cluster Component Security (22%) | API Server | ✅ | rbac-3, hardening-3..5 | — |
| | Controller Manager | ◐ | cluster-6, nodefail-1, trouble-10 | A parte de segurança: credenciais por controller, chave das ServiceAccounts e portas expostas |
| | Scheduler | ◐ | cluster-5, sistema-3 (porta 10259), trouble-10 | A parte de segurança: bind só local e autenticação |
| | Kubelet | ✅ | cluster-7, sistema-3, hardening (pergunta sobre NodeRestriction) | — |
| | Container Runtime | ✅ | cluster-8, extend-2, isolamento-7..8 | — |
| | KubeProxy | ◐ | network-3, cilium-1, cilium-5 | A parte de segurança: porta de métricas, kubeconfig próprio |
| | Pod | ✅ | config-7..10 | — |
| | Etcd | ✅ | cluster-4, kubeadm-9..10, isolamento-3..4, sistema-3 | — |
| | Container Networking | ✅ | network-2, netpol, cilium, istio | — |
| | Client Security | ◐ | kubeadm-6 (kubeconfig) | Proteger o kubeconfig, credenciais de curta duração e plugins de autenticação |
| | Storage | ◐ | storage-3 (hostPath), isolamento-3 (Secrets cifrados) | Riscos de volumes (hostPath, permissões) reunidos num só lugar |
| Kubernetes Security Fundamentals (22%) | Pod Security Standards | ✅ | config-10, isolamento-6 | — |
| | Pod Security Admissions | ◐ | config-10 | Os três modos (enforce, audit, warn) e as versões do perfil |
| | Authentication | ✅ | rbac-3..4, hardening-5, kubeadm-12 | — |
| | Secrets | ✅ | config-5..6, isolamento-2..5, rbac-11 | — |
| | Isolation and Segmentation | ✅ | isolamento-6, netpol | — |
| | Audit Logging | ✅ | runtime-7..9 | — |
| | Network Policy | ✅ | netpol, hardening-8, cilium-6 | — |
| Kubernetes Threat Model (16%) | Kubernetes Trust Boundaries and Data Flow | ✗ | — | As fronteiras de confiança do cluster e por onde os dados passam |
| | Persistence | ◐ | runtime-5 (fase do ataque) | Como um invasor fica no cluster (static pods, CronJobs, imagens alteradas, credenciais) |
| | Denial of Service | ◐ | sched-3..4, isolamento-6 | Ligar quotas e limites à ameaça de negação de serviço |
| | Malicious Code Execution and Compromised Applications in Containers | ✅ | runtime-1..6, isolamento-7..8 | — |
| | Attacker on the Network | ◐ | istio-1, netpol-1, isolamento-9 | Reunir as ameaças de rede: escuta, movimento lateral e falsificação |
| | Access to Sensitive Data | ✅ | hardening-7..8, rbac-11, isolamento-2..5 | — |
| | Privilege Escalation | ✅ | config-7..9, sistema-6..9, rbac-11 | — |
| Platform Security (16%) | Supply Chain Security | ✅ | supply | — |
| | Image Repository | ✅ | images-5, supply-8 | — |
| | Observability | ✅ | runtime, cilium-8, istio-9 | — |
| | Service Mesh | ✅ | istio, cilium-10 | — |
| | PKI | ✅ | kubeadm-12, istio-4 | — |
| | Connectivity | ✅ | istio, cilium-9, hardening-9 | — |
| | Admission Control | ◐ | rbac-3, config-10, supply-8 | Webhooks de admissão (validação e mutação) e ValidatingAdmissionPolicy |
| Compliance and Security Frameworks (10%) | Compliance Frameworks | ◐ | hardening-2 (CIS) | Outros frameworks e o que cada um pede |
| | Threat Modeling Frameworks | ◐ | runtime-5 (MITRE ATT&CK) | STRIDE e a matriz de ameaças para Kubernetes |
| | Supply Chain Compliance | ◐ | supply-5 (SBOM), supply-7 (assinaturas) | SLSA e procedência (provenance) |
| | Automation and Tooling | ✅ | hardening-2, supply-3, supply-6, runtime-2 | — |

## Resumo

| Prova | ✅ | ◐ | ✗ |
|---|---|---|---|
| KCNA (13 subtemas) | 10 | 1 | 2 |
| KCSA (42 subtemas) | 26 | 14 | 2 |

As lacunas se concentram em dois blocos:

1. **KCNA, Cloud Native Architecture (12%)**: ecossistema, comunidade e a parte de observabilidade além do `kubectl`.
2. **KCSA, visão geral, modelo de ameaças e frameworks (40% somados)**: 4Cs, fronteiras de confiança, classes de ameaça e frameworks de conformidade e de modelagem de ameaças.

O restante são acréscimos curtos (um ou dois passos) em lições que já existem.
