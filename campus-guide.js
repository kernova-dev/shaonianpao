// 吕梁学院新校区的地图、场地和资料入口。地图全图与局部视图共享同一绘图坐标
const CampusGuide=(()=>{
  const L=Luliang
  const strip=()=>act('lluGuide',icon('Map',18)+'<b>吕院校园指南</b><span>试点演示</span><small class="push">看地图和场地</small>'+icon('ChevronRight',15),'llu-strip')
  const textPin=(name,x,y,cls='')=>`<span class="llu-map-text ${cls}" style="left:${x}%;top:${y}%">${name}</span>`
  const captions=[
    ['北篮球场',30,11],['文体馆',43,11],['凤凰餐厅',79,29],['怡丁轩',32,32],
    ['综合训练馆',14,33],['综合楼',69,44],['英雄广场',41,59],
    ['实验楼',22,71],['文达苑',81,90],['南门',43,96]
  ]
  const exploreLabels=()=>captions.filter(row=>['英雄广场','文达苑','南门','北篮球场','综合楼'].includes(row[0])).map(a=>textPin(...a)).join('')
  function map(i,cls,alt,svg,extra=''){
    const [left,top,w,h]=L.crops[i]
    const style=`width:${L.width/w*100}%;height:${L.height/h*100}%;left:${-left/w*100}%;top:${-top/h*100}%`
    const legend=cls.includes('thumbnail')||cls.includes('race-map')?'':`<span class="llu-map-note">示意路线 · 非导航</span>`
    return `<div class="${cls} llu-crop llu-crop-${i}" style="aspect-ratio:${w}/${h}" role="img" aria-label="${alt}" ${extra}>
      <div class="llu-plane" style="${style}">${pic('llu-map','route-base')}${svg}</div>${legend}
    </div>`
  }
  function trackHighlight(){
    const points=L.zones[0].pts.map(p=>p.map(f=>f.toFixed(2)).join(',')).join(' ')
    return `<svg class="llu-zone" viewBox="0 0 1080 1480"><polygon points="${points}" fill="#00ad8336" stroke="white" stroke-width="13"/><polygon points="${points}" fill="none" stroke="#008356" stroke-width="8"/></svg>`
  }
  function campusMap(teacher=false){
    return `<div class="llu-full ${teacher?'llu-f-map':''}">
      ${pic('llu-map','','吕梁学院新校区示意图，上北下南，田径场位于西北侧')}
      ${trackHighlight()}
      ${captions.map(a=>textPin(...a)).join('')}
      ${L.landmarks.map(({name,x,y},i)=>{
        const label=i===1?'田径场':name
        return teacher?textPin(label,x,y,i===1?'llu-turn':''):act('lluSpot:'+i,label,'llu-pin '+(i===spot?'current':'')+(i===1?' track':''),`style="left:${x}%;top:${y}%" ${pressed(i===spot)}`)
      }).join('')}
      <span class="llu-map-note">新校区示意图 · 非导航</span></div>`
  }
  function venueButtons(q){
    return `<div class="llu-venues" role="group" aria-label="运动场地">${icon('MapPin',15)}
      ${L.venues[q.sport].map(([name],i)=>act('venue:'+i,q.sport===2?sports[2].formats[i]:name,selected(L.venueIndex(q)===i),pressed(L.venueIndex(q)===i))).join('')}
      ${act('lluTab:1','场地指南'+icon('ChevronRight',13),'llu-info push')}</div>`
  }
  const locations=[
    ['逸夫图书馆','下自习，过英雄广场，向北去田径场。'],
    ['塑胶田径场','校园跑唯一有效区。需全程在跑道外沿内，并满足其余演示条件。'],
    ['弘智楼','下课后，从弘智楼往南走过弘礼楼，绕南区来到田径场。'],
    ['弘礼楼','在两座楼前的小路走一圈，给下一节课留点时间。'],
    ['南篮球场','从南门走到球场，顺便在同校圈里凑一局。'],
    ['文华苑','约上室友，经过怡丁轩餐厅再去田径场。']
  ]
  let spot=1
  function guideCard(){
    const [title,desc]=locations[spot]
    return `<div class="llu-place"><div><b>${title}</b><span>${spot===1?'校园跑':'个人探索'}</span></div><p>${desc}</p>
      <div class="llu-actions">${act('rPlan:'+spot,'预演路线 · '+CampusRoutes.describe(spot).km+' km','secondary')+
      (spot===1?act('raceSetup','体验试跑','primary'):spot===4?act('lluMeet:10','约篮球','primary'):act('lluExplore:'+spot,'去点亮','primary'))}</div>
      </div>`
  }
  function venueList(){
    if(CampusStudent.managed())return act('cmMap','查看已发布场地与约运动','primary wide')
    return `<div class="llu-grounds">${L.venues.map((group,j)=>`<div>
      <div class="line">${pic(sports[j].image)}<h3>${sports[j].name}</h3><small class="push">${['同频跑 · 轻松出发','弘毅杯 · 篮球记忆','砺锋杯 · 足球记忆'][j]}</small></div>
      ${group.map(([title,,desc],k)=>act('lluMeet:'+(j*10+k),`<span><b>${title}</b><small>${desc}</small></span><strong>找搭子 ${icon('ChevronRight',14)}</strong>`)).join('')}
    </div>`).join('')}</div><p class="fine">模拟约局仅在本机生成，不预订场地。球场开放情况请以校方当日安排为准。</p>`
  }
  function sources(){
    return `<div class="llu-sources"><div class="llu-origin">${pic('llu-campus','','吕梁学院主题插画')}
      <b>吕梁学院</b><span>弘毅行知</span></div>
      <p>山西省吕梁市离石区学院路 1 号</p>
      <p>少年跑独立制作的试点演示。校名、地标和场馆参考公开资料，插画按校园布局重绘。示意路线和距离未经实测，不能用于导航。</p>
      <p>仅塑胶田径场内的模拟跑参与校园跑判定。学籍、成绩、场地约局均为虚构，学期目标参考历史大纲，当前要求请以学校通知为准。</p>
      <details><summary>查看 15 个教学系（院）</summary><div>${L.departments.map(d=>`<span>${d}</span>`).join('')}</div></details>
      <h3>校方公开资料</h3>
      ${L.sources.map(([name,info,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer"><span><b>${name}</b><small>${info}</small></span>${icon('ArrowUpRight',17)}</a>`).join('')}
      </div>`
  }
  function open(tab=0){
    if(!isLlu())return schoolPicker()
    modal('吕梁学院 · 新校区',`<div class="llu-tabs">${['校园地图','运动场地','资料说明'].map((n,i)=>act('lluTab:'+i,n,selected(tab===i),pressed(tab===i))).join('')}</div>
      ${tab===0?`<div id="lluExplorer">${campusMap()}${guideCard()}</div>`:tab===1?venueList():sources()}`,'llu-guide')
  }
  Object.assign(actions,{
    lluGuide:()=>{spot=1;open()},lluTab:open,
    lluSpot:i=>{
      spot=i
      $('#lluExplorer').innerHTML=campusMap()+guideCard()
      $('.llu-place').scrollIntoView({block:'nearest'})
    },
    lluExplore:i=>{focusLandmark=i;go(1)},
    lluMeet:n=>{
      if(CampusStudent.managed())return CampusStudent.map()
      const sport=Math.floor(n/10),v=n%10
      query={...Matching.defaults(sport),start:query.start,date:query.date,venue:v,format:sport===2?v:0}
      go(0);$('#matchPanel').scrollIntoView({block:'center'})
    }
  })
  return {strip,open,venueButtons,map,campusMap,trackHighlight,exploreLabels}
})()
