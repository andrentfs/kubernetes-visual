// ADR-015/016. Pure topic registry and daily recommendations.
(function (root) {
  'use strict';
  function catalog(lessons,questions,cases,lang) {
    const topics=new Map();
    for (const l of lessons) {
      topics.set('lesson:'+l.id,{id:'lesson:'+l.id,les:l.id,dimension:'conceito',
        title:l.title,detail:l.lede,link:l.id+'-1',kind:'lesson'});
    }
    for (const q of questions) {
      const l=lessons.find(item=>item.id===q.les);
      const step=q.step || l.steps.length;
      const title=l.steps[step-1]?.n;
      topics.set(q.id,{id:q.id,les:l.id,dimension:'conceito',kind:'question',
        title:l.title+(title?' · '+title:''),detail:q.q[lang],link:l.id+'-'+step,
        exams:(q.exam||[]).map(x=>x[0])});
    }
    for (const [number,spec] of Object.entries(cases)) {
      const [les]=spec.lesson.split('-');
      const label=spec.title?.split('|')[lang==='en'?1:0] ||
        (lang==='pt'?'Acesso ao Service web':'Access to the web Service');
      for (const dimension of ['pratica','diagnostico','correcao']) {
        const id='lab:'+number+':'+dimension;
        topics.set(id,{id,les,dimension,kind:'lab',title:(lang==='pt'?'Caso ':'Case ')+number+' · '+label,
          detail:lessons.find(l=>l.id===les).title,link:'sim/incident/'+number,lesson:spec.lesson});
      }
    }
    return topics;
  }

  // Count spaced successes since the last setback. Rapid retries never advance the streak.
  function retention(log,now) {
    const day=86400000;
    const sample=log.slice(-10);
    const setbacks=sample.filter(e=>e.result!=='independente').length;
    const required=setbacks>=2?4:3;
    let first, last, spaced=0;
    for (const e of log) {
      if (e.result!=='independente') { spaced=0; continue; }
      if (!spaced) first=e.at;
      if (!spaced || e.at-last>=day) { spaced++; last=e.at; }
    }
    const stable=spaced>=required && last-first>=7*day;
    const next=spaced ? (stable ? last+30*day :
      Math.max(last+day,spaced>=required-1?first+7*day:0)) : null;
    return {spaced,required,next,strong:stable && now<next};
  }

  function rank(topics,{cards,events,external,done},now) {
    const groups=new Map(), reports=new Map();
    for (const e of events) {
      if (!groups.has(e.id)) groups.set(e.id,[]);
      groups.get(e.id).push(e);
    }
    for (const session of external) {
      if (!session.report) continue;
      for (const row of session.report.exercicios) {
        const prev=reports.get(row.competencia);
        const priority={erro:3,assistido:2,independente:1};
        if (!prev || session.received>prev.at ||
          (session.received===prev.at && priority[row.resultado]>priority[prev.result]))
          reports.set(row.competencia,{at:session.received,result:row.resultado});
      }
    }
    const ranked=[];
    for (const topic of topics.values()) {
      const {id}=topic, log=groups.get(id)||[], card=cards[id], report=reports.get(id);
      if (!card && !log.length && !report && !(topic.kind==='lesson' && done.includes(topic.les))) continue;
      // The same answer can appear in both sources. Never add their counters together.
      const latest=log.at(-1);
      const recent=latest && (!card || latest.at>=(card.last||0)) ? latest.result :
        card ? (card.box?'independente':'erro') : null;
      const misses=Math.max(card?card.seen-card.right:0,log.filter(e=>e.result==='erro').length);
      const due=!!card && card.due<=now;
      const externalFocus=report && report.at>Math.max(latest?.at||0,card?.last||0) && report.result!=='independente';
      const memory=retention(log,now);
      let reason='maintenance', score=0;
      if (recent==='erro') {
        reason=misses>1?'repeated':'miss'; score=misses>1?90:75;
      } else if (recent==='assistido') { reason='assisted'; score=65; }
      else if (due) { reason='due'; score=55; }
      else if (externalFocus) { reason='external'; score=40; }
      else if (!card && memory.next!==null && now>=memory.next) { reason='retest'; score=45; }
      else if (recent && misses) { reason='recovered'; score=15; }
      else if (!recent && !report) { reason='completed'; score=5; }
      ranked.push({...topic,memory,reason,score:score+Number(due),due,deadline:card?.due??Infinity,
        misses,latest:recent,report});
    }
    return ranked.sort((a,b)=>b.score-a.score || a.deadline-b.deadline || a.id.localeCompare(b.id));
  }

  // A short plan first covers different lessons, then fills any remaining places.
  function plan(ranked) {
    const candidates=ranked.filter(x=>x.score>=40);
    const selected=[];
    for (const distinct of [true,false]) for (const topic of candidates) {
      if (selected.length===3) return selected;
      if (!selected.some(x=>x.id===topic.id || (distinct && x.les===topic.les))) selected.push(topic);
    }
    return selected;
  }
  root.K8SStudy={catalog,rank,plan};
})(window);
