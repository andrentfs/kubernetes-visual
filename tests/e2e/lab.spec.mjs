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
