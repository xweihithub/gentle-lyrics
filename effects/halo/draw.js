export default function draw({kit}) {
 const edge='#635044';
 return [
  {role:'star',...kit.star(0,-68,32,.49,5),fill:'#FFD76A',stroke:edge,width:4},
  {role:'face',...kit.circle(-10,-71,2.5),fill:edge},
  {role:'face',...kit.circle(10,-71,2.5),fill:edge},
  {role:'face',d:'M-7 -62Q0 -54 7 -62',stroke:edge,width:3},
  {role:'spark',...kit.star(-49,-48,9,.25,4),fill:'#FFF1B7',stroke:edge,width:2.5},
  {role:'spark',...kit.star(45,-82,7,.25,4),fill:'#FFD76A',stroke:edge,width:2.5}
 ];
}
