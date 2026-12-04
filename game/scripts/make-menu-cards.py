# Builds the Skins and Scrapbook pictures for the list menu from the Park pixel art.
# Run: python3 game/scripts/make-menu-cards.py
import sys
from PIL import Image, ImageEnhance
import os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','src','assets')+'/'
S=A+'menu/'
K=4
def bg(x,y):
    b=Image.open(A+'park/park-backdrop.webp').convert('RGBA')
    return b.crop((x,y,x+180,y+144))
def paste(base,im,x,y):
    base.alpha_composite(im,(x,y))
def tint(im, col, amt):
    # dusk tint: darken and pull toward col, stronger on the left where the words sit
    w,h=im.size
    ov=Image.new('RGBA',(w,h))
    px=ov.load()
    for i in range(w):
        a=int(255*(amt[0]+(amt[1]-amt[0])*i/(w-1)))
        for j in range(h): px[i,j]=col+(a,)
    out=im.copy(); out.alpha_composite(ov); return out

def up(im,k): return im.resize((im.width*k,im.height*k),Image.NEAREST)
def skins():
    im=up(bg(206,150),2)
    stall=up(Image.open(A+'park/bread-stall-hover.webp').convert('RGBA'),2)
    paste(im,stall,160,86)
    peck=Image.open(A+'park/pigeon-peck.webp').convert('RGBA').crop((0,0,64,64))
    paste(im,peck,112,218)
    return im
def clean_bg(x):
    # backdrop top (hedge and railings) over plain lawn from the ground layer, so no lamp or fountain
    b=bg(x,150)
    g=Image.open(A+'park/park-ground.webp').convert('RGBA').crop((130,46,310,145))
    b.alpha_composite(g,(0,45))
    return b
def scrap():
    im=up(clean_bg(36),2)
    stump=up(Image.open(A+'park/scrapbook-stump.webp').convert('RGBA'),2)
    paste(im,stump,196,140)
    peck=Image.open(A+'park/pigeon-peck.webp').convert('RGBA').crop((64*2,0,64*3,64))
    paste(im,peck,150,214)
    return im
for name,f in [('skins',skins),('scrapbook',scrap)]:
    im=f()
    im=tint(im,(38,26,52),(0.70,0.34))
    im=im.resize((720,576),Image.NEAREST).convert('RGB')
    im.save(S+name+'-card.webp',quality=90)
