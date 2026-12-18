// 学生与教师共用当前浏览器的演示数据，各校按编号隔离
const Academy=(()=>{
  const pilot=typeof module!=='undefined'?require('./luliang.js'):Luliang
  const geo=typeof module!=='undefined'?require('./geo-fence.js'):GeoFence
  const key='shaonianpao.v1.', mem={}, schoolNames=['南川大学','星海理工大学','青禾大学',pilot.school.name]
  const schoolOrder=[pilot.id,0,1,2]
  let failed=false
  const copy=x=>JSON.parse(JSON.stringify(x))
  function read(k,fallback){
    let v=mem[k]
    if(!failed)try{v=localStorage.getItem(key+k)}catch{failed=true}
    if(v)try{return JSON.parse(v)}catch{}
    return typeof fallback==='function'?fallback():fallback
  }
  function write(k,v){
    const text=JSON.stringify(v)
    mem[k]=text
    try{localStorage.setItem(key+k,text)}catch{failed=true}
    return !failed
  }
  // 底图或草稿超出本机容量时保留上次保存的数据
  function persist(k,v){
    if(failed){mem[k]=JSON.stringify(v);return false}
    try{
      const text=JSON.stringify(v)
      localStorage.setItem(key+k,text)
      mem[k]=text
    }catch{throw Error('浏览器存储空间不足，请缩小底图后重试。已保存的版本不变。')}
    return true
  }
  const day=(now=Date.now())=>new Date(now+8*3600000).toISOString().slice(0,10)
  const shift=(date,n)=>new Date(Date.parse(date+'T00:00Z')+n*86400000).toISOString().slice(0,10)
  const weekday=date=>(new Date(date+'T00:00Z').getUTCDay()+6)%7
  const pad=n=>String(n).padStart(2,'0')
  const km=n=>(n/1000).toFixed(2)
  const mmss=n=>Math.floor(n/60)+'′'+pad(Math.floor(n%60))+'″'
  const stamp=n=>pad(Math.floor(n/60)%24)+':'+pad(Math.floor(n%60))
  const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5))
  const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,11)
  const zones=[
    {id:'track',name:'东操场',color:'#07885f',pts:[[668,35],[874,28],[1074,97],[1066,270],[860,273],[678,212]]},
    {id:'lake',name:'星月湖步道',color:'#087ca2',pts:[[0,225],[316,198],[565,365],[530,562],[198,630],[0,588]]},
    {id:'garden',name:'银杏大道',color:'#d48224',pts:[[464,348],[560,309],[878,464],[891,593],[533,667],[420,642]]},
    {id:'whole',name:'校园全域',color:'#008b6b',pts:[[0,0],[1100,0],[1100,668],[0,668]]}
  ]
  const zonesFor=r=>r.school===pilot.id?pilot.zones:zones
  const initialRule=(school=0)=>({school,version:1,min:2000,fast:240,slow:540,start:360,end:1320,coverage:school===pilot.id?100:80,zones:school===pilot.id?['track']:['track','lake'],custom:[],quota:school===pilot.id?30:20,perDay:1,active:true,geo:null})
  const seedNumber=(i,n=0)=>String(20260101+i*1000+n)
  function seed(i){
    // 入驻学校从空名册开始，避免误带其他学校的成绩和班级
    if(i>=4)return {id:i,name:schoolNames[i],students:[],binding:'',rule:{...initialRule(i),zones:[],coverage:100},runs:[],rooms:[],offline:false,created:day()}
    const names='林一禾 陈星晚 徐知远 温予安 郭然 刘汐 吕牧 钟小雨 许青 董博 周岚 张路 王子墨 李简 安宁 顾杨 星临 唐亦晨 林麦 陈嘉林 张一一 夏星 顾清风 钱远 舒晨 叶真 任心 黄航 戚小明 魏庭 冯越 白川 苏帆 吕春雨 方恒 赵秋'.split(' ')
    const departments=['计算机学院','经济管理学院','艺术与设计学院']
    const classes=['软件工程 2401','工商管理 2402','视觉传达 2401']
    const students=names.map((name,n)=>{
      const j=Math.floor(n/12),number=seedNumber(i,n)
      const llu=i===pilot.id,course=pilot.groups[Math.floor(n/6)]
      const count=n===0?12:(n*7+i*3)%(llu?46:24)
      const dept=llu?pilot.departments[course[0]]:departments[j],group=llu?course[1]:classes[j]
      return {number,name,dept,group,code:String(420601+n*17+i*351),bound:n===0&&(i===0||llu)||n>4&&n%5!==0,base:count,baseM:count*(2000+((n*3)%8)*100)}
    })
    students.forEach(x=>{if(!x.bound){x.base=0;x.baseM=0}})
    return {id:i,name:schoolNames[i],students,binding:students[0].bound?students[0].number:'',rule:initialRule(i),runs:[],rooms:null,offline:false,created:day()}
  }
  function school(i){
    const k='school'+i
    let s=read(k,null)
    if(!s){s=seed(i);write(k,s)}
    return s
  }
  function change(i,fn){
    const s=school(i),r=fn(s)
    write('school'+i,s)
    return r
  }
  const bound=s=>s.students.find(a=>a.number===s.binding&&a.bound)
  const studentKey=s=>s.binding||'guest'
  const lookup=(s,n,c)=>s.students.find(x=>x.number===String(n).trim()&&x.code===String(c).trim())
  function bind(s,n,c){
    const student=lookup(s,n,c)
    if(!student)throw Error('未找到匹配的学号和绑定码，请核对学校或联系老师。')
    if(student.bound&&s.binding!==student.number)throw Error('此学号已绑定，请联系老师核验。')
    if(s.binding&&s.binding!==student.number)throw Error('请先解除当前演示身份。')
    student.bound=true;s.binding=student.number
    return student
  }
  function unbind(s){
    const me=bound(s)
    if(me){me.bound=false;s.binding=''}
  }
  function roster(s,rows){
    const used=new Set(s.students.map(x=>x.number))
    const codes=new Set(s.students.map(x=>x.code))
    if(rows.length>1500)throw Error('单次演示最多导入 1500 名学生。')
    const records=[],errors=[]
    rows.forEach((r,i)=>{
      const [number='',name='',dept='',group='',precode='']=r.map(x=>String(x??'').trim())
      const fail=msg=>errors.push('第 '+(i+2)+' 行，'+msg)
      if(!/^[a-zA-Z0-9_-]{3,24}$/.test(number)||/^[-_]/.test(number))return fail('学号需为 3 至 24 位字母或数字，可含连字符。')
      if(number==='guest')return fail('请换用非访客标识的学号。')
      if(used.has(number))return fail('学号 '+number+' 重复。')
      if([name,dept,group].some(x=>!x||x.length>40||/^[=+@-]|[\t\r\n<>]/.test(x)))return fail('请核对姓名、系部、班级，不能留空或含公式。')
      if(precode&&(!/^\d{6}$/.test(precode)||codes.has(precode)))return fail('绑定码需为未使用的六位数字。')
      let code=precode
      if(!code)do{code=String(Math.floor(100000+Math.random()*900000))}while(codes.has(code))
      used.add(number);codes.add(code)
      records.push({number,name,dept,group,code,bound:false,base:0,baseM:0})
    })
    if(!records.length&&!errors.length)errors.push('请填写至少一名学生。')
    return {records,errors}
  }
  const metrics=(s,n)=>{
    const who=s.students.find(x=>x.number===n)
    const valid=s.runs.filter(r=>r.number===n&&r.pass&&r.status==='done')
    const times=(who?.base||0)+valid.length,meters=(who?.baseM||0)+valid.reduce((v,r)=>v+r.meters,0)
    return {times,meters,complete:times>=s.rule.quota,percent:Math.min(100,Math.floor(100*times/s.rule.quota)),pending:s.runs.filter(r=>r.number===n&&r.status!=='done'&&r.pass).length}
  }
  const forDay=(s,n,date)=>s.runs.filter(r=>r.number===n&&r.date===date&&r.pass)
  const fixed=rule=>rule.school===pilot.id&&(!rule.map||rule.map.id==='main')
  const selected=rule=>fixed(rule)?pilot.zones:Array.isArray(rule.areas)?rule.areas:[...zones.filter(z=>rule.zones.includes(z.id)),...(rule.custom.length?[{id:'custom',name:'自定义区域',color:'#8859ce',pts:rule.custom}]:[])]
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  function contains(p,poly){
    let result=false
    for(let j=poly.length-1,i=0;i<poly.length;j=i++){
      const a=poly[i],b=poly[j]
      if(Math.abs(cross(a,b,p))<1e-7&&(p[0]-b[0])*(p[0]-a[0])<=1e-8&&(p[1]-b[1])*(p[1]-a[1])<=1e-8)return true
      if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])result=!result
    }
    return result
  }
  // 按线段与边界交点分段，重叠区域只算一次
  function portion(a,b,polygons){
    const cuts=[0,1]
    for(const poly of polygons)for(let j=poly.length-1,i=0;i<poly.length;j=i++){
      const c=poly[j],d=poly[i],x=cross(c,d,a),y=cross(c,d,b)
      if(x!==y&&x*y<=0&&cross(a,b,c)*cross(a,b,d)<=0)cuts.push(x/(x-y))
    }
    cuts.sort((a,b)=>a-b)
    let total=0
    for(let j=1;j<cuts.length;j++){
      const f=(cuts[j]+cuts[j-1])/2
      if(polygons.some(poly=>contains([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],poly)))total+=cuts[j]-cuts[j-1]
    }
    return Math.min(1,total)
  }
  function validPolygon(pts){
    if(pts.length<3||pts.length>32)return false
    let area=0
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length]
      area+=a[0]*b[1]-a[1]*b[0]
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<3)return false
      for(let j=i+2;j<pts.length;j++){
        if(i===0&&j===pts.length-1)continue
        const c=pts[j],d=pts[(j+1)%pts.length]
        const overlap=[0,1].every(n=>Math.max(a[n],b[n])>=Math.min(c[n],d[n])&&Math.min(a[n],b[n])<=Math.max(c[n],d[n]))
        if(overlap&&cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)return false
      }
    }
    return Math.abs(area)>800
  }
  function validate(r){
    if(fixed(r)&&(r.coverage!==100||r.zones.length!==1||r.zones[0]!=='track'||r.custom.length||r.geo&&!geo.matches(r)))throw Error('试点校园跑仅限塑胶田径场，须全程在场内。')
    if(r.school===pilot.id&&r.coverage!==100)throw Error('吕梁学院试点须全程在塑胶田径场内。')
    for(const [k,min,max] of [['min',100,20000],['fast',120,1200],['slow',120,1800],['start',0,1439],['end',0,1439],['coverage',1,100],['perDay',1,9],['quota',1,200]]){
      if(!Number.isInteger(r[k])||r[k]<min||r[k]>max)throw Error('请按提示范围填写数字，配速和时间要完整。')
    }
    if(r.fast>r.slow)throw Error('最快配速用时不能大于最慢配速。')
    if(r.start>=r.end)throw Error('结束时间需晚于开始时间。')
    if(!selected(r).length&&(r.map||!(r.school>=4)))throw Error('请至少选择一个有效区域。')
    if(r.custom.length&&!validPolygon(r.custom))throw Error('请标出至少 3 个不交叉的边界点。')
    return r
  }
  // 原始米数和秒数判定，界面四舍五入不改变结果
  function grade(r,run){
    const {meters,seconds,inside,start,number}=run
    const pace=meters>0?seconds*1000/meters:0,ratio=meters>0?inside/meters:0
    const end=start+(run.wall??seconds)/60
    const limited=r.school===pilot.id
    const inRange=limited?meters>0&&inside+1e-7>=meters:ratio*100+1e-7>=r.coverage
    const tests=[
      ['学籍',!!number&&number!=='guest',number&&number!=='guest'?'已绑定':'请先绑定学籍'],
      ['距离',meters>=r.min,'至少 '+km(r.min)+' km'],
      ['配速',pace>=r.fast-1e-9&&pace<=r.slow+1e-9,mmss(r.fast)+' – '+mmss(r.slow)+'/km'],
      ['时段',start>=r.start&&end<=r.end,stamp(r.start)+' – '+stamp(r.end)],
      ['区域',inRange&&(r.map?selected(r).length>0||!run.simulated&&geo.isFence(r.geo):!(r.school>=4)),limited?'全程在塑胶田径场内':'范围内至少 '+r.coverage+'%'],
      ['次数',(run.used||0)<r.perDay,'每日最多 '+r.perDay+' 次']
    ]
    if(!r.active)tests.unshift(['状态',false,'本校已暂停校园跑'])
    if(run.issue)tests.unshift(['记录',false,run.issue])
    const missing=tests.filter(x=>!x[1])
    const pass=missing.length===0
    const reason=pass?'全部条件已满足':missing.map(t=>t[0]==='距离'?'还差 '+Math.ceil(r.min-meters)+' 米':t[0]==='区域'?'有效区域里程不足':t[0]==='配速'?(pace>0&&pace<r.fast?'配速过快':pace>r.slow?'配速过慢':'等待配速'):t[0]==='时段'?'不在有效时段':t[0]==='次数'?'今日已达次数上限':t[2]).join(' · ')
    const outside=limited&&!inRange&&meters>0&&!run.issue
    return {pass,reason:outside?'含场外路段，仅计个人运动':reason,tests,ratio,pace}
  }
  function submit(s,run,at=Date.now()){
    const known=s.runs.find(x=>x.id===run.id)
    if(known)return known
    const data={...run,used:forDay(s,run.number,run.date).length}
    if(data.rule?.map&&data.rule.school!==s.id)throw Error('地图与当前学校不一致。')
    const polygon=!data.simulated&&geo.matches(data.rule)
    if(data.rule?.map?.custom&&!data.simulated&&!polygon)data.issue='校区地图尚未实测，仅计个人运动'
    if(!data.simulated&&data.rule?.geo?.kind==='polygon'&&!polygon)data.issue='定位跑区无效，仅计个人运动'
    if(s.id===pilot.id){
      if(data.rule?.school!==s.id)throw Error('校园跑标准与当前学校不一致。')
      validate(data.rule)
      if(!data.simulated&&!polygon)data.issue='田径场边界尚未实测，仅计个人运动'
    }
    const assessment=grade(data.rule,data)
    const row={...data,pass:assessment.pass,reason:assessment.reason,status:assessment.pass?'queued':'done',created:at,due:at+1200,tries:0}
    s.runs.unshift(row)
    return row
  }
  function drain(s,at=Date.now()){
    let dirty=false
    for(const r of s.runs){
      if(r.status==='done'||r.due>at)continue
      dirty=true
      if(s.offline){
        r.status='retry';r.tries++
        r.due=at+Math.min(60000,2000*2**Math.min(5,r.tries))+Math.floor(Math.random()*1200)
      }else{r.status='done';r.doneAt=at}
    }
    return dirty
  }
  function sync(i,force=false){
    const s=school(i)
    if(force)for(const r of s.runs)if(r.status!=='done')r.due=0
    if(!drain(s))return false
    write('school'+i,s)
    return true
  }
  return {schoolNames,schoolOrder,pilotId:pilot.id,zonesFor,read,write,persist,day,shift,weekday,km,mmss,stamp,minutes,pad,uid,copy,seed,seedNumber,school,change,bound,studentKey,lookup,bind,unbind,roster,metrics,forDay,zones,initialRule,selected,contains,portion,validPolygon,validate,grade,submit,drain,sync,failed:()=>failed}
})()
if(typeof module!=='undefined')module.exports=Academy
