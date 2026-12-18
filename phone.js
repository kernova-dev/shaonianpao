// 在电脑上只展示可交互的竖屏手机。真正的手机直接使用其原生状态栏和安全区域。
;(()=>{
  const outer=window.self===window.top
  if(outer)window.addEventListener('hashchange',()=>location.reload())
  if(outer&&location.hash==='#teacher'){
    Faculty.boot()
    return
  }
  const wide=()=>innerWidth>560&&!(navigator.maxTouchPoints>0&&matchMedia('(pointer: coarse)').matches&&innerWidth<780)
  const shell=outer&&wide()
  if(!outer){
    document.documentElement.classList.add('on-device')
    Student.start()
    return
  }
  if(!shell){
    Student.start()
    window.addEventListener('resize',()=>{if(wide()&&!matchMedia('(orientation: landscape) and (pointer: coarse)').matches) location.reload()})
    return
  }
  const src=Array.from(document.scripts).filter(s=>s.type!=='application/ld+json'&&s.parentElement===document.body).map(s=>s.outerHTML).join('\n')
  const doc='<!doctype html><html class="on-device" lang="zh-CN"><head>'+document.head.innerHTML+'</head><body><div id="app"></div><dialog id="sheet" aria-labelledby="sheetTitle"></dialog><div id="toast" role="status" aria-live="polite"></div>'+src+'</body></html>'
  document.documentElement.classList.add('stage-view')
  document.body.innerHTML=`<div class="desk">
  <div class="desk-panel">
    <div class="line brand"><img src="assets/logo.svg" alt=""><b>少年跑</b></div>
    <div class="desk-roles"><button class="chosen" data-quick="nav:0">${icon('CircleUserRound',17)}学生小程序</button><button data-quick="faculty">${icon('NotebookTabs',17)}教师端</button></div>
    <div class="desk-shortcuts">${[['guide','MapPinned','吕院校园指南'],['raceSetup','Flag','校园跑试跑'],['nav:6','Cat','宿舍与宠物'],['bind','School','学籍绑定'],['nav:2','UsersRound','同校约运动']].map(([action,symbol,label])=>`<button data-quick="${action}">${icon(symbol,18)}${label}${icon('ChevronRight',15,'push')}</button>`).join('')}</div>
    <p>独立演示 · 学籍与成绩均为模拟<br>两端数据仅在当前浏览器联动</p>
  </div>
  <div class="case">
    <div class="key-up"></div><div class="key-down"></div><div class="key-side"></div>
    <div class="display">
      <iframe allow="fullscreen; geolocation 'self'" title="少年跑手机原型"></iframe>
      <div class="status" aria-hidden="true">
        <b>18:32</b><span class="camera"></span>
        <svg viewBox="0 0 78 16" fill="currentColor">
          <rect x="0" y="9" width="3.4" height="5" rx="1"/><rect x="5" y="7" width="3.4" height="7" rx="1"/><rect x="10" y="4" width="3.4" height="10" rx="1"/><rect x="15" y="1.5" width="3.4" height="12.5" rx="1"/>
          <path d="M23 5Q32.5 -3 42 5L40 7.1Q32.5 .8 25 7.1ZM26.3 8.5Q32.5 3.4 38.7 8.5L36.6 10.7Q32.5 7.4 28.4 10.7ZM29.8 12Q32.5 9.7 35.2 12L32.5 15Z"/>
          <rect x="47" y="1.5" width="26" height="13" rx="4" fill="none" opacity=".58" stroke="currentColor"/><rect x="49" y="3.5" width="21" height="9" rx="2.4"/><path d="M74.5 5.5q4 2.5 0 5Z"/>
        </svg>
      </div>
      <div class="indicator"></div>
    </div>
  </div></div>`
  const frame=document.querySelector('iframe')
  frame.srcdoc=doc
  document.querySelectorAll('[data-quick]').forEach(btn=>btn.onclick=()=>{
    if(btn.dataset.quick==='faculty')location.hash='teacher'
    else frame.contentWindow.jumpToDemo?.(btn.dataset.quick)
  })
  const next=location.hash.slice(1)
  if(next)frame.addEventListener('load',()=>frame.contentWindow.jumpToDemo?.(next),{once:true})
  function layout(){
    if(!wide()){location.reload();return}
    const z=Math.min(1.3,(innerHeight-26)/890,(innerWidth-22)/428)
    document.querySelector('.case').style.transform='scale('+z+')'
  }
  addEventListener('resize',layout)
  layout()
})()
