// 校园圈的匹配规则。候选资料是虚构数据，不生成真实学生信息。
const Matching = (() => {
  const pilot=typeof module!=='undefined'?require('./luliang.js'):Luliang
  const schools = [
    {name:'南川大学', short:'南川', icon:'School', grounds:['东操场','南区篮球场','东区足球场'], point:['看台下的白线','3 号场北边长椅','西侧看台入口']},
    {name:'星海理工大学', short:'星海', icon:'Waves', grounds:['星海田径场','海棠篮球场','西区足球场'], point:['主席台前的白线','1 号场旁的记分牌','南侧看台入口']},
    {name:'青禾大学', short:'青禾', icon:'Sprout', grounds:['青禾运动场','北苑篮球场','南苑足球场'], point:['观众席下的白线','2 号场东边长椅','北侧看台入口']},
    pilot.school
  ]
  const sports=[
    {name:'跑步',verb:'跑步',image:'sneaker',formats:['双人跑','四人跑'],sizes:[2,4],minutes:25,
      habits:['轻松跑','安静跑','散步'],notes:['各跑各的，最后一起走一圈。','不聊天也没关系，集合时挥挥手。','晚饭后出来走走，不设距离目标。']},
    {name:'篮球',verb:'打球',image:'basketball',formats:['3 对 3','5 对 5'],sizes:[6,10],minutes:60,
      habits:['休闲局','新手局','进阶局'],notes:['半场轮换，有人带球，打累了可以休息。','刚开始打球也欢迎，先从传球练起。','带好深浅两色上衣，现场分队。']},
    {name:'足球',verb:'踢球',image:'football',formats:['5 人制','7 人制','11 人制'],sizes:[10,14,22],minutes:60,
      habits:['休闲局','新手局','进阶局'],notes:['一起踢一会儿，轮流守门，不记比分。','欢迎第一次上场的同学，先练短传。','现场分队，记得带好护腿板。']}
  ]
  // 晚间保留原有顺序，其他时段在筛选页分组展示
  const slots=[1080,1110,1140,1170,1200,1230,1260,1290,390,420,450,480,540,600,690,720,750,780,900,960,990,1020,1050]
  const identities=[
    ['松果','TreePine','#09815d','#d9f5e7'],['橘子','Citrus','#cf670b','#ffebc9'],
    ['海风','Wind','#2963bd','#ddecff'],['月亮','Moon','#8353c6','#f0e6ff'],
    ['麦芽','Sprout','#487f0c','#eaf8c6'],['日落','Sunset','#cc5060','#ffe5e4'],
    ['白鲸','Fish','#057389','#d0f5fc'],['雪松','Snowflake','#277698','#d7edff'],
    ['春雨','Umbrella','#ab517e','#ffe0ec'],['海星','Star','#b87000','#ffefb9'],
    ['山雀','Bird','#337b49','#e2f5e1'],['山谷','Mountain','#296f79','#daf4ef'],
    ['贝壳','Shell','#994e31','#ffe6d2'],['晴天','Sun','#c96803','#ffeab9'],
    ['小帆','Sailboat','#4662b5','#dfe7ff'],['云朵','Cloud','#5263b4','#e4e9ff']
  ]
  const defaults = sport=>({sport,format:0,habit:0,start:1200,host:false,need:sport===0?1:2})
  const capacity = q=>sports[q.sport].sizes[q.format]
  const duration = q=>sports[q.sport].minutes
  const overlaps = (a,b)=>(!a.date||!b.date||a.date===b.date)&&a.start<b.start+duration(b)&&b.start<a.start+duration(a)
  const conflict = (q,rooms)=>rooms.find(r=>r.status==='active' && overlaps(q,r))
  function alias(seed,index) {
    const [label,icon,tone,bg]=identities[(seed*3+index*5)%identities.length]
    return {label:label+String((seed*17+index*11)%90+10),icon,tone,bg}
  }
  // 一个时段中可能同时存在「球队找人」和「散人找队」两类供给。
  function fixtures() {
    const pool=[]
    schools.forEach((s,school)=>sports.forEach((sp,sport)=>{
      for(const start of slots){
        if(start===1290)continue
        for(const format of sp.sizes.keys()){
          const cap=sp.sizes[format]
          const alternatives=school===pilot.id&&sport!==2?2:1
          for(let n=0;n<3*alternatives;n++){
            // 21:00 只剩少量候选，21:30 为空，供试验人数不足与改时间
            if(start===1260&&n%3>0)continue
            const habit=(school+n+start/30+sport)%3
            const base=school+'-'+sport+'-'+start+'-'+format+'-'+n
            const row={school,sport,from:start,to:start+sp.minutes,format,habit,area:(school+n)%3}
            if(school===pilot.id)row.venue=sport===2?format:Math.floor(n/3)
            pool.push({...row,id:'g'+base,group:true,seats:1,roster:Array.from({length:cap-1},(_,i)=>'g'+base+'#'+i)})
            const want=start===1260?1:sport===2?cap-1:Math.max(2,Math.ceil((cap+1)/3))
            for(let j=0;j<want;j++)pool.push({...row,id:'p'+base+'#'+j,group:false,seats:1})
          }
        }
      }
    }))
    return pool
  }
  const sample=fixtures()
  function search(q,school,blocked=[],pool=sample){
    const need=q.host?q.need:1
    const cap=capacity(q)
    if(need<1||need>=cap||!Number.isInteger(need))return []
    // 新地图依照同一套虚构时段生成本校区、本场地的独立候选
    if(q.where&&pool===sample){
      if(!q.where.startsWith(school+'/'))return []
      const local=id=>q.where+'/'+id
      pool=sample.filter(x=>x.school===0&&x.sport===q.sport&&x.format===q.format&&x.from===q.start)
        .map(x=>({...x,school,where:q.where,id:local(x.id),roster:x.roster?.map(local)}))
    }
    const eligible=pool.filter(x=>x.school===school && x.sport===q.sport && x.format===q.format &&
      (!x.date||x.date===q.date) &&
      (q.where?x.where===q.where:!x.where&&(school!==pilot.id||pilot.venueIndex(x)===pilot.venueIndex(q))) &&
      x.from<=q.start && x.to>=q.start+duration(q) && x.group===!q.host && x.seats>=1 &&
      !blocked.includes(x.id) && !(x.roster||[]).some(id=>blocked.includes(id)) &&
      (!x.group||x.roster.length+1===cap) &&
      // 跑步严格匹配。新手局和休闲局兼容，进阶局单独匹配。
      (x.habit===q.habit || q.sport!==0 && x.habit!==2 && q.habit!==2))
    eligible.sort((a,b)=>Math.abs(a.habit-q.habit)-Math.abs(b.habit-q.habit))
    if(!q.host)return eligible.map(x=>({ids:x.roster, habit:x.habit, source:x.id, area:x.area}))
    if(eligible.length<need)return []
    const results=[]
    for(let offset=0;offset<Math.min(3,eligible.length);offset++){
      const people=[...eligible.slice(offset),...eligible.slice(0,offset)].slice(0,need)
      const ids=people.map(p=>p.id)
      if(new Set(ids).size!==need || results.some(r=>r.ids.every(id=>ids.includes(id)))) continue
      results.push({ids,habit:q.habit,source:'host',area:offset})
    }
    return results
  }
  function compose(q,school,choice,seed){
    const cap=capacity(q), known=q.host?cap-q.need:1
    if(choice.ids.length+known!==cap||new Set(choice.ids).size!==choice.ids.length) throw Error('人数与约局规格不一致')
    const all=Array.from({length:known},(_,i)=>'own'+i).concat(choice.ids)
    return {...q,school,habit:choice.habit,seed,known,area:choice.area,status:'active',
      members:all.map((id,i)=>({id,...alias(seed,i+(i>=known?(choice.area||0)*17:0))})),messages:[],follows:[],here:false}
  }
  return {schools,sports,slots,defaults,capacity,duration,conflict,overlaps,search,compose,alias}
})()
if(typeof module!=='undefined')module.exports=Matching
