export default function draw() {
 const edge='#734436';
 return [
  {role:'flame',d:'M0 -34C-36 -34 -34 -64 -19 -80Q-20 -65 -11 -65Q-12 -93 4 -108Q0 -86 16 -76Q21 -85 21 -89C46 -58 27 -32 0 -34Z',fill:'#FF9652',stroke:edge,width:4,pivot:[0,-34]},
  {role:'heart',d:'M-9 -38Q-19 -55 -2 -73Q0 -61 8 -55Q20 -37 -9 -38Z',fill:'#FFE29A',pivot:[0,-34]},
  {role:'face',d:'M-12 -61L-12 -57M12 -61L12 -57M-5 -49Q0 -45 5 -49',stroke:edge,width:3.5},
  {role:'spark',d:'M-39 -74L-44 -80M35 -95L40 -101',stroke:'#E97C45',width:3}
 ];
}
