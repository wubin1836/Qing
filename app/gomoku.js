
'use strict'
const Five=(()=>{
 const n=11,dirs=[[1,0],[0,1],[1,1],[1,-1]]
 const fresh=()=>Array(n*n).fill(0)
 function shift(i,dx,dy,d){
   const x=i%n+dx*d,y=Math.floor(i/n)+dy*d
   return x>=0&&x<n&&y>=0&&y<n?x+n*y:-1
 }
 function line(board,i){
   if(!board[i])return []
   for(const [x,y] of dirs){
     const row=[i]
     for(const side of [-1,1]){
       for(let d=1;d<n;d++){
         const j=shift(i,x,y,side*d)
         if(board[j]!==board[i])break
         if(side===1)row.push(j);else row.unshift(j)
       }
     }
     if(row.length>=5)return row
   }
   return []
 }
 // Evaluate every five-point line crossing each free intersection; include broken threats.
 function score(b,i,p){
   let total=0,fours=0
   for(const [x,y] of dirs){
     scan:for(let start=-4;start<=0;start++){
       let count=0
       for(let d=start;d<start+5;d++){
         const j=shift(i,x,y,d)
         if(j===-1||b[j]===3-p)continue scan
         if(b[j]===p)count++
       }
       if(count===4)return 1e7
       if(count===3)fours++
       total+=[1,11,130,1800][count]
     }
   }
   return total+(fours>1?16000:0)
 }
 function choose(b,p,random=Math.random){
   let best=-1,moves=[]
   for(let i=0;i<n*n;i++){
     if(b[i])continue
     const attack=score(b,i,p),defend=score(b,i,3-p)
     const value=attack+(p===1 ? .84 : .95)*defend
     if(value>best){best=value;moves=[]}
     if(value===best)moves.push({i,why:attack===1e7?'连成五子':defend===1e7?'挡住对手的四连':attack>=16000?'制造双重威胁':defend>=16000?'封住对手的进攻线':attack>=1800?'冲击四连':defend>=1800?'拦住对手的三子':attack>defend?'延伸自己的棋形':'争夺有利位置'})
   }
   return moves.length?moves[Math.floor(random()*moves.length)]:null
 }
 return {n,fresh,choose,line}
})()
if(typeof module!=='undefined')module.exports=Five
