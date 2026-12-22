# JSONPath na prática — referências

Consultado em **21/12/2026**, com o Kubernetes 1.37 como referência.

## Provas

| Fato usado na lição | Fonte oficial |
|---|---|
| Os currículos da CKA, da CKAD e da CKS não citam JSONPath nem JSON | https://github.com/cncf/curriculum (`CKA_Curriculum.pdf`, `CKAD_Curriculum.pdf`, `CKS_Curriculum.pdf`) |
| O ambiente da CKA e da CKAD traz `kubectl` com o alias `k` e autocompletar, `yq`, `curl`, `wget` e `man`. A página não cita `jq` | https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad |

Por isso a lição diz que JSONPath ajuda a responder mais rápido, sem afirmar que ele é cobrado.

## Comandos

| Fato usado na lição | Fonte oficial |
|---|---|
| Sintaxe do JSONPath: `$` opcional, `[n]`, `[a:b:c]`, `[*]`, `?()`, `range`/`end`, texto entre aspas | https://kubernetes.io/docs/reference/kubectl/jsonpath/ |
| Expressões regulares não são aceitas; a página recomenda o `jq` | https://kubernetes.io/docs/reference/kubectl/jsonpath/ |
| Exemplos com `custom-columns`, `--sort-by`, Secret e `base64` | https://kubernetes.io/docs/reference/kubectl/quick-reference/ |
| Índice fora da lista gera erro; campo ausente sai vazio; `[]` vale como o primeiro item | https://github.com/kubernetes/client-go/tree/master/util/jsonpath, executado no commit `f9ec621` |
| `custom-columns` mostra `<none>` quando o campo não existe | https://github.com/kubernetes/kubectl/blob/master/pkg/cmd/get/customcolumn.go |
| `kubectl top --sort-by` aceita só `cpu` ou `memory` e põe o maior primeiro | https://github.com/kubernetes/kubectl/blob/master/pkg/cmd/top/top_pod.go |

## Imagens mostradas no terminal

CoreDNS `v1.14.6` e etcd `3.7.0-0` são os padrões do kubeadm 1.37.0, em `cmd/kubeadm/app/constants/constants.go` (https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go).
