// 教师页与学生页共享同一浏览器的演示数据。无生产登录和权限接口
const Faculty=(()=>{
  const A=Academy,W=Workbook
  const sections=[
   ['总览','House','教学总览'],['students','UsersRound','学生名册'],['standards','SlidersHorizontal','校园跑标准'],['region','MapPinned','有效跑步区域'],['results','FileDown','成绩与导出'],['queue','Activity','上传队列'],
   ['school','School','学校入驻'],['campus','Map','校园地图管理'],['satellite','Radar','卫星地图标注'],['review','ListChecks','成绩复核']
  ]
  const sessionKey='shaonianpao.demo.facultySession'
  const startTab=()=>new URLSearchParams(location.search).get('map')==='1'?8:0
  let staff=null,side=schoolId,tab=0,mode='in',pendingId='',draftRows=null,form=null,region=null
  let filter={dept:'',group:'',flag:'',q:'',page:0},drag=false,plotting=false
  let sample=0,stressTimer=0,stress=null,lastRevision=0
  const data=()=>A.school(side)
  const people=()=>A.read('teachers',[])
  const btn=(k,l,cls='',extra='')=>`<button type="button" class="${cls}" data-t="${k}" ${extra}>${l}</button>`
  const opt=(val,label,now)=>`<option value="${esc(val)}" ${String(val)===String(now)?'selected':''}>${esc(label)}</option>`
  const note=(s,good=false)=>`<div class="f-note ${good?'f-good':''}">${icon(good?'CheckCircle2':'Info',16)}<span>${s}</span></div>`
  const options=i=>A.schoolOrder.map(j=>opt(j,A.schoolNames[j],i)).join('')
  const formError=msg=>{
    const el=$('#accountError')
    if(el)el.textContent=msg
    else toast(msg)
  }
  const logo=()=>'<div class="f-logo"><img src="assets/logo.svg" alt=""><b>少年跑</b></div>'
  function auth(){
    const sign=mode==='new',pending=mode==='pending'
    const u=pending?people().find(t=>t.id===pendingId):null
    $('#app').innerHTML=`<main class="f-login">
     <div class="f-welcome">
       <div>${logo()}<strong>教师工作台</strong></div>
       <div class="f-tagline"><small>${isLlu(side)?'吕梁学院 · 新校区试点演示':'校园体育管理'}</small><h1>让每一次出发，<br>都被认真记录。</h1>
       <p>管理班级名册，划定有效跑区，查看学期成绩。</p></div>
       ${pic(isLlu(side)?'llu-campus':'sports-mobile','f-cover','操场上一起运动的大学生')}
     </div>
     <div class="f-login-main">
       ${btn('student',icon('ArrowLeft',17)+'学生小程序','f-switch')}
       <div class="f-auth">
       <div class="line f-auth-mobile">${logo()}<b>教师端</b></div>
       ${pending&&u?`<div class="f-pending">${icon('ShieldCheck',48)}<h1>等待学校审核</h1>
         <p>教师账号 <b>${esc(u.id)}</b> 已注册。学校管理员确认身份后，才可查看名册和成绩。</p>
         <div class="f-review"><b>${esc(u.name)}老师</b><span>${A.schoolNames[u.school]}</span><span>申请状态　待确认</span></div>
         ${btn('approve','模拟校方审核通过','f-btn f-primary')}
         ${btn('loginMode','返回登录','f-btn')}</div>`:
         `<h1>${sign?'注册教师账号':'教师登录'}</h1>
         <p>${sign?'选择任教学校，模拟提交身份审核。':isLlu(side)?'吕梁学院新校区 · 独立试点演示':'使用学校已审核的教师账号登录。'}</p>
         <form id="authForm" autocomplete="off">
          ${sign?`<div class="f-grid2"><label>教师姓名<input name="name" required maxlength="18" placeholder="模拟姓名"></label><label>任教学校<select name="school">${options(side)}</select></label></div>`:''}
          <label>教师账号<input name="login" autocomplete="off" placeholder="字母、数字或下划线" required maxlength="32"></label>
          <label>演示密码<input type="password" name="pwd" autocomplete="new-password" placeholder="至少 8 位，不要使用真实密码" minlength="8" maxlength="80" required></label>
          <div id="accountError" role="alert"></div>
          <button class="f-btn f-primary" type="submit">${sign?'注册并提交审核':'登录工作台'}${icon('ArrowRight',18)}</button>
         </form>
         <div class="f-alt">${sign?'已有账号？':'还没有账号？'}${btn(sign?'loginMode':'register',sign?'返回登录':'注册教师账号','f-text')}</div>
         <button type="button" class="f-btn cm-apply" data-cm="apply">${icon('School',18)}学校入驻 <small>创建学校与首个校区</small>${icon('ChevronRight',15)}</button>
         ${sign?'':btn('guest',icon('CirclePlay',18)+(side>=4?'体验吕梁学院示例教师':'一键体验示例教师'),'f-btn f-ghost')}`}
         ${note('本地交互演示，账号和名册仅保存在当前浏览器。请勿填写真实密码或真实学生信息。')}
       </div>
     </div>
    </main>`
  }
  async function digest(pwd,salt){
    if(!globalThis.crypto?.subtle)throw Error('注册需使用 HTTPS 或本地安全环境，可先体验示例教师。')
    const encoder=new TextEncoder()
    const k=await crypto.subtle.importKey('raw',encoder.encode(pwd),'PBKDF2',false,['deriveBits'])
    const hash=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations:180000,hash:'SHA-256'},k,256)
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  }
  async function login(f){
    const fields=new FormData(f),id=String(fields.get('login')).trim().toLowerCase(),pwd=String(fields.get('pwd'))
    if(!/^[a-z0-9_]{4,32}$/.test(id))throw Error('账号需为 4 至 32 位字母、数字或下划线。')
    if(pwd.length<8||!pwd.trim())throw Error('请输入至少 8 位的演示密码。')
    const group=people(),user=group.find(t=>t.id===id)
    if(mode==='new'){
      if(user)throw Error('这个教师账号已经注册，请直接登录。')
      const name=String(fields.get('name')).trim(),school=Number(fields.get('school'))
      if(!name||/[<>]/.test(name)||!A.schoolNames[school])throw Error('请核对姓名和任教学校。')
      const salt=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
      const hash=await digest(pwd,salt)
      if(people().some(t=>t.id===id))throw Error('这个教师账号已存在。')
      if(!A.write('teachers',[...people(),{name,id,school,salt,hash,approved:false}]))throw Error('本机存储不可用，请改用示例教师。')
      pendingId=id;mode='pending';auth();return
    }
    if(!user||await digest(pwd,user.salt)!==user.hash)throw Error('账号或密码不正确。')
    if(!user.approved&&user.institution)return CampusAdmin.review(user)
    if(!user.approved){pendingId=id;mode='pending';auth();return}
    enter(user)
  }
  function enter(u){
    side=u.school;staff={id:u.id,name:u.name,school:u.school,guest:!!u.guest}
    try{sessionStorage.setItem(sessionKey,JSON.stringify(staff))}catch{}
    navigate(startTab())
  }
  function approve(){
    const items=people(),u=items.find(x=>x.id===pendingId)
    if(!u)return
    u.approved=true;A.write('teachers',items)
    mode='in';auth();$('#authForm [name="login"]').value=u.id
    toast('模拟审核通过，请使用刚注册的账号登录')
  }
  function signOut(){
    MapTeacher.reset();staff=null;mode='in';clearInterval(stressTimer);stress=null;dismiss()
    try{sessionStorage.removeItem(sessionKey)}catch{}
    auth()
  }
  function switchTo(route='home'){
    if(staff)try{
      localStorage.setItem(schoolKey,String(side))
      const x=CampusAdmin.selected(data())
      if(x.live||x.survey?.live)CampusStore.select(side,x.id)
    }catch{}
    window.location.hash=route
  }
  const title=()=>sections[tab][2]
  function navigate(i){
    CampusAdmin.reset()
    clearInterval(stressTimer);stress=null
    dismiss();tab=i;form=null;region=null;plotting=false;draftRows=null
    filter={dept:'',group:'',flag:'',q:'',page:0}
    render();window.scrollTo(0,0)
  }
  function render(){
    const s=data()
    const date=A.day().split('-')
    const links=[0,6,7,8,1,2,3,4,9,5].map(i=>btn('tab:'+i,icon(sections[i][1],19)+sections[i][2],tab===i?'on':'')).join('')
    $('#app').innerHTML=`<div class="f-shell">
     <aside class="f-side"><div class="f-sidehead">${logo()}<small>教师工作台</small></div>
      <div class="f-section">教学管理</div><div class="f-nav">${links}</div>
      <div class="f-foot">${btn('student',icon('ArrowLeftRight',17)+'学生小程序'+icon('ArrowUpRight',16,'push'),'f-preview')}
      <div class="f-user"><span>${esc(staff.name.slice(0,1))}</span><div><b>${esc(staff.name)}老师</b><small>${staff.guest?'示例账号':'已模拟审核'}</small></div>${btn('logout',icon('LogOut',18),'push','aria-label="退出登录" title="退出登录"')}</div></div>
     </aside>
     <div class="f-stage"><header class="f-top">
       <div class="f-school">${icon('School',20)}<b>${esc(s.name)}</b>${CampusAdmin.switcher(s)}</div>
       <span class="f-season">${StudentModel.term(A.day()).title.split('年')[1]}</span>
       <span class="push f-date">${date[0]} 年 ${Number(date[1])} 月 ${Number(date[2])} 日　星期${'一二三四五六日'[A.weekday(A.day())]}</span>
       <span class="f-chip orange">本机演示</span>
       ${btn('student',icon('ArrowLeftRight',16)+'学生端','f-tools')+btn('logout',icon('LogOut',17),'f-tools','aria-label="退出登录"')}</header>
      <div class="f-mobile-nav">${links}</div>
      <main class="f-main" id="fMain"></main>
     </div>
    </div>`
    if(innerWidth<=860)document.querySelector('.f-mobile-nav .on')?.scrollIntoView({block:'nearest',inline:'nearest'})
    pageBody()
  }
  function pageBody(){
    const s=data()
    const x=CampusAdmin.selected(s)
    if(tab===9){$('#fMain').innerHTML=Review.teacher(s,{heading,btn,chip});return}
    if(tab===8)return MapTeacher.render(s,x)
    const manager=tab===7||tab===3&&(x.id!=='main'||!x.live||x.live.edited&&!isLlu(side))
    $('#fMain').innerHTML=manager?CampusAdmin.editor(s,tab===3):tab===6?CampusAdmin.schools(s):([dashboard,roster,standards,regionPage,results,queue])[tab](s)
    if(manager)CampusAdmin.fit()
    if(tab===1||tab===4)drawTable()
  }
  const heading=(sub,tools='',name=title())=>`<div class="f-heading"><div><h1>${name}</h1><p>${sub}</p></div><div class="f-action">${tools}</div></div>`
  const chip=(text,cls='')=>`<span class="f-chip ${cls}">${esc(text)}</span>`
  const block=(label,n,symbol,sub,cls='')=>`<div class="f-stat ${cls}"><div><span>${label}</span>${icon(symbol,19)}</div><strong>${n}</strong><p>${sub}</p></div>`
  const all=s=>s.students.map(u=>({...u,...A.metrics(s,u.number)}))
  const pct=(n,total)=>total?Math.round(100*n/total):0
  function zoneMap(rule,draft=false){
    if(!draft&&rule.map?.custom)return CampusAdmin.preview(rule)
    if(isLlu(rule.school)){
      return `<div class="llu-track-preview">${CampusGuide.map(1,'llu-track-card','塑胶田径场跑道外沿内为唯一有效区域',CampusGuide.trackHighlight())}
        <div>${icon('LockKeyhole',17)}<strong>塑胶田径场</strong><span>全程场内 · 100%</span></div></div>`
    }
    const content=A.selected(rule).map(z=>`<polygon points="${z.pts.map(p=>p.join(',')).join(' ')}" fill="${z.color}" stroke="${z.color}" fill-opacity=".22" stroke-width="5" stroke-linejoin="round"/>`).join('')
    const labels=A.selected(rule).filter(z=>z.id!=='custom').map(z=>{
      const [x,y]=z.pts.reduce((xy,p)=>[xy[0]+p[0]/z.pts.length,xy[1]+p[1]/z.pts.length],[0,0])
      return `<g transform="translate(${x} ${y})"><rect x="-85" y="-23" width="170" height="50" rx="23" fill="${z.color}"/><text text-anchor="middle" y="12" fill="white" font-size="29" font-weight="700">${z.name}</text></g>`
    }).join('')
    return `<div class="f-map ${draft?'f-map-editor':''} ${draft&&plotting?'drawing':''}">${pic('map','','校区插画底图')}<svg viewBox="0 0 1100 668" preserveAspectRatio="none" aria-label="校园跑有效区域" ${draft?'id="zoneCanvas"':''}>${content}${labels}${draft?rule.custom.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="10" fill="#7847ca" stroke="white" stroke-width="4"/>`).join(''):''}</svg></div>`
  }
  function dashboard(s){
    const shown=CampusStore.ruleFor(s,CampusAdmin.selected(s).id)
    const rows=all(s),n=rows.length,count=rows.filter(x=>x.bound).length,ok=rows.filter(x=>x.complete).length
    const periods=Array.from({length:7},(_,j)=>A.shift(A.day(),j-6))
    const totals=periods.map((d,i)=>(side>=4?0:[21,25,19,30,25,29,17][i])+s.runs.filter(r=>r.date===d&&r.status==='done'&&r.pass).length)
    const base=Math.ceil((Math.max(...totals)+2)/8)*8
    const chart=`<div class="f-chart"><div class="f-yaxis">${[4,3,2,1,0].map(v=>'<span>'+base*v/4+'</span>').join('')}</div><div class="f-bars">
      ${totals.map((v,i)=>`<div><i style="height:${100*v/base}%"><b>${v}</b></i><small>${i===6?'今天':periods[i].slice(5).replace('-','/')}</small></div>`).join('')}
      </div></div>`
    const groups=Array.from(new Set(rows.map(u=>u.group))).slice(0,5)
    const pending=s.runs.filter(r=>r.status!=='done').length
    return heading(isLlu(side)?'试点仅限塑胶田径场。名册、标准和成绩为演示数据，未接入校方系统。':'查看本学期的数据与校园跑执行情况。',btn('import',icon('UserRoundPlus',16)+'导入名册','f-btn')+btn('tab:4',icon('FileDown',16)+'导出成绩','f-btn f-primary'),'教学总览')+
     `${Review.pending(s)?btn('tab:9',icon('ListChecks',18)+Review.pending(s)+' 条成绩复核待处理'+icon('ChevronRight',15),'rv-alert'):''}<div class="f-stats">
       ${block('在册学生',n,'UsersRound',count+' 人已绑定　·　'+(n-count)+' 人待绑定')}
       ${block('有效跑步次数',rows.reduce((n,x)=>n+x.times,0),'Footprints','本学期累计 · 次','aqua')}
       ${block('学期达标率',pct(ok,n)+'<em>%</em>','Trophy',ok+' 人达标　·　目标 '+s.rule.quota+' 次','honey')}
       ${block('待同步记录',pending,'RefreshCw',s.offline?'模拟离线，等待重试':pending?'后台排队处理中':'本机队列已清空','blue')}
     </div>
     <div class="f-overview">
      <section class="f-panel"><div class="f-line"><h2>有效跑步趋势</h2><small class="push">近 7 天　/　次</small></div>${chart}
       <p class="f-caption">${side>=4?'本机新增达标记录':'示例历史与本机新增达标记录'}</p></section>
      <section class="f-panel f-dash-rule"><div class="f-line"><h2>生效中的标准</h2>${btn('tab:2','调整'+icon('ChevronRight',14),'f-text push')}</div>
      ${zoneMap(shown)}<div class="f-line"><b>${s.rule.active?'每次至少 '+A.km(s.rule.min)+' 公里':'校园跑已暂停'}</b>${chip('V'+s.rule.version)}</div>
      <p>${A.stamp(s.rule.start)} – ${A.stamp(s.rule.end)}　·　${esc(A.selected(shown).map(z=>z.name).join('、')||'等待校区地图发布')}</p></section>
     </div>
     <section class="f-panel"><div class="f-line"><h2>班级达标情况</h2>${btn('tab:4','全部成绩'+icon('ChevronRight',14),'f-text push')}</div><div class="f-twrap"><table>
     <thead><tr><th>班级</th><th>在册人数</th><th>已绑定</th><th>学期达标</th><th>达标率</th><th></th></tr></thead>
     <tbody>${groups.map((g,i)=>{
       const list=rows.filter(r=>r.group===g),num=list.filter(r=>r.complete).length,rate=pct(num,list.length)
       return `<tr><td><b>${esc(g)}</b></td><td>${list.length}</td><td>${list.filter(r=>r.bound).length}</td><td>${num} 人</td><td><div class="f-progress"><i><span style="width:${rate}%"></span></i>${rate}%</div></td><td>${btn('group:'+i,'查看成绩','f-text')}</td></tr>`
     }).join('')}</tbody></table></div></section>`
  }
  function filters(s){
    const depts=[...new Set([...(isLlu(side)?Luliang.departments:[]),...s.students.map(r=>r.dept)])]
    const groups=[...new Set(s.students.filter(r=>!filter.dept||r.dept===filter.dept).map(r=>r.group))]
    const options=(key,ss,placeholder)=>`<select data-ff="${key}" aria-label="${placeholder}">${opt('',placeholder,filter[key])+ss.map(x=>opt(x,x,filter[key])).join('')}</select>`
    return `<div class="f-filters">
     <label class="f-search">${icon('Search',16)}<input id="searchStudent" value="${esc(filter.q)}" placeholder="姓名或学号" aria-label="按姓名或学号查找"></label>
     ${options('dept',depts,'全部系部')+options('group',groups,'全部班级')+options('flag',tab===1?['已绑定','待绑定']:['已达标','未达标'],'全部状态')}
     ${btn('clear','重置','f-text')}</div>`
  }
  const sampleRows=[['20269901','许小满','信息工程学院','人工智能 2601','751201'],['20269902','秦知晓','信息工程学院','人工智能 2601','751202'],['20269903','何辰','文学院','汉语言 2602','751203']]
  function roster(s){
    return heading('名册由本校教师导入，学生输入学号和专属绑定码后自动关联所属系部与班级。',
      btn('template',icon('FileDown',16)+'下载模板','f-btn')+btn('import',icon('Plus',17)+'导入学生','f-btn f-primary'))+
      `<section class="f-panel f-table-panel"><div class="f-line"><h2>全部学生 ${chip(s.students.length+' 人')}</h2>${btn('codes','导出绑定码'+icon('Download',16),'push f-text')}</div>
      ${filters(s)}<div id="rosterTable"></div></section>
      ${note('仅用于本机演示。请导入虚构名单。已绑定学生的信息只能在学生端切换演示身份后重新绑定。')}`
  }
  function results(s){
    const completed=all(s).filter(u=>u.complete).length
    return heading('仅统计已成功入账的有效校园跑。导出范围跟随下方筛选条件，包含全部分页。',
      btn('csv','导出 CSV','f-btn')+btn('xlsx',icon('Download',17)+'导出 Excel','f-btn f-primary'))+
      `<div class="f-results-summary">${icon('GraduationCap',23)}<b>学期目标 ${s.rule.quota} 次</b><span>${completed} 人已达标</span><span>${s.students.length-completed} 人未达标</span>${btn('tab:2','查看标准','f-text push')}</div>
       <section class="f-panel f-table-panel">${filters(s)}<div id="rosterTable"></div></section>
       ${note('个人日记、未达标运动距离和定位轨迹均不进入教师成绩表。')}`
  }
  function filtered(s){
    const query=filter.q.trim().toLowerCase()
    return all(s).filter(u=>(!filter.dept||u.dept===filter.dept)&&(!filter.group||u.group===filter.group)&&
      (!filter.flag||filter.flag===(tab===1?u.bound?'已绑定':'待绑定':u.complete?'已达标':'未达标'))&&
      (!query||(u.number+' '+u.name).toLowerCase().includes(query)))
  }
  function drawTable(){
    const s=data(),set=filtered(s),n=set.length,step=10
    const limit=Math.max(1,Math.ceil(n/step))
    filter.page=Math.max(0,Math.min(filter.page,limit-1))
    const start=filter.page*step
    const labels=['学号','姓名','系部','班级',...(tab===1?['学籍状态','绑定码','操作']:['有效次数','有效公里','学期状态','操作'])]
    const list=set.slice(start,start+step).map(u=>`<tr>
     <td>${esc(u.number)}</td><td><b>${esc(u.name)}</b></td><td>${esc(u.dept)}</td><td>${esc(u.group)}</td>
     ${tab===1?`<td>${chip(u.bound?'已绑定':'待绑定',u.bound?'':'orange')}</td><td>${u.bound?'—':esc(u.code)}</td><td>${btn('studentInfo:'+u.number,'详情','f-text')}</td>`:
     `<td>${u.times} / ${s.rule.quota}</td><td>${A.km(u.meters)}</td><td>${chip(u.complete?'已达标':'未达标',u.complete?'':'orange')}</td><td>${btn('studentInfo:'+u.number,'明细','f-text')}</td>`}
     </tr>`).join('')
    $('#rosterTable').innerHTML=`<div class="f-twrap"><table><thead><tr>${labels.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${list||'<tr><td class="f-empty" colspan="8">没有符合条件的学生</td></tr>'}</tbody></table></div>
      <div class="f-line f-pager"><span>共 ${n} 人</span>${btn('last',icon('ChevronLeft',16),'f-btn push','aria-label="上一页" '+(!filter.page?'disabled':''))}<b>${filter.page+1} / ${limit}</b>${btn('next',icon('ChevronRight',16),'f-btn','aria-label="下一页" '+(filter.page>=limit-1?'disabled':''))}</div>`
  }
  function exportRows(kind){
    const s=data(),list=filtered(s)
    if(!list.length)return toast('没有可导出的学生')
    if(kind==='codes'){
      W.download([['学校',...W.columns,'状态'],...list.map(u=>[s.name,u.number,u.name,u.dept,u.group,u.bound?'':u.code,u.bound?'已绑定':'待绑定'])],'学籍绑定码')
    }else{
      const names=['学校','学号','姓名','系部','班级','有效次数','学期目标次数','有效里程（公里）','学期达标率（%）','学期结论','待同步次数']
      const rows=[names,...list.map(u=>[s.name,u.number,u.name,u.dept,u.group,u.times,s.rule.quota,Number(A.km(u.meters)),u.percent,u.complete?'已达标':'未达标',u.pending])]
      if(isLlu(side))rows.forEach((row,i)=>row.push(i?'试点演示 · 非正式成绩':'数据性质'))
      W.download(rows,s.name+(isLlu(side)?'-演示':'')+'-校园跑成绩-'+A.day(),kind)
    }
    toast('已生成 '+list.length+' 人的演示表格')
  }
  function info(n){
    const s=data(),u=all(s).find(a=>a.number===n)
    if(!u)return
    const runs=s.runs.filter(r=>r.number===n&&r.pass)
    modal('学生信息',`<h2>${esc(u.name)}　${chip(u.bound?'已绑定':'待绑定',u.bound?'':'orange')}</h2>
     <div class="y-detail">${[['学号',u.number],['系部',u.dept],['班级',u.group],...(!u.bound?[['六位绑定码',u.code]]:[]),['达标进度',u.times+' / '+s.rule.quota+' 次'],['有效里程',A.km(u.meters)+' km']].map(([k,v])=>'<p>'+k+'<b>'+esc(v)+'</b></p>').join('')}</div>
     <h3>本机新增达标记录</h3><div class="f-detail-lines">${runs.map(r=>`<p>${r.date} · ${r.rule.map?esc(r.rule.map.name)+' 地图 V'+r.rule.map.version+' · ':''}标准 V${r.rule.version} · ${A.km(r.meters)} km · ${r.status==='done'?'已入账':'待同步'}</p>`).join('')||'<p>暂无新增记录。</p>'}</div>
     <p class="fine">历史示例 ${u.base} 次，${A.km(u.baseM)} km。只展示达标汇总，不展示个人轨迹。</p>
     ${!u.bound?btn('toBind','去学生端体验绑定','f-btn f-primary f-wide'):''}`,'f-modal')
  }
  function upload(){
    draftRows=null
    modal('导入学生名册',`<section class="f-import">
     ${note('只使用虚构数据。按学号匹配本校学生，发现错误时整批不写入。')}
     <div class="f-line"><b>${data().name}</b>${btn('template',icon('Download',16)+'Excel 模板','f-text push')}</div>
     <label class="f-drop" for="studentFile">${icon('FileText',26)}<b>选择 Excel 或 CSV 文件</b><small>首张工作表，最多 1,500 行，3 MB 以内</small><input id="studentFile" type="file" accept=".xlsx,.csv,.tsv,.txt"></label>
     <div class="f-line"><b>或粘贴表格</b>${btn('sampleRows','填入示例名单','f-text push')}</div>
     <textarea id="studentText" rows="4" placeholder="学号，姓名，系部，班级，绑定码（可空）&#10;请使用英文逗号或 Excel 表格分列。"></textarea>
     <div id="importStatus" aria-live="polite"><p class="fine">绑定码留空时自动生成。学号请设为文本，保留前导零。</p></div>
     <div class="f-action">${btn('close','取消','f-btn')+btn('verifyRows','校验名单','f-btn')+btn('confirmRows','确认导入','f-btn f-primary','id="importCommit" disabled')}</div>
     </section>`,'f-modal f-big-modal')
    $('#studentText').oninput=resetImport
    $('#studentFile').onchange=async e=>{
      const file=e.target.files[0]
      if(!file)return
      const box=$('#studentText')
      resetImport();box.value=''
      try{
        const rows=await W.load(file)
        if(box!==$('#studentText')||!sheet.open)return
        box.value=W.csv([W.columns,...rows]).slice(1)
        verify(rows)
      }catch(err){if(box===$('#studentText'))importError(err)}
    }
  }
  function resetImport(){
    draftRows=null
    $('#importStatus').textContent='修改后请重新校验名单。';$('#importCommit').disabled=true
  }
  function importError(err){resetImport();$('#importStatus').innerHTML='<p class="f-error">'+esc(err.message)+'</p>'}
  function verify(rows){
    resetImport()
    try{
      const {records,errors}=A.roster(data(),rows||W.normalize(W.parse($('#studentText').value)))
      if(errors.length)throw Error(errors.slice(0,4).join(' ')+(errors.length>4?' 另有 '+(errors.length-4)+' 处错误。':''))
      draftRows=records
      $('#importCommit').disabled=false
      $('#importStatus').innerHTML=note('校验通过，共 '+records.length+' 人。首位学生为 '+esc(records[0].name)+'，绑定码 '+records[0].code+'。',true)
    }catch(e){importError(e)}
  }
  function commit(){
    if(!draftRows?.length)return
    const n=draftRows.length,first=draftRows[0]
    try{
      const incoming=draftRows.map(u=>W.columns.map((_,i)=>[u.number,u.name,u.dept,u.group,u.code][i]))
      A.change(side,s=>{
        const {records,errors}=A.roster(s,incoming)
        if(errors.length)throw Error(errors[0])
        s.students.unshift(...records)
      })
      if(A.failed())throw Error('浏览器存储容量不足，请减少名单行数后重试。')
      navigate(1)
      modal('名册已导入',`${note('已新增 '+n+' 名演示学生。',true)}<p class="f-dialog-note">试着在学生端输入这名同学的学号与绑定码，绑定对应的系部和班级。</p><div class="y-detail"><p>姓名<b>${esc(first.name)}</b></p><p>学号<b>${esc(first.number)}</b></p><p>绑定码<b>${first.code}</b></p><p>班级<b>${esc(first.group)}</b></p></div>
       <div class="f-action">${btn('close','查看名册','f-btn')+btn('toBind','去学生端绑定','f-btn f-primary')}</div>`,'f-modal')
    }catch(e){importError(e)}
  }
  function standards(s){
    const shown=CampusStore.ruleFor(s,CampusAdmin.selected(s).id)
    if(!form)form=A.copy(s.rule)
    const r=form
    const field=(label,name,value,more='',type='number')=>`<label>${label}<input type="${type}" required name="${name}" value="${value}" ${more}></label>`
    const paceOptions=n=>Array.from({length:57},(_,j)=>opt(120+j*30,A.mmss(120+j*30),n)).join('')
    return heading('全校区共用标准，各校区独立划定跑区。仅对新开始的运动生效。',chip('当前版本 V'+s.rule.version))+
    `<form id="ruleForm" class="f-config"><section class="f-panel f-form">
      <div class="f-line"><h2>单次有效条件</h2><label class="f-check push"><input type="checkbox" name="active" ${r.active?'checked':''}>启用校园跑</label></div>
      <div class="f-grid2">
      ${field('最低距离（米）','min',r.min,'min="100" max="20000" step="1"')+field('每日最多计入（次）','perDay',r.perDay,'min="1" max="9"')}
      <label>最快允许配速 / 公里<select name="fast">${paceOptions(r.fast)}</select></label>
      <label>最慢允许配速 / 公里<select name="slow">${paceOptions(r.slow)}</select></label>
      ${field('有效时段开始','start',A.stamp(r.start),'','time')+field('有效时段结束','end',A.stamp(r.end),'','time')}
      ${field('区域内里程占比（%）','coverage',r.coverage,isLlu(side)?'readonly title="仅塑胶田径场内有效"':'min="1" max="100"')+field('学期目标（次）','quota',r.quota,'min="1" max="200"')}
      </div>
      ${isLlu(side)?`<div class="llu-outline"><div class="f-line"><b>往年课程参考</b>${btn('historyQuota','填入 30 次','f-text push')}</div>
        <p>2025 年汇编的<a href="${Luliang.sources.at(-1)[2]}" target="_blank" rel="noopener noreferrer">《大学体育》教学大纲</a>中，部分课程以乐跑 30 次为合格。这里只引用次数，距离、配速和时段为演示值。请以当学期通知为准。</p></div>`:''}
      <div class="f-rule-tip">${icon('Flag',19)}<p>以未经界面取整的总距离和平均配速判定。整次运动需在时间窗内，暂停计入时段检查，不计入配速。</p></div>
      <p class="f-error" id="ruleMessage"></p>
      <div class="f-action">${btn('resetRules','撤销更改','f-btn')}<button type="submit" class="f-btn f-primary">保存标准</button></div></section>
      <div class="f-stack"><section class="f-panel"><div class="f-line"><h2>当前有效跑区</h2>${btn('tab:3',(isLlu(side)?'查看范围':'去编辑')+icon('ChevronRight',14),'f-text push')}</div>
      ${zoneMap(shown)}<p>${esc(A.selected(shown).map(z=>z.name).join('、')||'等待校区地图发布')}</p></section>
      <section class="f-panel"><h2>学生看到的判定</h2>
      <div class="f-badges">${Race.tag(false)}${Race.tag(true)}</div><p>任一条件不满足都只记个人运动。已达标后若配速、时间或区域占比发生变化，标记会重新计算。</p></section></div></form>`
  }
  function saveRule(r,regionOnly=false){
    A.validate(r)
    const v=A.change(side,s=>{
      if(s.rule.version!==r.version)throw Error('其他页面已修改标准，请重新加载后再保存。')
      s.rule={...A.copy(r),version:s.rule.version+1}
      return s.rule.version
    })
    form=null;region=null;plotting=false
    pageBody()
    toast((regionOnly?'有效区域':'标准')+'已更新为 V'+v+'，下次开跑生效')
  }
  function submitRule(f){
    const fields=new FormData(f)
    const r={...form,active:fields.get('active')==='on'}
    for(const k of ['min','fast','slow','quota','coverage','perDay'])r[k]=Number(fields.get(k))
    for(const k of ['start','end'])r[k]=A.minutes(fields.get(k))
    try{saveRule(r)}catch(e){$('#ruleMessage').textContent=e.message}
  }
  function regionPage(s){
    if(isLlu(side))return heading('吕梁学院新校区只启用塑胶田径场，绿色边界沿跑道外缘绘制。',btn('tab:7',icon('Map',16)+'校园地图管理','f-btn')+btn('tab:8',icon('Radar',16)+'卫星地图标注','f-btn f-primary'))+
      `<div class="f-config llu-region"><section class="f-panel">
        <div class="f-line"><h2>新校区示意图</h2><small class="push">上北下南 · 非导航</small></div>
        ${CampusGuide.campusMap(true)}</section>
        <div class="f-stack"><section class="f-panel">
          <div class="f-line"><h2>唯一有效区域</h2>${chip('已锁定')}</div>
          ${zoneMap(s.rule)}
          <p>整次运动须在塑胶田径场范围内。中途离场再返回、东区步道或在校内其他区域运动，都只记录个人运动量。</p>
          ${btn('tab:2','查看距离和配速标准','f-btn f-primary f-wide')}</section>
          <section class="f-panel"><h2>GPS 跑区 · ${GeoFence.isFence(CampusStore.ruleFor(s,'main').geo)?'本机已启用':'待标注'}</h2><p>本图仅用于模拟试跑。卫星地图上的跑区单独启用，未经实地核验，仅可用于本机测试。</p>
          ${btn('trial','切到学生端试跑'+icon('ArrowRight',15),'f-btn f-wide')}</section>
        </div></div>`
    if(!region)region=A.copy(s.rule)
    const r=region
    return heading('选择预设区域或点按地图绘制多边形。发布新版校区地图后，在地图管理中编辑跑区。',btn('tab:7',icon('Map',16)+'校园地图管理','f-btn')+btn('tab:8',icon('Radar',16)+'卫星地图标注','f-btn f-primary'))+
     `<div class="f-config f-region">
      <div class="f-stack"><section class="f-panel">
       <div class="f-line"><h2>校园示意图</h2><small class="push">模拟坐标 · 不用于导航</small></div>
       ${zoneMap(r,true)}
       <div class="f-action f-draw-controls">
        ${btn('draw',icon('PencilLine',16)+(plotting?'结束绘制':'自定义绘制'),'f-btn '+(plotting?'f-primary':''))+btn('undoPoint',icon('Undo2',15)+'撤销点','f-btn',r.custom.length?'':'disabled')+btn('clearPoints','清空自定义','f-btn',r.custom.length?'':'disabled')}</div>
       <p>${plotting?'正在绘制，已添加 '+r.custom.length+' 个点。至少点 3 个不共线的点，边界自动闭合。':'点击右侧选项预览绿色或蓝色区域。自定义范围用紫色标记。'}</p>
      </section>
       <section class="f-panel f-geo"><h2>户外 GPS 测试围栏</h2><p>示意图仅用于模拟跑。实地测试可独立配置一个 WGS-84 圆形范围。请使用公共场地测试坐标。</p>
        <label class="f-check"><input type="checkbox" id="geoOn" ${r.geo?'checked':''}>对手机实际定位启用此围栏</label>
        <div class="f-grid3">
        ${[['lat','中心纬度',r.geo?.lat],['lon','中心经度',r.geo?.lon],['radius','半径（米）',r.geo?.radius]].map(([key,name,v])=>`<label>${name}<input id="geo-${key}" type="number" step="any" placeholder="未填写" value="${v??''}"></label>`).join('')}
        </div></section>
      </div>
      <section class="f-panel f-zone-list"><h2>选择有效跑区</h2>
       ${A.zones.map(z=>`<label><span style="background:${z.color}"></span>${z.name}<input type="checkbox" value="${z.id}" data-zone="${z.id}" ${r.zones.includes(z.id)?'checked':''}></label>`).join('')}
       <p>已启用 ${A.selected(r).length} 个区域。至少 ${r.coverage}% 的运动距离必须在有效区域内。</p>
       ${note('整校范围会覆盖全部示意路线。点选「校园全域」时会取消其他预设。')}
       ${btn('regionSave','保存有效区域','f-btn f-primary f-wide')+btn('resetRules','撤销更改','f-btn f-wide')}
      </section></div>`
  }
  let geoEdit=null
  function preserveGeo(){
    if(!$('#geoOn'))return
    geoEdit={enabled:$('#geoOn').checked}
    for(const k of ['lat','lon','radius'])geoEdit[k]=$('#geo-'+k).value
  }
  function redraw(){
    preserveGeo();const y=scrollY;pageBody()
    if(geoEdit){
      $('#geoOn').checked=geoEdit.enabled
      for(const k of ['lat','lon','radius'])$('#geo-'+k).value=geoEdit[k]
    }
    window.scrollTo(0,y)
  }
  function regionSave(){
    preserveGeo()
    if(geoEdit?.enabled){
      if(['lat','lon','radius'].some(k=>!geoEdit[k].trim()||!Number.isFinite(+geoEdit[k])))return toast('请完整填写围栏中心坐标和半径。')
      const geo={lat:+geoEdit.lat,lon:+geoEdit.lon,radius:+geoEdit.radius}
      if(Math.abs(geo.lat)>90||Math.abs(geo.lon)>180||geo.radius<30||geo.radius>10000)return toast('请检查纬度、经度及 30 至 10000 米的半径。')
      region.geo=geo
    }else region.geo=null
    try{saveRule(region,true)}catch(e){toast(e.message)}
  }
  function queue(s){
    const pending=s.runs.filter(x=>x.status!=='done').length
    return heading('体验先保存再同步的流程。以下为浏览器模拟，不代表生产服务器吞吐量。',btn('offline',s.offline?'恢复模拟网络':'模拟断网','f-btn')+btn('retry','重试待同步','f-btn f-primary'))+
     `<div class="f-config f-pressure"><section class="f-panel"><div class="f-line"><h2>集中上传模拟</h2>${chip('独立测试数据','orange')}</div>
     <p>1,000 位同学同时结束运动，另有 50 次重复提交。按运动编号接收，分批判定，模拟一部分任务首次失败后重试。</p>
     <div id="stressBoard"></div>${btn('burst',icon('Play',16)+'模拟 1,000 人同时上传','f-btn f-primary f-wide','id="burstButton"')}
     </section><section class="f-panel f-queue-info"><h2>本机同步队列</h2>
       <div class="f-big-num">${pending}<span> 条待处理</span></div>
       <p>${s.offline?'已模拟断网。待同步的成绩保存在本地，恢复后继续处理。':'正常同步中。即使关闭页面，下一次打开时也会继续处理。'}</p>
       ${note('本机试跑和压力模拟互相独立，模拟上传不会改变学生成绩。')}
     </section></div>
     <section class="f-panel"><h2>高峰上传处理方案</h2><div class="f-steps">${[
      ['01','本机立即保存','结束时持久化运动编号、规则版本和分段摘要。先返回结果页，弱网不阻塞下一次操作。'],
      ['02','分段传输与接收','轨迹按序号分片，错峰上传。收齐后用唯一编号持久化入队，返回可查询回执。'],
      ['03','异步判定与去重','后台按学生分区并限制并发，复算配速与区域占比。成绩表对同一场运动只记一笔。'],
      ['04','失败补偿与核对','退避加随机延时重试。重试耗尽转人工复核，按编号核对原始记录和入账结果。']
     ].map(([n,t,p])=>`<div><strong>${n}</strong><h3>${t}</h3><p>${p}</p></div>`).join('')}</div></section>`
  }
  function updatePressure(){
    if(!$('#stressBoard'))return
    const current=stress?.saved.size||0
    $('#stressBoard').innerHTML=`<div class="f-pressure-meter"><div><b>${current}</b><small> / 1,000 已入账</small></div>${chip(stress?current===1000?'处理完成':'分批处理中':'尚未开始',stress?'':'gray')}</div>
       <div class="f-meter"><span style="width:${current/10}%"></span></div>
       <div class="f-triple"><div><b>${stress?.todo.length||0}</b><small>排队中</small></div><div><b>${stress?.dup||0}</b><small>重复已去除</small></div><div><b>${stress?.retries.size||0}</b><small>触发重试</small></div></div>`
    $('#burstButton').disabled=!!stress&&current<1000
  }
  function burst(){
    if(stressTimer)clearInterval(stressTimer)
    const ids=Array.from({length:1000},(_,n)=>'demo'+n)
    const incoming=ids.concat(ids.slice(0,50)),unique=new Set(incoming)
    stress={saved:new Set(),todo:[...unique],dup:incoming.length-unique.size,retries:new Set()}
    updatePressure()
    stressTimer=setInterval(()=>{
      const batch=stress.todo.splice(0,25)
      for(const id of batch){
        if(Number(id.slice(4))%25===0&&!stress.retries.has(id)){
          stress.retries.add(id);stress.todo.push(id)
        }else stress.saved.add(id)
      }
      updatePressure()
      if(!stress.todo.length)clearInterval(stressTimer)
    },110)
  }
  const actions={
    register:()=>{mode='new';auth()},loginMode:()=>{mode='in';auth()},approve,
    guest:()=>enter({name:'陈',school:side>=4?Luliang.id:side,guest:true,id:'guest'}),
    historyQuota:()=>{if(isLlu(side)&&$('#ruleForm')){$('#ruleForm [name="quota"]').value=30;toast('已填入参考次数，保存后生效')}},
    trial:()=>switchTo('raceSetup'),
    rvReply:id=>{if(tab===9)Review.reply(data(),id,btn)},
    rvAnswer:id=>{if(tab===9){Review.respond(side,staff,id);pageBody()}},
    logout:signOut,student:()=>switchTo('home'),toBind:()=>switchTo('bind'),
    tab:k=>navigate(+k),group:k=>{const g=Array.from(new Set(data().students.map(u=>u.group)))[Number(k)];navigate(4);filter.group=g;pageBody()},
    import:upload,close:dismiss,template:()=>W.download([W.columns,...(isLlu(side)?Luliang.sampleRows:sampleRows)],(isLlu(side)?'吕梁学院-演示-':'')+'学生名册模板'),
    sampleRows:()=>{
      const s=data(),rows=isLlu(side)?Luliang.sampleRows:sampleRows
      let offset=0
      while(s.students.some(x=>rows.some(r=>+x.number===+r[0]+offset||+x.code===+r[4]+offset)))offset+=10
      $('#studentText').value=W.csv([W.columns,...rows.map(([num,name,dept,group,code])=>[+num+offset,name,dept,group,+code+offset])]).slice(1)
      verify()
    },
    verifyRows:()=>verify(),confirmRows:commit,
    codes:()=>exportRows('codes'),csv:()=>exportRows('csv'),xlsx:()=>exportRows('xlsx'),
    clear:()=>{filter={dept:'',group:'',flag:'',q:'',page:0};pageBody()},
    last:()=>{filter.page--;drawTable()},next:()=>{filter.page++;drawTable()},studentInfo:info,
    resetRules:()=>{form=null;region=null;plotting=false;geoEdit=null;pageBody()},
    draw:()=>{plotting=!plotting;redraw()},
    clearPoints:()=>{region.custom=[];plotting=false;redraw()},
    undoPoint:()=>{region.custom.pop();redraw()},
    regionSave,
    offline:()=>{A.change(side,s=>{s.offline=!s.offline});if(!data().offline)A.sync(side,true);pageBody();updatePressure()},
    retry:()=>{A.sync(side,true);pageBody();updatePressure();toast(data().offline?'模拟网络仍处于离线状态':'待同步队列已检查')},burst
  }
  function toggleZone(el){
    const value=el.dataset.zone
    if(el.checked){
      if(value==='whole')region.zones=['whole']
      else region.zones=[...region.zones.filter(n=>n!=='whole'),value]
    }else region.zones=region.zones.filter(n=>n!==value)
    redraw()
  }
  function boot(){
    CampusAdmin.init({staff:()=>staff,side:()=>side,tab:()=>tab,people,digest,enter,navigate,render,pageBody,switchTo,heading,note,chip,btn})
    document.documentElement.classList.add('faculty')
    document.title='少年跑 · 教师工作台'
    try{
      const user=JSON.parse(sessionStorage.getItem(sessionKey))
      if(user?.guest===true)staff={guest:true,name:'陈',school:schoolId>=4?Luliang.id:schoolId,id:'guest'}
      else if(user)staff=people().find(t=>t.id===user.id&&t.approved)
    }catch{}
    if(staff){side=staff.school;A.sync(side);navigate(startTab())}
    else auth()
    document.addEventListener('click',e=>{
      const canvas=e.target.closest('#zoneCanvas')
      if(canvas&&plotting){
        if(region.custom.length>=32)return toast('最多添加 32 个点')
        const b=canvas.getBoundingClientRect()
        const pt=[Math.round((e.clientX-b.x)*1100/b.width),Math.round((e.clientY-b.y)*668/b.height)]
        if(region.custom.some(p=>Math.hypot(p[0]-pt[0],p[1]-pt[1])<5))return
        region.custom.push(pt);redraw();return
      }
      const el=e.target.closest('button[data-t]')
      if(!el||el.disabled)return
      const [k,v]=el.dataset.t.split(':')
      if(!staff&&!['register','loginMode','approve','guest','student'].includes(k))return
      if(!Object.hasOwn(actions,k))return
      try{actions[k](v)}catch(err){toast(err.message)}
      if(tab===5)updatePressure()
    })
    document.addEventListener('submit',async e=>{
      e.preventDefault()
      const f=e.target,submitButton=f.querySelector('[type="submit"]')
      if(!['authForm','ruleForm'].includes(f.id))return
      if(!submitButton||submitButton.disabled)return
      submitButton.disabled=true
      try{
        if(f.id==='authForm')await login(f)
        else if(f.id==='ruleForm'&&staff)submitRule(f)
      }catch(err){formError(err.message)}
      finally{submitButton.disabled=false}
    })
    document.addEventListener('change',e=>{
      const el=e.target
      if(el.dataset.ff){filter[el.dataset.ff]=el.value;if(el.dataset.ff==='dept')filter.group='';filter.page=0;pageBody()}
      if(el.dataset.zone)toggleZone(el)
    })
    document.addEventListener('input',e=>{
      if(e.target.id==='searchStudent'){filter.q=e.target.value;filter.page=0;drawTable()}
    })
    const reloadData=()=>{
      if(!staff||sheet.open||tab===2||tab===3||tab>=6&&tab!==9)return
      if([1,4].includes(tab))drawTable()
      else{pageBody();if(tab===5)updatePressure()}
    }
    addEventListener('storage',e=>{if(e.key==='shaonianpao.v1.school'+side)reloadData()})
    setInterval(()=>{if(staff&&A.sync(side))reloadData()},1200)
  }
  return {boot}
})()
