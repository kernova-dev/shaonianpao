// 复核只附加本人申请和教师回复。校验所用规则、原始判定和成绩均不改动
const Review=(()=>{
  const A=Academy,M=StudentModel
  const requested=s=>s.runs.filter(r=>r.review&&M.reviewable(s,r))
  const mine=s=>requested(s).filter(r=>r.number===A.bound(s)?.number)
  const when=n=>A.day(n)+' '+A.stamp(M.minute(n))
  const status=r=>!r.review?'':r.review.state==='pending'?'待复核':'已回复'
  const options=list=>list.map((text,i)=>`<option value="${i}">${text}</option>`).join('')
  const state=()=>A.school(schoolId)
  const pending=s=>requested(s).filter(r=>r.review.state==='pending').length
  function reason(r){
    const q=r.review
    return `<div class="rv-text"><b>${esc(q.reason)}</b><small>${when(q.created)} 申请</small>
      ${q.detail?`<p>${esc(q.detail)}</p>`:''}</div>`
  }
  function answer(r){
    const q=r.review
    return `<div class="rv-text rv-response"><b>${esc(q.decision)}</b><small>${when(q.answered)} 教师回复</small><p>${esc(q.reply)}</p></div>`
  }
  function link(r){
    const s=state()
    if(!M.reviewable(s,r)||A.bound(s)?.number!==r.number)return ''
    const q=r.review
    return `<section id="rvStatus" class="rv-box" data-state="${status(r)}">
     <div class="line"><h2>${q?'成绩复核':'对判定有疑问？'}</h2>
     ${q?`<b class="push">${status(r)}</b>`:act('rvAsk:'+r.id,'申请复核'+icon('ChevronRight',16),'link push')}</div>
     ${q?reason(r)+(q.state==='answered'?answer(r):'<p>已交给本机教师工作台。可在「我的 → 消息提醒」查看回复。</p>'):'<p>可请老师对照当时的标准核查。个人轨迹和日记不会随申请提交。</p>'}</section>`
  }
  function notices(){
    return mine(state()).sort((a,b)=>(b.review.answered||b.review.created)-(a.review.answered||a.review.created)).map(r=>
      act('raceDetail:'+r.id,icon('ListChecks',22)+`<div><b>校园跑复核 · ${status(r)}</b><p>${r.date} · ${esc(r.review.decision||r.review.reason)}</p></div>`+icon('ChevronRight',18,'push'),'notice notice-link')).join('')
  }
  function hint(s){
    const receipts=mine(s)
    const waiting=receipts.filter(r=>r.review.state==='pending').length
    return waiting?waiting+' 条待复核':receipts.length?'复核已回复':''
  }
  function ask(id){
    const s=state(),r=s.runs.find(x=>x.id===id)
    if(!M.reviewable(s,r)||r.number!==A.bound(s)?.number||r.review)return actions.raceLog()
    modal('申请成绩复核',`<div class="y-form rv-form">
      <p>${r.date} · ${A.km(r.meters)} km · ${esc(r.reason)}</p>
      <label>想请老师核对什么<select id="rvReason">${options(M.questions)}</select></label>
      <label>补充说明（选填）<textarea id="rvNote" maxlength="120" placeholder="描述当时的情况，请勿填写联系方式或精确位置"></textarea></label>
      <p class="fine">仅同一浏览器的本校教师演示端可查看学籍、运动摘要和本次说明。每条记录可提交一次，回复不自动改分。</p>
      ${act('rvSend:'+id,'确认提交','primary wide')}</div>`)
  }
  function send(id){
    try{
      A.change(schoolId,s=>M.requestReview(s,id,+$('#rvReason').value,$('#rvNote').value))
      actions.raceDetail(id);$('#rvStatus')?.scrollIntoView({block:'center'})
      toast(A.failed()?'仅在本页暂存，无法跨页面查看':'已提交到本机教师工作台')
    }catch(e){toast(e.message)}
  }
  function summary(r){
    const rule=r.rule,covered=r.meters?Math.floor(100*r.inside/r.meters+1e-7):0
    return `<div class="rv-facts"><span>${r.simulated?'模拟试跑':'户外定位'} · ${r.date} ${A.stamp(r.start)}</span>
      <span>${A.km(r.meters)} km · ${RunStats.pace(r.seconds*1000,r.meters)}/km · 区内 ${covered}%</span>
      <span>原判定　${esc(r.reason)}</span>
      <span>当次标准 V${rule.version} · ${A.km(rule.min)} km · ${A.mmss(rule.fast)} – ${A.mmss(rule.slow)}/km</span>
      <span>${A.stamp(rule.start)} – ${A.stamp(rule.end)} · 区内至少 ${rule.coverage}% · 每天 ${rule.perDay} 次</span>
      <span>${esc(rule.map?.name||'本校区')}${!r.simulated&&rule.geo?.version?' · GPS V'+rule.geo.version:''}</span></div>`
  }
  function teacher(s,{heading,btn,chip}){
    const rows=requested(s).sort((a,b)=>Number(b.review.state==='pending')-Number(a.review.state==='pending')||b.review.created-a.review.created)
    return heading('按运动发生时的规则核对。回复只在本浏览器内同步，保留原始判定。',chip(pending(s)+' 条待复核',pending(s)?'orange':''))+
      (rows.length?`<div class="rv-list">${rows.map(r=>{
        const u=s.students.find(x=>x.number===r.number),open=r.review.state==='pending'
        return `<article class="rv-article"><header><div><b>${esc(u.name)}　${esc(u.number)}</b><small>${esc(u.dept)} · ${esc(u.group)}</small></div>${chip(status(r),open?'orange':'')}</header>
         <div class="rv-pair">${summary(r)}<div>${reason(r)}${open?btn('rvReply:'+r.id,'核对并回复','f-btn f-primary'):answer(r)}</div></div></article>`
      }).join('')}</div>`:`<div class="rv-empty">${icon('ListChecks',38)}<h2>暂时没有复核申请</h2><p>学生可在未达标的校园跑明细中提交申请。这里只显示本校申请，不展示个人轨迹或日记。</p>${btn('trial','去学生端体验试跑','f-btn')}</div>`)
  }
  function reply(s,id,btn){
    const r=requested(s).find(x=>x.id===id)
    if(r?.review.state!=='pending')return toast('这条申请已处理或已失效')
    modal('核对并回复',`<div class="rv-form y-form">${summary(r)}${reason(r)}
       <label>复核意见<select id="rvChoice">${options(M.replies)}</select></label>
       <label>给学生的说明<textarea id="rvReply" maxlength="160" placeholder="请说明原因，并给出下一次跑步的建议"></textarea></label>
       <p class="fine">本次回复不修改原始成绩。确认后学生可在本机查看。</p>
       ${btn('rvAnswer:'+id,'提交回复','f-btn f-primary')}</div>`)
  }
  function respond(side,staff,id){
    A.change(side,s=>M.answerReview(s,staff,id,+$('#rvChoice').value,$('#rvReply').value))
    dismiss();toast(A.failed()?'仅在本页暂存，无法跨页面查看':'已回复，原判定与成绩均保留')
  }
  Object.assign(actions,{rvAsk:ask,rvSend:send})
  return {link,status,notices,hint,pending,teacher,reply,respond}
})()
