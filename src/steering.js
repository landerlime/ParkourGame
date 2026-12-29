// Both axes are signed. Scale slide strafing before the circular input
// limit, so a diagonal key pair cannot outrun a single key.
export function projectInput(body,yaw,forward,strafe,sideScale=1,wall=null,inwardScale=1){
  let side=strafe*sideScale;
  const norm=1/Math.max(1,Math.hypot(forward,side));
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  // Apply the kick modifier after normalization so W keeps its share.
  // The key pointing toward the launch plane can change as the view turns.
  if(wall&&side*(cos*wall.ix-sin*wall.iz)>1e-8)side*=inwardScale;
  body.aimX=(forward*sin+side*cos)*norm;
  body.aimZ=(forward*cos-side*sin)*norm;
}

// Turn existing world velocity toward the input, then apply acceleration.
// With zero friction (air), only the acceleration bends the trajectory.
export function integrateInput(body,x,z,acceleration,friction,limit,dt,brakeScale=1){
  const mag=Math.hypot(x,z);
  if(!mag)return;
  const speed=Math.hypot(body.vx,body.vz);
  const blend=Math.min(1,friction*dt);
  const impulse=blend*speed/Math.max(mag,1e-8)+acceleration*dt/Math.max(mag,1);
  let vx=body.vx*(1-blend)+x*impulse;
  let vz=body.vz*(1-blend)+z*impulse;
  if(brakeScale<1){
    // Scale only the forward speed lost while braking. Leave lateral
    // steering and the part of a step spent accelerating backwards intact.
    const fx=Math.sin(body.yaw),fz=Math.cos(body.yaw);
    const forward=body.vx*fx+body.vz*fz;
    if(forward>0){
      const loss=forward-(vx*fx+vz*fz);
      const retained=(1-brakeScale)*Math.min(loss,forward/brakeScale);
      vx+=fx*retained;vz+=fz*retained;
    }
  }
  const k=Math.min(1,limit/Math.max(1e-8,Math.hypot(vx,vz)));
  body.vx=vx*k;
  body.vz=vz*k;
}

export function brakeToRest(body,friction,deceleration,dt){
  const speed=Math.hypot(body.vx,body.vz);
  if(!speed)return;
  const k=Math.max(0,1-dt*(friction+deceleration/speed));
  body.vx*=k;
  body.vz*=k;
}
