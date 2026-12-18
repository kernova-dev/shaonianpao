const HomeTeam=(()=>{
  const A=Academy,D=Dorm,K=Kitten
  const data=()=>A.school(schoolId)
  let sandbox=null,sandboxIndex=-1,sandboxUser='',message='',closetTab=0
  function get(){
    const s=data(),g=D.active(s)
    if(!s.rooms||!g)return g
    if(D.advance(g,A.day())||!A.school(schoolId).rooms)A.write('school'+schoolId,s)
    return g
  }
  const lab=()=>sandbox&&sandboxIndex===schoolId&&sandboxUser===A.studentKey(data())?sandbox:null
  const current=()=>lab()||get()
  const doChange=(fn,sim=true)=>{
    try{
      if(sim&&lab())fn(sandbox)
      else A.change(schoolId,s=>{const g=D.active(s);if(g)D.advance(g,A.day());fn(g,s)})
      return true
    }catch(e){toast(e.message);return false}
  }
  const back=msg=>{dismiss();refresh();if(msg)toast(msg)}
  const line=(g,st)=>!g.alive?'连续达标 '+g.rebirth+' / 3 天':st.ok?'今日已有 '+st.count+' 人达标':'还差 '+(2-st.count)+' 人各满 1 km'
  const bar=(v,cls='')=>`<div class="hp-bar ${cls}"><i style="width:${Math.max(0,Math.min(100,v))}%"></i></div>`
  function tile(){
    const g=get()
    if(!g)return act('nav:6',`<div><small>宿舍小组</small><b>领养小橘猫</b><em>建组或输入邀请码 ${icon('ChevronRight',13)}</em></div>${K.draw({alive:true,hat:1},80,true)}`,'y-tile y-cat')
    const st=D.stats(g)
    return act('nav:6',`<div><small>${icon('Heart',14)} ${esc(g.title)}</small><b>${esc(g.pet)}${!g.alive?'待重生':st.hp<30?'困了':'在等你'}</b>${bar(st.hp)}<em>${line(g,st)}</em></div>${K.draw(g,st.hp,true)}`,'y-tile y-cat')
  }
  function pageView(){
    const s=data(),g=current()
    if(!g)return `<section class="y-home new-dorm">${K.stage({alive:true,hat:1,place:0,decor:1},{hp:90})}
       <h1>和室友养一只小橘猫</h1><p>每天有两个人各跑满 1 公里，就能守护它。<br>小组人数上限可选 6、7 或 8 人。</p>
       ${A.bound(s)?'<div class="actions">'+act('dJoin','加入宿舍','secondary')+act('dCreate','创建宿舍','primary')+'</div>':act('bind','先绑定学籍','primary wide')}
       ${act('dRules',icon('CircleHelp',15)+'查看养宠规则','link')}</section>`
    const st=D.stats(g)
    const isLab=!!lab()
    const groups=g.members.map((m,i)=>{
      const n=st.daily[i],self=m.id===A.studentKey(s)
      return `<div class="d-person">${avatar(m.face,35)}<div><b>${esc(m.name)}${self?'<em>我</em>':''}</b>${bar(n/10)}</div><span>${n>=995&&n<1000?Math.floor(n)+' m':A.km(n)+' km'}</span>${n>=1000?icon('CircleCheck',20,'done-mark'):'<small>还差 '+Math.ceil(1000-n)+' m</small>'}</div>`
    }).join('')
    const weekStart=A.shift(g.date,-A.weekday(g.date))
    const week=Array.from({length:7},(_,j)=>{
      const d=A.shift(weekStart,j),settled=g.history.find(h=>h.date===d),done=d===g.date?st.all:settled?.all
      return `<span class="${d===g.date?'is-now':''}"><small>${'一二三四五六日'[j]}</small><i class="${done?'all-ok':''}">${done?icon('Check',15):settled?'×':d===g.date?'今':'·'}</i></span>`
    }).join('')
    return `<section class="dorm-page">
      <div class="line y-heading"><div><h1>${esc(g.title)}</h1><small>${g.members.length} / ${g.limit} 人　·　${isLab?'模拟 '+g.date:'一起养宠第 '+(Math.round((Date.parse(g.date)-Date.parse(g.created))/86400000)+1)+' 天'}</small></div>
      ${act('dRules',icon('CircleHelp',15)+'规则','link push')+act(isLab?'dLabExit':'dManage',isLab?'退出试算':icon('UsersRound',16)+'管理','secondary mini')}</div>
      ${isLab?`<div class="d-sandbox"><b>试算日历 · 不影响正式记录</b><p>${esc(message||'点选一天的运动情况，观察次日状态。')}</p><div>${[['bad','不足 2 人'],['ok','2 人达标'],['week','全员一周全勤']].map(([k,label])=>act('dPlay:'+k,label,'')).join('')}</div></div>`:''}
      <div class="d-house">
        ${K.stage(g,st)}
        <div class="pet-tag">${act('dRename',esc(g.pet)+icon('PencilLine',14))}</div>
        <div class="pet-say">${g.alive?(st.ok?'我们去吹吹风吧！':st.hp>=55?'等一位室友一起出发':'今天谁陪我跑呀？'):st.ok?(g.rebirth===2?'今天结算后就能重生':'今天达标啦，继续加油'):'再坚持 '+(3-g.rebirth)+' 天就能重生'}</div>
        <div class="pet-edit">${act('dLook:0',icon('Palette',18)+'装扮')+act('dLook:2',icon('House',18)+'家园')}</div>
        <div class="d-health"><div class="line"><h2>${icon('HeartPulse',19)} ${st.mood}</h2><b class="push">${g.alive?'健康值 '+st.hp+' / 100':'重生 '+g.rebirth+' / 3 天'}</b></div>
          ${bar(g.alive?st.hp:g.rebirth*100/3,!g.alive?'dim':'')}
          <p>今日宿舍跑量 <b>${A.km(st.total)} km</b>　·　${!g.alive&&st.ok?'今日已达标，等待日结':!g.alive?'还差 '+(2-st.count)+' 人各满 1 km':line(g,st)}</p></div>
      </div>
      ${isLab?'':`<div class="d-row">${act('sync',icon('UsersRound',17)+'同频跑计划','secondary')+act('nav:5',icon('Play',17,'solid')+'去跑步','primary')}</div>`}
      <div class="d-card"><div class="line"><h2>今日运动</h2><small class="push">${st.count} 人满 1 km</small></div>${groups}
      ${!isLab?`<div class="line dorm-links">${act('dManage',icon('UserRoundPlus',15)+'邀请室友','link')+act('dLab',icon('CalendarDays',15)+'试算死亡与重生','link push')}</div>`:''}</div>
      <div class="d-card">
        <div class="line"><h2>全员全勤周</h2>${act('dRename','改名机会 × '+g.renames+icon('ChevronRight',14),'link push')}</div>
        <div class="d-week">${week}</div><p>周一至周日，全员每天各满 1 km，周日结算后获得 1 次改名机会。</p>
      </div>
      <div class="d-row">${act('dLog',icon('BookOpen',17)+'成长日记','secondary')+act('nav:3',icon('TreePalm',17)+'共建小岛','secondary')}</div>
    </section>`
  }
  function rules(){
    modal('宿舍养宠规则',`<div class="steps">
    <div><b>每天至少两人各跑满 1 公里</b><p>每人可分次累计。当天两个人各跑 1 公里才算达标，一个人跑 2 公里也不能代替。北京时区零点结算上个自然日。</p></div>
    <div><b>健康值随全组跑量变化</b><p>每跑 60 米增加 1 点，6 公里满值。健康值低于 30、55、85 和达到 85 时分别显示四种状态。即使满值，也需要两人各达标。</p></div>
    <div><b>死亡与重生</b><p>日结未达标，宠物死亡。之后连续 3 天达标即可重生，中途断一天重新累计。名字、装扮和家园都保留。</p></div>
    <div><b>一次免费改名</b><p>首次取名免费，之后还有一次免费改名。固定成员连续整个自然周全勤，再得一次。每周只发一次，可累计。</p></div>
    <div><b>个人运动也有贡献</b><p>组内记录的实际跑步即使校园跑不达标也计入。试跑只影响这套演示数据。手动补录、同频预演不计入。</p></div>
    </div>${act('dLab','打开试算日历','primary wide')}`)
  }
  function joinForm(create){
    modal(create?'创建宿舍':'加入本校宿舍',`<div class="y-form">${create?
       '<label>宿舍名<input id="dTitle" maxlength="12" placeholder="例如 406 宿舍"></label><label>人数上限<select id="dCap"><option value="6">6 人</option><option value="7">7 人</option><option value="8">8 人</option></select></label><label>给小橘猫取个名字<input id="dName" maxlength="8" value="麦芽"></label><p>首次取名不消耗改名机会。</p>':
       '<label>宿舍邀请码<input id="dCode" inputmode="numeric" maxlength="6" placeholder="六位邀请码"></label><p>演示可使用本校 406 宿舍的邀请码 406822。</p>'}
       ${act(create?'dMake':'dEnter',create?'创建并领养':'确认加入','primary wide')}</div>`)
  }
  function manage(){
    const g=get()
    modal('宿舍成员',`<div class="d-code"><small>${esc(g.title)} · 邀请码</small><strong>${g.code}</strong>${act('dCopy','复制邀请码','link')}</div>
     <p class="fine">为同一浏览器中的模拟同学提供入组体验。当前 ${g.members.length} 人，最多 ${g.limit} 人。</p>
     <div class="d-roster">${g.members.map(m=>`<div class="line">${avatar(m.face,33)}<b>${esc(m.name)}</b><small class="push">${m.id===g.owner?'组长':'成员'}</small></div>`).join('')}</div>
     ${act('dAdd',icon('UserRoundPlus',18)+'模拟一位室友加入','secondary wide',g.members.length>=g.limit?'disabled':'')}
     ${act('dLeave','退出宿舍','link y-danger wide')}`)
  }
  function closet(){
    const g=current(),k=['hat','neck','place','decor'][closetTab],list=[K.hats,K.necks,K.places,K.decors][closetTab]
    const prev={...g,alive:true}
    modal('装扮与家园',`<section class="closet">${K.stage(prev,D.stats(g))}
    <div class="look-tabs">${['帽子','颈饰','家园','家具'].map((l,i)=>act('dLook:'+i,l,selected(i===closetTab))).join('')}</div>
    <div class="look-grid">${list.map((l,i)=>{
      const outfit={...prev,[k]:i}
      return act('dWear:'+i,(closetTab<2?K.draw(outfit,75,true):K.stage(outfit,{hp:75},true))+'<span>'+l+'</span>',selected(g[k]===i),pressed(g[k]===i))
    }).join('')}</div>
    <p class="fine">${lab()?'试算中的装扮只用于预览。':'选择后自动保存。衣橱中的宠物始终展示清醒状态。'}</p>
    ${act('dDone','完成','primary wide')}</section>`)
  }
  function rename(){
    const g=current()
    modal('给宠物改名',`<div class="y-form"><label>宠物名字<input id="dPet" maxlength="8" value="${esc(g.pet)}" ${g.renames?'':'disabled'}></label>
      <p>${g.renames?'剩余 '+g.renames+' 次，确认后消耗 1 次。':'免费机会已用完。全员整个自然周每天各跑满 1 公里，周日结束后再得 1 次。'}</p>
      ${g.renames?act('dNameSave','确认改名','primary wide'):act('dLab','去试算全勤周','secondary wide')}</div>`)
  }
  function record(s,r){
    const g=D.active(s)
    if(!g||r.edited||r.mode===3||!r.meters)return
    D.advance(g,A.day())
    if(g.date===r.date)D.add(g,A.studentKey(s),r.meters,r.id)
  }
  Object.assign(actions,{
    dRules:rules,dCreate:()=>joinForm(true),dJoin:()=>joinForm(false),
    dMake:()=>{if(doChange((g,s)=>D.create(s,$('#dTitle').value,$('#dName').value,+$('#dCap').value),false))back('宿舍已创建，快邀请室友吧')},
    dEnter:()=>{if(doChange((g,s)=>D.join(s,$('#dCode').value),false))back('已加入宿舍')},
    dManage:manage,dCopy:async()=>{const code=get().code;try{await navigator.clipboard.writeText(code);toast('邀请码已复制')}catch{toast('请长按复制 '+code)}},
    dAdd:()=>{if(doChange(g=>{
      if(g.members.length>=g.limit)throw Error('宿舍已满')
      const n=g.members.length
      g.members.push(D.seat(A.uid(),'室友 '+(n+1),n%4,g.date))
    })){refresh();manage()}},
    dLeave:()=>modal('退出宿舍？',`<p>之后的运动不再贡献给本组。宿舍和宠物仍会保留，可凭邀请码重新加入。</p><div class="actions">${act('close','取消','secondary')+act('dExit','退出','end-run')}</div>`),
    dExit:()=>{if(doChange((g,s)=>D.leave(s),false)){sandbox=null;back('已退出宿舍')}},
    dLook:i=>{closetTab=i;closet()},dWear:i=>{if(doChange(g=>{g[['hat','neck','place','decor'][closetTab]]=i})){refresh();closet()}},
    dDone:()=>back(),dRename:rename,dNameSave:()=>{if(doChange(g=>D.rename(g,$('#dPet').value)))back('名字已更新')},
    dLab:()=>{if(!get())return toast('先加入或创建宿舍再试算');if(!lab()){sandbox=A.copy(get());sandboxIndex=schoolId;sandboxUser=A.studentKey(data());message=''}go(6)},
    dPlay:k=>{message=D.play(sandbox,k);refresh();window.scrollTo(0,0)},
    dLabExit:()=>{sandbox=null;message='';go(6)},
    dLog:()=>modal('成长日记',current().history.slice().reverse().map(row=>`<div class="line d-log"><small>${row.date}</small><b>${row.event||'平安度过'}</b><small class="push">${row.daily.filter(n=>n>=1000).length} 人达标</small></div>`).join('')||'<p>明天就能看到第一条成长记录。</p>')
  })
  return {get,tile,pageView,record,exitLab:()=>{sandbox=null}}
})()
