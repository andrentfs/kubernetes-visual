# Fontes do conteúdo KCNA e KCSA

Fontes das lições *Ecossistema e comunidade cloud native* (módulo 05) e *Modelo de ameaças* (módulo 06), e dos passos acrescentados em *Observabilidade*, *ConfigMaps, Secrets e SecurityContext*, *Segurança do cluster* e *Cadeia de suprimentos*. Elas fecham as lacunas de [`exam-coverage.md`](exam-coverage.md).

Tudo foi conferido em **04/12/2026**. Antes de mudar um número ou um status, confira de novo e atualize a data.

## KCNA: ecossistema, comunidade e observabilidade

| Fato usado no site | Fonte |
|---|---|
| Definição cloud native v1.1 (aprovada em 26/02/2024): sistemas fracamente acoplados, seguros, resilientes, gerenciáveis, sustentáveis e observáveis. Técnicas citadas: containers, service meshes, multi-tenancy, microsserviços, infraestrutura imutável, serverless e APIs declarativas | [cncf/toc DEFINITION.md](https://github.com/cncf/toc/blob/main/DEFINITION.md) |
| Níveis de maturidade da CNCF: Sandbox, Incubating, Graduated e Archived. Graduated é estável, amplamente adotado e pronto para produção | [cncf.io/projects](https://www.cncf.io/projects/) |
| Projetos citados como Graduated: Kubernetes, Prometheus, OpenTelemetry, Fluentd, Jaeger, Argo, Flux, Cilium, Istio, etcd, containerd, Falco, Helm e Knative | [cncf.io/projects](https://www.cncf.io/projects/) |
| OpenTelemetry virou Graduated em 21/05/2026. Nasceu em 2019 da fusão de OpenTracing e OpenCensus | [Anúncio da CNCF](https://www.cncf.io/announcements/2026/05/21/cloud-native-computing-foundation-announces-opentelemetrys-graduation-solidifying-status-as-the-de-facto-observability-standard/) |
| Cerca de três versões menores do Kubernetes por ano. O ciclo tem desenvolvimento, code freeze e lançamento, e o Release Team cuida de cada versão | [kubernetes.io/releases/release](https://kubernetes.io/releases/release/) |
| Cada versão menor recebe patches por cerca de 14 meses: 12 de suporte normal e 2 em modo de manutenção | [kubernetes.io/releases/patch-releases](https://kubernetes.io/releases/patch-releases/) |
| O projeto mantém branches de release das três versões menores mais recentes | [Version Skew Policy](https://kubernetes.io/releases/version-skew-policy/) |
| Governança: SIGs (com chairs e charter), subprojetos, Working Groups, Committees e Steering Committee. KEP é o processo para mudanças que cruzam SIGs | [kubernetes/community governance.md](https://github.com/kubernetes/community/blob/master/governance.md) |
| Papéis de contribuidor: member, reviewer, approver e subproject owner | [community-membership.md](https://github.com/kubernetes/community/blob/master/community-membership.md) |
| Prometheus: coleta por *pull* de endpoints `/metrics`, séries temporais e PromQL | [prometheus.io: Overview](https://prometheus.io/docs/introduction/overview/) |
| OpenTelemetry: APIs, SDKs e Collector para traces, métricas e logs, com o protocolo OTLP | [opentelemetry.io: What is OpenTelemetry?](https://opentelemetry.io/docs/what-is-opentelemetry/) |

## KCSA: modelo de ameaças e frameworks

| Fato usado no site | Fonte |
|---|---|
| Os 4Cs (Cloud, Clusters, Containers, Code): segurança em camadas, defesa em profundidade, e cada camada depende da de fora | [Visão Geral da Segurança Cloud Native (kubernetes.io, versão em português, que ainda traz os 4Cs)](https://kubernetes.io/pt/docs/concepts/security/overview/) |
| A documentação atual organiza o tema pelas fases do ciclo de vida: Develop, Distribute, Deploy e Runtime | [Cloud Native Security and Kubernetes](https://kubernetes.io/docs/concepts/security/cloud-native-security/) |
| Fronteiras de confiança e fluxo de dados como base do modelo de ameaças (auditoria de segurança de 2019, patrocinada pela CNCF) | [Trail of Bits, KubeCon NA 2019](https://raw.githack.com/mm-k8s-ug/kubecon-slides/master/slides/2019-kubecon-na/Piloting%20Around%20the%20Rocks%20Avoiding%20Threats%20in%20Kubernetes%20-%20Robert%20Tonic%20&%20Stefan%20Edwards,%20Trail%20of%20Bits%20-%20KubeCon%202019%20Presentation.pdf) |
| Técnicas de Persistence, Privilege Escalation, Lateral Movement, Credential Access e Impact | [Microsoft Threat Matrix for Kubernetes](https://microsoft.github.io/Threat-Matrix-for-Kubernetes/) |
| STRIDE: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege | [Microsoft Threat Modeling Tool: threats](https://learn.microsoft.com/azure/security/develop/threat-modeling-tool-threats) |
| Kubernetes Hardening Guide da NSA e da CISA, versão 1.2 (agosto de 2022) | [PDF oficial](https://media.defense.gov/2022/Aug/29/2003066362/1/1/0/CTR_KUBERNETES_HARDENING_GUIDANCE_1.2_20220829.PDF) |
| NIST SP 800-190, *Application Container Security Guide* | [csrc.nist.gov](https://csrc.nist.gov/pubs/sp/800/190/final) |
| SLSA Build L0 a L3 e o conceito de procedência (*provenance*) | [slsa.dev spec v1.0](https://slsa.dev/spec/v1.0/levels) |
| Pod Security Admission: modos enforce, audit e warn, níveis privileged, baseline e restricted, e o rótulo `-version` | [Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/) |
| ValidatingAdmissionPolicy: estável desde a v1.30, regras em CEL, Policy + Binding, alternativa declarativa e dentro do processo aos webhooks de validação | [Validating Admission Policy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/) |
| Flags de segurança do controller-manager, do scheduler e do kube-proxy (`--use-service-account-credentials`, `--bind-address`, `--profiling`, e no kube-proxy `--metrics-bind-address`, padrão 127.0.0.1:10249) | [kube-controller-manager](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [kube-scheduler](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/), [kube-proxy](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-proxy/) |
| Segurança de volumes (passo *Volumes com segurança*, conferido em 05/12/2026): Secrets montados como volume ficam em tmpfs (memória); `fsGroup` define o grupo dono dos arquivos do volume; `readOnly` no volumeMount; baseline e restricted não permitem hostPath | [Volumes: secret](https://kubernetes.io/docs/concepts/storage/volumes/#secret), [Security context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/), [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/) |
| kubeconfig e plugins de credencial (`exec`) para tokens de curta duração | [Organizing cluster access](https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/), [client-go credential plugins](https://kubernetes.io/docs/reference/access-authn-authz/authentication/#client-go-credential-plugins) |
