// Imagens de compartilhamento das lições (ADR-046): qual passo ilustra cada lição e quando a imagem precisa ser refeita.
import { createHash } from 'node:crypto';

/** Passo cujo diagrama aparece na imagem. Toda lição precisa de um. */
export const OG_STEP = {
  intro: 9, cluster: 11, images: 1, pods: 9, workloads: 3, config: 3, storage: 6, service: 5, network: 4, netpol: 4,
  escala: 6, sched: 8, rollout: 6, probes: 4, nodefail: 6, helm: 5, observ: 11, jsonpath: 8, kubeadm: 11, trouble: 5, extend: 7,
  rbac: 6, tudo: 1, ecossistema: 4, ameacas: 2, hardening: 5, sistema: 6, isolamento: 9, supply: 7, runtime: 3,
  istio: 6, cilium: 5, gitops: 3, entrega: 3, devsecops: 1,
};
/** Aumente ao mudar o desenho do cartão, para que todas as imagens sejam refeitas. */
const DESIGN = 1;
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_MANIFEST = 'assets/og/manifest.json';
export const ogPath = (lang, id) => `assets/og/${lang}/${id}.jpg`;

/** O que o cartão mostra. d vem de data() em gen-lesson-pages.mjs. */
export function ogCard(lang, id, d) {
  const T = d.TXT[lang], sc = d.S[id], step = OG_STEP[id];
  return { lang, id, step, mod: sc.mod, module: T.mods[sc.mod], title: T.les[id].t, minutes: sc.min, steps: sc.steps.length };
}
/** Muda quando muda o texto do cartão, o passo escolhido ou o diagrama dele. */
export function ogKey(lang, id, d) {
  const card = ogCard(lang, id, d);
  return createHash('sha256').update(JSON.stringify([DESIGN, card, d.S[id].steps[card.step - 1].s()])).digest('hex').slice(0, 16);
}
