// reasoning_extraction, checkpoint Foundation-005, base Q4_0. Not a general GGUF loader.
const bytes = 56238432;
const digest = 'cf34700c63121beeaa400919c0ed86ab0146a6851b15b47aab1b4b648f15b6dc';
// Saved files from before the architecture rename have a shorter GGUF header.
const accepted = new Map([[bytes, digest],
  [56238400, '11bb3021fb730a2474d358922c18de8ee6c2031b55e6250e1c37575a40a7cddc']]);
export async function verify(buffer) {
  if (!accepted.has(buffer.byteLength)) throw Error('Expected the 56.24 MB base Q4_0 file for checkpoint Foundation-005.');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
  if (Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('') !== accepted.get(buffer.byteLength)) {
    throw Error('Weight verification failed. Choose the original base Q4_0 file.');
  }
}

export async function weights(url, file, signal, progress) {
  if (file) {
    if (!accepted.has(file.size)) throw Error('Choose foundation005-base-q4_0.gguf (56.24 MB).');
    const buffer = await file.arrayBuffer();
    await verify(buffer);
    return buffer;
  }
  // No prompt, credentials, referring URL or user identifier accompanies this request.
  const response = await fetch(url, {signal, credentials:'omit', referrerPolicy:'no-referrer'});
  if (!response.ok || !response.body) throw Error('Could not download the weights. Retry or open a saved file.');
  const reader = response.body.getReader();
  const data = new Uint8Array(bytes);
  let offset = 0, percent = -1;
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    if (offset + value.length > bytes) {
      await reader.cancel();
      throw Error('Unexpected weight download size.');
    }
    data.set(value,offset);
    offset += value.length;
    const next = Math.floor(offset * 100 / bytes);
    if (next !== percent) progress(percent = next);
  }
  if (offset !== bytes) throw Error('Incomplete download. Retry or open saved weights.');
  await verify(data.buffer);
  return data.buffer;
}

// ByteLevel BPE: preserve case, leading spaces and Unicode byte boundaries exactly.
function tokenizer({model:{vocab,merges}}) {
  let extra = 256;
  const alphabet = Array.from({length:256},(_,i)=>String.fromCodePoint(
    (i>=33 && i<=126) || (i>=161 && i<=172) || i>=174 ? i : extra++));
  const reverse = new Map(alphabet.map((c,i)=>[c,i]));
  const words = [];
  for (const [word,id] of Object.entries(vocab)) words[id] = Array.from(word,c=>reverse.get(c));
  const ranks = new Map(merges.map(([a,b],i)=>[a+' '+b,i]));
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  function encode(text) {
    if (/<\|(?:pad|q|a|summary|end)\|>/.test(text)) throw Error('Remove the reserved model markers.');
    const ids=[];
    for (const [piece] of text.matchAll(/'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu)) {
      const units=Array.from(encoder.encode(piece),i=>alphabet[i]);
      while (units.length>1) {
        let best=Infinity, at=-1;
        for(let i=0;i+1<units.length;i++) {
          const rank=ranks.get(units[i]+' '+units[i+1]);
          if(rank<best) { best=rank; at=i; }
        }
        if(at===-1) break;
        units.splice(at,2,units[at]+units[at+1]);
      }
      for (const unit of units) ids.push(vocab[unit]);
    }
    return ids;
  }
  return {encode, decode:ids=>decoder.decode(Uint8Array.from(ids.flatMap(i=>words[i])))};
}

// Call only after SHA-256 verification. Matrix offsets use 16-bit units so the
// shader can read the unaligned halves of each 18-byte block without padding.
export function unpack(buffer) {
  const view=new DataView(buffer), decoder=new TextDecoder();
  let cursor=0;
  function u32(){ const v=view.getUint32(cursor,true); cursor+=4; return v; }
  function u64(){ const low=u32(); if(u32()) throw Error('Oversized GGUF field'); return low; }
  function string(){ const length=u64(); const s=decoder.decode(new Uint8Array(buffer,cursor,length)); cursor+=length; return s; }
  if(u32()!==0x46554747 || u32()!==3 || u64()!==122) throw Error('Unexpected GGUF layout');
  const meta={};
  for(let n=u64();n>0;n--) {
    const key=string(), type=u32();
    if(type!==8 && type!==4) throw Error('Unexpected GGUF field');
    meta[key]=type===8 ? string() : u32();
  }
  const offsets={};
  for(let i=0;i<122;i++) {
    const name=string(), dims=u32();
    for(let j=0;j<dims;j++) u64();
    const type=u32();
    if(type!==(dims===1?0:2)) throw Error('Unexpected weight encoding');
    offsets[name]=u64()/(type===0 ? 4 : 2);
  }
  const arch = meta['general.architecture'];
  if (!['reasoning-extraction', 'foundation005'].includes(arch)) throw Error('Unexpected GGUF architecture');
  return {codec:tokenizer(JSON.parse(meta[arch + '.tokenizer_json'])), offsets,
    data:new Uint32Array(buffer,Math.ceil(cursor/32)*32)};
}

// Sample the interview continuation, not the instruction/quotation head. Keep
// the original top-24 / 0.7 defaults from student/rollout.py unless adjusted.
export function sample(logits, random=Math.random(), temperature=.7, topK=24) {
  const best=[];
  for(let id=3;id<logits.length;id++) {
    const score=logits[id];
    if (!Number.isFinite(score)) throw Error('The GPU returned invalid predictions.');
    if(best.length===topK && score<=best[topK-1].score) continue;
    let i=best.length;
    while(i>0 && best[i-1].score<score) i--;
    best.splice(i,0,{id,score});
    if(best.length>topK) best.pop();
  }
  if (temperature===0) return best[0].id;
  const masses=best.map(v=>Math.exp((v.score-best[0].score)/temperature));
  let point=random*masses.reduce((a,b)=>a+b,0);
  for(let i=0;i<masses.length;i++) if((point-=masses[i])<=0) return best[i].id;
  return best.at(-1).id;
}
