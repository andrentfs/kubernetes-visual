// S3 — duas cópias do mesmo Deployment, com um relógio e uma câmera.
(function () {
  'use strict';
  const model = window.K8S_DISRUPTIONS;
  const labels = ['A', 'B'];
  const presets = {
    cmpIdentity: [{type:'restart', min:2}, {type:'delete', min:2}],
    cmpBudget: [{type:'drain', min:2}, {type:'drain', min:3}],
    cmpLoss: [{type:'failure', min:3}, {type:'shutdown', min:3}]
  };
  const preset = key => presets[key].map(s => ({...s}));
  const text = key => esc(U_(key));

  function panel(pair, controls) {
    function choice(row, i, field, options, name) {
      return `<select id="cmp-${field}-${i}" data-side="${i}" data-field="${field}" aria-label="${labels[i]} · ${name}">
        ${options.map(v => `<option value="${v}"${row[field] === v ? ' selected' : ''}>${field === 'min' ? v : text('cmp_'+v)}</option>`).join('')}
      </select>`;
    }
    return `<div class="sh">${text('cmpCompare')}</div>
      <div class="cmp-presets" role="group" aria-label="${text('cmpPresets')}">
        ${Object.entries(presets).map(([key, rows]) => {
          const active = rows.every((r,i) => r.type === pair[i].type && r.min === pair[i].min);
          return `<button type="button" data-preset="${key}" id="${key}" aria-pressed="${active}">${text(key)}</button>`;
        }).join('')}
      </div>
      <div class="cmp-options">
        <span></span><span>${text('cmpChoice')}</span><span>minAvailable</span>
        ${pair.map((r,i) => `<b>${labels[i]}</b>${choice(r,i,'type',model.types,text('cmpChoice'))}${choice(r,i,'min',[2,3],'minAvailable')}`).join('')}
      </div>
      ${controls}
      <div class="tbl"><table aria-label="${text('cmpTitle')}"><thead><tr><th scope="col">${text('cmpKind')}</th><th scope="col">A</th><th scope="col">B</th></tr></thead>
        <tbody id="cmp-table"></tbody></table></div>
      <details class="simcfg"><summary>${text('cmpExplain')}</summary>
        <p>${text('cmpNotes')}</p><p>${text('cmpAssumptions')}</p></details>
      <a href="#nodefail-1">← ${text('simBackLesson')}</a>`;
  }

  function scene(rows, metrics) {
    const e = [], f = [];
    rows.forEach((row, i) => {
      const side = labels[i], svc = side+'svc';
      const [dx,dy] = at(0,i*24);
      const add = obj => e.push({...obj,x:obj.x+dx,y:obj.y+dy});
      add(blk(svc,...at(16.9,-7),i ? 'violet' : 'orange',side+' · '+metrics[i].serving+'/3',{ic:'svc'}));
      for (let n=0; n<3; n++) {
        const down = n===2 && ['lost','offline'].includes(row.node);
        add(node(n,{id:side+'n'+n,lb:side+' · node-'+(n+1),st:down?'down':'',
          c:n===2 && row.node==='cordoned'?'yellow':'paper'}));
      }
      function replica(number, n, status, badge, traffic) {
        const id = side+'api'+number;
        add(pod(id,n,number===4 ? 5 : 1,status,'api-'+number,{b:badge}));
        if (traffic) f.push([svc,id,1,traffic]);
      }
      replica(1,0,'ok',null,'req');
      replica(2,1,'ok',null,'req');
      if (row.original==='ready') replica(3,2,'ok',null,'req');
      else if (row.original!=='gone') {
        const badge = {restarting:U_('cmpRestarting'),timeout:'timeout',unreachable:'NotReady',terminating:'Terminating'};
        replica(3,2,'dead',[badge[row.original],'bad'],row.original==='timeout'?'bad':null);
      }
      if (row.replacement) {
        const {node:n, ready} = row.replacement;
        replica(4,n,ready?'new':'pend',ready?null:[U_('cmpStarting')],ready?'req':null);
      }
    });
    return {e,f};
  }

  function render({state:rows,t}, lastT, fmt) {
    if (t === lastT) return;
    const metrics = rows.map(r => model.stats(r,t));
    const line = (label, value) => `<tr><th scope="row">${label}</th>${rows.map((r,i)=>`<td>${value(r,metrics[i])}</td>`).join('')}</tr>`;
    $('#cmp-table').innerHTML =
      line(text('cmpServing'), (_,m) => `<b>${m.serving}/3</b>`) +
      line(text('cmpEndpoints'), (_,m) => m.endpoints+'/3') +
      line(text('cmpReduced'), (_,m) => m.reduced+' s') +
      line(text('cmpPod'), r => r.replacement ? 'api-4 · #d<br>node-'+(r.replacement.node+1) :
        r.original==='gone' ? text('cmpWaiting') : 'api-3 · #c<br>node-3') +
      line('UID', r => r.replacement ? text('cmpNew') : r.original==='gone' ? '—' : text('cmpSame')) +
      line('node-3', r => text('cmp_node_'+r.node)) +
      line(text('cmpRole'), r => text('cmp_'+r.decision));
    $('#mets').innerHTML = `<div class="met"><small>${text('cmpTime')}</small><b>${fmt(t)}</b></div>` +
      metrics.map((m,i)=>`<div class="met ${m.serving<3?'bad':'ok'}"><small>${labels[i]} · ${text('cmpServing')}</small><b>${m.serving}/3</b></div>`).join('');
    // O relógio pode avançar vários segundos sem mudar a cena.
    if (t > lastT && rows.every(r => r.since <= lastT)) return;
    $('#cap').innerHTML = t===0 ? text('cmpInitial') : rows.map((r,i)=>
      `<div><b>${labels[i]} · ${fmt(r.since)}</b> ${text('cmp_'+r.message)}</div>`).join('');
    paint(scene(rows,metrics),lastT<0);
  }
  window.DISRUPTION_UI = {panel,render,preset};
})();
