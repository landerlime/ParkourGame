export function stand(g){
  const {box}=g;
  // The backs of the window jambs face a service court above the trees.
  // Entry costs height. The last transfer clears the edge of the stand.
  box('sill-girder',159,172,101.9,103.6,-24,15,'schoolTile');
  box('sill-seat',175,185,106.5,107.8,-24,18,'school');
  box('sill-lower',174,186,99.7,101.8,-24,14,'schoolTile');
  for(const [x,z,y,w] of [[159,101.9,15,13],[174,99.7,14,12]]){
    box('sill-eave',x-.24,x+w+.24,z-.55,z+2.32,y,y+.42,'sand');
    for(let i=0;i<4;i++){
      const u=x+(w-12)*.5+.3+2.95*i;
      box('stand-clerestory',u,u+2.55,z-.13,z,y-3,y-.64,'glass');
      box('stand-mullion',u+1.22,u+1.33,z-.23,z-.13,y-3,y-.64,'paint');
      box('stand-sill',u-.1,u+2.65,z-.38,z,y-3.2,y-3,'chalk');
    }
  }
  // The upper return of the grandstand. The original gallery post forms
  // the opposite wall of the passage just before the right-angle transfer.
  box('stand-spine',195,207,85.7,87,-24,22,'schoolTile');
  box('stand-upper',212.5,214,77.5,86,-24,26,'school');
  box('stand-beam',210.1,211.2,69.7,76.9,16.6,23,'school');
  box('stand-edge',217.65,218,59,75,-24,28,'schoolTile');
  box('stand-header',209.9,214.3,75.8,78.8,23,23.68,'sand');
  box('stand-lintel',194.55,207.45,85.38,87.32,22,22.45,'sand');
  box('stand-ballast',212.5,214.32,77.5,86,26,26.36,'chalk');
}
