import {climbAngleDefaults,minClimbAngle,maxClimbAngle} from './physics.js';

// The point at the foot of the diagram is the player. Angles are measured
// from the wall normal, so the full sector spans twice the slider value.
export function climbSector(degrees){
  const angle=degrees*Math.PI/180;
  const x=92*Math.sin(angle),y=118-92*Math.cos(angle);
  return `M170 118L${170-x} ${y}A92 92 0 0 1 ${170+x} ${y}Z`;
}

const modes={transferClimbAngle:'蹬墙换墙',climbAngle:'平地攀爬',runToClimbAngle:'跑墙转攀爬'};
const diagram=`
  <svg viewBox="0 0 340 130" aria-hidden="true">
    <defs><pattern id="wallHatch" width="6" height="7" patternUnits="userSpaceOnUse">
      <path d="M0 7L6 0" stroke="#e4e2d7" stroke-opacity=".55"/>
    </pattern></defs>
    <path d="M40 7H295V14H40Z" fill="url(#wallHatch)"/>
    <path d="M40 14H295" stroke="#faf8ef" stroke-width="2"/>
    <text x="305" y="16" font-size="13" fill="#faf8ef">墙面</text>
    <path d="M78 118A92 92 0 0 1 262 118Z" fill="white" fill-opacity=".82" stroke="white"/>
    <path id="climbSector" fill="#ffce27" stroke="#dfaa0a" stroke-width="1.2"/>
    <path d="M170 118V66M170 42V15" stroke="#3a331e" stroke-dasharray="4 4"/>
    <path class="climbLeader" d="M170 66V42M170 54H196" fill="none" stroke="#54441f"/>
    <text class="climbLabel" x="170" y="59" text-anchor="middle" font-size="15"
      font-weight="600" fill="#302409" style="text-shadow:none">视角</text>
    <circle cx="170" cy="118" r="5" fill="#191e1c" stroke="#fff" stroke-width="2"/>
  </svg>`;

const markup=`
  <style>
    #climbSetting{margin:.45em 0 .7em;padding:.2em 0;border-block:1px solid #ebd69d40;letter-spacing:.06em}
    #climbSetting svg{display:block;width:min(100%,360px);margin:0 auto}
    .climbLeader{display:none}
    #climbSector[data-narrow=true]~.climbLeader{display:block}
    #climbSector[data-narrow=true]~.climbLabel{transform:translateX(46px)}
    @media(max-height:480px),(max-width:480px){#climbSetting svg{max-width:300px}}
    #climbSetting output{width:auto;font:500 1.13em var(--title-font);font-variant-numeric:tabular-nums;color:#ffda64}
    .climbModes{display:flex;margin:.25em 0 .7em;background:#0b100f55;border-radius:5px}
    .climbModes button{flex:1;font-size:.92em;color:var(--dim);min-height:38px}
    .climbModes [aria-pressed=true]{border-radius:5px;color:#ffdc7c;background:#ebce7f21;box-shadow:inset 0 0 0 1px #ebce7f60}
    .climbControl,.climbNote{display:flex;align-items:center;justify-content:space-between}
    .climbControl button{width:42px;font:1.3em var(--title-font)}
    #dialog #climbRange{flex:1;min-width:0;height:32px;touch-action:none;accent-color:#ffce27}
    .climbNote{font-size:.83em;letter-spacing:.03em;color:var(--dim);gap:.5em}
    .climbNote button{white-space:nowrap;color:#f4d79b}
  </style>
  <div class="setting"><span>垂直攀爬触发角度</span><output for="climbRange"></output></div>
  <div class="climbModes" role="group" aria-label="攀爬触发方式">
    ${Object.entries(modes).map(([key,label])=>`<button data-angle="${key}">${label}</button>`).join('')}
  </div>
  ${diagram}
  <div class="climbControl">
    <button aria-label="减小 0.1 度">−</button>
    <input id="climbRange" type="range" min="${minClimbAngle}" max="${maxClimbAngle}" step="0.1">
    <button aria-label="增大 0.1 度">+</button>
  </div>
  <div class="climbNote"><span>黄色为攀爬范围，±${minClimbAngle}° 至 ±${maxClimbAngle}°</span><button>重置角度</button></div>`;

export function bindClimbSettings(root,page){
  root.innerHTML=markup;
  const tabs=root.querySelectorAll('[data-angle]');
  const slider=root.querySelector('#climbRange');
  const output=root.querySelector('output');
  const sector=root.querySelector('#climbSector');
  const [less,more]=root.querySelectorAll('.climbControl button');
  let key='transferClimbAngle';
  function render(){
    const degrees=page.settings[key];
    const value='±'+degrees.toFixed(1)+'°';
    slider.value=degrees;
    slider.setAttribute('aria-valuetext',value);
    output.textContent=value;
    sector.setAttribute('d',climbSector(degrees));
    // Below 17° the label no longer fits between the two rays.
    sector.setAttribute('data-narrow',degrees<17);
    less.disabled=degrees<=minClimbAngle;
    more.disabled=degrees>=maxClimbAngle;
  }
  function select(mode){
    key=mode;
    for(const tab of tabs)tab.setAttribute('aria-pressed',tab.dataset.angle===key);
    const label={transferClimbAngle:'蹬墙换墙垂直攀爬',climbAngle:modes.climbAngle,runToClimbAngle:'跑墙转垂直攀爬'};
    slider.setAttribute('aria-label',label[key]+'触发角度');
    render();
  }
  function change(value){
    page.set(key,value);
    render();
  }
  for(const tab of tabs)tab.onclick=()=>select(tab.dataset.angle);
  slider.oninput=()=>change(+slider.value);
  less.onclick=()=>change(+slider.value-.1);
  more.onclick=()=>change(+slider.value+.1);
  root.querySelector('.climbNote button').onclick=()=>change(climbAngleDefaults[key]);
  select(key);
}
