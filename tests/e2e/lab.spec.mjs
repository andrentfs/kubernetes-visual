// Provas práticas (ADR-043): treino, prova cronometrada, relatório e editor.
import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

const type = async (page, line) => { await page.fill('#lxIn', line); await page.press('#lxIn', 'Enter'); };
const ready = page => page.locator('#lxIn').waitFor();

test('treino: confere pelo estado do cluster, com dica, solução e tradução', async ({ page }) => {
  const errors = await open(page, 'sim/lab/no-endpoints');
  await ready(page);
  await expect(page.locator('.lxText')).toContainText("can't reach the Service");
  await page.getByRole('button', { name: 'Ver em português' }).click();
  await expect(page.locator('.lxText')).toContainText('não alcançam o Service');
  await page.getByRole('button', { name: 'Conferir' }).click();
  await expect(page.locator('.lxRes .no')).toHaveCount(2);
  await type(page, `k patch svc cart -n store -p '{"spec":{"selector":{"app":"cart"},"ports":[{"port":80,"targetPort":80}]}}'`);
  await expect(page.locator('.lxLog')).toContainText('service/cart patched');
  await page.getByRole('button', { name: 'Conferir' }).click();
  await expect(page.locator('.lxVerdict')).toContainText('Tarefa resolvida');
  await page.getByRole('link', { name: 'Todas as tarefas' }).click();
  await expect(page.locator('a[href="#sim/lab/no-endpoints"]')).toContainText('Resolvida');
  expect(errors).toEqual([]);
});

test('treino: registra um erro após comando e preserva a correção', async ({ page }) => {
  await open(page, 'sim/lab/no-endpoints');
  await ready(page);
  const results = () => page.evaluate(() => JSON.parse(localStorage.getItem('k8s-evidence') || '[]')
    .filter(e => e.id === 'task:no-endpoints').map(e => e.result));
  const check = page.getByRole('button', { name: 'Conferir' });
  await check.click();
  expect(await results()).toEqual([]);
  for (let i = 0; i < 2; i++) {
    await type(page, 'k get svc -n store');
    await check.click();
    await check.click();
    expect(await results()).toEqual(['erro']);
    await page.locator('[data-a=reset]').click();
  }
  await type(page, `k patch svc cart -n store -p '{"spec":{"selector":{"app":"cart"},"ports":[{"port":80,"targetPort":80}]}}'`);
  await check.click();
  expect(await results()).toEqual(['erro', 'independente']);
});

test('ADR-045 · dica e solução contam como ajuda, mesmo depois de recomeçar', async ({ page }) => {
  const fix = `k patch svc cart -n store -p '{"spec":{"selector":{"app":"cart"},"ports":[{"port":80,"targetPort":80}]}}'`;
  const results = () => page.evaluate(() => JSON.parse(localStorage.getItem('k8s-evidence') || '[]').map(e => e.result));
  const click = name => page.locator(`.lxActs [data-a=${name}]`).click();
  for (const [steps, expected] of [[[], 'independente'], [['hint'], 'assistido'], [['solve'], 'assistido'], [['solve', 'reset'], 'assistido'], [['reset'], 'independente']]) {
    await open(page, 'sim/lab/no-endpoints');
    await page.evaluate(() => localStorage.removeItem('k8s-evidence'));
    await page.reload();
    await ready(page);
    for (const step of steps) await click(step);
    await ready(page);
    await type(page, fix);
    await expect(page.locator('.lxLog')).toContainText('service/cart patched');
    await click('check');
    await expect(page.locator('.lxVerdict')).toContainText('Tarefa resolvida');
    await expect(page.locator('.lxVerdict')).toContainText(expected === 'assistido' ? 'com ajuda' : /resolvida$/);
    expect(await results(), steps.join(' → ') || 'sem ajuda').toEqual([expected]);
  }
});

test('terminal: Tab completa, seta traz o histórico e heredoc cola em bloco', async ({ page }) => {
  await open(page, 'sim/lab/pv-pvc');
  await ready(page);
  const input = page.locator('#lxIn');
  await input.fill('k describe node node-');
  await input.press('Tab');
  await expect(page.locator('.lxLog')).toContainText('node-1  node-2');
  await input.fill('k get names');
  await input.press('Tab');
  await expect(input).toHaveValue('k get namespaces ');
  await input.press('Enter');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('k get namespaces');
  await type(page, 'cat <<EOF | k apply -f -\napiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: pasted\nEOF');
  await expect(page.locator('.lxLog')).toContainText('configmap/pasted created');
});

test('--help e explain ensinam a montar o comando', async ({ page }) => {
  await open(page, 'sim/lab/rbac-user');
  await ready(page);
  await type(page, 'k create clusterrole --help');
  await expect(page.locator('.lxLog pre').last()).toContainText('kubectl create clusterrole pod-reader --verb=get,list,watch --resource=pods');
  await type(page, 'k explain pod.spec.restartPolicy');
  await expect(page.locator('.lxLog pre').last()).toContainText('OnFailure');
});

test('vim: teclas da prova, recuo e gravação', async ({ page }) => {
  await open(page, 'sim/lab/manifest-review');
  await ready(page);
  await type(page, 'vim /opt/review/agent.yaml');
  const field = page.locator('dialog textarea');
  await field.waitFor();
  await field.press('Escape');
  for (const k of ['g', 'g', '6', 'j', 'd', 'd']) await field.press(k);
  await expect(field).not.toHaveValue(/hostPID/);
  await field.press('u');
  await expect(field).toHaveValue(/hostPID/);
  await field.press('o');
  await page.keyboard.type('hostIPC: false');
  await expect(field).toHaveValue(/hostPID: true\n  hostIPC: false\n/);
  await page.keyboard.press('Control+s');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await type(page, 'grep hostIPC /opt/review/agent.yaml');
  await expect(page.locator('.lxLog pre').last()).toHaveText('  hostIPC: false');
});

test('prova: em inglês, continua depois de recarregar e dá nota por domínio', async ({ page }) => {
  const errors = await open(page, 'sim/exam/cka');
  // A retomada exige uma primeira tarefa com o servidor da API disponível.
  await page.evaluate(() => { Math.random = () => 0.5; });
  await page.getByRole('button', { name: 'Começar a prova' }).click();
  await ready(page);
  await expect(page.locator('.lxTop nav button')).toHaveCount(16);
  await expect(page.locator('.lxClock')).toHaveText(/^0[12]:5\d:\d\d$/);
  await expect(page.getByRole('button', { name: /hint|dica|solu/i })).toHaveCount(0);
  await type(page, 'k create ns kept');
  await page.getByRole('button', { name: 'Flag', exact: false }).first().click();
  await page.reload();
  await ready(page);
  await expect(page.locator('.lxLog')).toContainText('namespace/kept created');
  await type(page, 'k get ns kept');
  await expect(page.locator('.lxLog')).toContainText('Active');
  // Resolve a tarefa 2 pela solução oficial, comando a comando.
  await page.getByRole('button', { name: 'Next →' }).click();
  await expect(page.getByRole('heading', { name: 'Task 2 of 16' })).toBeVisible();
  const solve = await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('k8s-lab-exam')); return [...window.K8SLAB.tasks.find(t => t.id === r.ids[1]).solve]; });
  for (const line of solve) await type(page, line);
  await page.getByRole('button', { name: 'End exam' }).click();
  await page.getByRole('button', { name: 'End and see the score' }).click();
  await expect(page.locator('.lxDoms li')).toHaveCount(5);
  await expect(page.locator('.lxItem').nth(1).locator('summary b')).toHaveText('100%');
  await expect(page.locator('.lxItem').nth(2).locator('summary b')).toHaveText('0%');
  const previous = await page.evaluate(() => JSON.parse(localStorage.getItem('k8s-lab-last-cka')));
  expect(previous).toHaveLength(16);
  await page.getByRole('button', { name: 'Nova prova' }).click();
  await page.reload();
  await page.evaluate(() => { Math.random = () => 0.5; });
  await page.getByRole('button', { name: 'Começar a prova' }).click();
  await ready(page);
  const next = await page.evaluate(() => JSON.parse(localStorage.getItem('k8s-lab-exam')).ids);
  expect(next).toEqual(await page.evaluate(ids => window.LABUI.draw('cka', () => 0.5, ids), previous));
  expect(errors).toEqual([]);
});

test('prova: o tempo acaba mesmo com a página fechada', async ({ page }) => {
  await open(page, 'sim/exam/cks');
  await page.getByRole('button', { name: 'Começar a prova' }).click();
  await ready(page);
  await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('k8s-lab-exam')); r.start -= 7300e3; localStorage.setItem('k8s-lab-exam', JSON.stringify(r)); });
  await page.reload();
  await expect(page.locator('.lxScore')).toContainText('0%');
  await expect(page.locator('.lxScore')).toContainText('02:00:00');
});

for (const [name, hash] of [['lista', 'sim/lab'], ['treino', 'sim/lab/quota'], ['apresentação da prova', 'sim/exam/ckad']])
  for (const width of [390, 1280]) test(`sem rolagem lateral: ${name} em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, hash);
    await page.locator('.lx').waitFor();
    for (const dark of [false, true]) {
      if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });

test('node: etcd restaurado pelo terminal, com editor do manifesto e pergunta do kubeadm', async ({ page }) => {
  const errors = await open(page, 'sim/lab/etcd-restore');
  await ready(page);
  await type(page, 'ssh controlplane');
  await type(page, 'etcdutl snapshot restore /opt/backup/etcd.db --data-dir=/var/lib/etcd-restored');
  await type(page, 'vim /etc/kubernetes/manifests/etcd.yaml');
  const field = page.locator('dialog textarea');
  await field.waitFor();
  await field.fill((await field.inputValue()).replace(/path: \/var\/lib\/etcd$/m, 'path: /var/lib/etcd-restored'));
  await page.keyboard.press('Control+s');
  await expect(field).toBeHidden();
  await type(page, 'kubectl get deploy -n bank');
  await expect(page.locator('.lxLog pre').last()).toContainText('2/2');
  await page.getByRole('button', { name: 'Conferir' }).click();
  await expect(page.locator('.lxVerdict')).toContainText('Tarefa resolvida');
  await page.goto('/#sim/lab/kubeadm-upgrade');
  await ready(page);
  await type(page, 'ssh controlplane');
  await type(page, 'apt-mark unhold kubeadm && apt-get install -y kubeadm=1.37.4-1.1');
  await type(page, 'kubeadm upgrade apply v1.37.4');
  await expect(page.locator('.lxLog pre').last()).toContainText('[y/N]');
  await type(page, 'y');
  await expect(page.locator('.lxLog pre').last()).toContainText('SUCCESS!');
  expect(errors).toEqual([]);
});

test('tarefa resolvida conta na prontidão, e a página da certificação leva às tarefas', async ({ page }) => {
  const errors = await open(page, 'cks');
  await page.locator('a.lktask[href="#sim/lab/metadata-block"]').click();
  await ready(page);
  await type(page, `cat <<'EOF' | kubectl apply -f -
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-metadata
  namespace: cloud
spec:
  podSelector: {}
  policyTypes: ["Egress"]
  egress:
  - to:
    - ipBlock:
        cidr: 0.0.0.0/0
        except: ["169.254.169.254/32"]
EOF`);
  await page.getByRole('button', { name: 'Conferir' }).click();
  await expect(page.locator('.lxVerdict')).toContainText('Tarefa resolvida');
  await page.goto('/#prontidao');
  await page.locator('[data-exam-id=cks]').click();
  await page.locator('.exam-domain summary').first().click();
  await expect(page.locator('.exam-domain').first()).toContainText('Tarefa · Bloquear os metadados da nuvem');
  await page.goto('/#cka');
  await expect(page.locator('.labgo a[href="#sim/exam/cka"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('CRD: lê a definição, corrige o tipo e conclui pelo terminal', async ({ page }) => {
  const errors = await open(page, 'intro-1');
  await page.locator('#q').fill('CRD');
  await page.locator('.slab[data-href="#sim/lab/custom-cache"]').click();
  await ready(page);
  await type(page, 'cat /opt/cache-crd.yaml');
  await expect(page.locator('.lxLog')).toContainText('enum: [Ephemeral, Persistent]');
  const check = page.getByRole('button', { name: 'Conferir' });
  await type(page, `cat <<'EOF' > /opt/answers/cache.yaml
apiVersion: store.example.com/v1
kind: Cache
metadata: {name: cart, namespace: shop}
spec: {mode: Persistent, replicas: "3"}
EOF`);
  await check.click();
  await expect(page.locator('.lxRes .no')).toHaveCount(1);
  await type(page, `sed -i 's/"3"/3/' /opt/answers/cache.yaml`);
  await check.click();
  await expect(page.locator('.lxVerdict')).toContainText('Tarefa resolvida');
  expect(errors).toEqual([]);
});

for (const [id, query] of [['httproute','HTTPRoute'], ['falco-alert','Falco'], ['image-scan-report','Image scan']]) {
  test('laboratório · busca e conclusão de ' + id, async ({page}) => {
    const errors = await open(page, 'intro-1', 'en');
    await page.locator('#q').fill(query);
    await page.locator('.slab[data-href="#sim/lab/' + id + '"]').click();
    await ready(page);
    const solution = await page.evaluate(id => window.K8SLAB.tasks.find(t => t.id === id).solve, id);
    for (const line of solution) await type(page, line);
    await page.locator('[data-a=check]').click();
    await expect(page.locator('.lxVerdict')).toContainText('Task solved');
    await page.reload();
    await ready(page);
    expect(await page.evaluate(id => JSON.parse(localStorage.getItem('k8s-lab')).done[id][1], id)).toBe(0);
    expect(errors).toEqual([]);
  });
}

for (const [id, lang] of [['checkout','pt'], ['checkout-alt','en']]) {
  test('missão integrada · ' + id, async ({page}) => {
    const errors = await open(page, 'sim/lab', lang);
    await page.locator('a[href="#sim/lab/'+id+'"]').click();
    await ready(page);
    const mission = page.locator('.lxMission'), verify = mission.locator('[data-m=verify]');
    await expect(verify).toBeDisabled();
    for (const i of [0,1,2]) await mission.locator('[data-evidence="' + i + '"]').click();
    await expect(page.locator('.lxLog')).toContainText('TargetPort');
    await expect(page.locator('.lxLog')).toContainText('Connection refused');
    await expect(page.locator('.lxLog')).toContainText(id==='checkout'?'ImagePullBackOff':'0/0');
    await mission.locator('select').first().selectOption('image');
    await mission.locator('select').last().selectOption('selector');
    await mission.locator('form button').click();
    const solve = await page.evaluate(key=>window.K8SLAB.checkout(key).solve,id);
    await type(page,solve[0]);
    await verify.click();
    await expect(mission.locator('.lxRes .no')).toHaveCount(2);
    await expect(mission.locator('.lxVerdict')).toHaveClass(/no/);
    await type(page,solve[1]);
    await verify.click();
    await expect(mission.locator('.lxVerdict')).toHaveClass(/ok/);
    await expect(mission.locator('.lxOut')).toContainText(id==='checkout'?'2/2':'0/2');
    await page.setViewportSize({width:360,height:800});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await mission.locator('.lxOut a').click();
    await expect(verify).toBeDisabled();
    await mission.locator('[data-m=hint]').click();
    await expect(mission.locator('.lxHint')).toBeVisible();
    await mission.locator('[data-m=reset]').click();
    await expect(mission.locator('.lxHint')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

for (const [area,lang] of [['dns','pt'],['policy','en'],['scale','pt'],['volume','en']]) {
  test('missão progressiva · '+area, async ({page})=>{
    const id='checkout-'+area, errors=await open(page,lang==='pt'?'praticar':'practice',lang);
    await page.locator('.prac a[href="#sim/lab/missions"]').click();
    await expect(page.locator('[aria-labelledby=lx-missions] a')).toHaveCount(6);
    await page.locator('a[href="#sim/lab/'+id+'"]').click();
    await ready(page);
    const panel=page.locator('.lxMission');
    const {solve,diagnosis}=await page.evaluate(id=>{
      const {solve,diagnosis}=window.K8SLAB.checkout(id);
      return {solve,diagnosis};
    },id);
    for (const [i,v] of diagnosis.entries()) await panel.locator('select').nth(i).selectOption(v);
    await panel.locator('form button').click();
    const verify=panel.locator('[data-m=verify]');
    await verify.click();
    await expect(panel.locator('.lxVerdict')).toHaveClass(/no/);
    for (const cmd of solve) await type(page,cmd);
    await verify.click();
    await expect(panel.locator('.lxVerdict')).toHaveClass(/ok/);
    await expect(panel.locator('.lxOut')).toContainText('2/2');
    await page.setViewportSize({width:360,height:800});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await panel.locator('.lxBack a').click();
    await expect(page.locator('a[href="#sim/lab/'+id+'"]')).toContainText('2/2');
    expect(errors).toEqual([]);
  });
}

test('plantão SRE · dois alertas, prazo opcional, avaliação, repetição e novo sorteio',async({page})=>{
  const errors=await open(page,'praticar');
  await page.locator('.prac a[href="#sim/lab/sre"]').click();
  await expect(page.locator('[data-start]')).toBeVisible();
  await page.clock.install();
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-start]').click();
  await ready(page);
  await expect(page.locator('[data-alert]')).toContainText('1/2');
  await expect(page.locator('[data-probes]')).toContainText('sem origem');
  await expect(page.locator('.sreMetrics section').first()).toContainText('0/2');
  await page.locator('.sreHistory summary').click();
  await expect(page.locator('[data-events] li')).toHaveCount(1);
  await page.clock.fastForward(605000);
  await expect(page.locator('.lxClock')).toHaveText(/^\+00:00:/);
  await page.locator('[data-inspect]').click();
  await expect(page.locator('.lxLog')).toContainText('TargetPort');
  await page.locator('.lxDiagnosis select').selectOption('scale');
  await page.locator('[data-verify]').click();
  await expect(page.locator('.lxDiagnosis select')).toBeDisabled();
  await type(page,'k scale deploy checkout -n shop --replicas=2');
  await page.locator('[data-verify]').click();
  await expect(page.locator('[data-alert]')).toContainText('2/2');
  await expect(page.locator('[data-events]')).toContainText('Pods prontos 0 → 2');
  await expect(page.locator('[data-events]')).not.toContainText('scale deploy checkout');
  await expect(page.locator('.sreHistory')).toHaveAttribute('open','');
  await expect(page.locator('.lxLog')).toContainText('scale deploy checkout');
  await type(page,'k scale deploy payments -n shop --replicas=2');
  await page.locator('.lxDiagnosis select').selectOption('scale');
  await page.locator('[data-verify]').click();
  await expect(page.locator('.lxScore')).toContainText('6/6');
  await expect(page.locator('.sreCompare:not([data-replay-diff])').filter({has:page.locator('caption')})).toHaveCount(2);
  await expect(page.locator('.sreCompare:not([data-replay-diff])').filter({has:page.locator('caption')}).first()).toContainText('sem origem → OK');
  await expect(page.locator('.sreCompare:not([data-replay-diff])').filter({has:page.locator('caption')}).last()).toContainText('falha → OK');
  await page.locator('[data-retry]').click();
  await expect(page.locator('[data-events] li')).toHaveCount(1);
  await expect(page.locator('.lxGoal')).toContainText('SRE-1');
  await page.locator('[data-end]').click();
  await expect(page.locator('.lxScore')).toContainText('0/6');
  await page.locator('[data-new]').click();
  await expect(page.locator('.lxGoal')).toContainText('SRE-2');
  expect(errors).toEqual([]);
});

test('plantão SRE · treino sem prazo no celular',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/sre','en');
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-limit]').uncheck();
  await page.locator('[data-start]').click();
  await ready(page);
  await expect(page.locator('.lxClock')).toHaveText(/^00:00:/);
  await page.locator('.sreHistory summary').click();
  await expect(page.locator('.sreCompare:not([data-replay-diff])').filter({has:page.locator('caption')})).toBeVisible();
  await type(page,'k scale deploy checkout -n shop --replicas=2');
  await type(page,'k set image deploy/checkout nginx=nginx:1.26 -n shop');
  await page.locator('.lxDiagnosis select').selectOption('scale');
  await page.locator('[data-verify]').click();
  await expect(page.locator('[data-partial]')).toContainText('configuration');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('[data-end]').click();
  await expect(page.locator('.lxReport')).toContainText('Incomplete shift');
  await expect(page.locator('[data-postmortem]')).toHaveCount(1);
  await expect(page.locator('.lxReport')).toContainText('Pending at shift end');
  await page.locator('[data-skip]').click();
  await expect(page.locator('[data-review]')).toContainText('Confirmed cause');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('plantão SRE · HTTP disponível com recuperação parcial e relatório sem penalidade',async({page})=>{
  const errors=await open(page,'sim/lab/sre');
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-start]').click();
  await ready(page);
  const partial=page.locator('[data-partial]');
  await page.locator('.lxDiagnosis select').selectOption('scale');
  for(const n of [1,3,2]){
    await type(page,'k scale deploy checkout -n shop --replicas='+n);
    await expect(partial).toHaveCount(0);
    await page.locator('[data-verify]').click();
    if(n===2)break;
    await expect(partial).toContainText('checkout');
    await expect(partial).toContainText(n+'/2');
    await expect(partial).toContainText('alerta continua aberto');
    if(n===1)await expect(partial).toContainText('única réplica');
    else await expect(partial).not.toContainText('única réplica');
  }
  await type(page,'k scale deploy payments -n shop --replicas=2');
  await page.locator('.lxDiagnosis select').selectOption('scale');
  await page.locator('[data-verify]').click();
  await expect(page.locator('.lxScore')).toContainText('6/6');
  await expect(partial).toHaveCount(1);
  await expect(partial).toContainText('1/2');
  await expect(partial).not.toContainText('continua aberto');
  await page.locator('[data-retry]').click();
  await page.locator('[data-end]').click();
  await expect(partial).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('ADR-051 · revisão independente por alerta, sem mudar a nota ou a repetição',async({page})=>{
  const errors=await open(page,'sim/lab/sre');
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-start]').click();
  await ready(page);
  for(const name of ['checkout','payments']){
    await type(page,'k scale deploy '+name+' -n shop --replicas=2');
    await page.locator('.lxDiagnosis select').selectOption('scale');
    await page.locator('[data-verify]').click();
  }
  const forms=page.locator('form[data-postmortem]'),reviews=page.locator('[data-review]:visible');
  await expect(forms).toHaveCount(2);
  await expect(reviews).toHaveCount(0);
  const first=forms.first();
  for(const [name,value] of Object.entries({cause:'selector',impact:'source',prevention:'scale'})){
    const option=first.locator('input[name='+name+'][value='+value+']');
    await option.focus();
    await option.press('Space');
  }
  await first.locator('button:not([data-skip])').first().press('Enter');
  await expect(reviews).toHaveCount(1);
  await expect(reviews.first()).toContainText('Zero réplicas');
  await expect(first.locator('[data-reference]')).toHaveCount(1);
  await expect(reviews.first().locator('li').first()).toContainText('Revise sua resposta');
  await expect(reviews.first().locator('li').nth(1)).toContainText('Correto');
  await first.locator('[name=cause][value=scale]').check();
  await expect(reviews).toHaveCount(0);
  await first.locator('[type=submit]').click();
  await expect(reviews.first().locator('li').filter({hasText:'Correto'})).toHaveCount(3);
  await page.locator('[data-skip]:visible').last().click();
  await expect(reviews).toHaveCount(2);
  await expect(page.locator('.lxScore')).toContainText('6/6');
  await page.locator('[data-retry]').click();
  await page.locator('[data-end]').click();
  await expect(forms).toHaveCount(1);
  await expect(reviews).toHaveCount(0);
  await expect(page.locator('.lxScore')).toContainText('0/6');
  expect(errors).toEqual([]);
});

test('ADR-052 · compara repetições completas sem duplicar a revisão nem salvar desistência',async({page})=>{
  const errors=await open(page,'sim/lab/sre');
  const records=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('k8s-sre-history-v1')));
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-start]').click();
  for(const cause of ['port','scale']){
    await ready(page);
    for(const name of ['checkout','payments']){
      await type(page,'k scale deploy '+name+' -n shop --replicas=2');
      await page.locator('.lxDiagnosis select').selectOption(cause);
      await page.locator('[data-verify]').click();
    }
    await expect(page.locator('[data-shift-comparison]')).toBeVisible();
    await expect(page.locator('[data-reinforce]')).toHaveCount(0);
    await page.locator('[data-skip]').first().click();
    if(cause==='scale'){
      await expect(page.locator('[data-shift-comparison]')).toContainText('4/6');
      await expect(page.locator('[data-shift-comparison]')).toContainText('6/6');
    }
    await page.locator('[data-retry]').click();
  }
  await page.locator('[data-end]').click();
  await expect(page.locator('[data-shift-comparison]')).toHaveCount(0);
  const saved=await records();
  expect(saved).toHaveLength(2);
  expect(saved[0]).toMatchObject({hits:[true,true],seed:0,timed:true,points:6});
  expect(saved[1].hits).toEqual([false,false]);
  expect(Object.keys(saved[0]).sort()).toEqual(['at','hits','points','seconds','seed','timed']);
  await page.reload();
  await expect(page.locator('[data-shift-history]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('ADR-052 · reforço, exclusão independente e falha de gravação no celular',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/sre','en');
  await page.evaluate(()=>{
    localStorage.setItem('k8s-sre-history-v1',JSON.stringify([0,1,2].map(seed=>({
      at:Date.now()-seed,seed,timed:false,seconds:65,points:5,hits:[false,true]
    }))));
    localStorage.setItem('k8s-sre-terminal','4');
  });
  await page.reload();
  const panel=page.locator('[data-shift-history]');
  await expect(panel).toContainText('3/6');
  await expect(panel.locator('[data-reinforce]')).toContainText('kubectl get deployments');
  await panel.locator('summary').click();
  await expect(panel.locator('ol li')).toHaveCount(3);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  page.once('dialog',d=>d.dismiss());
  await page.locator('[data-clear-history]').click();
  await expect(panel.locator('ol li')).toHaveCount(3);
  page.once('dialog',d=>d.accept());
  await page.locator('[data-clear-history]').click();
  await expect(panel.locator('[data-reinforce]')).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem('k8s-sre-terminal'))).toBe('4');
  await page.evaluate(()=>{
    Math.random=()=>0;
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,val){
      if(key==='k8s-sre-history-v1')throw new DOMException('Quota','QuotaExceededError');
      set.call(this,key,val);
    };
  });
  await page.locator('[data-start]').click();
  await ready(page);
  for(const name of ['checkout','payments']){
    await type(page,'k scale deploy '+name+' -n shop --replicas=2');
    await page.locator('.lxDiagnosis select').selectOption('scale');
    await page.locator('[data-verify]').click();
  }
  await expect(page.locator('[data-shift-comparison]')).toContainText('not saved');
  await expect(page.locator('.lxScore')).toContainText('6/6');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('ADR-053 · treino opcional mantém o foco na repetição e recalcula no novo plantão',async({page})=>{
  const errors=await open(page,'sim/lab/sre');
  await page.evaluate(()=>{
    localStorage.setItem('k8s-sre-terminal','4');
    localStorage.setItem('k8s-sre-history-v1',JSON.stringify([0,1,2].map(i=>({
      at:Date.now()-1000-i,seed:0,timed:true,seconds:60,points:5,hits:[false,true]
    }))));
  });
  await page.reload();
  await page.locator('[data-adaptive]').click();
  await ready(page);
  const goal=page.locator('.lxGoal');
  await expect(goal).toContainText(/adaptativo/i);
  await expect(goal).not.toContainText('SRE-');
  await expect(page.locator('[data-adaptive-reason]')).toHaveCount(0);
  for(const name of ['checkout','payments']){
    await type(page,'k scale deploy '+name+' -n shop --replicas=2');
    await page.locator('.lxDiagnosis select').selectOption('scale');
    await page.locator('[data-verify]').click();
  }
  await expect(page.locator('.lxScore')).toContainText('6/6');
  await expect(page.locator('[data-adaptive-reason]')).toBeVisible();
  await expect(page.locator('[data-adaptive-reason]')).not.toContainText('Zero réplicas');
  await expect(page.locator('[data-shift-comparison]')).not.toContainText('5/6');
  await page.locator('[data-skip]').first().click();
  const analysis=page.locator('[data-review]').first();
  await expect(analysis).toContainText('Zero réplicas');
  await expect(analysis).toContainText('dois dos três últimos plantões');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('k8s-sre-history-v1')));
  expect(saved[0]).toMatchObject({adaptive:true,seed:0,points:6,timed:true});
  expect(saved).toHaveLength(4);
  await page.locator('[data-retry]').click();
  await ready(page);
  await expect(goal).toContainText(/adaptativo/i);
  await expect(page.locator('[data-probes]')).toContainText('sem origem');
  await page.locator('[data-end]').click();
  await page.locator('[data-new]').click();
  await ready(page);
  await expect(goal).toContainText(/adaptativo/i);
  const seed=await page.evaluate(()=>JSON.parse(localStorage.getItem('k8s-sre-terminal')));
  expect(seed).not.toBe(0);
  expect(await page.evaluate(i=>window.K8SLAB.oncall.pairs[i],seed)).toContain('scale');
  expect(errors).toEqual([]);
});

test('ADR-053 · treino em inglês sem histórico no celular',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/sre','en');
  await expect(page.locator('[data-start]')).toBeVisible();
  await page.locator('[data-limit]').uncheck();
  await page.locator('[data-adaptive]').click();
  await ready(page);
  await expect(page.locator('.lxGoal')).toContainText(/adaptive/i);
  await page.locator('[data-end]').click();
  await expect(page.locator('[data-adaptive-reason]')).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('k8s-sre-history-v1'))).toBeNull();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('ADR-054 · DNS compartilhado, duas falhas no Service e revisão do impacto',async({page})=>{
  const errors=await open(page,'sim/lab/sre');
  await page.evaluate(()=>{
    const pairs=window.K8SLAB.oncall.pairs;
    const seed=pairs.findIndex(([a,b])=>a==='dns'&&b==='combined');
    Math.random=()=>(seed+0.5)/pairs.length;
  });
  await page.locator('[data-start]').click();
  await ready(page);
  const cause=page.locator('.lxDiagnosis select');
  await expect(cause.locator('option')).toHaveCount(12);
  await cause.selectOption('dns');
  await type(page,'k scale deploy coredns -n kube-system --replicas=1');
  await page.locator('[data-verify]').click();
  await expect(page.locator('[data-alert]')).toContainText('1/2');
  await type(page,'k scale deploy coredns -n kube-system --replicas=2');
  await page.locator('[data-verify]').click();
  await cause.selectOption('combined');
  await type(page,`k patch svc payments -n shop -p '{"spec":{"selector":{"app":"payments"}}}'`);
  await page.locator('[data-verify]').click();
  await expect(page.locator('[data-alert]')).toContainText('2/2');
  await type(page,`k patch svc payments -n shop -p '{"spec":{"ports":[{"port":80,"targetPort":80}]}}'`);
  await page.locator('[data-verify]').click();
  await expect(page.locator('.lxScore')).toContainText('6/6');
  const form=page.locator('[data-postmortem]').first();
  for(const [name,value] of Object.entries({cause:'dns',impact:'both',prevention:'dns'}))
    await form.locator('[name='+name+'][value='+value+']').check();
  await form.locator('[type=submit]').click();
  await expect(form.locator('[data-review] li').filter({hasText:'Correto'})).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('ADR-055 · topologia e gráfico acompanham o terminal sem executar comandos',async({page})=>{
  const errors=await open(page,'sim/lab/sre');
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-start]').click();
  await ready(page);
  const log=page.locator('.lxLog'),before=await log.textContent();
  for(const name of ['client','payments','checkout']){
    const node=page.locator('[data-node='+name+']');
    await node.press('Enter');
    await expect(node).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('[data-node-detail='+name+']')).toBeVisible();
  }
  expect(await log.textContent()).toBe(before);
  await expect(page.locator('[data-sre-chart]')).toBeVisible();
  await type(page,'k scale deploy checkout -n shop --replicas=2');
  const slider=page.locator('[data-event-index]'),detail=page.locator('[data-event-detail]');
  await expect(detail).toContainText('scale');
  await expect(detail).not.toContainText('--replicas');
  await slider.press('Home');
  await expect(detail).toContainText('sem origem');
  await slider.press('End');
  await expect(detail).toContainText('scale');
  await page.locator('.lxDiagnosis select').selectOption('scale');
  await page.locator('[data-verify]').click();
  await expect(detail).toContainText('Alerta');
  await page.locator('[data-end]').click();
  await expect(page.locator('[data-sre-chart]')).toBeVisible();
  await slider.press('Home');
  await expect(detail).toContainText('sem origem');
  expect(errors).toEqual([]);
});

test('ADR-055 · investigação sem pistas no primeiro alerta dos 121 pares',async({page})=>{
  test.setTimeout(90000);
  const errors=await open(page,'sim/lab/sre');
  const failures=await page.evaluate(()=>{
    const failures=[],api=window.K8SLAB.oncall;
    for(let seed=0;seed<api.pairs.length;seed++){
      localStorage.removeItem('k8s-sre-terminal');
      Math.random=()=>(seed+0.5)/api.pairs.length;
      window.LABUI.open('lab/sre');
      document.querySelector('[data-investigation]').click();
      document.querySelector('[data-start]').click();
      const panel=document.querySelector('.lxMission');
      const content=[panel.textContent,...Array.from(panel.querySelectorAll('[aria-label],[title]'),e=>
        (e.getAttribute('aria-label')||'')+' '+e.title)].join(' ');
      if(Number(localStorage.getItem('k8s-sre-terminal'))!==seed||
        panel.querySelector('[data-inspect]')||/SRE-\d|kubectl|serviços no alvo|estado alvo|revisar|causa confirmada/i.test(content)||
        /checkout|payments/.test(panel.querySelector('[data-alert]').textContent))failures.push(seed);
    }
    return failures;
  });
  expect(failures).toEqual([]);
  expect(errors).toEqual([]);
});

test('ADR-055 · investigação em inglês mantém métricas, nota, repetição e histórico no celular',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/sre','en');
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-investigation]').check();
  await page.locator('[data-adaptive]').click();
  await ready(page);
  await expect(page.locator('[data-inspect]')).toHaveCount(0);
  await expect(page.locator('[data-probes]')).toContainText('no source');
  await type(page,'k scale deploy checkout -n shop --replicas=1');
  await page.locator('.lxDiagnosis select').selectOption('scale');
  await page.locator('[data-verify]').click();
  await expect(page.locator('[data-partial]')).toHaveCount(0);
  await expect(page.locator('.lxMission')).not.toContainText('only available replica');
  await page.locator('.sreHistory summary').click();
  for(const name of ['checkout','payments']){
    await type(page,'k scale deploy '+name+' -n shop --replicas=2');
    if(name==='payments')await page.locator('.lxDiagnosis select').selectOption('scale');
    await expect(page.locator('.lxMission')).not.toContainText(/Target state|services on target|kubectl|Checkout restored/i);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.locator('[data-verify]').click();
  }
  await expect(page.locator('.lxScore')).toContainText('6/6');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('k8s-sre-history-v1'))[0])).toMatchObject({adaptive:true,investigation:true});
  await page.locator('[data-retry]').click();
  await expect(page.locator('[data-inspect]')).toHaveCount(0);
  await page.locator('[data-end]').click();
  await page.locator('[data-new]').click();
  await expect(page.locator('[data-inspect]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('ADR-055 · rótulos e seleção continuam visíveis após 80 intervenções no celular',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/sre');
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-start]').click();
  await ready(page);
  await page.evaluate(()=>{
    const input=document.querySelector('#lxIn');
    for(let i=0;i<82;i++){
      input.value='k scale deploy checkout -n shop --replicas='+(i%2+1);
      input.form.requestSubmit();
    }
  });
  await expect(page.locator('[data-event-truncated]')).toBeVisible();
  const slider=page.locator('[data-event-index]');
  await expect(slider).toHaveValue('80');
  for(const key of ['Home','End']){
    await slider.press(key);
    const visible=await page.locator('[data-event-plot]').evaluate(plot=>{
      const area=plot.getBoundingClientRect(),label=plot.querySelector('.sreChartRow>span').getBoundingClientRect();
      const selected=plot.querySelector('.selected').getBoundingClientRect();
      return label.left>=area.left-1&&label.right<=selected.left+1&&selected.right<=area.right+1;
    });
    expect(visible).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('ADR-056 · revisão por marco, duas etapas e referência liberada por análise',async({page})=>{
  const errors=await open(page,'sim/lab/sre');
  await page.clock.install();
  await page.evaluate(()=>{
    Math.random=()=>0;
    const api=window.K8SLAB.oncall,start=api.start;
    api.start=(...args)=>window.testShift=start(...args);
  });
  await page.locator('[data-investigation]').check();
  await page.locator('[data-start]').click();
  await ready(page);
  const replay=page.locator('[data-replay]'),reference=page.locator('[data-reference]');
  await expect(replay).toHaveCount(0);
  await expect(reference).toHaveCount(0);
  for(const name of ['checkout','payments']){
    await type(page,'k scale deploy '+name+' -n shop --replicas=1');
    await type(page,'k scale deploy '+name+' -n shop --replicas=1');
    await type(page,'k scale deploy '+name+' -n shop --replicas=2');
    await page.locator('.lxDiagnosis select').selectOption('scale');
    await page.locator('[data-verify]').click();
  }
  await expect(replay).toBeVisible();
  const snapshot=()=>page.evaluate(()=>{
    const run=window.testShift;
    return JSON.stringify([run.phase,run.events,run.steps,run.session.C.list('Deployment'),localStorage.getItem('k8s-sre-history-v1')]);
  });
  const before=await snapshot();
  const slider=page.locator('[data-event-index]'),diff=page.locator('[data-replay-diff]');
  const next=page.locator('[data-next-marker]'),prev=page.locator('[data-prev-marker]');
  await slider.press('Home');
  await expect(prev).toBeDisabled();
  await next.press('Enter');
  await expect(slider).toHaveValue('2');
  await expect(diff).toContainText('sem origem');
  const first=await diff.innerText();
  await next.press('Enter');
  await expect(slider).toHaveValue('4');
  await expect(diff).not.toContainText('sem origem');
  await page.locator('[data-baseline]').check();
  await expect(diff).toContainText('sem origem');
  await page.locator('[data-baseline]').uncheck();
  await prev.press('Enter');
  expect(await diff.innerText()).toBe(first);
  for(let i=0;i<4;i++)await slider.press('ArrowRight');
  await expect(slider).toHaveValue('6');
  await expect(diff.locator('[data-reference-heading]')).toHaveText('Início do alerta');
  await expect(diff.locator('tbody strong')).toHaveCount(0);
  await slider.press('End');
  await expect(next).toBeDisabled();
  await expect(page.locator('[data-reflection]')).toBeVisible();
  await expect(reference).toHaveCount(0);
  await page.locator('[data-skip]').first().click();
  await expect(reference).toHaveCount(1);
  await expect(reference.locator('li')).toHaveCount(0);
  await reference.locator('summary').press('Enter');
  await expect(reference.locator('li')).toHaveCount(3);
  await expect(page.locator('[data-postmortem]').last().locator('[data-reference]')).toHaveCount(0);
  expect(await snapshot()).toBe(before);
  await expect(page.locator('.lxScore')).toContainText('6/6');
  expect(errors).toEqual([]);
});

test('ADR-056 · alerta incompleto, histórico truncado e orientação no celular',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/sre','en');
  await page.evaluate(()=>{Math.random=()=>0});
  await page.locator('[data-start]').click();
  await ready(page);
  await page.evaluate(()=>{
    const input=document.querySelector('#lxIn');
    for(let i=0;i<81;i++){
      input.value='k scale deploy checkout -n shop --replicas=1';
      input.form.requestSubmit();
    }
  });
  await page.locator('[data-end]').click();
  await page.locator('[data-event-index]').press('Home');
  await expect(page.locator('[data-replay-reference]')).toContainText('gap');
  await expect(page.locator('[data-reference-heading]')).toContainText('Start of alert');
  await expect(page.locator('[data-replay-diff]')).toContainText('no source');
  await expect(page.locator('[data-reference]')).toHaveCount(0);
  await page.locator('[data-skip]').click();
  await page.locator('[data-reference] summary').click();
  await expect(page.locator('[data-reference]')).toContainText('desired count');
  await expect(page.locator('.lxScore')).toContainText('Incomplete shift');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('ADR-057 · pressão progressiva, exceção temporária e replay independente do histórico',async({page})=>{
  const errors=await open(page,'sim/lab/sre');
  await page.clock.install();
  await page.evaluate(()=>localStorage.setItem('k8s-sre-terminal','7'));
  await page.locator('[data-dynamic]').click();
  await ready(page);
  const load=page.locator('[data-load]'),advance=page.locator('[data-advance]');
  const check=page.locator('[data-verify]'),diagnosis=page.locator('.lxDiagnosis select');
  await expect(load).toContainText('40');
  await page.clock.fastForward(610000);
  await type(page,'k get pods -n shop');
  await expect(load).toContainText('40');
  await expect(check).toBeDisabled();
  await advance.click();
  await expect(load).toContainText('80');
  await expect(page.locator('.sreMetrics section').first()).toContainText('1/2');
  await advance.click();
  await expect(load).toContainText('120');
  await expect(advance).toBeDisabled();
  await expect(page.locator('.sreMetrics section').first()).toContainText('0/2');
  await type(page,`k patch deploy checkout -n shop --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/resources/limits/memory","value":"32Mi"}]'`);
  await diagnosis.selectOption('oom');
  await check.click();
  await expect(page.locator('[data-alert]')).toContainText('2/2');
  await advance.click();
  await expect(page.locator('.sreStatus')).toContainText('disponível');
  await expect(check).toBeDisabled();
  await advance.click();
  await expect(page.locator('.sreStatus')).toContainText('interrompido');
  await type(page,'k delete netpol block-payments -n shop');
  await diagnosis.selectOption('policy');
  await check.click();
  await expect(page.locator('.lxScore')).toContainText('6/6');
  await expect(page.locator('[data-shift-comparison]')).toHaveCount(0);
  await page.locator('[data-event-index]').press('Home');
  await page.locator('[data-next-marker]').click();
  await expect(page.locator('[data-event-detail]')).toContainText('80');
  await page.locator('[data-skip]').first().click();
  await page.locator('[data-reference] summary').click();
  await expect(page.locator('[data-reference]')).toContainText('24');
  await page.locator('[data-retry]').click();
  await expect(load).toContainText('40');
  expect(await page.evaluate(()=>[localStorage.getItem('k8s-sre-terminal'),localStorage.getItem('k8s-sre-history-v1')])).toEqual(['7',null]);
  expect(errors).toEqual([]);
});

test('ADR-057 · investigação dinâmica no celular e retorno ao sorteio comum',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/sre','en');
  await page.locator('[data-investigation]').check();
  await page.locator('[data-limit]').uncheck();
  await page.locator('[data-dynamic]').click();
  await ready(page);
  await expect(page.locator('[data-inspect]')).toHaveCount(0);
  await page.locator('[data-advance]').press('Enter');
  await expect(page.locator('[data-load]')).toContainText('80');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('[data-end]').click();
  await expect(page.locator('[data-replay]')).toBeVisible();
  await page.locator('[data-new]').click();
  await ready(page);
  await expect(page.locator('[data-advance]')).toHaveCount(0);
  await expect(page.locator('[data-inspect]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('ADR-058 · da falta de métrica ao pico com Pods Pending e retorno a duas réplicas',async({page})=>{
  const errors=await open(page,'praticar');
  await page.locator('.prac a[href="#sim/lab/capacity"]').click();
  await ready(page);
  const panel=page.locator('[data-capacity-panel]'),next=page.locator('[data-capacity-next]');
  await expect(panel).toContainText('Desconhecido');
  await type(page,'k get hpa -n shop');
  await expect(page.locator('.lxLog')).toContainText('<unknown>/60%');
  await page.locator('[data-capacity-forecast] input').fill('4');
  await next.click();
  await expect(panel).toContainText('1200 mCPU');
  await expect(next).toBeDisabled();
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=500m --limits=cpu=1');
  await expect(panel.locator('meter[aria-label=Pending]')).toHaveAttribute('value','2');
  await type(page,'k get events -n shop');
  await expect(page.locator('.lxLog')).toContainText('Insufficient memory');
  await expect(next).toBeDisabled();
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=512Mi');
  await expect(panel.locator('meter[aria-label=Prontas]')).toHaveAttribute('value','4');
  await next.click();
  await expect(panel.locator('meter[aria-label=Prontas]')).toHaveAttribute('value','2');
  await next.click();
  await expect(page.locator('[data-capacity-report]')).toContainText('Previsão');
  await page.locator('[data-capacity-retry]').click();
  await expect(panel).toContainText('Desconhecido');
  expect(errors).toEqual([]);
});

test('ADR-058 · ajuste preventivo em inglês no celular',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/sre','en');
  await page.locator('[data-capacity]').click();
  await ready(page);
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=400m,memory=256Mi --limits=cpu=800m,memory=512Mi');
  const next=page.locator('[data-capacity-next]');
  await next.click();
  await expect(page.locator('meter[aria-label=Ready]')).toHaveAttribute('value','5');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await next.click();
  await next.click();
  await expect(page.locator('[data-capacity-report]')).toContainText('Capacity report');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('ADR-059 · compara a entrada e o pico sem substituir a tentativa',async({page})=>{
  const errors=await open(page,'sim/lab/capacity');
  await ready(page);
  const next=page.locator('[data-capacity-next]');
  await next.click();
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=3Gi');
  await next.click();
  await next.click();
  const resolved=page.locator('[data-peak-resolved]'),result=page.locator('[data-peak-result]');
  await expect(page.locator('[data-peak-entry]')).toContainText('Desconhecido');
  await expect(resolved).toContainText('60%');
  const original=await resolved.innerText();
  const memory=page.locator('[data-peak-memory]');
  await memory.fill('3073');
  await memory.press('Enter');
  await expect(memory).toBeFocused();
  await expect(memory).toHaveAttribute('aria-invalid','true');
  await expect(page.locator('[data-peak-error]')).toContainText('inteiros');
  await expect(result).toBeEmpty();
  await memory.fill('3072');
  const forecast=page.locator('[data-peak-prediction]');
  await forecast.fill('4');
  await forecast.press('Enter');
  await expect(result).toContainText('Sua previsão 4');
  await expect(result).toContainText('Pending2');
  await expect(result).toContainText('120%');
  await memory.fill('256');
  await expect(result).toBeEmpty();
  await page.locator('[data-peak-cpu]').fill('100');
  await page.locator('[data-peak-submit]').click();
  await expect(result).toContainText('Cumprido · Disponibilidade');
  await expect(result).toContainText('Pendente · Meta de CPU');
  expect(await resolved.innerText()).toBe(original);
  await page.locator('[data-capacity-retry]').click();
  await expect(page.locator('[data-capacity-panel]')).toContainText('Desconhecido');
  await expect(result).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('ADR-059 · ajuste preventivo e simulação em inglês a 360 px',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity','en');
  await ready(page);
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=400m,memory=256Mi --limits=cpu=800m,memory=512Mi');
  for(let i=0;i<3;i++)await page.locator('[data-capacity-next]').click();
  await expect(page.locator('[data-capacity-report]')).toContainText('Peak entry already met the targets');
  await page.locator('[data-peak-cpu]').fill('500');
  await page.locator('[data-peak-submit]').click();
  await expect(page.locator('[data-peak-result]')).toContainText('Met · 60% CPU target');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-060 · janela móvel opcional no relatório · '+lang,async({page})=>{
  if(lang==='en')await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity',lang);
  await ready(page);
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=400m,memory=256Mi --limits=cpu=800m,memory=512Mi');
  for(let i=0;i<3;i++)await page.locator('[data-capacity-next]').click();
  const panel=page.locator('[data-stability]'),summary=panel.locator('summary');
  const applied=panel.locator('[data-stability-applied]'),raw=panel.locator('[data-stability-raw]');
  const minute=panel.locator('[data-stability-step="60"]');
  const peak=page.locator('[data-peak-resolved]');
  const original=await peak.innerText();
  await expect(panel).not.toHaveAttribute('open','');
  await summary.press('Enter');
  await expect(applied).toContainText('4');
  await panel.locator('[data-stability-step="15"]').press('Enter');
  await expect(raw).toContainText('2');
  await expect(applied).toContainText('4');
  await summary.click();
  await summary.click();
  await expect(panel.locator('[data-stability-time]')).toContainText('15');
  for(let i=0;i<5;i++)await minute.click();
  await expect(applied).toContainText('3');
  await expect(panel.locator('[data-stability-history]')).toContainText('900');
  for(let i=0;i<4;i++)await minute.click();
  await expect(applied).toContainText('2');
  await expect(minute).toBeDisabled();
  await expect(panel.locator('[data-stability-time]')).toContainText('540');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await panel.locator('[data-stability-reset]').click();
  await expect(applied).toContainText('4');
  await expect(minute).toBeEnabled();
  expect(await peak.innerText()).toBe(original);
  await page.locator('[data-peak-submit]').click();
  await expect(page.locator('[data-peak-result]')).toContainText(lang==='en'?'Simulation result':'Resultado da simulação');
  await page.locator('[data-capacity-retry]').click();
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-061 · políticas de velocidade independentes do relatório · '+lang,async({page})=>{
  if(lang==='en')await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity',lang);
  await ready(page);
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=512Mi');
  for(let i=0;i<3;i++)await page.locator('[data-capacity-next]').click();
  await page.locator('[data-stability] > summary').click();
  await page.locator('[data-stability-step="15"]').click();
  const panel=page.locator('[data-velocity]'),summary=panel.locator(':scope > summary');
  const field=name=>panel.locator('[data-velocity-'+name+']');
  const minute=panel.locator('[data-velocity-step="60"]');
  await summary.press('Enter');
  await expect(field('applied')).toHaveText('4');
  await expect(field('raw')).toHaveText('6');
  await field('drop').selectOption('75');
  await minute.press('Enter');
  await expect(field('applied')).toHaveText('6');
  await panel.locator('[data-velocity-step="15"]').click();
  await expect(field('base')).toHaveText('4');
  await expect(field('applied')).toHaveText('3');
  await expect(field('raw')).toHaveText('2');
  await summary.click();
  await summary.click();
  await expect(field('time')).toHaveText('75 s');
  for(let i=0;i<3;i++)await minute.click();
  await expect(minute).toBeDisabled();
  await expect(field('applied')).toHaveText('2');
  await field('up').selectOption('4');
  await field('down').selectOption('2');
  await expect(field('time')).toHaveText('0 s');
  await expect(field('applied')).toHaveText('6');
  await panel.locator('.lxVelocityYaml summary').click();
  await expect(field('yaml')).toHaveText(/scaleUp:[\s\S]*value: 4[\s\S]*scaleDown:[\s\S]*value: 2/);
  await minute.click();
  await minute.click();
  await expect(field('applied')).toHaveText('4');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await field('reset').click();
  await expect(field('history').locator('tr')).toHaveCount(1);
  await expect(page.locator('[data-stability-time]')).toHaveText('15 s');
  await page.locator('[data-capacity-retry]').click();
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-062 · seleção por direção e YAML em tela estreita · '+lang,async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity',lang);
  await ready(page);
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=512Mi');
  for(let i=0;i<3;i++)await page.locator('[data-capacity-next]').click();
  const panel=page.locator('[data-velocity]'),field=name=>panel.locator('[data-velocity-'+name+']');
  await panel.locator(':scope > summary').press('Enter');
  await expect(field('decision')).toBeHidden();
  await field('advanced').locator('summary').press('Enter');
  await field('up').selectOption('1');
  await field('up-percent').selectOption('50');
  await expect(field('decision')).toContainText(lang==='pt'?'empate':'tie');
  await field('down-percent').selectOption('50');
  const drop=async()=>{
    for(let i=0;i<4;i++)await panel.locator('[data-velocity-step="60"]').click();
  };
  await drop();
  await expect(field('applied')).toHaveText('3');
  await expect(field('decision')).toContainText('Max');
  await field('down-select').selectOption('Min');
  await drop();
  await expect(field('applied')).toHaveText('5');
  await expect(field('decision')).toContainText('Min');
  await panel.locator('.lxVelocityYaml summary').click();
  const behavior=await field('yaml').evaluate(el=>window.jsyaml.load(el.textContent).behavior);
  expect(behavior.scaleDown.selectPolicy).toBe('Min');
  expect(behavior.scaleDown.policies).toEqual([{type:'Pods',value:1,periodSeconds:60},{type:'Percent',value:50,periodSeconds:60}]);
  expect(behavior.scaleUp.selectPolicy).toBe('Max');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await field('down-select').selectOption('Disabled');
  await drop();
  await expect(field('applied')).toHaveText('6');
  await expect(field('decision')).toContainText('Disabled');
  await expect(field('decision')).not.toContainText('Percent');
  await field('up-select').selectOption('Disabled');
  await expect(field('applied')).toHaveText('2');
  await expect(field('decision')).toContainText('scaleUp');
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-063 · estabilização antes da velocidade e do bloqueio · '+lang,async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity',lang);
  await ready(page);
  await type(page,'k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=512Mi');
  for(let i=0;i<3;i++)await page.locator('[data-capacity-next]').click();
  const panel=page.locator('[data-velocity]'),field=name=>panel.locator('[data-velocity-'+name+']');
  await panel.locator(':scope > summary').press('Enter');
  await expect(field('window')).toHaveValue('0');
  await field('drop').selectOption('75');
  await field('up').selectOption('1');
  await field('window').selectOption('300');
  const next=field('next');
  await next.press('Enter');
  await next.click();
  await expect(field('time')).toHaveText('75 s');
  await expect(field('raw')).toHaveText('2');
  await expect(field('stabilized')).toHaveText('4');
  await expect(field('applied')).toHaveText('4');
  await expect(field('cause')).toContainText('360');
  await next.click();
  await expect(field('time')).toHaveText('360 s');
  await expect(field('stabilized')).toHaveText('2');
  await expect(field('applied')).toHaveText('3');
  await next.click();
  await expect(field('applied')).toHaveText('2');
  await next.click();
  await expect(next).toBeDisabled();
  await field('advanced').locator('summary').click();
  await field('down-select').selectOption('Disabled');
  await next.click();
  await next.click();
  await expect(field('cause')).toContainText('360');
  await next.click();
  await expect(field('applied')).toHaveText('4');
  await expect(field('cause')).toContainText('Disabled');
  await panel.locator('.lxVelocityYaml summary').click();
  const config=()=>field('yaml').evaluate(el=>window.jsyaml.load(el.textContent).behavior);
  expect((await config()).scaleDown.stabilizationWindowSeconds).toBe(300);
  expect((await config()).scaleUp.stabilizationWindowSeconds).toBe(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await field('window').selectOption('0');
  await expect(field('time')).toHaveText('0 s');
  await expect(next).toBeHidden();
  expect((await config()).scaleDown.stabilizationWindowSeconds).toBe(0);
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-064 · três alertas de HPA no terminal · '+lang,async({page})=>{
  if(lang==='en')await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity',lang);
  await ready(page);
  const field=name=>page.locator('[data-hpa-'+name+']');
  await field('drill').press('Enter');
  await expect(page.locator('[data-hpa-choice]')).toBeVisible();
  const cases=new Set();
  for(let i=0;i<3;i++){
    await ready(page);
    if(i===0)await field('restart').click();
    await type(page,'k get hpa -n shop');
    const log=page.locator('.lxLog');
    await expect(log).toContainText('checkout');
    const output=await log.innerText();
    const id=output.includes('<unknown>')?'metric':output.includes('120%')?'memory':'ceiling';
    cases.add(id);
    if(id==='memory'){
      await type(page,'k get events -n shop');
      await expect(log).toContainText('Insufficient memory');
    }
    await field('choice').selectOption(id);
    await field('verify').click();
    await expect(field('choice')).toBeDisabled();
    await expect(field('result')).toHaveCount(0);
    await type(page,'k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=512Mi');
    await field('verify').click();
    await expect(field('result')).toBeVisible();
    await expect(field('predict')).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await field('next').click();
  }
  expect(cases.size).toBe(3);
  await expect(field('result')).toContainText('3/3');
  await expect(field('plans')).toHaveCount(0);
  await field('back').click();
  await expect(page.locator('[data-capacity-forecast]')).toBeVisible();
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-065 · contexto da hipótese separado do acerto · '+lang,async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity',lang);
  const field=name=>page.locator('[data-hpa-'+name+']');
  const labels=lang==='pt'?['Antes de qualquer','Após uma alteração','Após a recuperação']:['Before any','After an observed','After checkout recovered'];
  const fix='k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=512Mi';
  await field('drill').press('Enter');
  await expect(page.locator('[data-hpa-choice]')).toBeVisible();
  for(let i=0;i<3;i++){
    await ready(page);
    await type(page,'k get hpa -n shop');
    const output=await page.locator('.lxLog').innerText();
    const cause=output.includes('<unknown>')?'metric':output.includes('120%')?'memory':'ceiling';
    if(i===1){
      await type(page,'k delete hpa checkout -n shop');
      await expect(field('timing')).toContainText(labels[1]);
      await field('restart').click();
      await type(page,'k get hpa -n shop');
    }
    if(i===2)await type(page,fix);
    await expect(field('timing')).toContainText(labels[i]);
    await field('choice').selectOption(cause);
    await field('verify').press('Enter');
    await expect(field('choice')).toBeDisabled();
    await expect(page.locator('.lxLog')).toContainText('get hpa');
    if(i===0){
      await field('restart').click();
      await expect(field('choice')).toHaveValue(cause);
    }
    if(i!==2)await type(page,fix);
    await expect(field('timing')).toContainText(labels[i]);
    await field('verify').click();
    await expect(field('result')).toContainText(labels[i]);
    await field('next').click();
  }
  await expect(field('summary')).toContainText('3/3');
  await expect(field('before')).toHaveText('1');
  for(const label of labels)await expect(field('summary')).toContainText(label);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await field('repeat').click();
  await expect(field('choice')).toBeEnabled();
  await expect(field('timing')).toContainText(labels[0]);
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-066 · leituras da hipótese, reinício e revisão por incidente · '+lang,async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity',lang);
  const field=name=>page.locator('[data-hpa-'+name+']');
  const fix='k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=512Mi';
  await field('drill').press('Enter');
  await expect(page.locator('[data-hpa-choice]')).toBeVisible();
  const readings=[];
  for(let i=0;i<3;i++){
    await ready(page);
    if(i===0)await type(page,'k delete hpa checkout -n shop');
    if(i===1)await type(page,fix.replace('500m','400m'));
    await field('choice').selectOption('metric');
    await field('verify').press('Enter');
    await expect(field('evidence')).toHaveCount(0);
    if(i===0)await field('restart').click();
    await type(page,fix);
    await field('verify').click();
    await expect(field('evidence')).toBeVisible();
    await expect(field('initial')).toBeVisible();
    await expect(field('recovery')).toContainText('500');
    await expect(field('restarted')).toHaveCount(i===0?1:0);
    if(i===0)await expect(field('hypothesis')).toContainText('HPA');
    if(i===1)await expect(field('hypothesis')).toContainText('400');
    await expect(field('equivalent')).toHaveCount(i===2?1:0);
    readings.push(await field('hypothesis').textContent());
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await field('next').click();
  }
  await expect(field('summary')).toContainText('1/3');
  await expect(field('review')).toHaveCount(3);
  for(let i=0;i<3;i++){
    const item=field('review').nth(i);
    await item.locator('summary').press('Enter');
    expect(await item.locator('[data-hpa-hypothesis]').textContent()).toBe(readings[i]);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await field('repeat').click();
  await expect(field('evidence')).toHaveCount(0);
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-067 · reforço de dois casos sem alterar a avaliação · '+lang,async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const key='k8s-hpa-training-v1';
  const errors=await open(page,'sim/lab/capacity',lang);
  const field=name=>page.locator('[data-hpa-'+name+']');
  const stored=()=>page.evaluate(k=>localStorage.getItem(k),key);
  await ready(page);
  await expect(field('adaptive')).toHaveCount(0);
  await field('drill').click();
  await expect(page.locator('[data-hpa-choice]')).toBeVisible();
  const solve=async(missMemory)=>{
    await ready(page);
    await expect(field('choice').locator('option')).toHaveCount(4);
    await type(page,'k get hpa -n shop');
    const output=await page.locator('.lxLog').innerText();
    const id=output.includes('<unknown>')?'metric':output.includes('120%')?'memory':'ceiling';
    await field('choice').selectOption(missMemory&&id==='memory'?'metric':id);
    await field('verify').click();
    await type(page,'k set resources deploy checkout -n shop --requests=cpu=500m,memory=256Mi --limits=cpu=1,memory=512Mi');
    await field('verify').click();
    await field('next').click();
    return id;
  };
  for(let i=0;i<3;i++)await solve(true);
  await expect(field('count')).toHaveText('1');
  await expect(field('adaptive')).toHaveCount(0);
  expect(await stored()).toBeNull();
  await field('save').click();
  await field('repeat').click();
  await solve(true);
  expect(JSON.parse(await stored())).toEqual([['memory']]);
  await solve(true);
  await solve(true);
  await expect(field('count')).toHaveText('2');
  const baseline=await stored();
  expect(JSON.parse(baseline)).toEqual([['memory'],['memory']]);
  await page.reload();
  await field('adaptive').press('Enter');
  await expect(field('focus')).toHaveCount(0);
  const pair=[await solve(false),await solve(false)];
  expect(new Set(pair).size).toBe(2);
  expect(pair).toContain('memory');
  await expect(field('focus')).toContainText('2/2');
  await expect(field('plans')).toHaveCount(0);
  await expect(field('review')).toHaveCount(2);
  await expect(field('adaptive')).toHaveCount(0);
  expect(await stored()).toBe(baseline);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await field('clear').click();
  await expect(field('count')).toHaveText('0');
  expect(await stored()).toBeNull();
  await field('repeat').click();
  await expect(field('choice')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('ADR-067 · armazenamento bloqueado não impede o treino',async({page})=>{
  const errors=await open(page,'sim/lab/capacity');
  await ready(page);
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==='k8s-hpa-training-v1')throw new DOMException('Denied','SecurityError');
      return write.call(this,k,v);
    };
  });
  const button=page.locator('[data-hpa-save]');
  await button.click();
  await expect(page.locator('[data-hpa-storage-error]')).not.toBeEmpty();
  await expect(button).toBeVisible();
  await page.locator('[data-hpa-drill]').click();
  await expect(page.locator('[data-hpa-choice]')).toBeEnabled();
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-068 a ADR-075 · previsões e reservas sem alterar o histórico · '+lang,async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/lab/capacity',lang);
  const field=name=>page.locator('[data-hpa-'+name+']');
  const settings={A:[900,375],B:[1500,625],C:[1800,600]};
  const profiles=[],cases=new Set();
  await ready(page);
  await field('variable').press('Enter');
  await expect(page.locator('[data-hpa-choice]')).toBeVisible();
  for(let i=0;i<3;i++){
    await ready(page);
    await expect(field('predict')).toHaveCount(0);
    const profile=await field('profile').getAttribute('data-profile');
    profiles.push(profile);
    const [demand,cpu]=settings[profile];
    if(i===0)await field('restart').click();
    await expect(field('profile')).toHaveAttribute('data-profile',profile);
    await expect(field('profile')).toContainText(String(demand));
    await type(page,'k get hpa -n shop');
    await type(page,'k get pods -n shop');
    const log=await page.locator('.lxLog').innerText();
    const cause=log.includes('<unknown>')?'metric':log.includes('Pending')?'memory':'ceiling';
    cases.add(cause);
    await field('choice').selectOption(cause);
    await field('verify').click();
    await type(page,'k set resources deploy checkout -n shop --requests=cpu='+cpu+'m,memory=256Mi --limits=cpu=1,memory=512Mi');
    await field('verify').click();
    await expect(field('result')).toBeVisible();
    await expect(field('profile')).toHaveAttribute('data-profile',profile);
    // ADR-069 · uma previsão correta, uma incorreta e um caso sem previsão.
    if(i<2){
      const [required,readyCount,percent]={A:[3,3,60],B:[5,4,75],C:[6,5,72]}[profile];
      await field('predict').locator('summary').press('Enter');
      await expect(field('threshold')).toBeHidden();
      await field('estimate').fill('0');
      await field('check-estimate').click();
      await expect(field('required')).toHaveCount(0);
      await field('estimate').fill(i===0?String(required):'1');
      await field('estimate').press('Enter');
      await expect(field('required')).toHaveText(String(required));
      await expect(field('observed')).toHaveText(String(readyCount));
      const verdicts=lang==='pt'?['Previsão correta','Previsão incorreta']:['Correct prediction','Incorrect prediction'];
      await expect(field('feedback')).toContainText(verdicts[i]);
      await expect(field('feedback')).toContainText(percent+'%');
      await expect(field('threshold')).toBeVisible();
      const minimum={A:300,B:625,C:600}[profile];
      for(const invalid of ['0','1001','2.5']){
        await field('cpu').fill(invalid);
        await field('check-cpu').click();
        await expect(field('cpu-feedback')).toBeEmpty();
      }
      await field('cpu').fill(String(minimum));
      await field('cpu').press('Enter');
      await expect(field('minimum')).toHaveText(String(minimum));
      await expect(field('cpu-feedback')).toContainText(lang==='pt'?'Previsão exata':'Exact prediction');
      await expect(field('at')).toContainText(lang==='pt'?'60,0%':'60.0%');
      await expect(field('below')).toContainText(String(minimum-1));
      const fraction=profile==='A'?'2':'1';
      await expect(field('below')).toContainText((lang==='pt'?'60,':'60.')+fraction+'%');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await field('cpu').fill(String(minimum+(i===0?-1:1)));
      await expect(field('cpu-feedback')).toBeEmpty();
      await field('check-cpu').click();
      await expect(field('minimum')).toHaveText(String(minimum));
      const direction=lang==='pt'?['abaixo do mínimo','acima do mínimo']:['below the minimum','above the minimum'];
      await expect(field('cpu-feedback').locator('strong').first()).toContainText(direction[i]);
      await field('estimate').fill('1.5');
      await field('check-estimate').click();
      await expect(field('feedback')).toBeEmpty();
      await expect(field('threshold')).toBeHidden();
      await expect(field('cpu-feedback')).toBeEmpty();
    }
    await field('next').click();
  }
  expect(new Set(profiles).size).toBe(3);
  expect(cases.size).toBe(3);
  await expect(field('summary')).toContainText('3/3');
  await expect(field('count')).toHaveText('0');
  // ADR-071 · as respostas só são calculadas ao abrir a comparação.
  const toggle=field('plans').locator(':scope > summary');
  await expect(field('plan-profile')).toHaveCount(0);
  await toggle.press('Enter');
  for(const [id,cpu,fixedMi,referenceMi] of [
    ['A',1500,1280,768],['B',2500,1024,1280],['C',3000,1280,1536]
  ]){
    const section=page.locator('[data-hpa-plan-profile="'+id+'"]');
    await expect(section).toBeVisible();
    const change=lang==='pt'?['cai 512 MiB','aumenta 256 MiB']:['decreases by 512 MiB','increases by 256 MiB'];
    await expect(section.locator('[data-hpa-memory-change]')).toContainText(change[id==='A'?0:1]);
    for(const [key,mi] of [['fixed',fixedMi],['reference',referenceMi]]){
      const card=section.locator('[data-hpa-'+key+']');
      await expect(card).toContainText(cpu+' mCPU');
      await expect(card).toContainText(mi+' MiB');
    }
  }
  // ADR-072 · alternar o request pelo teclado preserva o foco e a rodada.
  const standard=page.locator('[data-hpa-memory-option][value="256"]');
  const high=page.locator('[data-hpa-memory-option][value="1536"]');
  await expect(standard).toBeChecked();
  await expect(field('memory-fit')).toHaveCount(0);
  await expect(field('node-growth')).toHaveCount(0);
  await expect(field('split')).toHaveCount(0);
  await standard.press('ArrowRight');
  await expect(high).toBeChecked();
  await expect(high).toBeFocused();
  await expect(field('memory-status')).toContainText(lang==='pt'?'2 de 6':'2 of 6');
  for(const [id,fixed,reference] of [
    ['A',[5,3,2],[3,3,0]],['B',[4,4,0],[5,4,1]],['C',[5,5,0],[6,6,0]]
  ]){
    const section=page.locator('[data-hpa-plan-profile="'+id+'"]');
    for(const [key,[desired,readyCount,pending]] of [['fixed',fixed],['reference',reference]]){
      const card=section.locator('[data-hpa-'+key+']');
      await expect(card.locator('[data-hpa-plan-desired]')).toHaveText(String(desired));
      await expect(card.locator('[data-hpa-plan-ready]')).toHaveText(String(readyCount));
      await expect(card.locator('[data-hpa-plan-pending]')).toHaveText(String(pending));
      await expect(card).toContainText((readyCount*1536)+' MiB');
      if(pending)await expect(card).toContainText((desired*1536)+' MiB');
      const fit=card.locator('[data-hpa-memory-fit]');
      const growth=card.locator('[data-hpa-node-growth]');
      const split=card.locator('[data-hpa-split]');
      await expect(split).toHaveCount(pending?1:0);
      await expect(growth).toHaveCount(pending?1:0);
      await expect(fit).toHaveCount(pending?1:0);
      if(pending){
        const maximum=id==='A'?1010:1419;
        const summary=fit.locator('summary');
        await expect(summary).toHaveText(lang==='pt'?'Quanto cabe por Pod?':'How much fits per Pod?');
        await expect(fit.locator('[data-hpa-fit-max]')).toBeHidden();
        await summary.press('Enter');
        await expect(fit.locator('[data-hpa-fit-max]')).toHaveText(String(maximum));
        await expect(fit.locator('[data-hpa-fit-at]')).toContainText(maximum+' MiB · 5/5');
        await expect(fit.locator('[data-hpa-fit-above]')).toContainText((maximum+1)+' MiB (+1 MiB) · 4/5');
        const steps=growth.locator('[data-hpa-growth-step]');
        await expect(steps).toHaveCount(0);
        await growth.locator('summary').press('Enter');
        const expected=id==='A'?[[1094,4],[2630,5]]:[[582,5]];
        await expect(steps).toHaveCount(expected.length);
        for(const [i,[extra,readyAfter]] of expected.entries()){
          const step=steps.nth(i);
          await expect(step.locator('[data-hpa-growth-extra]')).toHaveText(String(extra));
          await expect(step.locator('[data-hpa-growth-at]')).toContainText(readyAfter+'/5');
          await expect(step.locator('[data-hpa-growth-below]')).toContainText((readyAfter-1)+'/5');
        }
        const scenarios=split.locator('[data-hpa-split-case]');
        await expect(scenarios).toHaveCount(0);
        const trigger=split.locator('summary');
        await expect(trigger).toHaveText(lang==='pt'?'E se a memória extra ficasse no node-2?':'What if the extra memory were on node-2?');
        await trigger.press('Enter');
        await expect(scenarios).toHaveCount(2);
        const amounts=id==='A'?[2630,3072]:[582,1536];
        for(const [i,amount] of amounts.entries()){
          const scenario=scenarios.nth(i);
          await expect(scenario.locator('[data-hpa-split-extra]')).toHaveText(String(amount));
          await expect(scenario.locator('[data-hpa-split-ready]')).toHaveText((4+i)+'/5');
          const nodes=scenario.locator('[data-hpa-split-node]');
          await expect(nodes).toHaveCount(2);
          await expect(nodes.nth(0)).toContainText(id==='A'?'442 MiB':'954 MiB');
          await expect(nodes.nth(1)).toContainText((amount%1536)+' MiB');
        }
        await expect(card.locator('[data-hpa-plan-pending]')).toHaveText(String(pending));
      }
    }
    await expect(section.locator('[data-hpa-memory-change]')).toHaveCount(id==='C'?1:0);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await toggle.press('Enter');
  await expect(field('plans').locator('[data-hpa-fixed]').first()).toBeHidden();
  await toggle.press('Enter');
  await expect(high).toBeChecked();
  await high.press('ArrowLeft');
  await expect(field('split')).toHaveCount(0);
  await expect(field('node-growth')).toHaveCount(0);
  await expect(standard).toBeChecked();
  await expect(field('memory-fit')).toHaveCount(0);
  await expect(field('memory-status')).toContainText(lang==='pt'?'0 de 6':'0 of 6');
  await expect(field('memory-change')).toHaveCount(3);
  await expect(field('summary')).toContainText('3/3');
  await expect(field('plan-profile')).toHaveCount(3);
  await expect(field('count')).toHaveText('0');
  for(const [i,profile] of profiles.entries()){
    const review=field('review').nth(i);
    await review.locator('summary').click();
    await expect(review.locator('[data-hpa-profile]')).toHaveAttribute('data-profile',profile);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await field('repeat').click();
  await expect(field('profile')).toBeVisible();
  await field('back').click();
  await expect(field('variable')).toBeFocused();
  expect(errors).toEqual([]);
});
