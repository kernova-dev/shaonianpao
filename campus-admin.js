// 学校申请与校区图编辑。所有“审核”和“发布”只作用于本浏览器
const CampusAdmin=(()=>{
  const A=Academy,C=CampusStore,V=CampusView
  let ctx,editing=null,pending='',reviewing='',resize=null,confirmCallback=null,drag=null
  const btn=(id,label,cls='f-btn',attrs='')=>`<button type="button" class="${cls}" data-cm="${id}" ${attrs}>${label}</button>`
  const primary=(id,label,ic='',disabled=false)=>btn(id,(ic?icon(ic,16):'')+label,'f-btn f-primary',disabled?'disabled':'')
  const mini=(id,label,ic='')=>btn(id,(ic?icon(ic,15):'')+label,'f-text')
  const input=(label,key,value='',placeholder='',max=24,more='')=>`<label>${label}<input name="${key}" maxlength="${max}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${more} required></label>`
  const submit=label=>`<button type="submit" class="f-btn f-primary">${label}${icon('ArrowRight',16)}</button>`
  const error=()=>'<div class="cm-error" role="alert" aria-live="polite"></div>'
  const status=x=>x.live?ctx.chip('已发布 V'+x.live.version)+(x.draft?ctx.chip('有草稿','orange'):''):ctx.chip(x.draft.fields.length||x.draft.areas.length?'草稿':'待配置','orange')
  const selected=s=>{
    let id
    try{id=sessionStorage.getItem('sp.faculty.site.'+s.id)}catch{}
    const list=C.sites(s),published=list.filter(x=>x.live||x.survey?.live)
    return list.find(x=>x.id===id)||published.find(x=>x.id===C.choice(s.id))||published[0]||list[0]
  }
  function select(id,tab){
    if(!C.site(A.school(ctx.side()),id))throw Error('找不到该校区。')
    try{sessionStorage.setItem('sp.faculty.site.'+ctx.side(),id)}catch{}
    ctx.navigate(tab||(ctx.tab()===8?8:7))
  }
  function switcher(s){
    const cur=selected(s)
    return `<select class="cm-switch" aria-label="管理校区" data-cm-select>${C.sites(s).map(x=>`<option value="${x.id}" ${cur.id===x.id?'selected':''}>${esc(C.title(x))}${x.survey?.live?' · GPS V'+x.survey.live.version:x.live?'':' · 未发布'}</option>`).join('')}<option value="add">＋ 新增校区</option></select>`
  }
  function issue(err){
    const slot=sheet.open?sheet.querySelector('.cm-error'):$('#cmInspector .cm-error')
    if(slot){slot.textContent=err.message;slot.scrollIntoView({block:'nearest'})}
    else toast(err.message)
  }
  function apply(u){
    const p=u?.institution||{}
    reviewing=u?.id||''
    modal(u?'修改入驻申请':'学校入驻',`<form id="cmApply" class="cm-form" autocomplete="off">
      <div class="cm-steps"><b>1　填写资料</b>${icon('ChevronRight',15)}<span>2　模拟审核</span>${icon('ChevronRight',15)}<span>3　配置地图</span></div>
      <div class="f-line"><h3>学校信息</h3>${u?'':btn('example','填入示例资料','f-text push')}</div>
      ${input('学校全称','schoolName',p.name,'例　山岚大学')}
      <div class="f-grid2">${input('首个校区','campus',p.campus,'主校区',18)}${input('申请部门','dept',p.dept,'体育教学部')}</div>
      ${input('校区所在地','address',p.address,'省市与校区地址',48)}
      <h3>首位管理员</h3>
      <div class="f-grid2">${input('教师姓名','teacher',u?.name,'演示姓名',18)}${input('登录账号','login',u?.id,'字母、数字或下划线',32,u?'readonly':'autocomplete="off"')}</div>
      ${u?'':input('演示密码','pwd','','至少 8 位，请勿使用真实密码',80,'type="password" minlength="8" autocomplete="new-password"')}
      ${ctx.note('仅限虚构资料，申请和名册只保存在此浏览器。已有学校可直接注册教师账号。')}
      ${error()}<div class="cm-actions">${btn('close','取消')}${submit('提交入驻申请')}</div>
    </form>`,'f-modal cm-modal')
  }
  function example(){
    const f=$('#cmApply'),all=ctx.people()
    let n=1
    const name=k=>'山岚大学'+(k>1?'（示例'+k+'）':'')
    while(A.schoolNames.includes(name(n))||all.some(u=>u.institution?.name===name(n)||u.id==='demo_pe'+n))n++
    const example={schoolName:name(n),campus:'湖滨校区',address:'示例市春风路 16 号',dept:'体育教学部',teacher:'林晓',login:'demo_pe'+n,pwd:'Demo-'+A.uid()}
    for(const [key,val] of Object.entries(example))f.elements[key].value=val
    f.elements.pwd.type='text'
    f.elements.pwd.addEventListener('focus',()=>{f.elements.pwd.type='password'},{once:true})
    f.querySelector('.cm-error').textContent=''
  }
  async function enroll(f){
    const d=Object.fromEntries(new FormData(f))
    const id=d.login.trim().toLowerCase(),name=C.clean(d.teacher,'管理员姓名',18)
    if(!/^[a-z0-9_]{4,32}$/.test(id))throw Error('账号需为 4 至 32 位字母、数字或下划线。')
    let salt,hash
    if(!reviewing){
      if(!d.pwd?.trim()||d.pwd.length<8)throw Error('请设置至少 8 位演示密码。')
      if(ctx.people().some(u=>u.id===id))throw Error('此教师账号已注册，请更换账号。')
      salt=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
      hash=await ctx.digest(d.pwd,salt)
    }
    if(!f.isConnected||!sheet.open)return
    const list=ctx.people(),known=list.find(u=>u.id===id)
    if(reviewing&&(!known?.institution||known.id!==reviewing||known.approved)||!reviewing&&known)throw Error('账号状态已变化，请重新登录。')
    const institution=C.checkApplication({name:d.schoolName,campus:d.campus,dept:d.dept,address:d.address},reviewing)
    const u=known||{id,school:-1,approved:false,salt,hash}
    Object.assign(u,{name,institution})
    if(!known)list.push(u)
    if(!A.persist('teachers',list))throw Error('本机存储不可用，无法提交入驻申请。')
    review(u)
  }
  function review(u){
    pending=u.id
    const p=u.institution
    modal('入驻申请待审核',`<div class="cm-form">
      <div class="cm-steps"><span>1　填写资料</span>${icon('ChevronRight',15)}<b>2　模拟审核</b>${icon('ChevronRight',15)}<span>3　配置地图</span></div>
      <div class="cm-card-icon">${icon('School',29)}</div><h2>${esc(p.name)}</h2>
      <dl class="cm-dl">${[['校区',p.campus],['所在地',p.address],['申请部门',p.dept],['管理员',u.name],['登录账号',u.id]].map(([label,v])=>`<div><dt>${label}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${ctx.note('审核通过后将切换至新学校工作台。新校区地图发布前，学生只能记录个人跑步。关闭后可用申请账号登录继续。')}
      ${error()}<div class="cm-actions">${btn('revise','修改资料')+primary('approve','模拟审核通过','BadgeCheck')}</div></div>`,'f-modal cm-modal')
  }
  function approve(){
    const u=C.approve(pending)
    pending=reviewing=''
    ctx.enter(u)
    ctx.navigate(ctx.tab()===8?8:7)
    toast('已入驻 '+u.institution.name+'，开始配置首个校区')
  }
  function schools(s){
    const list=C.sites(s),shown=C.visible(s),profile=C.profile(s.id),cur=selected(s)
    return ctx.heading('管理当前学校的校区与地图。新学校通过模拟审核后会创建独立的空名册。',btn('apply',icon('School',16)+'申请学校入驻')+primary('new','新增校区','Plus'))+
    `<section class="f-panel cm-school">
       <div class="cm-school-title"><span>${icon('School',29)}</span><div><h2>${esc(s.name)}${ctx.chip(profile?'入驻已通过':'示例学校')}</h2><p>${esc(profile?.dept||'校级体育管理')}　·　${esc(profile?profile.date+' 入驻':'已开通教师工作台')}</p></div></div>
       <div class="cm-counts">${[['校区',list.length],['已发布地图',shown.length],['开放场地',shown.reduce((n,x)=>n+(x.live?.fields.filter(f=>f.open).length||0),0)],['在册学生',s.students.length]].map(([k,v])=>`<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
      </section>
      <div class="f-line"><h2>校区列表</h2><small>各校区独立发布</small>${ctx.btn('tab:1','管理学生名册'+icon('ChevronRight',15),'f-text push')}</div>
      <div class="cm-campuses">${list.map(x=>{
        const m=x.draft||x.live,ready=x.live||m.areas.length||m.fields.length||m.art!=='park'
        return `<section class="f-panel cm-campus ${x.id===cur.id?'is-current':''}">
        <div class="cm-thumb">${ready?V.plane(m,{pins:false}):`<div class="cm-blank">${icon('MapPinned',29)}<span>待标注校区地图</span></div>`}</div>
        <div><div class="f-line"><h3>${esc(m.name)}</h3>${x.survey?.live?ctx.chip('GPS V'+x.survey.live.version):status(x)}</div><p>${esc(m.address||'暂未填写地址')}</p>
        <div class="cm-stats">${x.survey?.live?x.survey.live.fields.length+' 个卫星图场地　·　'+x.survey.live.areas.length+' 个 GPS 跑区':m.fields.length+' 个场地　·　'+m.areas.length+' 个跑区'+(x.draft?'　·　草稿':'')}</div>
        <div class="cm-actions">${mini('meta:'+x.id,'编辑资料','Pencil')+mini('sat:'+x.id,'卫星标注','Radar')+btn('site:'+x.id,(ready?'管理地图':'开始标注')+icon('ArrowRight',15),'f-btn f-ghost')}</div></div></section>`
      }).join('')}</div>
      ${ctx.note('已入驻的学校可由教师在注册页选择。演示数据只在当前浏览器内共享，不跨设备同步。')}`
  }
  function meta(id){
    const x=C.site(A.school(ctx.side()),id),m=x?.draft||x?.live
    modal(x?'编辑校区资料':'新增校区',`<form id="cmMeta" class="cm-form" data-id="${id||''}" data-rev="${x?.revision??0}">
      ${input('校区名称','campus',m?.name,'例　东校区',18,C.locked(ctx.side(),id)?'readonly':'')}
      <label>校区所在地（选填）<input name="address" value="${esc(m?.address||'')}" placeholder="填写城市或具体地址" maxlength="48"></label>
      ${ctx.note(x?'资料将保存到草稿，发布地图后学生可见。':'新校区将使用通用示意图，你也可以在地图管理中导入自有底图。')}
      ${error()}<div class="cm-actions">${btn('close','取消')+submit(x?'保存到草稿':'创建并配置')}</div></form>`,'f-modal cm-modal')
  }
  function saveMeta(f){
    const d=Object.fromEntries(new FormData(f)),id=f.dataset.id,i=ctx.side()
    if(!id)return select(C.append(i,d.campus,d.address.trim()))
    const x=C.site(A.school(i),id)
    C.save(i,id,{...(x.draft||x.live),name:d.campus,address:d.address.trim()},Number(f.dataset.rev))
    dismiss();reset();ctx.render();toast('校区资料已保存到草稿')
  }
  function preview(r){
    return !r.map.ready?`<div class="cm-blank">${icon('Map',27)}${mini('toMap','配置校区地图','Plus')}</div>`:`<div class="cm-compact">${V.plane({...r.map,areas:r.areas},{pins:false})}<span>${esc(r.map.name)} · V${r.map.version}</span></div>`
  }
  const locked=()=>C.locked(ctx.side(),editing.id)
  function reset(){
    resize?.disconnect()
    MapTeacher.reset();editing=null;drag=null
  }
  function editor(s,zone=false){
    const x=selected(s)
    if(!editing||editing.id!==x.id||editing.school!==s.id){
      editing={school:s.id,id:x.id,rev:x.revision,map:A.copy(x.draft||x.live),x,coverage:s.rule.coverage,min:s.rule.min,view:zone?'area':'field',focus:'',edit:'',points:[],probe:null,zoom:1,pins:!zone}
    }
    const e=editing,m=e.map
    const hint=x.live?'学生端正在使用 V'+x.live.version+'，发布后对新运动生效。':'地图尚未发布。试试标注场地、划定跑区，或载入示例。'
    return ctx.heading(hint,ctx.btn('tab:8',icon('Radar',16)+'卫星地图标注','f-btn f-ghost')+btn('new',icon('Plus',16)+'新增校区')+btn('save','保存草稿')+primary('preview','预览发布','Eye'),zone?'有效跑步区域':'校园地图管理')+
    `<div class="cm-layout"><section class="cm-stage">
      <div class="cm-topline"><div class="cm-location">${icon('MapPinned',18)}<strong>${esc(m.name)}</strong>${status(x)}</div>
        <div class="cm-links">${mini('meta:'+x.id,'资料','Pencil')+(!locked()?mini('picture','更换底图','Image'):'')}</div></div>
      <div class="cm-viewport" id="cmViewport"><div class="cm-scroll" id="cmScroll"><div class="cm-pad" id="cmPad">${canvas()}</div></div>
        <div class="cm-art">${V.artName(m)} · 仅演示</div>
        <div class="cm-zoom">${[['plus','Plus','放大'],['minus','Minus','缩小'],['fit','Maximize2','完整显示']].map(([a,b,c])=>btn(a,icon(b,17),'',`title="${c}" aria-label="${c}"`)).join('')}</div>
        <div class="cm-hint" id="cmHint" role="status"></div>
      </div>
      <div class="cm-base">${V.legend()}${btn('pins',icon(e.pins?'Eye':'EyeOff',15),'cm-eye',`aria-label="显示或隐藏场地" title="显示或隐藏场地"`)}</div>
    </section>
    <section class="cm-panel"><div id="cmInspector">${inspector()}</div></section></div>
    <div class="cm-info">${icon('Info',16)}<span>${locked()?'新校区固定使用塑胶田径场。其他场地只用于约运动。':'校区边界限制标注范围，只有划定的有效跑区参与模拟判定。'}示意图不参与 GPS 判定，定位跑区请在卫星地图中单独启用。</span>
      ${x.draft&&x.live?mini('discard','撤销草稿','Undo2'):''}</div>`
  }
  function canvas(){
    const e=editing
    return V.plane(e.map,{...e,mode:'editor',pins:e.pins&&e.edit!=='area'&&e.edit!=='boundary',exclude:e.item?.id||''})
  }
  function fit(){
    resize?.disconnect()
    if(!$('#cmViewport'))return
    resize=new ResizeObserver(()=>sizePlane())
    resize.observe($('#cmViewport'))
    sizePlane();hint()
  }
  function sizePlane(newZoom){
    const pad=$('#cmPad'),plane=$('#cmPlane'),sc=$('#cmScroll'),e=editing
    if(!sc||!plane||!e)return
    $('#cmViewport').classList.toggle('cm-editing',!!e.edit)
    const [w,h]=[sc.clientWidth,sc.clientHeight],m=e.map
    const cx=(sc.scrollLeft+w/2)/Math.max(w,pad.offsetWidth),cy=(sc.scrollTop+h/2)/Math.max(h,pad.offsetHeight)
    const v=Math.min((w-32)/m.width,(h-32)/m.height)
    if(newZoom)e.zoom=Math.min(6,Math.max(1,newZoom))
    const width=Math.max(1,m.width*v*e.zoom),height=Math.max(1,m.height*v*e.zoom)
    plane.style.width=width+'px'
    plane.style.height=height+'px'
    pad.style.width=Math.max(width+32,w)+'px'
    pad.style.height=Math.max(height+32,h)+'px'
    if(newZoom){
      sc.scrollLeft=cx*pad.offsetWidth-w/2
      sc.scrollTop=cy*pad.offsetHeight-h/2
    }
    $('#cmViewport [data-cm="minus"]').disabled=e.zoom<=1
    $('#cmViewport [data-cm="plus"]').disabled=e.zoom>=6
  }
  function hint(){
    const node=$('#cmHint'),e=editing
    if(!node||!e)return
    const n=e.points.length
    const msg=e.edit==='field'?(n?'继续点图可调整位置':'在图上点选场地位置'):e.edit==='test'?(n?e.probe?'此点在有效跑区内':'此点在有效跑区外':'点地图测试有效范围'):e.edit?(n?'已落 '+n+' 点 · '+(n>=3?'可完成绘制':'还需 '+(3-n)+' 点'):'依次点击地图描出边界'):''
    node.innerHTML=msg?icon('MousePointerClick',15)+msg:''
    node.classList.toggle('cm-out',e.edit==='test'&&!!n&&!e.probe)
  }
  function redraw(panel=true){
    const sc=$('#cmScroll')
    if(!editing||!sc)return
    const [x,y]=[sc.scrollLeft,sc.scrollTop]
    $('#cmPad').innerHTML=canvas()
    if(panel)$('#cmInspector').innerHTML=inspector()
    $('.cm-eye').innerHTML=icon(editing.pins?'Eye':'EyeOff',15)
    sizePlane()
    sc.scrollLeft=x;sc.scrollTop=y
    hint()
  }
  const empty=(ic,text)=>`<div class="cm-empty">${icon(ic,27)}<span>${text}</span></div>`
  function inspector(){
    const e=editing,m=e.map
    const starter=!m.fields.length&&!m.areas.length&&m.art==='park'
    if(e.edit&&e.edit!=='test')return editForm()
    const tabs=`<div class="cm-tabs">${[['field','运动场地'],['area','有效跑区'],['boundary','校区边界']].map(([id,label])=>btn('view:'+id,label,e.view===id?'on':'',`aria-pressed="${id===e.view}"`)).join('')}</div>`
    let body=''
    if(e.view==='field'){
      body=`<div class="cm-intro"><h3>运动场地 <small>${m.fields.length}</small></h3>${ctx.chip(m.fields.filter(f=>f.open).length+' 个开放')}</div>
        <p>开放的场地可供本校学生匿名约运动。</p>
        <div class="cm-list">${m.fields.map(f=>`<div class="cm-row ${f.id===e.focus?'current':''}">${btn('pick:'+f.id,V.badge(f.sport)+`<span><b>${esc(f.name)}${f.open?'':' · 暂停'}</b><small>${sports[f.sport].name} · ${f.sport===2?f.formats.map(n=>[5,7,11][n]).join(' / ')+' 人制':esc(f.meet)}</small></span>`,'cm-summary')}${btn('field:'+f.id,icon('Pencil',15),'cm-edit',`title="编辑场地" aria-label="编辑${esc(f.name)}"`)}</div>`).join('')||empty('MapPin','先在地图上标出一个运动场地')}</div>
        ${primary('field','标注场地','Plus')}`
    }else if(e.view==='area'){
      const fixed=locked(),limit=e.school===Luliang.id
      body=`<div class="cm-intro"><h3>校园跑有效区域 <small>${m.areas.length}</small></h3>${fixed?ctx.chip('试点锁定'):mini('test',e.edit==='test'?'结束测试':'测一个点','Target')}</div>
       <p>${fixed?'沿跑道外缘锁定。全程须在塑胶田径场内，中途离场只计个人。':limit?'试点仅允许划定一个塑胶田径场，要求全程在场内。':'可划定多个区域，重叠路段只计一次。有效比例由学校标准决定。'}</p>
       <div class="cm-list">${m.areas.map(a=>`<div class="cm-row ${a.id===e.focus?'current':''}">${btn('focus:'+a.id,`<i class="cm-glyph" style="color:${a.color};background:${a.color}16">${icon('Waypoints',18)}</i><span><b>${esc(a.name)}</b><small>${fixed?'全程在场内 · 100%':a.pts.length+' 个边界点'}</small></span>`,'cm-summary')}${fixed?icon('LockKeyhole',17):btn('area:'+a.id,icon('Pencil',15),'cm-edit','aria-label="编辑跑区"')}</div>`).join('')||empty('Waypoints','沿跑道或可跑区域的外缘依次落点')}</div>
       ${(!fixed&&(!limit||!m.areas.length))?primary('area','划定有效区域','Waypoints'):btn('test',icon('Target',16)+(e.edit==='test'?'结束测试':'测试有效范围'))}
       ${e.edit==='test'?`<p class="cm-instruction">${e.points.length?(e.probe?'有效点，位于'+esc(e.probe):'无效点，位于跑区外'):'点按地图任意位置，查看是否在有效跑区内。'}</p>`:''}`
    }else{
      body=`<div class="cm-intro"><h3>校区边界</h3>${ctx.chip(m.boundary.length+' 个点')}</div><p>蓝色虚线标出允许放置场地和划定跑区的范围。校区内的其他道路不会自动计入校园跑。</p>
       <div class="cm-boundary">${icon('Map',26)}<strong>${esc(m.name)}</strong><span>${JSON.stringify(m.boundary)===JSON.stringify(C.frame(m.width,m.height))?'当前使用完整底图边框':'已绘制校区外缘'}</span></div>
       ${primary('boundary','重新划定边界','PencilLine')+mini('frame','恢复底图边框','RotateCcw')}`
    }
    const help=e.view==='area'?`<aside class="cm-policy"><b>${icon('Flag',16)}本校判定标准</b>
      <span>最低 ${A.km(e.min)} 公里　·　区内里程 ≥ ${e.coverage}%</span>
      <span>${locked()?'试画其他跑区，可切换到待配置校区。':'跨多个跑区时，按所有区内路段合计。'}</span>
      ${ctx.btn('tab:2','查看校园跑标准'+icon('ChevronRight',14),'f-text')}</aside>`:''
    return tabs+`<div class="cm-inspect-body">${body}${starter?btn('preset',icon('Sparkles',16)+'载入示例场地与跑区','f-btn f-ghost'):''}${error()}${help}</div>`
  }
  function formatOptions(n,v){
    return sports[n].formats.map((title,k)=>`<label><input name="fmt" type="checkbox" value="${k}" ${v.includes(k)?'checked':''}>${title}</label>`).join('')
  }
  function editForm(){
    const e=editing,v=e.item||{},isField=e.edit==='field',isArea=e.edit==='area',limit=e.school===Luliang.id
    const title=isField?'场地':isArea?'有效跑区':'校区边界',k=v.sport||0
    const details=isField?`<label>运动类型<select name="sport">${sports.map((s,n)=>`<option value="${n}" ${n===k?'selected':''}>${s.name}</option>`).join('')}</select></label>
       ${input('场地名称','title',v.name,'例　东田径场',18)}
       ${input('集合点（双方确认后显示）','meet',v.meet,'例　看台前的白线',32)}
       <div class="cm-options" id="cmFormats">${formatOptions(k,v.formats||sports[k].formats.map((_,i)=>i))}</div>
       <label class="cm-check"><input type="checkbox" name="open" ${v.open===false?'':'checked'}>开放约运动</label>`:
      isArea?input('区域名称','title',limit?'塑胶田径场':v.name,'例　操场环线',18,limit?'readonly':''):''
    return `<form id="cmEdit" class="cm-form cm-inspect-body">
      <div class="cm-intro"><h3>${v.id?'编辑':isField?'标注':'划定'}${title}</h3>${mini('cancel','取消','X')}</div>
      <p class="cm-instruction">${isField?'点击地图放置标记，再次点击可移动。':'沿外缘落 3 至 32 个点，可拖动调整，完成时自动闭合。边线不能交叉。'}</p>
      <div id="cmProgress">${progress()}</div>
      ${details+error()}
      <div class="cm-actions">${v.id?btn('remove',icon('Trash2',16)+'删除','cm-remove'):''}${submit(isField?'保存场地':'完成绘制')}</div>
    </form>`
  }
  function progress(){
    const e=editing,n=e.points.length
    return `<div class="cm-draw"><b>${e.edit==='field'?(n?'已选位置':'待选位置'):'已标 '+n+' 点'}</b>${e.edit!=='field'?btn('undo',icon('Undo2',15)+'撤销','f-text',n||e.undo.length?'':'disabled'):''}${btn('clear',icon('Eraser',15)+(e.edit==='field'?'重新选点':'重画'),'f-text',n?'':'disabled')}</div>`
  }
  function startEdit(kind,id){
    const e=editing
    if(kind==='area'&&locked())throw Error('试点田径场已锁定。')
    const item=(kind==='area'?e.map.areas:e.map.fields).find(v=>v.id===id)
    e.view=kind
    e.focus=''
    e.edit=kind
    e.item=item
    e.undo=[]
    e.points=item?A.copy(kind==='area'?item.pts:[item.point]):[]
    e.probe=item?.sport||0
    if(kind==='field')e.pins=true
    redraw()
    scrollToEditor()
  }
  function scrollToEditor(){
    if(innerWidth<=900)$('#cmViewport')?.scrollIntoView({block:'start'})
  }
  function stopEdit(){
    Object.assign(editing,{edit:'',item:null,points:[],probe:null})
    redraw()
  }
  function refreshPoints(){
    redraw(false)
    if($('#cmProgress'))$('#cmProgress').innerHTML=progress()
    const err=$('#cmInspector .cm-error')
    if(err)err.textContent=''
  }
  function coords(event){
    const b=$('#cmPlane').getBoundingClientRect(),m=editing.map
    const at=(v,len)=>Math.max(0,Math.min(len,Math.round(v*len)))
    return [at((event.clientX-b.left)/b.width,m.width),at((event.clientY-b.top)/b.height,m.height)]
  }
  function checkpoint(pts){
    const hist=editing.undo
    if(hist.length>=64)hist.shift()
    hist.push(A.copy(pts))
  }
  // 只在手柄上接管拖动，其他位置保留浏览器的地图滚动
  function grab(event){
    const node=event.target.closest('[data-cm-node]')
    if(!node||!editing||drag||!event.isPrimary||event.button!==0)return
    event.preventDefault()
    node.setPointerCapture(event.pointerId)
    drag={node,index:Number(node.dataset.cmNode),id:event.pointerId,before:A.copy(editing.points)}
  }
  function move(event){
    if(!drag||event.pointerId!==drag.id||!editing)return
    const m=editing.map,p=coords(event)
    editing.points[drag.index]=p
    drag.node.style.left=p[0]*100/m.width+'%'
    drag.node.style.top=p[1]*100/m.height+'%'
    const line=$('#cmPlane polyline'),end=$('#cmPlane line')
    line?.setAttribute('points',editing.points.map(v=>v.join(',')).join(' '))
    if(end){
      const a=editing.points[0],b=editing.points.at(-1)
      for(const [key,n] of Object.entries({x1:a[0],y1:a[1],x2:b[0],y2:b[1]}))end.setAttribute(key,n)
    }
  }
  function drop(event){
    if(!drag||event.pointerId!==drag.id||!editing)return
    const {index,before}=drag,pts=editing.points
    drag=null
    const outside=editing.edit==='area'&&!A.contains(pts[index],editing.map.boundary)
    if(event.type==='pointercancel'||outside)editing.points=before
    else if(pts[index][0]!==before[index][0]||pts[index][1]!==before[index][1])checkpoint(before)
    refreshPoints()
    if(outside)issue(Error('该点超出校区边界，已恢复原位置。'))
  }
  function point(event){
    const e=editing,pad=$('#cmPlane')
    if(!e||!e.edit||!pad)return
    const m=e.map,p=coords(event)
    if(e.edit==='test'){
      e.points=[p];e.probe=m.areas.find(a=>A.contains(p,a.pts))?.name||''
      redraw();return
    }
    if(e.edit!=='boundary'&&!A.contains(p,m.boundary))throw Error('该点在校区边界外，请在蓝色虚线内标注。')
    if(e.edit==='field')e.points=[p]
    else{
      if(e.points.length>=32)throw Error('已标注 32 个点，请完成绘制。')
      if(e.points.some(v=>Math.hypot(v[0]-p[0],v[1]-p[1])<3))throw Error('此处已有标记。点击“完成绘制”会自动闭合。')
      checkpoint(e.points);e.points.push(p)
    }
    refreshPoints()
  }
  function update(m,msg='已保存到草稿',action='draft',focus=''){
    const e=editing
    const x=C.save(e.school,e.id,m,e.rev,action)
    Object.assign(e,{map:A.copy(x.draft||x.live),rev:x.revision,x,edit:'',item:null,points:[],probe:null,focus})
    dismiss();ctx.render();toast(A.failed()?'当前浏览器无法持久保存，仅本页有效':msg)
  }
  function finish(f){
    const e=editing,m=A.copy(e.map),d=new FormData(f),id=e.item?.id||A.uid()
    if(e.edit==='boundary'){
      m.boundary=A.copy(e.points)
      update(m,'校区边界已保存到草稿');return
    }
    if(e.edit==='field'&&!e.points.length)throw Error('请先点击地图标注运动场地。')
    const fields=e.edit==='field',list=fields?m.fields:m.areas
    const item=fields?{id,sport:Number(d.get('sport')),name:d.get('title'),meet:d.get('meet'),open:d.has('open'),point:e.points[0],formats:d.getAll('fmt').map(Number)}:
      {id,name:d.get('title'),color:e.item?.color||C.colors[m.areas.length%C.colors.length],pts:e.points}
    const idx=list.findIndex(v=>v.id===id)
    if(idx===-1)list.push(item)
    else list[idx]=item
    update(m,fields?'运动场地已保存到草稿':'有效区域已保存到草稿','draft',id)
  }
  function question(title,text,ok,fn){
    confirmCallback=fn
    modal(title,`<div class="cm-form"><p>${esc(text)}</p>${error()}<div class="cm-actions">${btn('close','取消')+primary('confirm',ok)}</div></div>`,'f-modal')
  }
  function remove(){
    const e=editing,f=e.item
    if(!f)return
    question('移除「'+esc(f.name)+'」？','本次修改保存在草稿中。下次发布时生效，历史运动记录仍会保留。','确认移除',()=>{
      const m=A.copy(e.map),key=e.edit==='field'?'fields':'areas'
      m[key]=m[key].filter(v=>v.id!==f.id)
      update(m,'已从草稿移除')
    })
  }
  function preset(){
    const e=editing,m=A.copy(e.map)
    if(m.art!=='park'||m.fields.length||m.areas.length)return
    const arc=(cx,offset)=>Array.from({length:13},(_,k)=>{
      const a=offset+Math.PI*k/12
      return [Math.round(cx+118*Math.cos(a)),Math.round(190+118*Math.sin(a))]
    })
    m.areas=[{id:A.uid(),name:e.school===Luliang.id?'塑胶田径场':'田径场跑区',color:C.colors[0],pts:[...arc(873,-Math.PI/2),...arc(727,Math.PI/2)]}]
    m.fields=C.exampleFields(4)
    update(m,'已载入 3 个场地和 1 个示例跑区')
  }
  function picture(){
    if(locked())return
    modal('更换校区底图',`<form id="cmPicture" class="cm-form">
      <p>选择有使用权的校园平面图。图片只保存在当前浏览器中，标注采用底图相对坐标。</p>
      <label class="cm-upload">${icon('Image',23)}选择 JPG、PNG 或 WebP（最多 5 MB）<input id="cmFile" name="file" type="file" accept="image/jpeg,image/png,image/webp" required></label>
      <img id="cmPicturePreview" alt="所选校园底图" hidden>
      ${ctx.note('更换底图会清空草稿中的场地和跑区，保留校区资料、已发布地图和历史跑步记录。')}
      ${error()}<div class="cm-actions">${mini('template','改用通用示意图')+submit('替换并重新标注')}</div></form>`,'f-modal cm-modal')
  }
  let pendingArt=null
  async function readArt(el){
    pendingArt=null
    const file=el.files[0],out=$('#cmPicturePreview')
    out.hidden=true
    if(!file)return
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024**2)throw Error('请上传 5 MB 以内的 JPG、PNG 或 WebP 图片。')
    const url=URL.createObjectURL(file),im=new Image()
    try{
      im.src=url
      await im.decode()
      if(el.files[0]!==file||!el.isConnected)return
      const w=im.naturalWidth,h=im.naturalHeight
      if(Math.min(w,h)<180||Math.max(w/h,h/w)>4)throw Error('请选用短边至少 180 像素、长宽比不超过 4∶1 的校区图。')
      const scale=Math.min(1,1500/Math.max(w,h)),c=document.createElement('canvas')
      c.width=Math.round(w*scale);c.height=Math.round(h*scale)
      const g=c.getContext('2d')
      g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)
      g.drawImage(im,0,0,c.width,c.height)
      let src=c.toDataURL('image/webp',.85)
      if(src.length>640000)src=c.toDataURL('image/jpeg',.66)
      if(src.length>880000)throw Error('底图细节过多，请缩小或压缩后重试。')
      pendingArt={src,width:1100,height:Math.round(1100*c.height/c.width)}
      out.src=src;out.hidden=false;sheet.querySelector('.cm-error').textContent=''
    }catch(err){throw Error(err.name==='EncodingError'?'图片内容无效，请换一张底图。':err.message)}
    finally{URL.revokeObjectURL(url)}
  }
  function applyArt(){
    if(!pendingArt)throw Error('请先选择并预览一张有效底图。')
    const m=editing.map,{src,width,height}=pendingArt,art=A.uid()
    const blank={...C.blank(m.name,m.address),art,width,height,boundary:C.frame(width,height)}
    A.persist('art.'+art,src)
    editing.zoom=1
    update(blank,'已更换草稿底图，开始标注场地')
    pendingArt=null
  }
  function publishPreview(){
    const e=editing,m=e.map,active=m.fields.filter(f=>f.open)
    C.validateMap(e.school,e.id,m,true)
    const next=(e.x.live?.version||0)+1
    modal('学生端地图预览',`<div class="cm-form"><div class="cm-release-head"><h3>${esc(A.schoolNames[e.school])} · ${esc(m.name)}</h3>${ctx.chip('将发布 V'+next)}</div>
       <div class="cm-preview">${V.plane({...m,fields:active})}</div>${V.legend()}
       <dl class="cm-dl"><div><dt>开放场地</dt><dd>${esc(active.map(f=>f.name).join('、')||'未开放，学生暂不能约运动')}</dd></div><div><dt>有效跑区</dt><dd>${esc(m.areas.map(a=>a.name).join('、')||'尚未划定，暂不计校园跑')}</dd></div><div><dt>有效里程占比</dt><dd>${m.areas.length?'至少 '+A.school(e.school).rule.coverage+'%':'未启用'}</dd></div></dl>
       ${ctx.note('本次模拟核验仅在当前浏览器发布。新开始的模拟试跑将使用该图，历史记录和正在进行的运动保留原版本。')}
       ${error()}<div class="cm-actions">${btn('close','继续编辑')+primary('publish','模拟核验并发布','BadgeCheck')}</div></div>`,'f-modal cm-modal cm-preview-sheet')
  }
  function publish(){
    const e=editing
    update(e.map,'已发布到本机学生端','publish')
    modal('校区地图已发布',`<div class="cm-form"><div class="cm-card-icon">${icon('Check',28)}</div>
      <h2>${esc(e.map.name)} · V${e.x.live.version}</h2>
      <p>同一浏览器中的学生现在可以切换到该校区。${e.map.areas.length?'可按新地图模拟试跑。':'尚未划定有效跑区，暂只记录个人运动。'}${e.map.fields.some(f=>f.open)?'开放场地可用于匿名约运动。':'尚无开放场地。'}${A.school(e.school).students.length?'':'当前学校还没有学生，可先导入示例名册。'}</p>
      <div class="cm-actions">${btn('close','继续管理')+(!A.school(e.school).students.length?ctx.btn('import','导入名册','f-btn'):'')+primary('student','去学生端','ArrowRight')}</div></div>`,'f-modal')
  }
  function pick(id){
    const e=editing,v=e.map.fields.find(f=>f.id===id)||e.map.areas.find(a=>a.id===id)
    if(!v)return
    e.view=v.point?'field':'area'
    e.focus=id
    if(v.point)e.pins=true
    stopEdit()
    const p=v.point||v.pts.reduce((c,p)=>[c[0]+p[0]/v.pts.length,c[1]+p[1]/v.pts.length],[0,0])
    const sc=$('#cmScroll'),plane=$('#cmPlane'),b=plane.getBoundingClientRect(),box=sc.getBoundingClientRect()
    sc.scrollBy({left:b.left-box.left+p[0]*b.width/e.map.width-sc.clientWidth/2,top:b.top-box.top+p[1]*b.height/e.map.height-sc.clientHeight/2})
    const active=$('.cm-row.current'),list=$('.cm-list')
    if(active&&list)list.scrollTop+=active.getBoundingClientRect().y-list.getBoundingClientRect().y-45
  }
  const actions={
    apply:()=>apply(),example,approve,revise:()=>apply(ctx.people().find(t=>t.id===pending)),
    close:dismiss,new:()=>meta(),meta,site:select,sat:id=>select(id,8),toMap:()=>ctx.navigate(7),
    field:id=>startEdit('field',id),area:id=>startEdit('area',id),boundary:()=>startEdit('boundary'),
    view:k=>{editing.view=k;editing.focus='';editing.pins=k==='field';stopEdit()},
    focus:pick,pick,plus:()=>sizePlane(editing.zoom*1.35),minus:()=>sizePlane(editing.zoom/1.35),fit:()=>sizePlane(1),
    cancel:stopEdit,clear:()=>{checkpoint(editing.points);editing.points=[];refreshPoints()},
    undo:()=>{if(editing.undo.length)editing.points=editing.undo.pop();else editing.points.pop();refreshPoints()},
    test:()=>{const on=editing.edit==='test';stopEdit();if(!on){editing.edit='test';redraw();scrollToEditor()}},
    pins:()=>{editing.pins=!editing.pins;redraw(false)},remove,
    frame:()=>update({...editing.map,boundary:C.frame(editing.map.width,editing.map.height)}),
    confirm:()=>{const fn=confirmCallback;confirmCallback=null;fn?.()},
    save:()=>update(editing.map),preset,preview:publishPreview,publish,
    discard:()=>question('放弃当前校区的全部草稿？','学生端继续使用已发布的地图。未发布的修改将丢失。','恢复已发布版本',()=>update(editing.map,'已恢复已发布地图','discard')),
    picture:()=>{pendingArt=null;picture()},
    template:()=>question('恢复通用示意图？','当前草稿中的场地和跑区会清空，已发布地图仍然保留。','使用通用示意图',()=>update(C.blank(editing.map.name,editing.map.address),'已切换至通用底图')),
    student:()=>ctx.switchTo('home')
  }
  function init(api){
    ctx=api;MapTeacher.init(api)
    document.addEventListener('pointerdown',grab)
    document.addEventListener('pointermove',move)
    document.addEventListener('pointerup',drop)
    document.addEventListener('pointercancel',drop)
    document.addEventListener('click',ev=>{
      try{
        const el=ev.target.closest('[data-cm]')
        if(ctx.staff()&&ev.target.closest('#cmPlane')&&editing?.edit){point(ev);return}
        if(!el||el.disabled)return
        const [id,arg]=el.dataset.cm.split(':')
        if(!ctx.staff()&&!['close','apply','example','revise','approve'].includes(id))return
        if(!Object.hasOwn(actions,id))return
        if(editing?.edit&&editing.edit!=='test'&&['picture','meta','preview','new','discard'].includes(id))throw Error('请先完成当前标注或点击取消。')
        if(id==='save'&&editing?.edit&&editing.edit!=='test')return $('#cmEdit').requestSubmit()
        actions[id](arg)
      }catch(err){issue(err)}
    })
    document.addEventListener('change',async ev=>{
      if(!ctx.staff())return
      const el=ev.target
      try{
        if(el.hasAttribute('data-cm-select')){
          const id=el.value
          el.value=selected(A.school(ctx.side())).id
          if(id==='add')meta()
          else select(id)
        }
        if(el.name==='sport'&&el.closest('#cmEdit')){
          const n=Number(el.value)
          editing.probe=n
          $('#cmFormats').innerHTML=formatOptions(n,sports[n].formats.map((_,i)=>i))
          redraw(false)
        }
        if(el.id==='cmFile')await readArt(el)
      }catch(err){issue(err)}
    })
    const handlers={cmApply:enroll,cmMeta:saveMeta,cmEdit:finish,cmPicture:applyArt}
    document.addEventListener('submit',async ev=>{
      const f=ev.target
      if(!Object.hasOwn(handlers,f.id))return
      ev.preventDefault()
      if(f.id!=='cmApply'&&!ctx.staff())return
      const el=f.querySelector('[type="submit"]')
      if(el.disabled)return
      el.disabled=true
      try{await handlers[f.id](f)}catch(err){issue(err)}finally{el.disabled=false}
    })
  }
  return {init,reset,editor,schools,selected,switcher,fit,preview,review}
})()
