// Bind physical keys so movement stays in the same place across input methods.
export const defaultBindings=Object.freeze({
  forward:'KeyW',forwardAlt:'ArrowUp',back:'KeyS',backAlt:'ArrowDown',
  left:'KeyA',right:'KeyD',turnLeft:'ArrowLeft',turnRight:'ArrowRight',
  walk:'KeyQ',jump:'Space',slide:'ShiftLeft',checkpoint:'KeyR',restart:'KeyG',
  pause:'KeyP',mute:'KeyM',skill:'KeyE'
});
const slots=Object.keys(defaultBindings);
const names={
  Space:'空格',ShiftLeft:'左 Shift',ShiftRight:'右 Shift',ControlLeft:'左 Ctrl',ControlRight:'右 Ctrl',
  ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Enter:'回车',Backspace:'退格',
  Home:'Home',End:'End',PageUp:'PgUp',PageDown:'PgDn',Insert:'Ins',Delete:'Del',
  Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',
  Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',
  NumpadAdd:'数字 +',NumpadSubtract:'数字 -',NumpadMultiply:'数字 ×',
  NumpadDivide:'数字 ÷',NumpadDecimal:'数字 .',NumpadEnter:'数字 ↵'
};
export function keyLabel(code){
  if(typeof code!=='string')return '';
  if(/^Key[A-Z]$|^Digit[0-9]$/.test(code))return code.slice(-1);
  if(/^Numpad[0-9]$/.test(code))return '数字 '+code.slice(-1);
  return Object.prototype.hasOwnProperty.call(names,code)?names[code]:'';
}
export function loadBindings(saved){
  const keys={...defaultBindings};
  for(const slot of slots){
    if(keyLabel(saved?.[slot]))keys[slot]=saved[slot];
  }
  // Keep older custom layouts that already used E for another action.
  if(!saved?.skill){
    const used=new Set(slots.filter(k=>k!=='skill').map(k=>keys[k]));
    keys.skill=Array.from('EFCTXZVBN1234567890',k=>/\d/.test(k)?'Digit'+k:'Key'+k).find(k=>!used.has(k));
  }
  return new Set(Object.values(keys)).size===slots.length?keys:defaultBindings;
}

// Swap occupied keys so every action remains reachable, even after a WASD swap.
export function rebind(keys,slot,code){
  if(!slots.includes(slot)||!keyLabel(code))return null;
  const other=slots.find(id=>keys[id]===code&&id!==slot);
  const next={...keys,[slot]:code};
  if(other)next[other]=keys[slot];
  return {next,other};
}
