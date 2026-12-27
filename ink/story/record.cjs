// 在隔离 Edge 内录制游戏画布和游戏自身的混音，不读桌面、麦克风或系统音频。
module.exports=async function record(page,highlights=false){
  await page.evaluate(async highlights=>{
    const video=document.createElement('canvas'),v=video.getContext('2d');
    video.width=1152;video.height=768;
    if(!highlights)$('demoStart').click();
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'}));
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'}));
    const ac=score.context;
    await ac.resume();
    const mix=ac.createMediaStreamDestination();
    score.output.connect(mix);
    const stream=video.captureStream(24);
    stream.addTrack(mix.stream.getAudioTracks()[0]);
    const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:3600000});
    const chunks=[];
    recorder.ondataavailable=e=>chunks.push(e.data);
    const done=new Promise(resolve=>recorder.onstop=resolve);
    const start=performance.now();
    function title(text,x,y,color='#fff0d0',size=23){
      v.fillStyle=color;v.font=size+'px "Microsoft YaHei",sans-serif';v.fillText(text,x,y,1080);
    }
    function render(){
      v.fillStyle='#14151c';v.fillRect(0,0,1152,768);
      v.drawImage(canvas,0,60);
      title(highlights?'留 白    /    选关实机':'留 白    /    演示路线',28,39,'#efca91',26);
      title($('chapter').textContent+'   '+$('name').textContent,351,39);
      if(!$('air').hidden)title($('oxygen').textContent,735,39,'#91e0ef');
      title('墨量   '+g.ink.toFixed(1),950,39);
      if(!box.hidden){
        v.fillStyle='#10141dec';v.fillRect(28,577,1096,110);
        const words=$('word').textContent.split('\n');
        words.forEach((s,j)=>title(s,54,words.length===1?642:622+j*38,'#fff2db',26));
      }
      title(drag?$('quote').textContent:highlights?video.dataset.caption||'每段独立选关，墨量重新计算':box.hidden?Array.from(keys,k=>k.replace('Key','').replace('ShiftLeft','Shift')).join(' + '):'夜火与天明     ·     小满与阿墨',28,747,'#efca91');
      if(recorder.state==='recording')requestAnimationFrame(render);
    }
    window.movieCaption=s=>video.dataset.caption=s;
    recorder.start(1000);render();
    window.endMovie=async()=>{
      await new Promise(r=>setTimeout(r,2000));
      recorder.stop();await done;
      const seconds=(performance.now()-start)/1000;
      const blob=new Blob(chunks,{type:'video/webm'});
      stream.getTracks().forEach(t=>t.stop());score.output.disconnect(mix);
      const player=document.createElement('video');player.muted=true;
      player.src=URL.createObjectURL(blob);await player.play();
      await new Promise(resolve=>player.requestVideoFrameCallback(resolve));
      player.pause();
      window.moviePart=async n=>{
        const data=new Uint8Array(await blob.slice(n,n+524288).arrayBuffer());
        let out='';
        for(let i=0;i<data.length;i+=16384)out+=String.fromCharCode(...data.subarray(i,i+16384));
        return btoa(out);
      };
      return {seconds,bytes:blob.size,width:player.videoWidth,height:player.videoHeight,audio:player.webkitAudioDecodedByteCount};
    };
  },highlights);
}
