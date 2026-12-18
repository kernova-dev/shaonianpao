// 麦芽，独立绘制的橘猫。眼睛、尾巴、帽子和颈饰分别渲染
const Kitten=(()=>{
 let serial=0
 const hats=['不戴帽子','小嫩芽','棒球帽','星光皇冠']
 const necks=['不戴颈饰','湖蓝方巾','樱桃领结','金牌']
 const places=['晴日小院','薄暮小院','星光小院']
 const decors=['空草坪','野餐垫','小帐篷','花与长椅']
 function draw(g,hp=60,simple=false){
  const id='kit'+(++serial),asleep=!g.alive,drowsy=hp<30||asleep,joy=hp>=85
  const ears=`<path d="M39 85Q34 60 43 28Q49 12 79 44Q105 33 134 43Q164 14 171 30Q182 51 176 87Z" fill="#ffab41"/>
  <path fill="#ff9082" stroke="#de7339" stroke-width="2" d="M47 63L50 36Q54 31 71 49ZM144 49Q160 31 164 37L169 66Z"/>`
  const hat=[
   '',
   '<path d="M111 46Q116 27 107 18" fill="none" stroke="#347e39" stroke-width="5"/><path d="M111 28Q86 29 83 10Q104 6 111 28Z" fill="#92d733" stroke="#477737"/><path d="M111 29Q114 6 138 9Q134 30 111 29Z" fill="#57c562" stroke="#347737"/><path d="M88 13L100 18" stroke="#d3fd83" stroke-width="3"/>',
   '<g transform="rotate(-10 100 50)"><path d="M56 56Q58 15 97 14T147 49Z" fill="#069c6a"/><path d="M60 47Q89 27 143 43L181 53Q190 61 171 63L133 56L56 61Z" fill="#46c485"/><path d="M100 14Q116 18 116 38" stroke-width="2" fill="none"/><circle cx="98" cy="14" r="4" fill="#f8d974"/><path d="M78 30l8 7 10-12" fill="none" stroke="white" stroke-width="4"/></g>',
   '<path d="M77 49L65 15L93 30L107 6L124 29L151 15L140 48Q110 39 77 49Z" fill="#ffd850"/><path d="M106 20l8 11-8 8-7-9Z" fill="#ff7947" stroke="#c86927" stroke-width="1.5"/>'
  ][g.hat||0]
  const neck=[
   '',
   '<path d="M70 132Q102 146 143 131L114 164Q109 170 102 164Z" fill="#249cd7"/><path d="M77 140l30 19 15-12" fill="none" stroke="#bdefff" stroke-width="3"/>',
   '<path d="M110 146Q74 116 84 159Q93 164 110 148Q143 168 137 140Q135 129 110 146" fill="#f74741"/><circle cx="109" cy="146" r="8" fill="#ff9d55"/>',
   '<path d="M83 134L107 161L133 134" fill="none" stroke="#138584" stroke-width="7"/><circle cx="108" cy="164" r="16" fill="#ffcc32"/><path d="M104 161L110 156V172" fill="none" stroke="#fff5a6"/>'
  ][g.neck||0]
  const eyes=[79,137].map(x=>drowsy||joy?
   `<path d="M${x-9} 94q9 ${joy?-13:11} 18 0" stroke-width="5" fill="none"/>`:
   `<ellipse class="cat-eye" cx="${x}" cy="92" rx="7" ry="10" fill="#38251f" stroke="none"/><circle cx="${x+2}" cy="88" r="2.7" stroke="none" fill="#fff"/>`).join('')
  return `<svg class="kitten${asleep?' asleep':''}${simple?' simple':''}" viewBox="0 0 220 214" role="img" aria-label="宿舍橘猫，${asleep?'等待重生':drowsy?'打瞌睡':joy?'开心':'精神不错'}">
  <defs><linearGradient id="${id}a" x2="0.14" y2="1"><stop stop-color="#ffd264"/><stop offset=".92" stop-color="#fa9332"/></linearGradient></defs>
  <ellipse cx="111" cy="193" rx="81" ry="11" fill="#554323" opacity=".19"/>
  <g stroke="#653820" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
   <g class="cat-tail">
    <path d="M147 178Q188 184 188 148Q188 125 202 134Q216 158 192 184Q170 203 142 195Z" fill="url(#${id}a)"/>
    <path d="M188 149Q187 127 200 132Q208 136 206 151Z" fill="#fff1d0" stroke="none"/>
    <path d="M189 159l13 4M181 173l9 11" stroke="#d7752b" stroke-width="6"/>
   </g>
   <path d="M70 118Q43 145 55 179Q58 196 111 191Q172 196 164 164Q158 131 142 114Z" fill="url(#${id}a)"/>
   <path d="M72 187Q73 141 105 142T145 187" fill="#fff4d8" stroke="none"/>
   <path d="M81 158Q84 166 74 177M134 158Q128 168 142 176" stroke-width="3.4" fill="none"/>
   <path d="M60 171C32 153 31 195 56 195H73Q84 189 75 180Z M150 173Q159 151 174 166Q188 192 161 195H142Q131 188 142 178Z" fill="#fff0ce"/>
   <path d="M81 170C71 185 75 196 89 196Q105 196 98 177M134 170C144 185 140 196 126 196Q111 196 117 177" fill="#fff3d7"/>
   <path d="M54 182l-1 6M62 183l-1 6M163 182l1 6M156 183l1 6" fill="none" stroke="#f9b884" stroke-width="3"/>
   ${neck}
   <g class="cat-head">
    ${ears}
    <path d="M44 66Q63 36 108 37Q156 36 173 66Q190 88 180 115Q171 142 108 142Q45 142 35 113Q26 88 44 66Z" fill="url(#${id}a)"/>
    <path d="M41 104Q50 93 70 108Q91 119 99 89Q108 73 117 90Q125 118 144 108Q166 96 177 104Q175 137 108 139Q42 138 41 104" fill="#fff7de" stroke="none"/>
    <path d="M87 44Q91 67 96 62L96 42M102 41Q105 76 112 65L116 41M123 43L123 60Q128 68 133 45M39 78Q68 82 44 89L35 88M180 78Q151 82 177 89L183 88" fill="#d9702c" stroke="none"/>
    <path d="M62 62Q73 52 87 50" stroke="#ffe8a0" fill="none" stroke-width="6"/>
    <g stroke="#433024">${eyes}
     <path d="M103 100Q108 97 113 100Q108 106 103 100Z" fill="#874738" stroke-width="2"/>
     ${asleep?'':joy?'<path d="M97 108Q108 113 119 108Q114 130 103 120Z" fill="#ff8a84" stroke-width="3"/>':'<path d="M96 109Q102 116 108 106Q114 116 121 109" fill="none" stroke-width="3"/>'}
    </g>
    <g fill="#ff9c89" stroke="none"><ellipse cx="62" cy="106" rx="10" ry="5"/><ellipse cx="154" cy="106" rx="10" ry="5"/></g>
    <path d="M48 100L26 95M49 109L24 113M167 100L189 95M166 109L191 113" stroke-width="2.5"/>
    ${hat}
   </g>
  </g></svg>`
 }
 function stage(g,st,mini=false){
  return `<div class="pet-scene place-${g.place} ${mini?'tiny-scene':''}">
   ${pic('garden','pet-sky','宿舍的草坪和小屋')}
   ${g.place===2?'<span class="stars"></span>':''}
   ${g.decor===1?'<i class="picnic"></i>':g.decor===2?pic('tent','pet-tent'):g.decor===3?pic('flowers','pet-flowers')+pic('bench','pet-bench'):''}
   ${draw(g,st.hp,mini)}
   ${!g.alive?'<b class="pet-ghost">等待重生</b>':''}
  </div>`
 }
 return {draw,stage,hats,necks,places,decors}
})()
