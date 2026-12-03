import * as fs from'node:fs';

let spare=0;
function solve(w,h,clues){
  const size=w*h,n=Math.max(w,h),steps=n+1;
  const rows=new Uint8Array(size),cols=rows.slice();
  const x=new Float64Array(size),y=x.slice(),sum=new Float64Array(steps);
  const score=new Float64Array(steps+1),take=new Uint8Array(steps*steps);
  const lines=clues.map((blocks,i)=>{
    const row=i<h,len=row?w:h,start=row?i*w:i-h,stride=row?1:w;
    let used=0;
    const starts=blocks.map(k=>{const a=used;used+=k+1;return a});
    return{len,start,stride,blocks,starts,slack:len-used+1};
  });

  // Shifts from the blocks' earliest starts are nondecreasing.
  function project(line,weights,bits){
    const{len,start,stride,blocks,starts,slack}=line;
    for(let i=0,p=start;i<len;i++,p+=stride){sum[i+1]=sum[i]+weights[p];bits[p]=0}
    const pitch=slack+1;
    score.fill(0,0,pitch);
    for(let b=0;b<blocks.length;b++){
      const a=starts[b],end=a+blocks[b],base=(b+1)*pitch;
      let best=-Infinity;
      for(let s=0;s<pitch;s++){
        const val=score[s]+sum[end+s]-sum[a+s];
        const use=val>best;
        if(use)best=val;
        score[s]=best;
        take[base+s]=use;
      }
    }
    for(let b=blocks.length,s=slack;b;){
      if(!take[b*pitch+s]){s--;continue}
      const end=starts[--b]+s+blocks[b];
      for(let i=starts[b]+s;i<end;i++)bits[start+i*stride]=1;
    }
  }

  let seed=741103597,best=size,answer=rows.slice(),other=cols.slice();
  const work=lines.reduce((s,l)=>s+l.len*2+l.blocks.length*(l.slack+1),size);
  spare+=n<32?38e6:n<51?140e6:530e6;
  let budget=Math.floor(Math.min(spare,n<32?60e6:n<51?190e6:1120e6)/work);
  for(let restart=0;budget>0;restart++){
    const warm=restart%4===3||best<20&&restart%2===1;
    for(let i=0;i<size;i++){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      const noise=seed/8589934592;
      x[i]=noise+(warm?answer[i]-.5:0);
      y[i]=(restart%3===2?-noise:noise)+(warm?other[i]-.5:0);
    }
    const [gamma,beta,fade]=[[.25,.62,.998],[.55,.8,.998],[.25,.43,.998],[.85,1,.998],[.45,.75,.996],[.25,1,.998],[.4,.9,.999],[.65,.98,.997]][restart%8];
    let misses=size;
    for(let t=0;t<2100+300*(restart%3)&&budget-- >0;t++){
      spare-=work;
      const decay=misses<14?.99995:fade;
      for(let i=0;i<h;i++)project(lines[i],x,rows);
      for(let i=h;i<h+w;i++)project(lines[i],y,cols);
      misses=0;
      for(let i=0;i<size;i++){
        const a=rows[i],b=cols[i],m=(x[i]+y[i])*.5;
        const q=m+gamma*((a+b-1)*.5-m),d=(x[i]-y[i])*.5*decay+beta*(b-a)*.5;
        x[i]=q+d;
        y[i]=q-d;
        misses+=a^b;
      }
      if(!misses)return rows;
      if(misses<best){best=misses;answer.set(rows);other.set(cols)}
    }
  }
  return answer;
}

const input=process.env.MAKEFUN_INPUT_DIR??'/input',output=process.env.MAKEFUN_OUTPUT_DIR??'/output';
for(const id of fs.readdirSync(input).sort()){
  const [dims,...lines]=fs.readFileSync(`${input}/${id}/puzzle.txt`,'utf8').trim().split('\n');
  const [w,h]=dims.trim().split(/\s+/).map(Number);
  const bits=solve(w,h,lines.map(s=>s.trim().split(/\s+/).map(Number).filter(Boolean)));
  let grid='';
  for(let i=0;i<bits.length;i++)grid+='.#'[bits[i]]+((i+1)%w?'':'\n');
  const dir=`${output}/${id}`;
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(`${dir}/solution.txt`,grid);
}
