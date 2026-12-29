export const skinNames=Object.freeze({default:'默认角色',pilot:'驾驶员',ch24:'忍者',akai:'游侠'});

export function canEquip(access,id){
  return id==='default'||(id==='pilot'&&access.driverUnlocked)||
    ((id==='ch24'||id==='akai')&&access.videoUnlocked);
}
