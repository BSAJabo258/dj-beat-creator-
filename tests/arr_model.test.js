const A=require('../js/arrangement.js');let fails=0,n=0;
const ok=(c,m)=>{n++;if(!c){fails++;console.log('  FAIL '+m)}else console.log('  ok   '+m)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const bars={0:2,1:2,2:4,3:1,4:2,5:2,6:8,7:2};const pb=p=>bars[p]||2;
// migration: the old demo song chains round-trip exactly
for(const L of [[0,0,1,0,2,3,3,1],[0,1,4,2,1,2,3,2,5],[],[7],[0,0,0,0]]){const a=A.fromSong(L,pb);ok(eq(A.toChain(a,pb),L),'fromSong→toChain keeps '+JSON.stringify(L));ok(A.validate(a).ok,'  and it validates')}
const a0=A.fromSong([0,0,1,0,2],pb);ok(A.totalBars(a0)===2+2+2+2+4,'clips are laid end to end by pattern length ('+A.totalBars(a0)+' bars)');
ok(a0.clips.every((c,i)=>i===0||c.start===a0.clips[i-1].start+a0.clips[i-1].len),'no gaps or overlaps after migration');
// version handling
ok(A.migrate(undefined,[0,1],pb).from===1&&eq(A.toChain(A.migrate(undefined,[0,1],pb).arr,pb),[0,1]),'a project with no arrangement migrates from its song');
const m2=A.migrate(a0,[9,9],pb);ok(eq(A.toChain(m2.arr,pb),[0,0,1,0,2]),'a saved v2 arrangement wins over a stale song list');
const fut=Object.assign(A.clone(a0),{v:9});const mf=A.migrate(fut,[0,1,2],pb);ok(eq(A.toChain(mf.arr,pb),[0,1,2])&&/newer/.test(mf.note),'a newer version falls back to the song and says so');
const bad=A.clone(a0);bad.clips[1].start=0;const mb=A.migrate(bad,[0,1],pb);ok(eq(A.toChain(mb.arr,pb),[0,1])&&/damaged/.test(mb.note),'a damaged arrangement is rebuilt and says so');
ok(!A.validate(null).ok&&!A.validate({}).ok&&!A.validate({v:2,tracks:[],clips:[],sections:[]}).ok,'validate rejects junk without throwing');
ok(A.VERSION===2&&A.empty().v===2,'VERSION is exported and matches empty()');
// edits
let r=A.addClip(A.empty(),{track:'t1',start:0,len:4,pat:2});ok(r.arr&&r.id,'addClip');let a=r.arr;
r=A.addClip(a,{track:'t1',start:2,len:2,pat:1});ok(r.err&&/taken/.test(r.err),'addClip refuses an overlap with a plain message');
r=A.addClip(a,{track:'t1',start:4,len:2,pat:1});a=r.arr;ok(A.validate(a).ok,'adjacent clip is fine');
const first=a.clips[0].id;r=A.resizeClip(a,first,5);ok(r.err,'resize into the next clip is refused');r=A.resizeClip(a,first,3);ok(r.arr&&r.arr.clips[0].len===3,'resize shorter works');
r=A.splitClip(a,first,2);ok(r.arr&&r.arr.clips.length===3&&A.validate(r.arr).ok&&A.totalBars(r.arr)===A.totalBars(a),'split keeps the total length');ok(A.splitClip(a,first,0).err&&A.splitClip(a,first,4).err,'split at an edge is refused');
const before=JSON.stringify(a);A.moveClip(a,first,8);A.deleteClip(a,first);A.addSection(a,'x',0,1);ok(JSON.stringify(a)===before,'edits never change the arrangement they were given');
r=A.moveClip(a,first,6);ok(r.arr&&A.validate(r.arr).ok,'moveClip to free space');ok(A.moveClip(a,first,4).err,'moveClip onto another clip is refused');
r=A.dupClip(a,a.clips[1].id);ok(r.arr&&A.validate(r.arr).ok&&r.arr.clips.length===3,'dupClip lands right after the original');
r=A.ripple(a,first);ok(r.arr&&r.arr.clips[0].start===0&&A.validate(r.arr).ok,'ripple delete closes the gap');
r=A.deleteClip(a,first);ok(r.arr.clips.length===1,'deleteClip');ok(A.deleteClip(a,'nope').err,'deleting a missing clip says so');
// repeats and chain
const rep=A.addClip(A.empty(),{track:'t1',start:0,len:8,pat:0}).arr;ok(eq(A.toChain(rep,pb),[0,0,0,0]),'an 8-bar clip of a 2-bar pattern plays it 4 times');
// sections
let s=A.addSection(a,'Hook',0,4);ok(s.arr&&s.arr.sections.length===1,'addSection');ok(A.addSection(s.arr,'Dup',2,4).err,'overlapping sections are refused');s=A.renameSection(s.arr,s.arr.sections[0].id,'Chorus');ok(s.arr.sections[0].name==='Chorus','renameSection');
// tracks, mute, solo
let t=A.addTrack(a,'pat','DRUMS 2');ok(t.arr&&t.id,'addTrack');const t2=A.addClip(t.arr,{track:t.id,start:0,len:2,pat:5}).arr;
ok(eq(A.toChain(t2,pb),A.toChain(a,pb)),'the first live pattern track drives the chain');
const muted=A.setTrack(t2,'t1',{mute:true}).arr;ok(eq(A.toChain(muted,pb),[5]),'muting the first track hands the chain to the next');
const soloed=A.setTrack(t2,t.id,{solo:true}).arr;ok(eq(A.toChain(soloed,pb),[5]),'solo plays only the soloed track');
ok(eq(A.toChain(A.setTrack(a,'t1',{mute:true}).arr,pb),[]),'everything muted gives an empty chain');
// where to start
const c3=A.fromSong([0,1,2,3],pb);ok(A.chainIndexAtBar(c3,0,pb)===0&&A.chainIndexAtBar(c3,2,pb)===1&&A.chainIndexAtBar(c3,4,pb)===2&&A.chainIndexAtBar(c3,8,pb)===3,'chainIndexAtBar maps a bar to a chain position');
// setPat and barOfChain
const sp=A.fromSong([0,1,2],pb);const c1=sp.clips[0].id;let q=A.setPat(sp,c1,6,pb);ok(q.err&&/next part/.test(q.err),'setPat to a longer pattern that would collide is refused');
q=A.setPat(sp,sp.clips[2].id,6,pb);ok(q.arr&&q.arr.clips[2].len===8&&A.validate(q.arr).ok,'setPat on the last clip takes the new length');
const rp=A.addClip(A.empty(),{track:'t1',start:0,len:4,pat:0}).arr;q=A.setPat(rp,rp.clips[0].id,3,pb);ok(q.arr&&q.arr.clips[0].len===2&&eq(A.toChain(q.arr,pb),[3,3]),'setPat keeps the number of repeats');
const bc=A.fromSong([0,1,2,3],pb);ok([0,1,2,3].every(i=>A.chainIndexAtBar(bc,A.barOfChain(bc,i,pb),pb)===i),'barOfChain inverts chainIndexAtBar');ok(A.barOfChain(rep,2,pb)===4,'barOfChain counts repeats inside a long clip');
// resync keeps sections and other tracks when the song list is edited the old way
let rs=A.fromSong([0,1,2],pb);rs=A.addSection(rs,'Hook',0,4).arr;const tr=A.addTrack(rs,'audio','VOX');rs=tr.arr;rs=A.addClip(rs,{track:tr.id,start:0,len:2,src:'x'}).arr;
const rs2=A.resync(rs,[0,1,2,3],pb);ok(eq(A.toChain(rs2,pb),[0,1,2,3])&&rs2.sections.length===1&&rs2.clips.some(c=>c.src==='x')&&A.validate(rs2).ok,'resync keeps sections and the audio track, and the chain matches the new song');
ok(A.validate(A.resync(null,[1,2],pb)).ok&&eq(A.toChain(A.resync(A.setTrack(rs,'t1',{mute:true}).arr,[5],pb),pb),[5]),'resync copes with no arrangement and with a muted driving track');
// survives JSON
ok(eq(JSON.parse(JSON.stringify(a)),a)&&A.validate(JSON.parse(JSON.stringify(a))).ok,'round-trips through JSON');
// ids never repeat after many edits
let z=A.empty();for(let i=0;i<50;i++){z=A.addClip(z,{track:'t1',start:i*2,len:2,pat:i%8}).arr}for(let i=0;i<25;i++){z=A.deleteClip(z,z.clips[0].id).arr}z=A.addClip(z,{track:'t1',start:200,len:1,pat:0}).arr;
ok(new Set(z.clips.map(c=>c.id)).size===z.clips.length,'ids stay unique after deleting and adding');
console.log(fails?'FAILS: '+fails:'all '+n+' checks passed');process.exit(fails?1:0);
