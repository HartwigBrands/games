// Demo mode: used when no Claude API key is set (or MOCK=1). Produces a tiny crude game
// so the whole app, database and dashboard can be tried before any AI spend.
export function mockOutput(job) {
  const hero = (job.game.hero || 'Hero').slice(0, 20).replace(/[<>"`\\]/g, '');
  const title = (job.game.about || 'My Game').split(/\s+/).slice(0, 3).join(' ').replace(/[<>"`\\]/g, '') || 'My Game';
  const n = job.n;
  const colors = ['#ffcc33', '#33ddff', '#ff6699', '#77ff66', '#cc88ff'];
  const c = colors[(n - 1) % colors.length];
  const speed = 1 + n * 0.3;
  const notes = n === 1
    ? `Here's version 1, ${job.player.nickname}! ${hero} is the yellow block. Tap to jump over the red blocks. (Demo mode: the real AI builder isn't connected yet.)`
    : `Version ${n} is ready! I changed ${hero}'s color and sped things up a little. (Demo mode: your request "${(job.request || '').slice(0, 60)}" will be built for real once the AI builder is connected.)`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#0b0b12;overflow:hidden;touch-action:none;user-select:none}canvas{width:100%;height:100%;image-rendering:pixelated;display:block}</style></head>
<body><canvas id="c" width="160" height="240"></canvas><script>
const cv=document.getElementById('c'),x=cv.getContext('2d');function fit(){const r=Math.min(innerWidth/160,innerHeight/240);cv.style.width=160*r+'px';cv.style.height=240*r+'px';cv.style.margin=((innerHeight-240*r)/2)+'px auto 0'}fit();addEventListener('resize',fit);
let st='title',y=180,vy=0,obs=[],t=0,score=0;
function tap(){if(st!=='play'){st='play';obs=[];score=0;t=0;y=180;vy=0;return}if(y>=180)vy=-5}
addEventListener('pointerdown',e=>{e.preventDefault();tap()});addEventListener('keydown',e=>{if(e.key===' '||e.key==='ArrowUp')tap()});
function loop(){try{x.fillStyle='#0b0b12';x.fillRect(0,0,160,240);x.fillStyle='#334';x.fillRect(0,196,160,44);
if(st==='play'){t++;vy+=0.3;y=Math.min(180,y+vy);if(t%Math.max(30,80-score*2|0)===0)obs.push(160);obs=obs.map(o=>o-${speed.toFixed(1)});obs=obs.filter(o=>o>-10);
for(const o of obs){if(o<34&&o>14&&y>168){st='over'}}score+=1/60;}
x.fillStyle='${c}';x.fillRect(20,y,12,16);x.fillStyle='#000';x.fillRect(27,y+4,2,2);x.fillStyle='#ff4455';for(const o of obs)x.fillRect(o,184,10,12);
x.fillStyle='#fff';x.font='10px monospace';x.textAlign='center';
if(st==='title'){x.fillText(${JSON.stringify(title)},80,80);x.fillText('Tap to start',80,110)}else{x.fillText('Score '+Math.floor(score),80,20)}
if(st==='over'){x.fillText('Game over!',80,90);x.fillText('Tap to play again',80,110)}}catch(e){}requestAnimationFrame(loop)}loop();
</script></body></html>`;
  return `<title>${title}</title>\n<notes>${notes}</notes>\n<game>\n${html}\n</game>`;
}
