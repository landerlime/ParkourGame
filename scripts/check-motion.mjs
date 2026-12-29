// Read-only verification of movement settings in a v4 script cache.
// This checks parameters and selected instruction sites. No script is executed.
import {readFileSync,statSync} from 'node:fs';
import {tune as t} from '../src/physics.js';

const path=process.argv[2];
if(!path||statSync(path).size>16*1024*1024)throw Error('请指定本地脚本缓存文件，大小不超过 16 MiB');
const data=readFileSync(path);
const u32=p=>data.readUInt32LE(p);
if(data.length<100||u32(16)!==4)throw Error('脚本缓存版本不匹配');

// Cache names here are length-prefixed, with the NUL outside the length.
function* records(name){
  const str=Buffer.from(name+'\0');
  for(let at=data.indexOf(str);at!==-1;at=data.indexOf(str,at+1)){
    if(at>=4&&u32(at-4)===str.length-1)yield at+str.length;
  }
}
// Settings share a 12-byte type tag. Verify its layout and require a
// consistent tag across all fields, regardless of the namespace prefix.
let settingType;
function setting(name){
  const fields=[...records(name)].filter(p=>p+69<=data.length&&u32(p)===12&&
    /^[A-Za-z_]\w{6}Tweak\0$/.test(data.toString('latin1',p+4,p+17))&&u32(p+49)===81&&u32(p+57)===1);
  if(fields.length!==1)throw Error('无法确认配置项 '+name);
  const type=data.toString('latin1',fields[0]+4,fields[0]+16);
  settingType??=type;
  if(type!==settingType)throw Error('配置项类型不一致 '+name);
  const v=data.readDoubleLE(fields[0]+61);
  if(!Number.isFinite(v))throw Error('数值无效 '+name);
  return v;
}

// Verify the length and return instruction before reading operands.
function routine(name,words,header=60,pop=2,flags=32){
  const starts=[...records(name)].map(p=>p+header).filter(p=>p+4+4*words<=data.length&&
    u32(p-4)===flags&&u32(p)===words&&u32(p+words*4)===(pop<<16|10));
  if(starts.length!==1)throw Error('函数版本不匹配 '+name);
  return starts[0]+4;
}
function immediates(name,words){
  const first=routine(name,words),values=[];
  for(let p=first;p+12<=first+4*words;p+=4){
    // Candidate double constants from PshC8 or SetV8. Only report
    // independently checked values from the whitelist below.
    if((data[p]===47||data[p]===78)&&data[p+1]===0)values.push(data.readDoubleLE(p+4));
  }
  return values;
}

const rejoinTimeout=setting('WALLRUN_JUMP_SAME_DIRECTION_TIMEOUT');
const checks={
  PERFECT_HOP_WINDOW:t.perfectPress,
  JUMP_BUFFER_TIME_WALLRUN:t.wallBuffer,
  BUNNY_HOP_BUFFER_PRESERVED_BOOST_MULTIPLIER:t.boostRetention,
  BUNNY_HOP_BUFFER_MAX_SPEEDBOOST:t.boostLimit*100,
  BUNNY_HOP_GROUND_DECAY_SPEED:t.groundDecay,
};
console.log('动作参数  缓存值  当前值');
for(const [name,current] of Object.entries(checks)){
  const v=setting(name);
  console.log(name,v,current);
  if(Math.abs(current-v)>1e-6)process.exitCode=1;
}
console.log('已核对的函数常量');
for(const [name,words,expected] of [
  ['CalculateMaxSpeed',636,[.1,.8]],
  ['GradeBufferedHop',188,[.1,.034,.066,.6]],
  ['SlideStart',175,[1.5]],
  ['SlideUpdate',999,[-.5,-.25,-.1,5]],
  ['LandingShake',167,[800,1500,2100]],['CameraTick',115,[15,.8]],
  ['GetTiltInput',46,[-3,3]],
]){
  const found=immediates(name,words);
  const matching=expected.map(n=>found.find(value=>value===n||value===Math.fround(n)));
  if(matching.includes(undefined))throw Error('常量不匹配 '+name);
  console.log(name,...matching);
}

// Resolve these call sites by name in the cache, not by assuming a constant
// script function index or by searching for a float anywhere in the file.
function matches(p,expected){
  const op=data.readUInt16LE(p);
  if(typeof expected==='number')return (op===47||op===78)&&data.readDoubleLE(p+4)===expected;
  if(expected==='mode 3')return op===54&&u32(p+4)===3; // CMPIi
  if(expected==='u'||expected==='ū'){
    // PGA points to a UTF-8 literal. Resolve this operand's own reference.
    const value=Buffer.from(expected),len=Buffer.alloc(4);
    len.writeUInt32LE(value.length);
    return op===98&&data.includes(Buffer.concat([data.subarray(p+4,p+12),len,value,Buffer.of(0)]));
  }
  if(expected==='>')return op===22;  // TP, TS and TNP after a numeric comparison
  if(expected==='<')return op===20;
  if(expected==='<=')return op===23;
  for(const end of records(expected)){
    const name=end-expected.length-1;
    if(op===79||op===178||op===184){
      // LoadRObjR uses a full word for the member offset, unlike LoadThisR.
      const field=op===184?u32(p+4):data.readUInt16LE(p+2);
      if(name>=8&&u32(end)===u32(p+(op===184?8:4))&&u32(name-8)===2*field)return true;
      continue;
    }
    if(name<12||u32(name-8)!==420)continue;
    const ref=data.subarray(name-12,name-4);
    if(op===61&&data.subarray(p+4,p+12).equals(ref))return true;
    if(op===9||op===139){
      const entry=Buffer.concat([data.subarray(p+4,p+8),ref]);
      if(data.indexOf(entry)!==-1)return true;
    }
  }
  return false;
}
function verify(signature,sites){
  const start=routine(...signature);
  for(const [offset,expected] of Object.entries(sites)){
    if(offset>=signature[1]||!matches(start+4*offset,expected))
      throw Error(signature[0]+' 指令不匹配 @'+offset+' '+expected);
  }
  console.log(signature[0],Object.values(sites).join(' · '));
}
console.log('速度表选项、速度向量及单位');
verify(['GetDisplaySpeed',19,60,2,36],{3:'bUseHorizontalSpeedometer',10:'CurrentPlayerHorizontalSpeed',14:'CurrentPlayerSpeed'});
verify(['GetSpectatedDisplaySpeed',195,60,2,36],{34:'bUseHorizontalSpeedometer',52:0,
  56:'CurrentGhostRawSpeed',64:'CurrentGhostRawSpeed',76:'Size',85:'CurrentGhostRawSpeed',87:'Size',
  158:'CurrentHorizontalSpeed',171:'CurrentSpeed'});
verify(['GetSpeedUnitText',49,60,4,36],{7:'bUseHorizontalSpeedometer',14:'ū',23:'u',32:'FromString'});
console.log('贴墙相关指令核对，按函数内顺序列出选定的操作数和调用');
verify(['UNewParkourMovement',558,60,2,33],{254:t.wallSettle,257:'WallRunTime',
  420:1,423:1,426:.1,435:'WallClimbToWallRunMultiplier',440:1,443:'WallClimbToWallRunLerpMultiplier'});
verify(['SetWallRunGravity',145],{0:'wallRunZPas',6:'GetWorldDeltaSeconds',10:1,13:'WallRunTime',
  22:'wallRunZPas',30:'wallRunGravityCurve',33:'GetTimeRange',39:'wallRunZPas',43:'Min',
  51:'wallRunGravityCurve',54:'GetFloatValue',62:'CurrentParkourMode',67:'mode 3',
  72:-100*t.wallSink,75:100*t.climbBase,83:0,86:1,94:'GetMappedRangeValueClamped',
  103:-100*t.wallSink,106:100*t.wallLift,114:0,117:1,125:'GetMappedRangeValueClamped',131:'wallRunZForce'});
verify(['ResetParkourState_Implementation',159],{38:0,41:'wallRunZPas',44:0,47:'wallRunZForce'});
verify(['ForwardInput',24],{5:'GetLastInputVector',14:'GetActorForwardVector',18:'DotProduct'});
verify(['CanWallRun',230],{4:'IsFalling',9:'ForwardInput',12:0,17:'>',118:'IsGoingOpposedToWallRun',
  123:'IsNotInCrouchToCancelAllInput',136:'WillFallDeath',140:'WallRunGateOpen'});
verify(['WillFallDeath',592,199,4],{570:'FallingZDistance',573:2500,578:'>'});
verify(['CanWallRunOppositeDirection',246],{0:'WallRunGateOpen',10:'BlockedWallRunDirection',34:'IsFalling',39:'ForwardInput'});
verify(['CanAttemptWallrunDirection',48,118,4],{0:'WallRunGateOpen',11:'BlockedWallRunDirection',26:.1,34:'IsNearlyEqual'});
verify(['WallRunJump',306],{61:'GetCurrentWallRunDirection',65:rejoinTimeout,69:'WallRunEndWithDirection',137:'WallJumpMinDirectionForSide'});
verify(['WallRunEndWithDirection',248,184,6],{151:0,154:'wallRunZPas',193:'BlockedWallRunDirection',
  205:'CloseWallRunGate',235:'SetTimer',245:'OpenWallRunGate'});
verify(['WallrunEndVectors',115,167,6],{13:'GetActorRightVector',16:t.sideTrace*100,70:'GetActorRightVector',73:-t.sideTrace*100});
verify(['WallrunMovement',580,231,8],{84:'ValidWallrunNormal',137:'NoVelocityCheckMovementModes',
  187:'IsVelocityAlignedEnoughForWallRunNormal',205:'CurrentParkourMode',210:'mode 3',216:'IsWallrunningFromWallClimb',
  219:0,222:'CurrentWallClimbToWallRunLerp',247:'WallClimbToWallRunMultiplier',250:'Lerp',
  266:'DeltaTime',269:'WallClimbToWallRunLerpMultiplier',280:'Clamp',284:'CurrentWallClimbToWallRunLerp',
  407:'CurrentWallClimbToWallRunMultiplier',413:'wallRunZForce',457:'WallrunSpeed',
  461:'CurrentWallClimbToWallRunMultiplier',570:'WallrunAlignCamera'});
verify(['IsVelocityAlignedEnoughForWallRunNormal',107,241,7],{24:'CrossProduct',53:'DotProduct',95:'BackWallrunTolerance',101:'IsNearlyEqual'});
verify(['WallrunUpdateF',714],{1:'CanWallRun',12:'CanWallRunOppositeDirection',84:'CanAttemptWallrunDirection',
  102:'WallrunMovement',169:t.wallBuffer,249:'CanAttemptWallrunDirection',267:'WallrunMovement',330:t.wallBuffer,
  417:'ShouldForceWallClimbCheck',422:'WallrunMovementClimb',433:'SetWallRunGravity',
  460:'WallrunMovementClimb',471:'SetWallRunGravity',487:'WallRunMovementPlayerVector',492:'SetWallRunGravity',
  509:t.wallLost,513:'WallRunEndWithDirection',667:t.wallCancel,671:'WallRunEndWithDirection'});
verify(['WallrunMovementClimb',271],{1:'CanWallRun',51:t.frontTrace*100,86:'LineTraceSingle',128:'IsFalling',
  166:'WallrunNormal',172:-100,177:'opMul',188:'wallRunZForce',213:'LaunchCharacter'});
verify(['ShouldForceWallClimbCheck',124],{46:t.frontTrace*100,73:'LineTraceSingle',100:'DotProduct',105:'Abs',109:t.faceClimb,114:'>'});
verify(['WallrunAlignCamera',508,125,4],{116:'TurnInput',121:'Abs',125:.01,130:'<=',139:0,144:'<',
  152:'LastWallRunNormal',159:'WallrunNormal',182:.1,198:-40,226:8,229:'CurrentWallRunCameraLerpValue',
  234:3,243:'GetWorldDeltaSeconds',247:6,255:'Max',329:'RoundToInt',363:'RInterpTo',377:'SetControlRotation',
  463:.25,466:'CurrentWallRunCameraLerpInputCooldown'});
