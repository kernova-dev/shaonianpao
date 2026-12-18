const Student=(()=>{
  const A=Academy
  const data=()=>A.school(schoolId)
  function today(){
    const d=A.day(),n=Number(d.slice(5,7)),j=Number(d.slice(-2))
    if(isLlu())return `<span class="weather">${icon('MapPin',15)} 离石 · 新校区</span><i></i>${n}月${j}日　星期${'一二三四五六日'[A.weekday(d)]}`
    return `<span class="weather">${icon('School',15)} 校园运动日历</span><i></i>${n}月${j}日　星期${'一二三四五六日'[A.weekday(d)]}`
  }
  function campusTile(){
    const s=data(),me=A.bound(s),v=A.metrics(s,me?.number),count=me?A.forDay(s,me.number,A.day()).length:0
    const active=CampusStudent.current(),gps=GeoFence.isFence(CampusStore.studentSchool(schoolId).rule.geo)
    const bindFirst=active&&(gps||active.live.areas.length)&&!me
    return act(bindFirst?'bind':gps?'geoInspect':'raceSetup',`<div><small>${icon('Flag',14)} 校园跑${isLlu()?' · 仅田径场':''}</small>
     <b>${!active?'地图待发布':!gps&&!active.live.areas.length?'跑区待发布':!me?'绑定学校':!s.rule.active?'自由运动日':count>=s.rule.perDay?'今日已达标':'目标 '+A.km(s.rule.min)+' <small>km</small>'}</b>
    <em>${me?'本学期 '+v.times+' / '+s.rule.quota+' 次':'按教师名册绑定学籍'}</em>
    <span>${bindFirst?'去绑定':gps?'GPS 跑区':'体验试跑'} ${icon('ArrowRight',14)}</span></div>
    <svg class="y-lanes" viewBox="0 0 115 128" fill="none"><g transform="rotate(32 65 70)">${[0,1,2,3,4,5].map(i=>`<rect x="${15+i*7}" y="${6+i*7}" width="${94-i*14}" height="${180-i*14}" rx="${47-i*7}" stroke="currentColor" stroke-width="2"/>`).join('')}</g></svg>`,'y-tile y-campus')
  }
  function extras(){
    return `<div class="y-extras">${[['hub:1','buddies','有人去，我就去'],['nav:1','leaf','探索校园'],['mood','sun','情绪跑']].map(([k,f,l])=>act(k,pic(f)+'<b>'+l+'</b>')).join('')}</div>`
  }
  function identity(){
    const s=data(),me=A.bound(s)
    return `<div class="identity y-identity">${avatar(0,54)}<div><h2>${esc(me?.name||'游校园的同学')}</h2>
    <p>${esc(s.name)} · ${me?esc(me.group):'学籍未绑定'}</p></div></div>`
  }
  const item=(k,ic,label,cap='')=>act(k,icon(ic,19)+label+'<span class="push">'+esc(String(cap))+'</span>'+icon('ChevronRight',16))
  function mine(){
    const s=data(),me=A.bound(s),v=A.metrics(s,me?.number)
    return `<section class="y-me"><div class="line">${identity()}${act('profile',icon('Settings',22),'push y-settings','aria-label="设置"')}</div>
       <div class="y-pass"><div class="line"><h2>${icon('GraduationCap')}我的校园跑${isLlu()?' · 示例':''}</h2>${act('bind',(me?'学籍详情':'绑定学籍')+icon('ChevronRight',14),'link push')}</div>
       <div class="y-sums"><div><b>${v.times}<em> / ${s.rule.quota}</em></b><small>学期次数</small></div><div><b>${A.km(v.meters)}</b><small>有效公里</small></div><div><b>${v.pending}</b><small>待同步</small></div></div>
       ${act('raceLog','查看校园跑明细'+icon('ArrowRight',15),'secondary')}</div>
       ${Running.summary()}
       <div class="y-list">${(isLlu()?item('lluGuide','MapPinned','吕院校园指南','新校区'):'')+item('nav:4','BookHeart','青春档案')+(CampusStudent.managed()?item('cmMap','Map','校园运动地图',CampusStudent.current()?.live.name||'待发布'):item('nav:1','Map','校园探索',db.lit.length+' 个地标'))+item('nav:6','Cat','宿舍与宠物')+item('hub:2','Handshake','常用搭子')+item('agSafety','ShieldCheck','匿名与屏蔽',db.blocked.length?db.blocked.length+' 人':'')+item('bell','Bell','消息提醒',Review.hint(s))}</div>
       <div class="y-list">${item('faculty','NotebookTabs','教师工作台','切换端')+item('help','CircleHelp','演示指南')+item('campus','School','切换模拟学校',s.name)}</div>
       <p class="fine">少年跑 · 小程序交互演示。${isLlu()?'独立试点演示，学籍、成绩和约局均为模拟':'学校、匹配与校园试跑均为模拟'}，个人记录仅保存在本浏览器。</p></section>`
  }
  let confirm=null
  function binding(){
    const s=data(),me=A.bound(s)
    if(me){
      modal('学籍信息',`${identity()}<div class="y-detail">${[['学校',s.name],['系部',me.dept],['班级',me.group],['学号',me.number]].map(([a,b])=>`<p>${a}<b>${esc(b)}</b></p>`).join('')}</div>
       <p class="fine">${icon('ShieldCheck',16)}同校搭子只能看到本次代号。教师端不会展示私人日记和位置轨迹。</p>
       ${act('raceSetup','查看校园跑标准','primary wide')+act('unpair','切换演示学籍','link wide')}`)
      return
    }
    const sample=s.students.find(x=>!x.bound)
    modal('绑定学校和班级',`<div class="y-form">
      <p>请使用教师名册中的学号和六位绑定码。系部、班级由名册确认。</p>
      <label>学校<select id="idSchool">${A.schoolOrder.map(i=>`<option value="${i}" ${i===schoolId?'selected':''}>${A.schoolNames[i]}</option>`).join('')}</select></label>
      <label>学号<input id="idNum" maxlength="24" placeholder="教师导入的学号"></label>
      <label>绑定码<input id="idCode" type="text" inputmode="numeric" maxlength="6" placeholder="六位数字"></label>
      ${sample?act('fillSample','填入演示学生 '+esc(sample.number),'link y-fill'):''}
      ${act('idCheck','核对学籍信息','primary wide')}
      ${act('faculty','去教师端导入名册'+icon('ArrowRight',15),'link wide')}</div>`)
    $('#idSchool').onchange=e=>{changeSchool(Number(e.target.value));binding()}
  }
  function check(){
    const n=$('#idNum').value.trim(),code=$('#idCode').value.trim()
    if(!n||!/^\d{6}$/.test(code))return toast('请填写学号和六位绑定码')
    const s=data(),u=A.lookup(s,n,code)
    if(!u||u.bound)return toast('未找到未绑定的学籍，请核对学号和绑定码')
    confirm={number:n,code,school:schoolId}
    modal('确认本人的学籍',`<div class="y-detail">${[['姓名',u.name],['学号',u.number],['学校',s.name],['系部',u.dept],['班级',u.group]].map(([a,b])=>`<p>${a}<b>${esc(b)}</b></p>`).join('')}</div>
     <p class="fine">院系或班级有误时，请让老师核对名册。</p><div class="actions">${act('bind','返回','secondary')+act('idConfirm','确认绑定','primary')}</div>`)
  }
  function apply(){
    if(Running.draft())return toast('请先结束并保存当前运动，再绑定学籍')
    if(!confirm||confirm.school!==schoolId)return binding()
    try{
      A.change(schoolId,s=>A.bind(s,confirm.number,confirm.code))
      confirm=null;db=loadSession();resetPage();go(7);toast('学籍绑定成功')
    }catch(e){toast(e.message)}
  }
  function jump(code){
    if(!$('#app')||!code)return
    if($('#runMain')||$('#simStage')){
      if(!sheet.open)toast('请先保存、暂停并收起或结束本次运动')
      return
    }
    const allowed={gps:()=>{go(5);MapStudent.inspect()},'nav:5':()=>go(5),guide:()=>isLlu()&&!CampusStudent.managed()?CampusGuide.open():CampusStudent.map(),explore:()=>go(1),routes:()=>CampusRoutes.catalogue(),bind:binding,raceSetup:()=>Race.setup(),dorm:()=>go(6),home:()=>go(0),social:()=>showHub(0),'nav:0':()=>go(0),'nav:2':()=>showHub(0),'nav:6':()=>go(6)}
    if(Object.hasOwn(allowed,code))allowed[code]()
  }
  function start(){
    A.sync(schoolId)
    refresh()
    if(window.self===window.top)jump(location.hash.slice(1))
    let lastDay=A.day()
    const sync=()=>{
      const changed=A.sync(schoolId)
      if(!sheet.open&&$('.mast')&&(changed||lastDay!==A.day()||Agenda.due())){
        lastDay=A.day()
        refresh()
      }
      if(changed)Race.updateReceipt()
    }
    setInterval(sync,1400)
    addEventListener('storage',e=>{
      if(e.key==='shaonianpao.v1.school'+schoolId||e.key==='shaonianpao.v1.site.'+schoolId){
        if($('#simStage')||$('#runMain'))return
        if(activeSocial!==socialKey())return location.reload()
        if(!sheet.open&&$('.mast'))refresh()
        if(sheet.classList.contains('race-setup')&&sheet.open)Race.setup()
        if(sheet.classList.contains('cs-map')&&sheet.open)CampusStudent.map()
        if(sheet.classList.contains('gs-sheet')&&sheet.open)MapStudent.inspect()
        Race.updateReceipt()
      }
    })
    if(A.failed())toast('浏览器存储受限，本次演示无法跨端保存')
  }
  Object.assign(actions,{
    bind:binding,idCheck:check,idConfirm:apply,
    fillSample:()=>{
      const people=data().students,u=people.find(x=>!x.bound)
      if(!u)return toast('本校暂无未绑定的学生')
      $('#idNum').value=u.number;$('#idCode').value=u.code
    },
    unpair:()=>{
      if(Running.draft())return toast('请先完成本次跑步，再切换学籍')
      modal('切换演示学籍？',`<p>解除本浏览器的当前学籍绑定。该生已有成绩和宿舍不会删除，绑定新学号后仅显示对应记录。</p><div class="actions">${act('close','取消','secondary')+act('doUnpair','解除并切换','primary')}</div>`)
    },
    doUnpair:()=>{A.change(schoolId,A.unbind);db=loadSession();resetPage();go(7);binding()},
    faculty:()=>{window.top.location.hash='teacher'}
  })
  window.jumpToDemo=jump
  return {start,identity,today,campusTile,extras,mine}
})()
