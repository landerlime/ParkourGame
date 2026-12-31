varying vec3 P;
varying vec3 N;
varying vec4 V;
varying vec2 st;

float joint(float p,float r) {
    float e=abs(fract(p+.5)-.5);
    float a=max(.0003,fwidth(p)*.65);
    return (1.-smoothstep(r-a,r+a,e))*(1.-smoothstep(.18,.8,a));
}
vec3 facade(vec2 uv,float dist,vec3 base) {
    vec2 grid=uv/vec2(1.74,2.48);
    vec2 id=floor(grid),f=fract(grid);
    vec2 local=abs(f-.5);
    vec2 block=floor(id/vec2(5.,9.));
    float v=hash21(block);
    float vertical=hash21(vec2(id.x,block.y));
    float empty=step(.195,v)*step(.12,vertical);
    vec2 halfs=vec2(.265+.112*step(.67,vertical),.28-.105*step(.81,v));
    float d=max(local.x-halfs.x,local.y-halfs.y);
    float aa=clamp(fwidth(grid.x)+fwidth(grid.y),.012,.4)*.46;
    float glass=(1.-smoothstep(-aa,aa,d))*empty;
    float gridline=max(joint(grid.x,.009),joint(grid.y,.01));
    float shade=(.7+.28*v+.1*hash21(id*.455)+.09*vertical);
    vec3 c=base*shade*(1.-gridline*.34);
    float chance=hash21(id);
    vec3 cold=vec3(.036,.061,.064)*(.67+.92*chance);
    vec3 warm=mix(vec3(.688,.503,.372),vec3(1.0,.833,.549),hash21(id.yx*3.8));
    vec3 opening=mix(cold,warm,step(.964,dot(vec2(chance,v),vec2(.952,.048))));
    opening*=.78+.22*f.y;
    opening*=1.-(.56*joint(f.x,.022)+.48*joint(f.y+.24,.02))*(1.-smoothstep(50.,107.,dist));
    float sill=smoothstep(.0,.032,d)*(1.-smoothstep(.035,.054,d))*step(f.y,.25)*empty;
    c*=1.-sill*.5;
    return mix(c,opening,glass);
}
vec3 slab(vec2 uv,float kind,vec3 base,float dist) {
    vec2 streak=texture2D(grain,uv*vec2(.083,.006)).rg;
    vec2 wet=texture2D(grain,uv*.025).rg;
    vec3 fine=texture2D(grain,uv*.32).rgb;
    vec2 panel=uv/vec2(2.15,6.4);
    float t=hash21(floor(panel));
    float s=max(joint(panel.x,.0056),joint(panel.y,.0035));
    float stress=texture2D(grain,uv*vec2(.32,.017)).g;
    float v=.946+.13*t+.27*(wet.r-.5)+.255*(streak.r-.5)+.254*(streak.g-.5)
      +.182*(fine.g-.5)+.23*(fine.b-.5)+.19*(stress-.5);
    v*=1.-.42*s-.14*joint(panel.x*4.,.008);
    // Panel pinholes and leaching below seams
    vec2 f=abs(fract(panel*vec2(1.,3.))-.5);
    v*=1.-.38*(1.-smoothstep(.012,.022,length(f-.385)))*(1.-smoothstep(20.,52.,dist));
    v-=.135*smoothstep(.73,.85,1.-streak.r);
    float leak=smoothstep(.43,.792,stress*.44+streak.r*.56)*(.5+.5*wet.g);
    return base*v*(1.-vec3(.235,.23,.183)*leak);
}
// CONCRETE
void main() {

    vec3 eye=P-cameraPosition;
    float dist=length(eye);
    vec3 ray=eye/dist;
    float kind=V.w;
    vec3 col=V.rgb;
    vec3 norm=normalize(N);
    vec3 an=abs(norm);
    vec2 uv=an.y>.72?P.xz:vec2(an.x>.65?P.z:P.x,P.y);
    float sun=sat(dot(norm,normalize(vec3(-.83,.41,.39))));
    float light=smoothstep(-28.,10.,P.y+P.x*.46+sin(.026*P.z)*8.);
    float key=sun*light*(1.-rain*.9);
    vec3 lit=vec3(.658,.74,.723)*(1.+norm.y*.22+norm.x*.104)+vec3(.748,.579,.412)*key;
    if(kind<.5) {
        vec2 n=texture2D(grain,uv*.18).rg;
        col*=lit*(.927+.12*n.r+.06*n.g);
    } else if (kind<1.5) {
        vec3 c=slab(uv,kind,col,dist);
        col=facade(uv,dist,c*(.53+.21*light));
    } else if(kind<3.5||kind>12.5){
        col=concreteLight(uv,ray,dist,col,norm,kind);
    } else if(kind<4.5) {
        col=col*1.1+vec3(.052,-.014,-.104);
    } else if(kind<5.5) {
        col*=.868+.17*texture2D(grain,uv*.467).g+.078*texture2D(grain,uv*.064).r;
    } else if(kind<6.5) {
        vec2 puv=vec2(P.x+P.z*.71+P.y*.39,P.y-.21*P.z+.18*P.x);
        vec2 rough=texture2D(grain,puv*.044).rg;
        vec2 striae=texture2D(grain,puv*vec2(.16,.034)+rough*.052).rg;
        float ash=.52+rough.r*.34+rough.g*.24+.33*striae.g+.22*striae.r;
        col*=lit*ash*mix(.56,1.0,smoothstep(-50.,-12.,P.y));
    } else if(kind<7.5) {
        col*=.82;
    } else if(kind<8.5) {
        vec2 rust=texture2D(grain,uv*.076).rg;
        float seam=max(joint(uv.x*.36,.009),joint(uv.y*.48,.016));
        col=mix(col,vec3(.285,.182,.136),smoothstep(.58,.67,rust.r+rust.g*.171))*lit*(1.-.42*seam);
    } else if(kind<9.5) {
        col=vec3(.154,.203,.259)*(.3+texture2D(grain,uv*.14).r)*lit;
    } else if(kind<10.5) {
        vec2 fall=texture2D(grain,uv*vec2(.34,.015)+vec2(0.,time*.2)).rg;
        col*=.77+fall.r*.21+fall.g*.25;
    } else if(kind<11.5) {
        col*=lit*(.48+.67*joint(uv.y*8.,.177));
    } else {
        col*=1.18;
    }
    col=haze(col+shafts(ray,dist),P,ray,dist);
    gl_FragColor=vec4(nearFade(printTone(col),ray,dist),1.);
}
