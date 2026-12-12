// S3. Two independent copies of the same three-replica Deployment on one ADR-004 clock.
// The app's stop and startup durations are illustrative. See docs/disruptions.md.
(function (root) {
  'use strict';
  const types = ['restart', 'delete', 'failure', 'drain', 'shutdown', 'evict'];
  const { grace, tol, start } = root.K8SSIM_NODEFAIL.DEFAULTS;

  function initial({type, min}) {
    if (!types.includes(type) || ![2, 3].includes(min)) throw new RangeError('Invalid disruption scenario');
    return {type, min, node:'ready', original:'ready', replacement:null, restarts:0,
      decision:'none', message:'baseline', since:0, restored:null};
  }

  function create(pair) {
    const init = pair.map(initial);
    const events = [];
    init.forEach(({type, min}, i) => {
      const at = (time, message, patch) => events.push({
        at:time, id:i+'-'+message,
        apply(rows) { Object.assign(rows[i], patch, {message, since:time}); }
      });
      if (type === 'restart') {
        at(1,'restarting',{original:'restarting'});
        at(4,'restarted',{original:'ready',restarts:1,restored:4});
        return;
      }

      // An API eviction must leave minAvailable healthy replicas. Only drain cordons the node.
      const checked = type === 'drain' || type === 'evict';
      const node = type === 'drain' ? 'cordoned' : 'ready';
      if (checked && 3 - 1 < min) {
        at(1, 'blocked', {node, decision:'denied'});
        return;
      }

      let birth = 2, destination = 0;
      if (type === 'failure') {
        // Same t=1 loss as #sim/nodefail. The last Lease was at t=0.
        birth = grace + 1 + tol;
        at(1,'lost',{node:'lost',original:'timeout'});
        at(grace+1,'detected',{node:'offline',original:'unreachable'});
        at(birth,'expired',{original:'terminating',replacement:{node:destination, ready:false}});
      } else {
        if (type === 'shutdown') {
          at(1,'shutdownEvent',{node:'stopping',original:'terminating'});
          at(3,'stopped',{node:'offline',original:'gone'});
          birth = 4;
        } else {
          if (node === 'ready') destination = 2;
          at(1,type==='delete'?'deleted':type+'Event',{node, original:'terminating', decision:checked?'allowed':'none'});
          at(4,'removed',{original:'gone'});
        }
        at(birth,'created',{replacement:{node:destination, ready:false}});
      }
      at(birth+start,'restored',{replacement:{node:destination, ready:true}, restored:birth+start});
    });
    const until = Math.max(...events.map(e=>e.at));
    const clock = root.K8SSIM.create({init, events, until});
    clock.cfg = {until};
    return clock;
  }

  function stats(row, time) {
    const serving = 2 + Number(row.original==='ready' || !!row.replacement?.ready);
    return {
      serving,
      endpoints: serving + Number(row.original==='timeout'),
      reduced: row.decision==='denied' ? 0 : Math.max(0, (row.restored ?? time)-1)
    };
  }
  root.K8S_DISRUPTIONS = {types,create,stats};
})(window);
