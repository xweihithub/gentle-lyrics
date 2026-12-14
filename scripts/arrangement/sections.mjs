// A conservative structural cue, separate from emotional interpretation.
// Repeated multi-line passages suggest a chorus; gaps remain instrumental.
export function assignSections(config){
  const counts=new Map();config.lines.forEach(l=>counts.set(l.text,(counts.get(l.text)??0)+1));
  const kinds=config.lines.map(()=> 'verse');
  let i=0;
  while(i<config.lines.length){
    if(counts.get(config.lines[i].text)<2){i++;continue;}
    let end=i+1;while(end<config.lines.length&&counts.get(config.lines[end].text)>=2&&config.lines[end].start-config.lines[end-1].end<6)end++;
    if(end-i>=3)for(let k=i;k<end;k++)kinds[k]='chorus';i=end;
  }
  const sections=[];let group;
  config.lines.forEach((line,index)=>{
    if(group&&line.start-group.end>6){sections.push({id:`section${sections.length+1}`,type:'instrumental',start:group.end,end:line.start});group=null;}
    if(!group||group.type!==kinds[index]){group={id:`section${sections.length+1}`,type:kinds[index],start:line.start,end:line.end};sections.push(group);}
    group.end=line.end;line.sectionId=group.id;line.sectionType=group.type;
  });
  config.sections=sections;config.analysis.sectionBasis='重复歌词与停顿推断，未作为人工确认的歌曲结构';return config;
}
