// Describe each group from the same traces shown in the offline atlas.
export function readings(maps){
  return Object.fromEntries(maps.map(({name,routes})=>{
    const fast=routes[0],shortest=Math.min(...routes.map(r=>r.m));
    const distance=fast.m===shortest?'最快路线的水平路程最短。':
      `最快路线比最短路线多走了 ${fast.m-shortest} 米。`;
    const turns=fast.crossings;
    if(!turns.length)return [name,distance+'拖动高度曲线，查看起跳和落地的位置。'];
    const widest=turns.reduce((a,b)=>a[2]>=b[2]?a:b);
    return [name,distance+`最快路线有 ${turns.length} 段换墙，横移最远的一段在 ${(widest[0]/20).toFixed(2)} 秒接墙，横移 ${widest[2]} 米。`];
  }));
}
