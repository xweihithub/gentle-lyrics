export default function draw({kit}) {
 return [
 {role:'drop',d:'M25 -83C25 -83 11 -63 14 -56C19 -43 36 -48 36 -58Q36 -67 25 -83Z',fill:'#8FCAD9',stroke:'#D9FCFF',width:3.5,pivot:[25,-62]},
 {role:'shine',d:'M21 -59L21 -56',stroke:'#FFFFFF',width:3.5,pivot:[25,-62]},
 {role:'tick',...kit.poly([[-34,-59],[-42,-50],[-34,-41]]),stroke:'#FFF2C6',width:3.5}
 ];
}
