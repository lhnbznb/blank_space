// Night-fire props. Local origin is the collision box's upper left.
function puzzlePart(c,s,type,x,y,w,h,t=0){
 if(!(w>0&&h>0))return
 const dark='#211615',gold='#ffca76',rim='#ffedb0',rust='#a4552c'
 const pulse=.5+.5*Math.sin(t*3.2+x*.06)
 function fill(u,v,a,b,color){
  c.fillStyle=color;c.fillRect(u,v,a,b)
 }
 function stroke(color,size,...coords){
  const p=new Path2D()
  p.moveTo(coords[0],coords[1])
  for(let i=2;i<coords.length;i+=2)p.lineTo(coords[i],coords[i+1])
  c.strokeStyle=color;c.lineWidth=size;c.stroke(p)
 }
 function oval(u,v,a,b,color){
  const p=new Path2D()
  p.ellipse(u,v,a,b,0,0,Math.PI*2)
  c.fillStyle=color;c.fill(p)
 }
 function glow(u,v,r,amount){
  const g=c.createRadialGradient(u,v,0,u,v,r)
  g.addColorStop(0,'rgba(255,183,80,'+amount+')')
  g.addColorStop(1,'rgba(255,98,18,0)')
  fill(u-r,v-r,2*r,2*r,g)
 }
 function top(d){
  fill(0,0,w,d,dark)
  c.drawImage(s.beam,0,0,w,d)
  fill(0,0,w,2,gold)
  fill(0,0,w,1,rim)
 }
 function stud(u,v,r){
  oval(u,v,r,r,dark);oval(u,v,r*.78,r*.78,rust)
  oval(u-.4,v-.65,r*.52,r*.52,gold)
 }
 c.save()
 try{
  c.translate(x,y)
  const bounds=new Path2D()
  bounds.rect(0,0,w,h);c.clip(bounds)
  c.setLineDash([]);c.lineCap='round';c.lineJoin='round'
  switch(type){
   case 'beam': {
    top(h)
    // Brass shoes on both ends. No hanging geometry beneath the ledge.
    for(const edge of [0,w]){
     const dir=edge===0?1:-1
     const u=edge+dir*6
     fill(u-4,2,8,h-3,'#63321e')
     stroke(gold,1.5,u-3*dir,2,u-3*dir,h-4,u+2*dir,h-2)
     stud(u,h*.51,3.5)
     fill(Math.min(edge,edge+dir*15),0,15,2,rim)
     glow(u,2,14,.18+.16*pulse)
    }
    break
   }
   case 'post': {
    // Sample only the scorched shaft, without the decorative capital or foot.
    const n=Math.ceil(h/(w*2.5))
    for(let j=0;j<n;j++)c.drawImage(s.pillar,34,61,46,194,w*.08,h*j/n,w*.84,h/n+.5)
    for(let j=19;j<h;j+=43){
     const a=w*(.23+.48*(.5+.5*Math.sin(x+j)))
     stroke(dark,2,a,j,a+3,j+11,a-3,j+17,a,j+32)
     stroke('#d86833',1,a+2,j+12,a-2,j+17)
    }
    fill(0,4,w,9,dark)
    oval(w/2,5,w/2,5,'#d98846')
    for(let j=0;j<3;j++){
     oval(w/2,5,w*(.41-j*.12),4-j,'#63331f')
     oval(w/2,5,w*(.36-j*.12),3.2-j,'#be7340')
    }
    stroke(dark,2,w*.23,1,w*.41,5,w*.37,11)
    fill(0,0,w,1.6,gold)
    glow(w*.75,h*.8,w,.13+.15*pulse)
    break
   }
   case 'case': {
    const n=Math.max(1,Math.round(h/(w*1.55)))
    for(let j=0;j<n;j++)c.drawImage(s.shelf,0,h*j/n,w,h/n)
    top(Math.min(9,h*.1))
    break
   }
   case 'rope': {
    const m=w/2
    // The twist is painted across a stationary centre line.
    fill(m-3,6,6,h-12,dark);fill(m-2,6,4,h-12,'#bc7442')
    for(let v=14;v<h-8;v+=5){
     stroke('#61341f',1.6,m-2,v,m+2,v+3)
     stroke('#ffcf88',1.2,m-2,v-1,m+.5,v+.6)
    }
    oval(m,m,m,m,dark);c.drawImage(s.brass,0,0,w,w)
    for(const v of [w,h-11]){
     fill(m-4,v,8,5,dark)
     for(let j=0;j<2;j++)stroke(gold,1,m-3,v+1+j*2,m+3,v+2+j*2)
    }
    for(let j=-1;j<=1;j++)stroke('#dea061',1.5,m+j,h-6,m+j*2,h-3,m+j*4,h-.5)
    break
   }
   case 'exit': {
    c.drawImage(s.door,0,0,w,h)
    glow(w/2,h*.39,w*.52,.24+.25*pulse)
    fill(w*.49,h*.1,w*.02,h*.83,'#ffdf94')
    fill(w*.1,h-4,w*.8,2,rim)
    glow(w*.5,h,w*.39,.3+.19*pulse)
    break
   }
   case 'wall': {
    const n=Math.ceil(h/130)
    for(let j=0;j<n;j++)c.drawImage(s.pillar,35,60,44,196,0,h*j/n,w,h/n+.5)
    fill(w-4,0,4,h,'#19191c')
    fill(w-1.5,0,1.5,h,'#ccb690')
    // Inlaid ink-drop notches face the room, without drawing an ink path.
    const marks=Math.max(1,Math.round(h/54))
    for(let j=0;j<marks;j++){
     const v=h*(j+.5)/marks
     stroke('#f7dfb3',2,3,v-5,w-2,v,3,v+5)
     oval(4,v,3,3,'#151518');oval(5,v-1,.95,.95,rim)
    }
    break
   }
  }
 }finally{c.restore()}
}
