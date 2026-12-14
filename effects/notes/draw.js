export default function draw() {
 return [-1,0,1].map((side,k)=>({role:'note',d:'M-8 0C-22 2 -23 -13 -9 -15Q-3 -16 0 -12V-47L21 -41V-30L6 -35V-5Q3 0 -8 0Z',fill:['#79F3E2','#FFCC6E','#FFADCC'][k],stroke:'#FFF5CB',width:1.6,pivot:[0,0],data:{side},
 }));
}
