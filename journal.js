// 青春档案只统计当前学校和身份的个人记录，地标、预演和校园跑试算单独展示
const Journal=(()=>{
  const A=Academy,M=StudentModel,R=RunStats
  const name=r=>Training.label(r)||['手动记圈','户外跑','室内跑','手动补录'][r.mode]
  const stamp=r=>r.date.replaceAll('-','.')+' · '+r.start
  const km=r=>r.meters>0?R.km(r.meters)+' km':'仅计时'
  const recorded=()=>Running.records()
  const personal=id=>recorded().find(r=>r.id===id)
  function banner(){
    const s=M.summary(recorded())
    return `<div class="memory-banner j-banner">
      ${pic(schoolPicture(),'scene')}<div><small>${esc(campus().name)}　/　${s.first?s.first.date+' 起':'个人运动'}</small>
      <h2>${s.first?'在这里走过的路':'从第一次出发开始'}</h2>
      <div class="stats"><div><strong>${totalKm()}</strong> 公里</div><div><strong>${s.count}</strong> 次出发</div><div><strong>${s.days}</strong> 天运动</div></div>
      <span>本机个人记录含补录，预演和模拟试跑单独保存</span></div></div>`
  }
  function milestones(){
    const list=M.summary(recorded()).milestones
    return list.slice().sort((a,b)=>stamp(b[1]).localeCompare(stamp(a[1]))).map(([title,r,i])=>`<div class="moment"><span>${icon(i,19)}</span>
      <div><small>${stamp(r)}</small><h3>${title}</h3><p>${esc(name(r))} · ${km(r)}</p></div></div>`).join('')||
      '<p class="fine">第一次记录运动、第一次跑满 1 公里或完成体测训练，都会留在这里。</p>'
  }
  function entries(){
    const rows=recorded()
    if(!rows.length)return `<div class="no-log">${pic('shoe')}<h3>今天想留下点什么？</h3><p>保存一次运动，就能在这里看到它。</p>${act('nav:5','去跑步','secondary')}</div>`
    return rows.slice(0,5).map(r=>`<div class="entry j-entry">
      <div class="line"><b>${esc(name(r))}</b><small class="push">${stamp(r)}</small></div>
      <p>${km(r)}　${R.displayTime(r.ms)}${r.training?.kind==='mood'?'　'+esc(r.training.before):''}${r.mood?'　→ '+esc(r.mood):''}</p>
      ${r.note?`<p class="entry-note">${esc(r.note)}</p>`:''}
      <div class="line">${act('jCard:'+r.id,icon('Image',16)+'运动明信片','link')+act('rDetails:'+r.id,'查看详情'+icon('ChevronRight',14),'link push')}</div></div>`).join('')+
      Running.summary()
  }
  function report(album,day=A.day()){
    const term=M.term(day),all=recorded()
    const rows=album?all:all.filter(r=>r.date>=term.from&&r.date<=term.to)
    const s=M.summary(rows),first=s.first
    const tabs=[...new Set([A.day(),...all.map(r=>r.date)].map(d=>M.term(d).from))]
    const nav=album||tabs.length<2?'':`<div class="j-terms">${tabs.map(t=>act('jTerm:'+t,M.term(t).title,'option '+selected(term.from===t),pressed(term.from===t))).join('')}</div>`
    const paragraph=first?`<p>${album?'从 '+first.date+' 开始，':'这学期，'}你在 ${s.days} 天里出发了 ${s.count} 次，共走过 ${R.km(s.meters)} 公里。</p>
      <p>累计用时 ${R.displayTime(s.ms)}。${s.longest?'最远的一次是 '+s.longest.date+' 的 '+km(s.longest)+'。':''}</p>
      ${s.evenings?`<p>其中有 ${s.evenings} 次，你选择在傍晚出发。</p>`:''}
      ${s.moods?`<p>你记录了 ${s.moods} 次跑后的心情，日记里留着那一天的你。</p>`:''}`:
      '<p>这里还没有个人运动记录。去散散步，或者跑一圈，回来再看看。</p>'
    modal(album?'大学四年纪念册':'学期报告',nav+`<div class="intro-art">${pic(schoolPicture())}</div><div class="letter">
      <h2>${album?esc(campus().name)+'，少年跑。':term.title}</h2>${paragraph}
      <p class="fine">${album?'汇总本机全部个人记录。':term.from+' 至 '+term.to+'，按秋季 9 月、春季 2 月分组。'}含补录，预演和模拟试跑除外。</p></div>
      ${first?act('close','收好这段回忆','primary wide'):act('nav:5','去跑步','primary wide')}`)
  }
  function card(id,save=false){
    const r=personal(id)
    if(!r)return toast('找不到这条记录')
    const title=r.training?.kind==='sync'?'和你一起，走完最后一圈。':r.start>='17:00'&&r.start<'20:00'?'又收集了一个校园傍晚。':'今天，我又出发了。'
    const line=(r.mode===3?'补录　/　':r.edited?'自填距离　/　':'')+km(r)+'　/　'+R.displayTime(r.ms)
    if(save)return drawCard(r.date,title,line)
    modal('运动明信片',`<div class="postcard">${pic(schoolPicture(),'photo')}
    <div><small>${esc(campus().name)}　·　${r.date.replaceAll('-','.')}</small><h2>${title}</h2><p>${line}</p>
    <div class="post-sign"><img src="assets/logo.svg" alt="">少年跑</div></div></div>
    <p class="fine">${icon('Lock',14)} 图片只展示学校、日期与运动摘要。姓名、搭子、路线和心情留在本机。</p>
    <div class="actions">${act('close','返回','secondary')+act('jDownload:'+id,icon('Download',18)+'保存图片','primary')}</div>`)
  }
  Object.assign(actions,{jCard:id=>card(id),jDownload:id=>card(id,true),jTerm:day=>report(false,day)})
  return {entries,banner,milestones,report}
})()
