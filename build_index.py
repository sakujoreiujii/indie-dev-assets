import csv, html
PK="/workspace/itch-assets/free-starter-pack/indie-dev-free-starter-pack-v1"
rows=list(csv.DictReader(open(PK+"/CONTENTS.csv")))
icons=[r for r in rows if r['source_pack']=='PixelForge RPG Icons']
sfx=[r for r in rows if r['source_pack']=='ByteForge Game SFX']
ui=[r for r in rows if r['source_pack']=='Obsidian HUD']
def catname(c): return c.split('_',1)[1].replace('_',' ')
def title(n):
    t=' '.join(w.capitalize() for w in n.split('_'))
    return 'UI '+t[3:] if t.startswith('Ui ') else t
icon_cards="\n".join(f'        <figure class="icon-card" data-cat="{html.escape(catname(r["category"]))}"><div class="icon-box"><img src="samples/icons/{r["asset"]}.png" alt="{title(r["asset"])} pixel art icon" loading="lazy" width="32" height="32"></div><figcaption>{title(r["asset"])}</figcaption></figure>' for r in icons)
sfx_btns="\n".join(f'        <button class="sfx-btn" type="button" data-src="samples/sfx/{r["asset"]}.ogg" aria-label="Play {title(r["asset"])}"><span class="play-ico" aria-hidden="true"></span><span class="sfx-meta"><span class="sfx-name">{title(r["asset"])}</span><span class="sfx-cat">{html.escape(catname(r["category"]))}</span></span><span class="sfx-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>' for r in sfx)
tpl=open('/workspace/itch-assets/showcase-site/index.template.html').read()
out=tpl.replace('{{ICON_CARDS}}',icon_cards).replace('{{SFX_BUTTONS}}',sfx_btns)
open('/workspace/itch-assets/showcase-site/index.html','w').write(out)
print(len(icons),len(sfx),len(ui))
