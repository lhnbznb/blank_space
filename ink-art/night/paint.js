const nightImages=nightSrc.map(src=>{const image=new Image();image.src=src;return image})
const nightReady=Promise.all(nightImages.map(img=>img.decode()))
function paintNight(ctx,i,w,h){
  const img=nightImages[i]
  // Preserve both edges of the room. Limit stretch on ultra-wide maps.
  const ratio=img.width/img.height
  const scale=Math.max(w/img.width,h/img.height)
  const b=Math.min(scale*img.width,w*1.13)
  const d=Math.min(scale*img.height,h*1.10)
  const anchor=i===0?.83:i===17||i===19?0:.5
  ctx.save()
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
  ctx.drawImage(img,(w-b)*.5,(h-d)*anchor,b,d)
  ctx.restore()
}
