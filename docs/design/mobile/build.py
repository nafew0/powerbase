#!/usr/bin/env python3
import re,math,json,glob,os,sys,datetime
D=os.path.dirname(os.path.abspath(__file__)); APP=os.path.abspath(D+'/../../..')
LU=APP+'/node_modules/lucide-react/dist/esm/icons/'
C=dict(void='#0e0e14',v2='#1a1a22',v3='#2a2a32',deep='#08080c',star='#f5f3ef',sil='#b0b0b8',dim='#8e8e96',gold='#c1b38d',goldl='#e2d7bb',goldp='#efe8d6',gm1='#4f3921',gm2='#958464',gm4='#92805f',fron='#b78f65',emb='#a2682c',neb='#8b6fc0',haze='#5a4a67',nd='#2a1f3d',tint='#b8a4e3',teal='#2fa6c8',rose='#e8708c',amb='#e07040',ok='#7fb685',warn='#e8a040',bad='#d9675b')
bp=open(APP+'/src/ui/brandPaths.ts').read()
SB=re.search(r"STARBURST_PATH =\s*'([^']+)'",bp)[1]; PP=re.search(r"P_PATH =\s*'([^']+)'",bp)[1]
n=[0]
def uid(): n[0]+=1; return f'g{n[0]}'
def grad(i,st,v='x1="0" y1="1" x2="1" y2="0"'): return f'<linearGradient id="{i}" {v}>'+''.join(f'<stop offset="{o}" stop-color="{c}"></stop>' for o,c in st)+'</linearGradient>'
METAL=[(0,C['gm1']),(.4,C['gm2']),(.7,C['goldl']),(1,C['gold'])]
def stars(cx,cy,o,i,p=8): return ' '.join(f'{cx+(o if k%2==0 else i)*math.cos(math.pi*k/p-math.pi/2):.2f},{cy+(o if k%2==0 else i)*math.sin(math.pi*k/p-math.pi/2):.2f}' for k in range(p*2))
def spark(cx,cy,r,fill=C['goldp']):
    pts=[]
    for k in range(16):
        a=math.pi*k/8-math.pi/2; rr=r if k%4==0 else (r*.5 if k%2==0 else r*.13)
        pts.append(f'{cx+rr*math.cos(a):.2f},{cy+rr*math.sin(a):.2f}')
    return f'<polygon points="{" ".join(pts)}" fill="{fill}"></polygon>'
def icon(name,s=22,sw=1.7,fill='none'):
    p=LU+name+'.js'
    src=open(p).read(); q=re.search(r"export \{ default \} from '\./([\w-]+)\.js'",src)
    if q: return icon(q[1],s,sw,fill)
    m=re.search(r'createLucideIcon\("[^"]+",\s*(\[.*\])\s*\)',src,re.S) or re.search(r'__iconNode = (\[.*?\]);',src,re.S)
    body=''
    for t,a in re.findall(r'\[\s*"(\w+)",\s*\{(.*?)\}\s*\]',m[1],re.S):
        at=re.findall(r'"?([\w-]+)"?:\s*"([^"]*)"',a); body+=f'<{t} '+' '.join(f'{k}="{v}"' for k,v in at if k!='key')+f'></{t}>'
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="{fill}" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink: 0">{body}</svg>'
PL={'AK':('#e2d7bb','#a2682c','#2a1f3d'),'MR':('#b8a4e3','#8b6fc0','#2a1f3d'),'NH':('#8fd0e2','#2f7f9c','#14202c'),'EK':('#f3b3c1','#b0566c','#2a1420'),'IL':('#e8b2e0','#8f4d8b','#28122a'),'SM':('#c9c9d2','#6f6f7b','#1a1a22'),'BP':('#b9d8bd','#557f5b','#132018'),'SA':('#efe8d6','#958464','#2c2114'),'LM':('#c9c9d2','#6f6f7b','#1a1a22'),'DM':('#efe8d6','#c1b38d','#4f3921'),'RD':('#f0a184','#b0512c','#2a120a'),'TG':('#a9b6ee','#5b69a8','#161a30'),'JR':('#d6c3f3','#7a5fa8','#221a33')}
RING=dict(gold=C['gold'],silver=C['sil'],bronze=C['fron'],none='')
def av(ini,s=44,ring='none'):
    a,b,c=PL[ini]; s=int(s); r=RING[ring]
    bd=f'box-shadow: 0 0 0 2px {C["void"]}, 0 0 0 3.5px {r};' if r else ''
    return f'<span aria-hidden="true" style="flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; width: {s}px; height: {s}px; border-radius: 50%; background: radial-gradient(circle at 30% 22%, {a} 0%, {b} 42%, {c} 100%); {bd} color: #fff; font-family: \'Bodoni Moda\', serif; font-weight: 600; font-size: {round(s*.36)}px; letter-spacing: 0.01em; text-shadow: 0 1px 3px rgba(8,8,12,.75)">{ini}</span>'
BM=dict(gold=(C['gm1'],C['gm2'],C['goldl'],C['gold']),silver=('#55555e',C['dim'],C['star'],C['sil']),bronze=(C['gm1'],C['emb'],C['fron'],'#8f5a2e'),streak=(C['nd'],C['amb'],C['goldl'],C['gold']),star=(C['nd'],C['neb'],C['tint'],C['neb']),verified=(C['gm1'],C['gm2'],C['goldl'],C['gold']),invited=(C['nd'],C['haze'],C['tint'],C['neb']),holder=(C['gm1'],C['gm2'],C['goldl'],C['gold']))
BL=dict(gold='Gold badge',silver='Silver badge',bronze='Bronze badge',streak='Streak badge',star='Achievement',verified='Verified',invited='Invited by Dylan',holder='Badge holder')
def badge(k,s=40):
    sh,mi,li,ba=BM[k]; a,b,c=uid(),uid(),uid()
    ic={'verified':f'<path d="M21 33 l7 7 l15 -16" fill="none" stroke="{C["ok"]}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"></path>','streak':f'<path d="M32 15 C36 23 44 26 44 36 A12 12 0 0 1 20 36 C20 29 25 26 26 20 C29 25 30 27 32 28 C33 24 33 20 32 15 Z" fill="url(#{b})"></path>','holder':f'<path d="M32 14 L46 19 V31 C46 40 40 46 32 50 C24 46 18 40 18 31 V19 Z" fill="url(#{b})"></path><polygon points="{stars(32,31,7,3,5)}" fill="{C["void"]}" opacity="0.75"></polygon>','invited':f'<polygon points="{stars(32,32,15,6,4)}" fill="{C["tint"]}"></polygon>'}.get(k,f'<polygon points="{stars(32,32,15,6.5)}" fill="url(#{b})"></polygon>')
    return f'<svg role="img" aria-label="{BL[k]}" viewBox="0 0 64 64" width="{s}" height="{s}" style="flex-shrink: 0"><defs>{grad(a,[(0,sh),(.45,mi),(.7,li),(1,ba)])}{grad(b,[(0,mi),(.6,ba),(1,li)],"x1=\"0\" y1=\"1\" x2=\"0\" y2=\"0\"")}<radialGradient id="{c}" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="{C["v3"]}"></stop><stop offset="1" stop-color="{C["deep"]}"></stop></radialGradient></defs><circle cx="32" cy="32" r="30" fill="url(#{a})"></circle><circle cx="32" cy="32" r="24" fill="url(#{c})"></circle>{ic}<path d="M12 22 A22 22 0 0 1 30 8" fill="none" stroke="{C["star"]}" stroke-opacity="0.4" stroke-width="2" stroke-linecap="round"></path></svg>'
def coin(s=18):
    a=uid(); return f'<svg viewBox="0 0 24 24" width="{s}" height="{s}" aria-hidden="true" style="flex-shrink: 0"><defs>{grad(a,METAL)}</defs><circle cx="12" cy="12" r="11" fill="url(#{a})"></circle><circle cx="12" cy="12" r="8" fill="none" stroke="{C["gm1"]}" stroke-opacity="0.45" stroke-width="1.2"></circle><path d="M12 7.2 L13.3 10.7 L16.8 12 L13.3 13.3 L12 16.8 L10.7 13.3 L7.2 12 L10.7 10.7 Z" fill="{C["gm1"]}" fill-opacity="0.6"></path></svg>'
def flame(s=20,on=1):
    a=uid(); on=int(on); st=[(0,C['amb']),(.65,C['gold']),(1,C['goldp'])] if on else [(0,'#55555e'),(1,C['sil'])]
    return f'<svg class="{"flk" if on else ""}" viewBox="0 0 24 24" width="{s}" height="{s}" aria-hidden="true" style="flex-shrink: 0; transform-origin: 50% 90%"><defs>{grad(a,st,"x1=\"0\" y1=\"1\" x2=\"0\" y2=\"0\"")}</defs><path d="M12 1.5 C15 6.5 20 9 20 15 A8 8 0 0 1 4 15 C4 10.5 7.2 8.3 8 4.5 C10 7.5 11 9 12 9.8 C12.8 7.4 12.9 4.4 12 1.5 Z" fill="url(#{a})"></path><path d="M12 12 C13.6 14 15 15.2 15 17.2 A3 3 0 0 1 9 17.2 C9 15.4 10.6 14.2 12 12 Z" fill="{C["goldp"] if on else C["sil"]}" fill-opacity="0.85"></path></svg>'
def logo(s=36,anim=0):
    a,b=uid(),uid(); an=int(anim)
    return f'<svg viewBox="80 40 380 380" width="{s}" height="{s}" role="img" aria-label="PowerBase" style="flex-shrink: 0; overflow: visible"><defs>{grad(a,[(.03,"#7a6542"),(.35,C["gm2"]),(.6,C["gold"]),(.8,C["goldl"]),(1,C["gold"])],"x1=\"0\" y1=\"1\" x2=\"0\" y2=\"0\"")}{grad(b,[(0,C["gm2"]),(.6,C["gold"]),(.85,C["goldp"]),(1,C["gold"])])}</defs><g class="{"flare" if an else ""}" style="transform-origin: 390px 115px"><path d="{SB}" transform="translate(46 64) scale(2.35) translate(-140 0)" fill="url(#{b})"></path></g><g class="{"rise" if an else ""}"><path d="{PP}" transform="translate(-14 22)" fill-rule="evenodd" fill="url(#{a})"></path></g></svg>'
def arc(pct,size=64,sw=4,start=-135,sweep=270,sp=0,cls='dr'):
    pct,size,sw,start,sweep=map(float,(pct,size,sw,start,sweep)); sp=float(sp) or sw*2.6; pad=sp; r=size/2-pad; c=size/2
    P=lambda d:(c+r*math.sin(math.radians(d)),c-r*math.cos(math.radians(d)))
    def A(a,b):
        (x0,y0),(x1,y1)=P(a),P(b); return f'M{x0:.2f} {y0:.2f} A{r:.2f} {r:.2f} 0 {1 if b-a>180 else 0} 1 {x1:.2f} {y1:.2f}'
    e=start+sweep*min(pct,.9999)/1; g=uid(); L=2*math.pi*r*(sweep*pct)/360; full=start+(sweep if sweep<360 else 359.99); hx,hy=P(e)
    return f'<svg width="{size:g}" height="{size:g}" viewBox="0 0 {size:g} {size:g}" aria-hidden="true" style="flex-shrink: 0; overflow: visible"><defs>{grad(g,[(0,C["gm2"]),(.6,C["gold"]),(1,C["goldp"])])}</defs><path d="{A(start,full)}" fill="none" stroke="{C["v3"]}" stroke-width="{sw:g}" stroke-linecap="round"></path><path class="{cls}" d="{A(start,max(e,start+.5))}" fill="none" stroke="url(#{g})" stroke-width="{sw:g}" stroke-linecap="round" style="--l: {L:.1f}; stroke-dasharray: {L:.1f} 9999"></path><g class="pop" style="transform-origin: {hx:.1f}px {hy:.1f}px">{spark(hx,hy,sp)}</g></svg>'
def sky(o=1,seed=3):
    import random; R=random.Random(int(float(seed))); s=''
    for k in range(46):
        r=R.choice([.6,.6,.8,1,1.5]); s+=f'<circle class="{"tw" if k%6==0 else ""}" style="animation-delay: {-R.random()*5:.1f}s" cx="{R.random()*390:.0f}" cy="{R.random()*844:.0f}" r="{r}" fill="{R.choice([C["star"],C["star"],C["goldl"],C["tint"]])}" opacity="{R.uniform(.25,.8):.2f}"></circle>'
    return f'<div aria-hidden="true" style="position: absolute; inset: 0; overflow: hidden; opacity: {o}; pointer-events: none"><div class="drift" style="position: absolute; width: 560px; height: 520px; right: -230px; top: -210px; border-radius: 50%; background: radial-gradient(closest-side, rgba(139,111,192,.42), rgba(90,74,103,.16) 55%, transparent)"></div><div class="drift2" style="position: absolute; width: 560px; height: 560px; left: -280px; bottom: -220px; border-radius: 50%; background: radial-gradient(closest-side, rgba(90,74,103,.5), rgba(42,31,61,.3) 60%, transparent)"></div><svg width="390" height="844" viewBox="0 0 390 844" style="position: absolute; inset: 0">{s}</svg></div>'
def chip(l,t=''):
    col={'ESMG':C['neb'],'SFLBL':C['fron'],'DFWBL':C['teal'],'MIBL':C['rose']}[l]
    return f'<span style="display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; color: {C["sil"]}; font-size: 12px"><span style="width: 7px; height: 7px; border-radius: 50%; background: {col}"></span>{l}</span>'
TAB=[('Home','home','Home'),('Directory','orbit','Directory'),('Requests','hand-helping','Requests'),('Alerts','bell','Alerts'),('Me','circle-user-round','Me')]
def tabs(act,dot='Alerts'):
    act=int(act); g=uid(); o=f'<nav aria-label="Main" style="position: absolute; left: 0; right: 0; bottom: 0; height: 100px; z-index: 20"><svg width="390" height="100" viewBox="0 0 390 100" aria-hidden="true" style="position: absolute; inset: 0; overflow: visible"><defs>{grad(g,[(0,"rgba(193,179,141,.12)"),(max(.02,.1+act*.2-.16),"rgba(193,179,141,.3)"),(.1+act*.2,C["goldp"]),(min(.98,.1+act*.2+.16),"rgba(193,179,141,.3)"),(1,"rgba(193,179,141,.12)")],"x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"")}</defs><path d="M0 30 Q195 -2 390 30 V100 H0 Z" fill="{C["deep"]}"></path><path d="M0 30 Q195 -2 390 30" fill="none" stroke="url(#{g})" stroke-width="1.6"></path></svg><span class="glide" aria-hidden="true" style="position: absolute; left: 0; top: 0; width: 26px; height: 26px; offset-path: path(\'M0 30 Q195 -2 390 30\'); offset-rotate: 0deg; offset-distance: {10+act*20}%"><svg width="26" height="26" viewBox="0 0 26 26" style="display: block">{spark(13,13,12)}</svg></span><div style="position: absolute; left: 0; right: 0; top: 30px; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr))">'
    for k,(t,ic,h) in enumerate(TAB):
        on=k==act; y=[8,1,-2,1,8][k]
        o+=f'<a href="{h}.dc.html" {"aria-current=\"page\"" if on else ""} style="position: relative; top: {y}px; display: flex; flex-direction: column; align-items: center; gap: 3px; min-height: 48px; padding-top: 4px; text-decoration: none; font-size: 11px; font-weight: 500; color: {C["goldl"] if on else C["dim"]}">{icon(ic,22,1.6)}<span>{t}</span>'+(f'<span style="position: absolute; top: 3px; left: calc(50% + 7px); width: 8px; height: 8px; border-radius: 50%; background: {C["rose"]}; border: 2px solid {C["deep"]}"></span>' if t==dot and not on else '')+'</a>'
    return o+'</div></nav>'
def pill(pts='71',st='6',on=1): return f'<a href="Me.dc.html" aria-label="{pts} points, {st} day streak" style="display: inline-flex; align-items: center; gap: 7px; height: 44px; padding: 0 14px 0 9px; border-radius: 99px; border: 1px solid {C["v3"]}; background: rgba(26,26,34,.75); text-decoration: none; color: {C["goldl"]}; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums">{coin(22)}<span>{pts}</span><span style="width: 1px; height: 16px; background: {C["v3"]}"></span>{flame(18,on)}<span style="color: {C["star"]}">{st}</span></a>'
def hd(title,back,right=''): return f'<header style="position: relative; z-index: 5; display: flex; align-items: center; gap: 6px; padding: 54px 16px 10px 8px"><a href="{back}.dc.html" aria-label="Back" style="display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; color: {C["goldl"]}">{icon("chevron-left",26)}</a><span style="flex: 1; min-width: 0; font-size: 16px; font-weight: 600">{title}</span>{right}</header>'
SC={'cafe':'<rect width="300" height="200" fill="#2a1f3d"/><circle cx="210" cy="92" r="46" fill="#e2d7bb"/><circle cx="210" cy="92" r="70" fill="#c1b38d" opacity=".18"/><path d="M0 140 H300 V200 H0Z" fill="#0e0e14"/><path d="M34 60 H150 V200 H34Z" fill="#1a1a22"/><path d="M26 60 H158 L148 82 H36Z" fill="#b78f65"/><path d="M50 60h14l-3 22H48zM84 60h14v22H84zM118 60h14l4 22h-16z" fill="#efe8d6"/><rect x="48" y="96" width="50" height="52" fill="#e8a040" opacity=".75"/><rect x="110" y="96" width="26" height="104" fill="#4f3921"/><path d="M196 164h40v8h-40zM214 172h4v28h-4z" fill="#958464"/>','sky':'<rect width="300" height="200" fill="#1c1630"/><rect y="90" width="300" height="110" fill="#5a4a67"/><circle cx="82" cy="104" r="30" fill="#e8708c" opacity=".85"/><path d="M120 200V70h26v130zM152 200V48h20v152zM178 200V84h34v116zM218 200V60h16v140zM240 200V98h40v102zM0 200v-46h52v46zM58 200v-70h22v70zM88 200v-50h26v50z" fill="#0e0e14"/><path d="M124 80h4v4h-4zM134 92h4v4h-4zM156 60h4v4h-4zM162 76h4v4h-4zM186 96h4v4h-4zM198 110h4v4h-4zM250 112h4v4h-4zM262 128h4v4h-4zM64 142h4v4h-4zM18 164h4v4h-4z" fill="#e2d7bb"/>','lens':'<rect width="300" height="200" fill="#14141c"/><circle cx="150" cy="100" r="78" fill="#2a2a32"/><circle cx="150" cy="100" r="62" fill="#0e0e14"/><circle cx="150" cy="100" r="44" fill="#2a1f3d"/><circle cx="150" cy="100" r="26" fill="#8b6fc0" opacity=".7"/><circle cx="150" cy="100" r="12" fill="#08080c"/><circle cx="128" cy="76" r="12" fill="#efe8d6" opacity=".7"/><circle cx="176" cy="126" r="6" fill="#e8708c" opacity=".7"/>','build':'<rect width="300" height="200" fill="#16202b"/><circle cx="60" cy="50" r="22" fill="#e2d7bb" opacity=".9"/><path d="M0 160h300v40H0z" fill="#0e0e14"/><path d="M90 160V92l62-40 62 40v68z" fill="none" stroke="#c1b38d" stroke-width="5"/><path d="M90 92h124M121 160V72M152 160V52M183 160V72M90 126h124" stroke="#958464" stroke-width="4"/><path d="M236 160V30h46M236 30l-30 0M270 30v34" stroke="#b78f65" stroke-width="4" fill="none"/><rect x="262" y="64" width="16" height="12" fill="#e07040"/>','bread':'<rect width="300" height="200" fill="#2b170c"/><path d="M0 150h300v50H0z" fill="#1a0e08"/><path d="M60 150c-14-46 22-78 62-78s76 32 62 78z" fill="#b78f65"/><path d="M84 96l22 34M112 84l20 42M142 84l14 40" stroke="#efe8d6" stroke-width="5" stroke-linecap="round"/><path d="M176 150c-6-30 16-54 46-54s52 24 44 54z" fill="#a2682c"/><path d="M200 112l14 24M224 104l12 28" stroke="#e2d7bb" stroke-width="4" stroke-linecap="round"/><path d="M90 52c-8-10 8-16 0-28M130 48c-8-10 8-16 0-28M220 74c-8-10 8-16 0-28" stroke="#efe8d6" stroke-opacity=".4" stroke-width="3" fill="none" stroke-linecap="round"/>','talk':'<rect width="300" height="200" fill="#2a1f3d"/><circle cx="104" cy="92" r="34" fill="#c1b38d"/><path d="M44 200c0-48 26-66 60-66s60 18 60 66z" fill="#958464"/><circle cx="206" cy="104" r="28" fill="#b8a4e3"/><path d="M156 200c0-40 22-56 50-56s50 16 50 56z" fill="#8b6fc0"/><path d="M150 26h84a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10h-60l-14 14v-14h-10a10 10 0 0 1-10-10V36a10 10 0 0 1 10-10z" fill="#efe8d6"/><path d="M160 40h64M160 52h40" stroke="#2a1f3d" stroke-width="4" stroke-linecap="round"/>'}
def avh(v,s=46):
    s=int(s); return f'<span aria-hidden="true" style="flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; width: {s}px; height: {s}px; border-radius: 50%; background: {{{{ {v}.g }}}}; box-shadow: {{{{ {v}.r }}}}; color: #fff; font-family: \'Bodoni Moda\', serif; font-weight: 600; font-size: {round(s*.36)}px; text-shadow: 0 1px 3px rgba(8,8,12,.75)">{{{{ {v}.in }}}}</span>'
RK=dict(AK='gold',IL='silver',SA='silver',NH='silver',LM='silver',RD='bronze')
PPLJS='ppl = {'+', '.join(f"{k}: {{ in: '{k}', g: 'radial-gradient(circle at 30% 22%, {a} 0%, {b} 42%, {c} 100%)', r: '"+(f"0 0 0 2px #0e0e14, 0 0 0 3.5px {RING[RK[k]]}" if k in RK else '0 0 0 0 transparent')+"' }" for k,(a,b,c) in PL.items())+'};\n'
def week(size=300,sw=4):
    size=float(size); c=size/2; r=c-34; o=''; g=uid(); P=lambda d,q:(c+q*math.sin(math.radians(d)),c-q*math.cos(math.radians(d)))
    an=[-126+252*k/6 for k in range(7)]; A=lambda a,b:'M%.1f %.1f A%.1f %.1f 0 %d 1 %.1f %.1f'%(*P(a,r),r,r,1 if b-a>180 else 0,*P(b,r)); L=2*math.pi*r*210/360
    o+=f'<defs>{grad(g,[(0,C["emb"]),(.5,C["gold"]),(1,C["goldp"])])}</defs><path d="{A(an[0],an[6])}" fill="none" stroke="{C["v3"]}" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"></path><path class="dr" d="{A(an[0],an[5])}" fill="none" stroke="url(#{g})" stroke-width="{sw}" stroke-linecap="round" style="stroke-dasharray: {L:.1f} 9999"></path>'
    for k,(a,d) in enumerate(zip(an,'TFSSMTW')):
        x,y=P(a,r); tx,ty=P(a,r+(31 if k==6 else 24))
        if k<6: o+=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{7+k*.9:.1f}" fill="url(#{g})" stroke="{C["void"]}" stroke-width="3"></circle>'
        else: o+=f'<circle class="pulse" style="transform-origin: {x:.1f}px {y:.1f}px" cx="{x:.1f}" cy="{y:.1f}" r="13" fill="none" stroke="{C["amb"]}"></circle><circle cx="{x:.1f}" cy="{y:.1f}" r="12" fill="{C["void"]}" stroke="{C["amb"]}" stroke-width="2.5"></circle>'
        o+=f'<text x="{tx:.1f}" y="{ty+4:.1f}" text-anchor="middle" font-family="Inter, sans-serif" font-size="12" font-weight="600" fill="{C["star"] if k==6 else C["dim"]}">{d}</text>'
    return f'<svg width="{size:g}" height="{size:g}" viewBox="0 0 {size:g} {size:g}" role="img" aria-label="Posted six days in a row, Thursday to Tuesday. Today is still open." style="overflow: visible">{o}</svg>'
def scene(k,w='100%',h='180px',r='0'): return f'<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="display: block; width: {w}; height: {h}; border-radius: {r}">'+re.sub(r'<(\w+)([^>]*)/>',r'<\1\2></\1>',SC[k])+'</svg>'
FN=dict(week=week,avh=avh,i=icon,av=av,badge=badge,coin=coin,flame=flame,logo=logo,arc=arc,sky=sky,chip=chip,tabs=tabs,pill=pill,hd=hd,scene=scene,spark=lambda s=16,f=C['goldp']:f'<svg width="{s}" height="{s}" viewBox="0 0 26 26" aria-hidden="true" style="flex-shrink: 0">{spark(13,13,12.5,f)}</svg>',fx=lambda:'<canvas ref="{{ fxc }}" width="390" height="844" aria-hidden="true" style="position: absolute; inset: 0; z-index: 60; width: 390px; height: 844px; pointer-events: none"></canvas>')
def macros(s):
    def r(m):
        p=[x.strip() for x in m[1].split('|')]; return str(FN[p[0]](*p[1:]))
    prev=None
    while prev!=s: prev=s; s=re.sub(r'\[\[((?:(?!\[\[|\]\]).)+)\]\]',r,s,flags=re.S)
    return s
B="display: inline-flex; align-items: center; justify-content: center; gap: 8px; box-sizing: border-box; min-height: 50px; padding: 0 20px; border-radius: 14px; font-family: 'Archivo Narrow', sans-serif; font-weight: 600; font-size: 15px; letter-spacing: .06em; text-transform: uppercase; text-decoration: none; cursor: pointer; white-space: nowrap;"
W={'f':'display: flex','if':'display: inline-flex','c':'display: flex; flex-direction: column','ac':'align-items: center','ae':'align-items: flex-end','ab':'align-items: baseline','as':'align-items: flex-start','jb':'justify-content: space-between','jc':'justify-content: center','je':'justify-content: flex-end','x1':'flex: 1; min-width: 0','x0':'flex-shrink: 0','wr':'flex-wrap: wrap','rel':'position: relative','abs':'position: absolute','in0':'inset: 0','tc':'text-align: center','tl':'text-align: left','nw':'white-space: nowrap','ell':'white-space: nowrap; overflow: hidden; text-overflow: ellipsis','ov':'overflow: hidden','sy':'overflow-x: hidden; overflow-y: auto; scrollbar-width: none','sx':'overflow-x: auto; scrollbar-width: none','w%':'width: 100%','h%':'height: 100%','bo':"font-family: 'Bodoni Moda', serif; font-weight: 500; letter-spacing: -.015em",'an':"font-family: 'Archivo Narrow', sans-serif; font-weight: 600",'num':'font-variant-numeric: tabular-nums','bd':'border: 1px solid '+C['v3'],'bdg':'border: 1px solid rgba(193,179,141,.45)','bt':'border-top: 1px solid '+C['v3'],'bb':'border-bottom: 1px solid '+C['v3'],'card':f'background: {C["v2"]}; border: 1px solid {C["v3"]}; border-radius: 20px','b0':'background: none; border: 0; padding: 0; margin: 0; color: inherit; font: inherit; cursor: pointer; text-align: inherit','a0':'color: inherit; text-decoration: none','btnp':B+f"border: 0; background: linear-gradient(100deg, {C['gold']}, {C['goldl']} 55%, {C['gold']}); color: {C['void']}",'btns':B+f"background: transparent; border: 1px solid rgba(193,179,141,.45); color: {C['goldl']}",'btng':B+f"background: transparent; border: 0; color: {C['sil']}",'b4':'font-weight: 400','b5':'font-weight: 500','b6':'font-weight: 600','b7':'font-weight: 700','r%':'border-radius: 50%','m0':'margin: 0','inp':f"box-sizing: border-box; width: 100%; min-height: 50px; padding: 0 16px; border-radius: 14px; border: 1px solid {C['v3']}; background: rgba(26,26,34,.85); color: {C['star']}; font: 400 16px Inter, sans-serif; outline-color: {C['gold']}",'sheet':f"position: absolute; left: 0; right: 0; bottom: 0; z-index: 40; background: {C['v2']}; border-top: 1px solid rgba(193,179,141,.35); border-radius: 28px 28px 0 0; padding: 26px 20px 34px"}
NU={'g':'gap','p':'padding','pt':'padding-top','pb':'padding-bottom','pl':'padding-left','pr':'padding-right','m':'margin','mt':'margin-top','mb':'margin-bottom','ml':'margin-left','mr':'margin-right','w':'width','h':'height','mh':'min-height','r':'border-radius','t':'font-size','top':'top','left':'left','right':'right','bot':'bottom','mw':'max-width'}
def short(v):
    o=[]
    for w in v.split():
        if w in W: o.append(W[w]); continue
        if w in C: o.append('color: '+C[w]); continue
        if w.startswith('bg:'): o.append('background: '+C[w[3:]]); continue
        m=re.fullmatch(r'(px|py)(-?\d+)',w)
        if m: a=('left','right') if m[1]=='px' else ('top','bottom'); o+= [f'padding-{a[0]}: {m[2]}px',f'padding-{a[1]}: {m[2]}px']; continue
        m=re.fullmatch(r'lh(\d+)',w)
        if m: o.append(f'line-height: {int(m[1])/100:g}'); continue
        m=re.fullmatch(r'z(\d+)',w)
        if m: o.append('z-index: '+m[1]); continue
        m=re.fullmatch(r'gc(\d)',w)
        if m: o.append(f'display: grid; grid-template-columns: repeat({m[1]}, minmax(0, 1fr))'); continue
        m=re.fullmatch(r'([a-z]+)(-?\d+)',w)
        if m and m[1] in NU: o.append(f'{NU[m[1]]}: {m[2]}px'); continue
        raise SystemExit('unknown shorthand '+w+' in '+v)
    return '; '.join(x.rstrip('; ') for x in o)
def styles(s):
    def tag(m):
        t=m[0]; a=re.search(r'\ss="([^"]*)"',t)
        if not a: return t
        st=short(a[1]); t=t.replace(a[0],'',1); b=re.search(r'\sstyle="([^"]*)"',t)
        if b: return t.replace(b[0],f' style="{st}; {b[1]}"',1)
        return re.sub(r'^<([\w-]+)',lambda k:f'<{k[1]} style="{st}"',t)
    return re.sub(r'<[a-zA-Z][^<>]*>',tag,s)
CSS='''body{margin:0}*{box-sizing:border-box}a{color:#e2d7bb}a:hover{color:#efe8d6}*{-webkit-tap-highlight-color:transparent}button:active,a:active{opacity:.8}
:focus-visible{outline:2px solid #c1b38d;outline-offset:2px}::placeholder{color:#8e8e96}
.flk{animation:flk 2.6s ease-in-out infinite}@keyframes flk{0%,100%{transform:scale(1)}30%{transform:scale(1.05,.97) rotate(-1.5deg)}65%{transform:scale(.97,1.07) rotate(1.5deg)}}
.tw{animation:tw 5s ease-in-out infinite}@keyframes tw{50%{opacity:.08}}
.drift{animation:dr1 26s ease-in-out infinite alternate}@keyframes dr1{to{transform:translate(-46px,40px) scale(1.1)}}
.drift2{animation:dr2 32s ease-in-out infinite alternate}@keyframes dr2{to{transform:translate(50px,-34px) scale(1.12)}}
.glide{animation:gl .9s cubic-bezier(.19,1,.22,1)}@keyframes gl{from{offset-distance:50%;opacity:0}}
.dr{animation:drw 1.4s cubic-bezier(.19,1,.22,1)}@keyframes drw{from{stroke-dasharray:0 9999}}
.pop{animation:pop .7s .7s cubic-bezier(.34,1.8,.5,1) backwards}@keyframes pop{from{transform:scale(0) rotate(-60deg)}}
.up{animation:up .7s cubic-bezier(.19,1,.22,1) backwards}@keyframes up{from{opacity:0;transform:translateY(18px)}}
.sh{animation:sh .5s cubic-bezier(.19,1,.22,1)}@keyframes sh{from{transform:translateY(100%)}}
.flare{animation:fla 1.5s cubic-bezier(.19,1,.22,1)}@keyframes fla{from{opacity:0;transform:rotate(-120deg)}}
.rise{animation:ris 1.1s .5s cubic-bezier(.19,1,.22,1) backwards}@keyframes ris{from{opacity:0;transform:translateY(50px)}}
.spin{animation:spin 60s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
.pulse{animation:pul 2.4s ease-out infinite}@keyframes pul{from{transform:scale(.7);opacity:.8}to{transform:scale(2.1);opacity:0}}
.flip{animation:flip 1.1s .25s cubic-bezier(.34,1.5,.5,1) backwards}@keyframes flip{from{transform:perspective(700px) rotateY(-200deg) scale(.3);opacity:0}}
.grow{transform-origin:50% 100%;animation:grw .9s cubic-bezier(.34,1.3,.5,1) backwards}@keyframes grw{from{transform:scaleY(0)}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}'''
FX=open(D+'/fx.js').read()
def build(f):
    name=os.path.basename(f)[:-5]; s=open(f).read(); n[0]=0
    head,_,js=s.partition('\n@@js\n'); title,_,body=head.partition('\n')
    html=styles(macros(body))
    js=js or 'renderVals() { return {}; }'
    if '{{ fxc }}' in html: js=FX+js.replace('return {','return { fxc: this.fxr, ',1) if 'renderVals' in js else FX+js
    if 'this.ppl' in js: js=PPLJS+js
    out=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title.strip()}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo+Narrow:wght@500;600&family=Bodoni+Moda:opsz,wght@6..96,400..700&family=Inter:wght@400;500;600;700&display=swap">
<style>
{CSS}
</style>
</helmet>
<div style="position: relative; width: 390px; height: 844px; overflow: hidden; box-sizing: border-box; display: flex; flex-direction: column; background: {C['void']}; color: {C['star']}; font-family: Inter, sans-serif; font-size: 15px; line-height: 1.45">
{html.strip()}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":390,"height":844}}}}'>
class Component extends DCLogic {{
{js.strip()}
}}
</script>
</body>
</html>
'''
    return name,title.strip(),out
DAY=[('#08080c','#efebe2'),('#0e0e14','#f5f3ef'),('#1a1a22','#fbfaf7'),('#2a2a32','#e0dacd'),('rgba(26,26,34','rgba(251,250,247')]
def day(o):
    for a,b in (('stop-color="#2a2a32"','@B1'),('stop-color="#08080c"','@B2'),('#2a1f3d, #1a1a22','#e4dbf1, #fbfaf7'),('color: #0e0e14','color: @OA'),('linear-gradient(170deg, #efe8d6, #c1b38d 55%, #958464)','linear-gradient(170deg, #958464, #7a6542 45%, @GM)'),('linear-gradient(100deg, #c1b38d, #e2d7bb 55%, #c1b38d)','#7a6542')): o=o.replace(a,b)
    o=o.replace("'#efe8d6'","'@GM'").replace("? '#c1b38d'","? '#7a6542'").replace("'#0e0e14' : '#b0b0b8'","'@OA' : '#b0b0b8'").replace("'#0e0e14' : '#f5f3ef'","'@OA' : '#f5f3ef'")
    o=re.sub(r'background: #(e2d7bb|c1b38d)(?=[;"])','background: #7a6542',o)
    o=re.sub(r'(?<!-)color: #(c1b38d|e2d7bb|efe8d6)','color: @GM',o)
    o=o.replace('#f5f3ef','@TX').replace('#b0b0b8','#5d5c64').replace('#8e8e96','#66656d')
    for a,b in DAY: o=o.replace(a,b)
    o=o.replace('rgba(139,111,192,.42), rgba(90,74,103,.16)','rgba(193,179,141,.4), rgba(193,179,141,.1)').replace('rgba(90,74,103,.5), rgba(42,31,61,.3)','rgba(184,164,227,.28), rgba(184,164,227,.1)')
    o=o.replace('viewBox="0 0 390 844" style="position: absolute; inset: 0"','viewBox="0 0 390 844" style="position: absolute; inset: 0; opacity: 0"')
    o=re.sub(r'(viewBox="80 40 380 380"[^>]*style=")',r'\1background: @VD; border-radius: 10px; padding: 3px; ',o)
    o=re.sub(r'(<nav.*?</nav>)',lambda m:m[1].replace('fill="#efe8d6"','fill="#7a6542"').replace('stop-color="#efe8d6"','stop-color="#7a6542"'),o,flags=re.S)
    for a,b in (('@OA','#fbfaf7'),('@TX','#0e0e14'),('@GM','#4f3921'),('@VD','#0e0e14'),('@B1','stop-color="#2a2a32"'),('@B2','stop-color="#08080c"')): o=o.replace(a,b)
    return o
if __name__=='__main__':
    out=sys.argv[1] if len(sys.argv)>1 else D+'/out'; os.makedirs(out,exist_ok=True); names=[x for _,r in json.load(open(D+'/layout.json')) for x in r]
    for x in names:
        isd=x.startswith('Day'); _,t,o=build(f'{D}/src/{x[3:] if isd else x}.html')
        open(f'{out}/{x}.dc.html','w').write(day(o) if isd else o)
    open(out+'/support.js','w').write(open(D+'/preview.js').read())
    print(len(names),'screens in',out)
