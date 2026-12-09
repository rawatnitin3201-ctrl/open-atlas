// Build the cartography once, then rotate the texture on the GPU.
async function createEngravedMap(countries) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 800;
  const gl = surface.getContext('webgl', {alpha:true, antialias:false, premultipliedAlpha:false});
  if (!gl) return;
  const terrain = new Image();
  terrain.src = '/terrain.png';
  await terrain.decode();
  const map = document.createElement('canvas');
  map.width=2048; map.height=1024;
  const ctx=map.getContext('2d');
  const projection=d3.geoEquirectangular().scale(map.width/(2*Math.PI)).translate([1024,512]);
  const path=d3.geoPath(projection,ctx);
  const world={type:'FeatureCollection',features:countries};
  ctx.fillStyle='#164f58'; ctx.fillRect(0,0,map.width,map.height);
  ctx.beginPath(); path(world);
  ctx.strokeStyle='#74918a';ctx.lineWidth=3.5;ctx.stroke();
  ctx.fillStyle='#e0c794';ctx.fill();
  ctx.strokeStyle='#856b49';ctx.lineWidth=.7;ctx.stroke();
  const base=ctx.getImageData(0,0,map.width,map.height);
  ctx.drawImage(terrain,0,0,map.width,map.height);
  const relief=ctx.getImageData(0,0,map.width,map.height).data;
  // Directional relief and repeatable paper grain give the printed map depth.
  for(let y=0;y<map.height;y++) for(let x=0;x<map.width;x++) {
    const i=4*(y*map.width+x);
    const previous=4*(Math.max(0,y-1)*map.width+((x+2047)%2048));
    const height=relief[i];
    const grain=(((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>5)%13)-6;
    const ink=Math.max(-42,Math.min(35,(height-relief[previous])*2.2))-height*.10+grain;
    for(let c=0;c<3;c++) base.data[i+c]+=ink;
  }
  ctx.putImageData(base,0,0);
  ctx.beginPath();path(d3.geoGraticule().step([15,15])());
  ctx.strokeStyle='rgba(200,166,94,.52)';ctx.lineWidth=.85;ctx.stroke();
  ctx.textAlign='center';
  for(const place of countries) {
    if(d3.geoArea(place)<.018 || place.properties.name.length>16) continue;
    const [x,y]=projection([place.properties.lon,place.properties.lat]);
    ctx.font='italic 10px Georgia';ctx.fillStyle='#59482e';ctx.fillText(place.properties.name,x,y);
  }
  for(const [label,lon,lat] of [['PACIFIC OCEAN',-135,5],['INDIAN OCEAN',76,-25],['ATLANTIC OCEAN',-30,-19]]) {
    const [x,y]=projection([lon,lat]);
    ctx.font='italic 14px Georgia';ctx.fillStyle='#bfab75';ctx.fillText(label,x,y);
    ctx.save();ctx.translate(x,y+36);ctx.strokeStyle='#c6ad71';ctx.fillStyle='#c6ad71';ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(0,0,14,0,2*Math.PI);ctx.stroke();
    for(let k=0;k<8;k++){ctx.rotate(Math.PI/4);ctx.beginPath();ctx.moveTo(0,-21);ctx.lineTo(3,0);ctx.lineTo(0,0);ctx.fill();}
    ctx.restore();
  }
  const program=gl.createProgram();
  function shader(kind,source) {
    const sh=gl.createShader(kind);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error('Globe shader unavailable');
    gl.attachShader(program,sh);
  }
  shader(gl.VERTEX_SHADER,'attribute vec2 pos;varying vec2 p;void main(){p=pos;gl_Position=vec4(pos,0.,1.);}');
  shader(gl.FRAGMENT_SHADER,`precision highp float;
    varying vec2 p;uniform sampler2D atlas;uniform float turn;
    void main(){
      float rr=dot(p,p);if(rr>1.) discard;
      float z=sqrt(1.-rr);
      float lat=asin(clamp(.9781476*p.y+.2079117*z,-1.,1.));
      float lon=atan(p.x,.9781476*z-.2079117*p.y)+turn;
      vec3 color=texture2D(atlas,vec2(lon/6.2831853+.5,.5-lat/3.14159265)).rgb;
      float light=dot(vec3(p,z),normalize(vec3(-.48,.55,.9)));
      color*=.65+.43*max(0.,light);
      color*=.70+.30*smoothstep(0.,.48,z);
      gl_FragColor=vec4(color,smoothstep(0.,.005,1.-sqrt(rr)));
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Globe shader link failed');
  gl.useProgram(program);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const turn=gl.getUniformLocation(program,'turn');
  return longitude=>{
    gl.uniform1f(turn,longitude*Math.PI/180);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    return surface;
  };
}
