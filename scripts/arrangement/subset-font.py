import json,sys
from fontTools import subset
from fontTools.ttLib import TTFont

source,config_path,target=sys.argv[1:]
config=json.load(open(config_path))
text=''.join(l['text'] for l in config['lines'])+config['song']['title']+config['song']['artist']
font=TTFont(source)
available=font.getBestCmap()
missing=sorted(set(c for c in text if not c.isspace() and ord(c) not in available))
if missing: raise ValueError('字体源缺字：'+''.join(missing))
options=subset.Options()
options.name_IDs=['*'];options.name_legacy=True;options.name_languages=['*']
subsetter=subset.Subsetter(options=options);subsetter.populate(text=text);subsetter.subset(font)
for record in font['name'].names:
    if record.nameID in (1,3,4,6,16,18):record.string='ChoiceXiaolaiArrangement'.encode(record.getEncoding())
font.save(target)
