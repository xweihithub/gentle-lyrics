export default function draw({kit}) {
  const edge='#FFEDAD', pivot=[0,0];
  const wing='M0 6C18 3 40 -22 60 -46Q60 -26 47 -13L58 -18Q54 -2 37 3L48 2Q40 14 7 13Z';
  return [
    {role:'tail',d:'M-6 5Q-9 23 -34 29Q-23 31 -16 28L-24 38Q-5 35 6 10Z',fill:'#F87343',stroke:edge,width:2,pivot},
    ...[-1,1].map(side=>({role:'wing',d:wing,pivot,fill:['#FFF6BE','#FFBC45','#F74732'],stroke:edge,width:2.4,data:{side}})),
    {role:'body',d:'M-7 16Q-12 0 -7 -17L-18 -29L-4 -24L-8 -37L5 -26Q20 -24 19 -11L28 -6L15 -4Q9 14 -7 16Z',fill:['#FF9145','#FF5B34','#FFD965'],stroke:edge,width:2,pivot},
    {role:'chest',d:'M-3 13 Q-3 -4 13 -6Q9 10 -3 13Z',fill:edge,pivot},
    {role:'eye',...kit.circle(10,-14,2.8),fill:'#422445',pivot},
    ...[-1,1].flatMap(side=>[0,1,2].map(i=>({role:'spark',...kit.star(side*(52+i*11),10-i*14,5+i,.25),
      fill:i===0?'#FF8E55':'#FFE99D',data:{side,i}}))),
  ];
}
