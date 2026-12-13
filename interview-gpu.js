// reasoning_extraction (checkpoint Foundation-005), one token per pass. All 12 layers share a rolling scratchpad.
// Completed residual blocks occupy slots 1..4 after the embedding in slot 0.
// Cache entries for earlier positions belong only to this question. A fresh
// question starts at position 0 and cannot attend to leftover entries.
const code = `
struct Step { token:u32, pos:u32 }
struct Op { p:vec4u, q:vec4u }
@group(0) @binding(0) var<storage,read> w:array<u32>;
@group(0) @binding(1) var<storage,read_write> a:array<f32>;
@group(0) @binding(2) var<uniform> step:Step;
@group(0) @binding(3) var<uniform> op:Op;
var<workgroup> sums:array<vec2f,64>;
var<workgroup> scores:array<f32,256>;
var<workgroup> depth:array<f32,5>;
fn word(i:u32)->u32 { return (w[i/2] >> ((i%2)*16)) & 65535; }
fn weight(i:u32)->f32 { return bitcast<f32>(w[i]); }
fn sum64(l:u32, value:vec2f)->vec2f {
  sums[l]=value; workgroupBarrier();
  for(var d=32u;d>0;d/=2){
    if(l<d){ sums[l]+=sums[l+d]; }
    workgroupBarrier();
  }
  let v=sums[0]; workgroupBarrier(); return v;
}
fn unpack4(v:u32)->f32 { return f32(v & 15)-8.0; }
@compute @workgroup_size(64)
fn embed(@builtin(global_invocation_id) gid:vec3u){
  let i=gid.x;
  let base=op.p.x+step.token*216+(i/32)*9;
  let packed=word(base+1+(i%16)/2);
  let shift=(i%2)*8+(i%32)/16*4;
  a[i]=unpack2x16float(word(base)).x*unpack4(packed>>shift);
}
// Dot a full matrix row against a vector. Each lane handles a block of 32
// weights, reading a shared FP16 scale and 16 low/high nibble pairs.
@compute @workgroup_size(64)
fn linear(@builtin(local_invocation_index) l:u32,@builtin(workgroup_id) g:vec3u){
  let n=op.p.y/32;
  var acc=0.0;
  if(l<n){
    let block=op.p.x+(g.x*n+l)*9;
    let x=op.p.z+l*32;
    for(var k=0u;k<8;k++){
      let pack=word(block+1+k);
      let i=x+k*2;
      acc+=unpack4(pack)*a[i]+unpack4(pack>>4)*a[i+16]
          +unpack4(pack>>8)*a[i+1]+unpack4(pack>>12)*a[i+17];
    }
    acc*=unpack2x16float(word(block)).x;
  }
  let value=sum64(l,vec2f(acc,0)).x;
  if(l==0){
    let at=op.p.w+g.x;
    if(op.q.x==1){ a[at]+=value; } else { a[at]=value; }
  }
}
// Block AttnRes normalizes keys, then mixes the unnormalized sources along
// depth. The following RMSNorm is the layer's pre/post norm or final norm.
@compute @workgroup_size(64)
fn mixer(@builtin(local_invocation_index) l:u32){
  let count=op.p.x;
  for(var s=0u;s<count;s++){
    var pair=vec2f(0);
    for(var j=l;j<768;j+=64){
      let v=a[s*768+j];
      pair.x+=v*v;
      if(count>1){ pair.y+=v*weight(op.p.y+j)*weight(op.p.z+j); }
    }
    let r=sum64(l,pair);
    if(l==0){depth[s]=r.y*inverseSqrt(r.x/768.0+1e-6);}
  }
  workgroupBarrier();
  if(l==0){
    var highest=depth[0];
    for(var i=1u;i<count;i++){highest=max(highest,depth[i]);}
    var total=0.0;
    for(var i=0u;i<count;i++){depth[i]=exp(depth[i]-highest); total+=depth[i];}
    for(var i=0u;i<count;i++){depth[i]/=total;}
  }
  workgroupBarrier();
  var vals:array<f32,12>;
  var square=0.0;
  for(var i=0u;i<12;i++){
    let j=l+i*64;
    var value=0.0;
    for(var s=0u;s<count;s++){value+=a[s*768+j]*depth[s];}
    vals[i]=value; square+=value*value;
  }
  let scale=inverseSqrt(sum64(l,vec2f(square,0)).x/768.0+1e-6);
  for(var i=0u;i<12;i++){
    let j=l+i*64; a[5000+j]=vals[i]*scale*weight(op.p.w+j);
  }
}
@compute @workgroup_size(64)
fn rope(@builtin(global_invocation_id) gid:vec3u){
  let j=gid.x;
  let base=op.p.x+step.pos*1536;
  a[base+768+j]=a[7536+j];
  if(j%64<32){
    let theta=f32(step.pos)*pow(10000.0,-f32(j%64)/32.0);
    let c=cos(theta); let s=sin(theta);
    let q=6000+j; let k=q+768;
    let lo=a[q]; let hi=a[q+32];
    a[q]=lo*c-hi*s; a[q+32]=hi*c+lo*s;
    a[base+j]=a[k]*c-a[k+32]*s; a[base+j+32]=a[k+32]*c+a[k]*s;
  }
}
@compute @workgroup_size(64)
fn attention(@builtin(local_invocation_index) l:u32,@builtin(workgroup_id) g:vec3u){
  let head=g.x*64;
  let kv=op.p.x+head;
  var high=-1e30;
  for(var t=l;t<=step.pos;t+=64){
    var dotp=0.0;
    for(var j=0u;j<64;j++){dotp+=a[6000+head+j]*a[kv+t*1536+j];}
    scores[t]=dotp*0.125; high=max(high,scores[t]);
  }
  sums[l].x=high; workgroupBarrier();
  for(var d=32u;d>0;d/=2){
    if(l<d){sums[l].x=max(sums[l].x,sums[l+d].x);}
    workgroupBarrier();
  }
  high=sums[0].x; workgroupBarrier();
  var partial=0.0;
  for(var t=l;t<=step.pos;t+=64){scores[t]=exp(scores[t]-high);partial+=scores[t];}
  let total=sum64(l,vec2f(partial,0)).x;
  var value=0.0;
  for(var t=0u;t<=step.pos;t++){value+=scores[t]*a[kv+t*1536+768+l];}
  a[8400+head+l]=value/total;
}
@compute @workgroup_size(64)
fn swiglu(@builtin(global_invocation_id) gid:vec3u){
  let i=gid.x; let gate=a[9200+i];
  a[13400+i]=gate*sigmoidValue(gate)*a[11248+i];
}
fn sigmoidValue(v:f32)->f32 {return 1.0/(1.0+exp(-v));}
`;

const VOCAB=16384, LOGITS=16000, CACHE=32768, LAYER=256*1536;
function schedule(offsets) {
  const program=[];
  function add(name,groups,...params){
    if(params.some(n=>!Number.isInteger(n))) throw Error('Missing model tensor');
    program.push({name,groups,params});
  }
  function matrix(key,rows,cols,src,dst,accumulate=false){
    add('linear',rows,offsets[key+'.weight'],cols,src,dst,Number(accumulate));
  }
  function mix(sources,key,norm){
    add('mixer',1,sources,key ? offsets[key+'.keys.weight'] : 0,key ? offsets[key+'.query'] : 0,offsets[norm+'.weight']);
  }
  add('embed',12,offsets['embed.weight']);
  for(let i=0;i<12;i++) {
    const key=`layers.${i}.`, cache=CACHE+i*LAYER;
    const blocks=1+Math.floor(i/3), partial=blocks*768;
    mix(blocks+Number(i%3!==0),i ? key+'before_attention' : '',key+'pre');
    matrix(key+'attn.qkv',2304,768,5000,6000);
    add('rope',12,cache);
    add('attention',12,cache);
    matrix(key+'attn.out',768,768,8400,partial,i%3!==0);
    mix(blocks+1,key+'before_ff',key+'post');
    matrix(key+'gate_up',4096,768,5000,9200);
    add('swiglu',32);
    matrix(key+'down',768,2048,13400,partial,true);
  }
  mix(5,'readout','norm');
  matrix('embed',VOCAB,768,5000,LOGITS);
  return program;
}

export async function decoder(device,{offsets,data}) {
  const program=schedule(offsets);
  const shader=device.createShaderModule({code});
  const messages=(await shader.getCompilationInfo()).messages.filter(m=>m.type==='error');
  if(messages.length) throw Error(messages.map(m=>`${m.lineNum}: ${m.message}`).join('\n'));
  const layout=device.createBindGroupLayout({entries:['read-only-storage','storage','uniform','uniform'].map((type,binding)=>({
    binding,visibility:GPUShaderStage.COMPUTE,buffer:{type,hasDynamicOffset:binding===3}
  }))});
  const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]});
  const kernels={};
  await Promise.all([...new Set(program.map(i=>i.name))].map(async entryPoint=>{
    kernels[entryPoint]=await device.createComputePipelineAsync({layout:pipelineLayout,compute:{module:shader,entryPoint}});
  }));
  const usage=GPUBufferUsage;
  function buffer(size,usage){return device.createBuffer({size,usage});}
  const stride=device.limits.minUniformBufferOffsetAlignment;
  const packed=new Uint32Array(program.length*stride/4);
  program.forEach(({params},i)=>packed.set(params,i*stride/4));
  const weights=buffer(data.byteLength,usage.STORAGE|usage.COPY_DST);
  const scratch=buffer((CACHE+12*LAYER)*4,usage.STORAGE|usage.COPY_SRC);
  const step=buffer(8,usage.UNIFORM|usage.COPY_DST);
  const ops=buffer(packed.byteLength,usage.UNIFORM|usage.COPY_DST);
  const read=buffer(VOCAB*4,usage.MAP_READ|usage.COPY_DST);
  device.queue.writeBuffer(weights,0,data);
  device.queue.writeBuffer(ops,0,packed);
  const bindings=device.createBindGroup({layout,entries:[weights,scratch,step,ops].map((buffer,binding)=>({
    binding,resource:{buffer,size:binding===3 ? 32 : buffer.size}
  }))});
  await device.queue.onSubmittedWorkDone();
  return async (id,position,output=true)=>{
    if(position<0 || position>=256 || !Number.isInteger(id) || id<0 || id>=VOCAB) throw Error('Invalid model input');
    device.queue.writeBuffer(step,0,new Uint32Array([id,position]));
    const encoder=device.createCommandEncoder();
    const pass=encoder.beginComputePass();
    const end=program.length-(output ? 0 : 2);
    for(let i=0;i<end;i++) {
      pass.setPipeline(kernels[program[i].name]);
      pass.setBindGroup(0,bindings,[i*stride]);
      pass.dispatchWorkgroups(program[i].groups);
    }
    pass.end();
    if(output) encoder.copyBufferToBuffer(scratch,LOGITS*4,read,0,read.size);
    device.queue.submit([encoder.finish()]);
    if(!output) {
      if(position%8===7) await device.queue.onSubmittedWorkDone();
      return;
    }
    await read.mapAsync(GPUMapMode.READ);
    const result=new Float32Array(read.getMappedRange().slice(0));
    read.unmap();
    return result;
  };
}
