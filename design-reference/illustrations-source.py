import math,random,json,re,base64,sys
random.seed(288)
N,N2,K,V,M,P,P2,R,I='#11143F','#1B1F5C','#0A0C2A','#C42810','#FFB81F','#00656B','#3FBDB4','#FFD2C4','#FFF6E8'
OR='#F2682A'
LOGO=sys.argv[1] if len(sys.argv)>1 else '../two88-logo.png'
Z="font-family:'Rozha One','Noto Serif Devanagari',Georgia,serif;font-weight:400"
ZA="font-family=\"'Rozha One',Georgia,serif\""
def petals(cx,cy,n,r0,r1,w,cols,sw=0,sc=K,off=0):
    o=''
    for k in range(n):
        o+=f'<path transform="rotate({off+k*360/n:.2f} {cx} {cy})" d="M{cx} {cy-r0}C{cx-w} {cy-r0-(r1-r0)*.35:.1f} {cx-w*.8:.1f} {cy-r1+(r1-r0)*.18:.1f} {cx} {cy-r1}C{cx+w*.8:.1f} {cy-r1+(r1-r0)*.18:.1f} {cx+w} {cy-r0-(r1-r0)*.35:.1f} {cx} {cy-r0}z" fill="{cols[k%len(cols)]}"'+(f' stroke="{sc}" stroke-width="{sw}"' if sw else '')+'/>'
    return o
def pball(cx,cy,r,fill=M,dot=K):
    d=f'<circle cx="{cx}" cy="{cy}" r="{r*.1:.1f}" fill="{dot}"/>'
    for ring,n,q in [(.42,6,.1),(.74,12,.075)]:
        for k in range(n):
            t=2*math.pi*k/n+(.26 if n==12 else 0);d+=f'<circle cx="{cx+r*ring*math.sin(t):.1f}" cy="{cy-r*ring*math.cos(t):.1f}" r="{r*q:.1f}" fill="{dot}"/>'
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"/>'+d
def lotus(cx,cy,r,a,b,c):
    return petals(cx,cy,12,r*.2,r,r*.24,[a,b])+petals(cx,cy,8,r*.12,r*.62,r*.2,[c],off=22)+pball(cx,cy,r*.24)
def ring(cx,cy,r,n,d,c): return ''.join(f'<circle cx="{cx+r*math.cos(2*math.pi*k/n):.1f}" cy="{cy+r*math.sin(2*math.pi*k/n):.1f}" r="{d}" fill="{c}"/>' for k in range(n))
def bez(p,t):
    a,b,c,d=p;u=1-t
    return tuple(u**3*a[i]+3*u*u*t*b[i]+3*u*t*t*c[i]+t**3*d[i] for i in (0,1))

# ---- HH mark: two Hs that are also the face of a truck
def mark(h,crown,ball,dot,eye=None):
    H=lambda x:f'<path d="M{x} 86h26v46h36v-46h26v120h-26v-48h-36v48h-26z" fill="{h}"/>'
    return f'''<path d="M18 76V63C18 50 33 44 48 47 53 33 71 27 85 33 92 19 107 15 120 3 133 15 148 19 155 33 169 27 187 33 192 47 207 44 222 50 222 63V76z" fill="{crown}"/>{pball(120,49,15,ball,dot)}<circle cx="75" cy="58" r="6" fill="{ball}"/><circle cx="165" cy="58" r="6" fill="{ball}"/><circle cx="43" cy="63" r="4" fill="{ball}"/><circle cx="197" cy="63" r="4" fill="{ball}"/>{H(28)}{H(124)}{pball(72,184,15,ball,dot)}{pball(168,184,15,ball,dot)}<rect x="18" y="214" width="204" height="14" rx="4" fill="{crown}"/>'''
msvg=lambda s,h=I,c=V,b=M,d=K,x='':f'<svg aria-hidden="true" viewBox="0 0 240 232" style="width:{s};height:auto;flex:none;display:block;{x}">{mark(h,c,b,d)}</svg>'

# ---- truck
def truck():
    segs=[((170,300),(170,300),(170,240),(170,236)),((170,236),(170,196),(214,176),(256,186)),((256,186),(270,138),(330,116),(384,136)),((384,136),(420,84),(520,90),(600,22))]
    segs+=[tuple((1200-x,y) for x,y in s[::-1]) for s in segs[::-1]]
    cp='M170 300V236C170 196 214 176 256 186C270 138 330 116 384 136C420 84 520 90 600 22C680 90 780 84 816 136C870 116 930 138 944 186C986 176 1030 196 1030 236V300z'
    pts=[bez(s,t/40) for s in segs for t in range(40)]
    L=[0]
    for a,b in zip(pts,pts[1:]):L.append(L[-1]+math.dist(a,b))
    nb=46;bulbs='';j=0
    for k in range(nb+1):
        q=L[-1]*k/nb
        while j<len(L)-1 and L[j]<q:j+=1
        x,y=pts[j];bulbs+=f'<circle class="b{k%3}" cx="{x:.1f}" cy="{y:.1f}" r="7" fill="#FFF1C2" stroke="{K}" stroke-width="2"/>'
    sc=lambda f:f'transform="translate(600 300) scale({f}) translate(-600 -300)"'
    vine=lambda flip:f'<g {"transform=\'translate(1200 0) scale(-1 1)\'" if flip else ""} fill="none" stroke="{M}" stroke-width="4" stroke-linecap="round"><path d="M508 262c-26 18-52 4-46-20 4-17 27-17 27-2"/><path d="M356 274c-22 8-40-8-30-26 8-13 25-6 20 6"/><path d="M516 150c-30-10-46 6-38 22 7 12 22 6 19-5"/></g>'
    flowers=''.join(lotus(x,y,r,a,b,c) for x,y,r,a,b,c in [(410,214,52,P2,P,R),(790,214,52,P2,P,R),(272,248,36,M,OR,R),(928,248,36,M,OR,R)])
    crown=f'''<path d="{cp}" fill="{V}" stroke="{K}" stroke-width="10"/><path d="{cp}" {sc(.945)} fill="{M}"/><path d="{cp}" {sc(.925)} fill="{N}"/><path d="{cp}" {sc(.865)} fill="{V}" stroke="{M}" stroke-width="3"/>{vine(0)}{vine(1)}{flowers}{petals(600,196,24,52,92,11,[M,R])}{petals(600,196,24,50,76,9,[OR],off=7.5)}<circle cx="600" cy="196" r="58" fill="{K}"/>{pball(600,196,52)}{bulbs}'''
    pillar=lambda x:''.join(f'<path d="M{x+20} {y}l16 20-16 20-16-20z" fill="{[M,P2,R][i%3]}"/><circle cx="{x+20}" cy="{y+20}" r="5" fill="{K}"/>' for i,y in enumerate(range(352,560,44)))
    def garland(x0,x1,y,dip,n=22):
        o=''
        for k in range(n+1):
            t=k/n;x=x0+(x1-x0)*t;yy=y+dip*4*t*(1-t);o+=f'<circle cx="{x:.1f}" cy="{yy:.1f}" r="8" fill="{[M,OR][k%2]}"/>'
        return o
    def pane(x,seed):
        random.seed(seed);code=''
        for r in range(4):
            xx=x+34+18*(r%3 if r else 0)
            for _ in range(3):
                w=random.choice([22,34,48,66]);
                if xx+w>x+274:break
                code+=f'<rect x="{xx}" y="{416+r*14}" width="{w}" height="6" rx="3" fill="{random.choice([M,P2,R,P2])}" opacity=".85"/>';xx+=w+9
        return f'<rect x="{x}" y="352" width="308" height="126" rx="16" fill="{K}" stroke="{M}" stroke-width="5"/><path d="M{x+190} 355h54l-62 120h-54zM{x+262} 355h16l-62 120h-16z" fill="#fff" opacity=".07"/>{code}{garland(x+6,x+154,360,34,14)}{garland(x+154,x+302,360,34,14)}'
    side=lambda:f'''<path d="M232 392L176 376M232 420L176 424" stroke="{K}" stroke-width="9"/><rect x="132" y="336" width="50" height="112" rx="12" fill="{V}" stroke="{K}" stroke-width="6"/><rect x="142" y="348" width="30" height="88" rx="7" fill="#AFC6E8"/><path d="M142 410l30-34v28l-30 32z" fill="#fff" opacity=".7"/><g class="sway" style="transform-origin:157px 448px"><path d="M157 448v18" stroke="{K}" stroke-width="5"/><circle cx="157" cy="470" r="9" fill="{M}"/><path d="M149 478h16l9 70h-34z" fill="{M}"/><path d="M147 492h20l2 12h-24zM144 520h26l2 12h-30z" fill="{V}"/></g>'''
    lamp=lambda x:f'{petals(x,606,16,34,60,10,[M,P2],2)}<circle cx="{x}" cy="606" r="39" fill="{K}"/><circle cx="{x}" cy="606" r="33" fill="#FFF3CC"/><circle cx="{x}" cy="606" r="33" fill="none" stroke="{M}" stroke-width="4"/><path d="M{x-20} 594h40M{x-24} 606h48M{x-20} 618h40" stroke="#E9C15B" stroke-width="3"/>'
    chain=''.join(f'<path d="M{x} 724v{18+10*(i%2)}" stroke="{M}" stroke-width="3"/><circle cx="{x}" cy="{746+10*(i%2)}" r="5" fill="{[V,P2][i%2]}"/>' for i,x in enumerate(range(400,801,25)))
    return f'''<svg class="stage" role="img" aria-label="A painted Indian truck driving out of a marigold sun, its headlights on, with a 288 badge on the grille and the number plate HR 26 HH 2027" viewBox="60 -186 1080 986" style="display:block;width:max(100%,620px);max-width:none;height:auto;overflow:visible;position:relative;left:50%;transform:translateX(-50%)">
<defs><radialGradient id="lamp"><stop offset="0" stop-color="#FFF3CC" stop-opacity=".95"/><stop offset=".3" stop-color="#FFD56B" stop-opacity=".45"/><stop offset="1" stop-color="#FFB81F" stop-opacity="0"/></radialGradient></defs>
<g class="spin" style="transform-origin:600px 250px">{petals(600,250,40,344,428,25,[OR,V])}</g><circle cx="600" cy="250" r="352" fill="{K}"/>{pball(600,250,345,M,OR)}<g class="spin" style="transform-origin:600px 250px">{ring(600,250,326,80,4.5,V)}</g>{paddle(262,150,-30,P,R,.98)}{paddle(938,150,30,P,R,.98)}
<ellipse cx="600" cy="784" rx="450" ry="15" fill="#05061A"/>
<rect x="246" y="700" width="112" height="86" rx="16" fill="#05061A"/><rect x="842" y="700" width="112" height="86" rx="16" fill="#05061A"/>
<g class="idle">{side()}<g transform="translate(1200 0) scale(-1 1)">{side()}</g>
<rect x="230" y="296" width="740" height="372" rx="14" fill="{V}" stroke="{K}" stroke-width="8"/>{pillar(236)}{pillar(924)}
{''.join(f'<circle class="glow" cx="{x}" cy="606" r="250" fill="url(#lamp)" style="opacity:{{{{ glow }}}}"/>' for x in (352,848))}{pane(284,3)}{pane(608,9)}
<rect x="284" y="490" width="632" height="58" rx="10" fill="{N}" stroke="{M}" stroke-width="5"/><text x="600" y="535" text-anchor="middle" textLength="570" lengthAdjust="spacingAndGlyphs" {ZA} font-size="46" fill="{I}">Hacker House Gurgaon</text>
<rect x="444" y="560" width="312" height="98" rx="12" fill="{K}" stroke="{M}" stroke-width="5"/>{''.join(f'<path d="M{x} 566v86" stroke="{N2}" stroke-width="6"/>' for x in range(462,750,16))}<image href="{LOGO}" x="507" y="570" width="186" height="79"/>
{crown}
<rect x="230" y="298" width="740" height="44" fill="{M}" stroke="{K}" stroke-width="5"/><text x="600" y="331" text-anchor="middle" {ZA} font-size="32" fill="{K}" lang="hi">हैकर हाउस गुड़गांव</text>{''.join(f'<path d="M{x} 320l9-9 9 9-9 9z" fill="{V}"/>' for x in list(range(250,440,26))+list(range(746,945,26)))}
{lamp(352)}{lamp(848)}
{chain}<rect x="180" y="664" width="840" height="62" rx="12" fill="{I}" stroke="{K}" stroke-width="7"/><path d="M190 668h34l-24 54h-10zM246 668h26l-24 54h-26zM1010 668h-34l24 54h10zM954 668h-26l24 54h26z" fill="{V}"/>
<text x="385" y="710" text-anchor="middle" {ZA} font-size="42" fill="{K}">Horn</text><text x="815" y="710" text-anchor="middle" {ZA} font-size="42" fill="{K}">Please</text>
<rect x="478" y="650" width="244" height="68" rx="8" fill="#fff" stroke="{K}" stroke-width="6"/><text x="600" y="697" text-anchor="middle" font-family="Mukta,Arial,sans-serif" font-weight="800" font-size="36" textLength="206" fill="{K}">HR 26 HH 2027</text></g></svg>'''
def backdrop():
    cx,cy=720,760;o=f'<rect width="1440" height="1200" fill="{N}"/>'
    n=48
    for k in range(0,n,2):
        a,b=2*math.pi*k/n,2*math.pi*(k+1)/n;o+=f'<path d="M{cx} {cy}L{cx+1500*math.cos(a):.0f} {cy+1500*math.sin(a):.0f}L{cx+1500*math.cos(b):.0f} {cy+1500*math.sin(b):.0f}z" fill="{N2}"/>'
    random.seed(45);st=''.join(f'<circle cx="{random.randint(0,1440)}" cy="{random.randint(20,640)}" r="{random.choice([1.5,2,2.5])}" fill="{random.choice([M,R,I])}"/>' for _ in range(0))
    def sky(col,base,hr,wr,win,seed):
        random.seed(seed);s='';x=-20
        while x<1460:
            w=random.randint(*wr);d=abs(x+w/2-720)/720;h=random.randint(*hr)*(.45+.75*d)
            y=base-h;t=random.choice('fffsad')
            s+=f'<rect x="{x}" y="{y:.0f}" width="{w}" height="{h:.0f}" fill="{col}"/>'
            if t=='s':s+=f'<path d="M{x} {y:.0f}L{x+w} {y-34:.0f}V{y:.0f}z" fill="{col}"/>'
            if t=='a':s+=f'<path d="M{x+w/2-2} {y-46:.0f}h4v48h-4z" fill="{col}"/>'
            if t=='d':s+=f'<path d="M{x} {y+1:.0f}a{w/2} {w/3:.0f} 0 0 1 {w} 0z" fill="{col}"/>'
            if win:
                for yy in range(int(y)+14,base-12,17):
                    for xx in range(x+8,x+w-10,13):
                        if random.random()<.36:s+=f'<rect x="{xx}" y="{yy}" width="6" height="8" fill="{random.choice([M,M,R])}" opacity=".8"/>'
            x+=w+random.choice([3,6,14])
        return s
    road=f'<rect y="1080" width="1440" height="120" fill="{K}"/><path d="M0 1080h1440v5H0z" fill="{M}"/>'
    return f'<svg aria-hidden="true" viewBox="0 0 1440 1200" preserveAspectRatio="xMidYMax slice" style="position:absolute;inset:0;width:100%;height:100%">{o}<g transform="translate(0 522)">{skyline(True,"rise")}</g>{road}</svg>'

def skyline(dark=False,cls='pop'):
    G=560;E='#262C78';F='#1D2264'
    c=lambda x,alt=E:alt if dark else x
    st=f'stroke="{K}" stroke-width="{4 if dark else 6}" stroke-linejoin="round"'
    lit=lambda x:random.choice([M,M,'#FFE3A0',R]) if dark else x
    random.seed(45)
    def wins(x0,x1,y0,y1,dx,dy,w,h,col,p=1):
        q='';y=y0
        while y+h<=y1:
            x=x0
            while x+w<=x1:
                if random.random()<(p*.55 if dark else p):q+=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{lit(col)}"/>'
                x+=dx
            y+=dy
        return q
    n=[0]
    def g(ox,body):
        n[0]+=1
        return f'<g class="{cls}" style="transform-origin:{ox}px {G}px;--d:{(n[0]*3%7)*.07:.2f}s">{body}</g>'
    o=''
    # apartments with balconies
    apt=lambda x,w,h,f,b:f'<path d="M{x} {G}V{G-h}h{w*.3:.0f}v-26h{w*.4:.0f}v26h{w*.3:.0f}V{G}z" fill="{c(f)}" {st}/>'+wins(x+13,x+w-10,G-h+20,G-14,23,27,13,15,b)+('' if dark else ''.join(f'<path d="M{x-7} {y}h{w+14}" stroke="{K}" stroke-width="4"/>' for y in range(G-h+42,G-10,54)))
    # leaning glass tower
    def lean(x,w,h,k,f,l):
        cid=f'cl{x}{int(dark)}{cls[:1]}'
        p=f'M{x} {G}L{x+k} {G-h}h{w}L{x+w} {G}z'
        q=''.join(f'<path d="M{x-200} {y}l700 -190" stroke="{c(l,"#4A52B0")}" stroke-width="5"/>' for y in range(G-h,G+420,44))
        q+=''.join(f'<path d="M{x+i*w/4:.0f} {G}L{x+k+i*w/4:.0f} {G-h}" stroke="{c(l,"#4A52B0")}" stroke-width="4"/>' for i in (1,2,3))
        return f'<clipPath id="{cid}"><path d="{p}"/></clipPath><path d="{p}" fill="{c(f)}"/><g clip-path="url(#{cid})">{q}</g><path d="{p}" fill="none" {st}/>'
    # prow tower
    def prow(x):
        ch=''.join(f'<path d="M{x+12} {y+34}L{x+62} {y}L{x+120} {y+34}" fill="none" stroke="{lit(M)}" stroke-width="7"/>' for y in range(225,520,44))
        return f'<path d="M{x} {G}L{x+10} 190L{x+62} 96L{x+122} 176L{x+134} {G}z" fill="{c(N,F)}" {st}/><path d="M{x+62} 96V{G}" stroke="{c(P2,"#4A52B0")}" stroke-width="5"/>{ch}<path d="M{x+44} 134h36v44h-36z" fill="{c(V,E)}" {st}/>'
    def drum(x,w,h,f,l):
        q=''.join(f'<path d="M{x+i} {G-h+14-math.sin(i/w*math.pi)*16:.0f}V{G}" stroke="{c(l,"#4A52B0")}" stroke-width="5"/>' for i in range(16,w,18))
        return f'<path d="M{x} {G}V{G-h+14}Q{x+w/2} {G-h-30} {x+w} {G-h+14}V{G}z" fill="{c(f)}" {st}/>{q}'+''.join(f'<path d="M{x} {y}Q{x+w/2} {y-24} {x+w} {y}" fill="none" stroke="{lit(M) if dark else K}" stroke-width="5"/>' for y in range(G-h+70,G-20,64))
    def spire(x):
        return f'<path d="M{x+62} 60V10" stroke="{K if not dark else E}" stroke-width="7"/><path d="M{x} {G}V250h18V170h18V104l26 -44 26 44v66h18v80h18V{G}z" fill="{c(V)}" {st}/>'+wins(x+30,x+98,190,G-10,20,26,11,16,M)+f'<circle cx="{x+62}" cy="132" r="13" fill="{lit(M)}" {st}/>'
    def twin(x):
        t=lambda a:f'<path d="M{a} {G}V210q34-50 68 0V{G}z" fill="{c(R,F)}" {st}/>'+wins(a+13,a+58,232,G-10,24,28,16,15,P)
        return t(x)+t(x+112)+f'<path d="M{x+66} 300h48v34h-48z" fill="{c(M)}" {st}/>'
    def sail(x):
        q=''.join(f'<path d="M{x+6} {y}h{max(10,int(112*(1-((G-y)/400)**2)))}" stroke="{c(K,lit(M))}" stroke-width="5"/>' for y in range(220,G,30))
        return f'<path d="M{x} {G}V150Q{x+118} 250 {x+128} {G}z" fill="{c(M,F)}" {st}/>{q}'
    o+=g(75,apt(18,116,310,M,V))+g(215,lean(152,104,410,54,P,P2))+g(700,spire(560))+g(400,prow(326))+g(530,drum(470,104,300,P2,P))+g(900,twin(806))+g(740,drum(690,110,250,I,OR))+g(1080,lean(1062,108,390,-58,N,P2))+g(1230,sail(1176))+g(1370,apt(1318,108,290,P,M))
    trees=''.join(f'<g class="{cls}" style="transform-origin:{x}px {G}px;--d:{(i%5)*.08+.3:.2f}s"><path d="M{x} {G}v-34" stroke="{K}" stroke-width="7"/><circle cx="{x}" cy="{G-46}" r="{20+i%3*4}" fill="{c("#0C7F62","#141852")}" {st}/></g>' for i,x in enumerate([8,142,300,452,640,672,800,1010,1040,1186,1304,1434]))
    car=lambda x:f'<rect x="{x}" y="0" width="122" height="44" rx="6" fill="{I}" {st}/><path d="M{x+4} 34h114" stroke="{V}" stroke-width="7"/>'+''.join(f'<rect x="{x+12+i*27}" y="9" width="18" height="15" fill="{K if not dark else M}"/>' for i in range(4))
    train=f'<g class="metro">{car(0)}{car(126)}<path d="M252 0h78q36 6 44 44H252z" fill="{I}" {st}/><path d="M256 34h112" stroke="{V}" stroke-width="7"/><path d="M322 9h12q16 4 20 16h-32z" fill="{K if not dark else M}"/><rect x="264" y="9" width="18" height="15" fill="{K if not dark else M}"/><rect x="291" y="9" width="18" height="15" fill="{K if not dark else M}"/></g>'
    via=''.join(f'<path d="M{x} 482h36l-8 14v64h-20v-64z" fill="{c("#fff","#30378C")}" {st}/>' for x in range(60,1440,172))+f'<rect x="-10" y="466" width="1460" height="20" fill="{c("#fff","#30378C")}" {st}/>'
    return o+trees+f'<g transform="translate(0 420)">{train}</g>'+via
def paddle(x,y,rot,f,star,s=1):
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})"><rect x="-13" y="88" width="26" height="104" rx="10" fill="{M}" stroke="{K}" stroke-width="7"/><path d="M-13 112h26M-13 132h26M-13 152h26" stroke="{K}" stroke-width="5"/><rect x="-66" y="-100" width="132" height="200" rx="54" fill="{f}" stroke="{K}" stroke-width="8"/><rect x="-51" y="-85" width="102" height="170" rx="40" fill="none" stroke="{M}" stroke-width="5"/>{petals(0,0,12,14,44,9,[star,M])}{pball(0,0,16)}</g>'
W='max-width:1280px;margin:0 auto;padding-left:clamp(20px,4vw,64px);padding-right:clamp(20px,4vw,64px);box-sizing:border-box'
Y='padding-top:clamp(72px,8.5vw,128px);padding-bottom:clamp(72px,8.5vw,128px)'
h2=lambda t,c=I,x='':f'<h2 style="margin:0;{Z};font-size:clamp(42px,6.2vw,92px);line-height:1;color:{c};text-wrap:balance;{x}">{t}</h2>'
btn=lambda t,bg=M,fg=K,href='#apply':f'<a href="{href}" style="display:inline-flex;align-items:center;justify-content:center;min-height:58px;padding:0 32px;background:{bg};color:{fg};font-weight:800;font-size:20px;text-decoration:none;border:4px solid {K};border-radius:14px;box-sizing:border-box">{t}</a>'
bid=0
def band(bg,a=V,b=P,c=M):
    global bid;bid+=1
    return f'<svg aria-hidden="true" width="100%" height="44" style="display:block;background:{bg}"><defs><pattern id="bd{bid}" width="72" height="44" patternUnits="userSpaceOnUse"><path d="M0 2h72M0 42h72" stroke="{c}" stroke-width="4"/><path d="M36 8l20 14-20 14-20-14z" fill="{a}"/><path d="M36 14l11 8-11 8-11-8z" fill="{c}"/><circle cx="36" cy="22" r="3" fill="{K}"/><path d="M0 12c7 4 7 16 0 20c-7-4-7-16 0-20zM72 12c7 4 7 16 0 20c-7-4-7-16 0-20z" fill="{b}"/><circle cx="12" cy="22" r="2.5" fill="{c}"/><circle cx="60" cy="22" r="2.5" fill="{c}"/></pattern></defs><rect width="100%" height="44" fill="url(#bd{bid})"/></svg>'
plate=lambda t:f'<span style="display:inline-block;background:#fff;color:{K};border:4px solid {K};border-radius:8px;padding:6px 16px;font-weight:800;font-size:23px;line-height:1.25;letter-spacing:.03em;white-space:nowrap">{t}</span>'
img288=lambda w:f'<img src="{LOGO}" alt="288, the Two88 logo" style="width:{w};height:auto;display:block">'
shadow=','.join([f'{i}px {i}px 0 {V}' for i in range(1,9)]+[f'{i}px {i}px 0 {K}' for i in range(9,13)])
nav=''.join(f'<a href="#{i}" style="color:{I};text-decoration:none;font-weight:700;font-size:18px;padding:12px 0">{t}</a>' for i,t in [('seat','Who gets a seat'),('hours','48 hours'),('loads','Tracks'),('stop','Venue'),('ask','FAQ')])
lock=lambda c=V:f'<a href="#top" aria-label="Hacker House Gurgaon home" style="display:flex;align-items:center;gap:14px;color:{I};text-decoration:none">{msvg("clamp(44px,4.2vw,60px)",I,c)}<span style="{Z};font-size:clamp(20px,1.8vw,26px);line-height:.98;white-space:nowrap;text-align:left">Hacker House<br>Gurgaon</span></a>'
o=f'''<div style="font-family:Mukta,Arial,sans-serif;background:{N};color:{I};font-size:19px;line-height:1.5;overflow-x:hidden">
<header id="top" style="position:relative;overflow:hidden;background:{N}">{backdrop()}
<div style="position:relative"><nav aria-label="Main" style="{W};max-width:1440px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 30px;padding-top:20px;padding-bottom:12px"><div style="display:flex;align-items:center;gap:18px;margin-right:auto">{lock()}<span aria-hidden="true" style="font-weight:700;font-size:26px;line-height:1;color:{M}">×</span>{img288('clamp(68px,6.2vw,90px)')}</div>{nav}</nav>
<div style="{W};max-width:1440px;padding-top:clamp(24px,2.6vw,40px);text-align:center"><h1 style="margin:0;{Z};font-size:clamp(70px,12.3vw,186px);line-height:.88;letter-spacing:-.01em;color:{I};text-shadow:{shadow}">Ship OK Please</h1>
<p style="margin:clamp(26px,2.6vw,40px) auto 0;font-size:clamp(21px,1.95vw,28px);line-height:1.35;font-weight:700;max-width:33em;text-wrap:balance">Fifty builders from every corner of India. One pickleball club in Gurgaon. Forty-eight hours to serve something real.</p>
<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:16px;margin-top:26px">{btn('Apply for a seat')}<button type="button" class="horn" onClick="{{{{ honk }}}}" style="min-height:58px;padding:0 28px;background:{K};color:{M};border:4px solid {M};border-radius:14px;font-family:inherit;font-weight:800;font-size:20px;cursor:pointer">Press the horn</button></div>
<p style="margin:20px 0 0;font-weight:700;font-size:20px;color:{M}">12–14 March 2027, Two88, Sector&nbsp;45</p></div>
<div style="max-width:880px;margin:clamp(8px,1vw,16px) auto 0;padding-bottom:22px">{truck()}</div></div></header>
{band(K)}
<section style="background:{M};color:{K}"><div style="{W};{Y}"><p style="margin:0;{Z};font-size:clamp(38px,6vw,90px);line-height:1.04;text-wrap:balance">The best builder in your city has probably never met the best builder in the next one.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr));gap:24px 72px;margin-top:clamp(36px,4vw,60px);font-size:22px"><p style="margin:0">We are putting fifty of them in one room for a weekend. The person at the next table will be good enough to change how you work.</p><p style="margin:0">Come with the idea you keep postponing. Leave with a version that strangers have already used.</p></div></div></section>'''
o+=f'''<section style="background:{OR};color:{K};overflow:hidden"><div style="{W};padding-top:clamp(72px,8.5vw,128px)">{h2('This skyline was farmland a generation ago. You have a weekend.',K)}<p style="margin:28px 0 0;font-size:22px;font-weight:700;max-width:32em">Gurgaon has never waited for permission to build. Neither should you.</p></div><svg role="img" aria-label="An illustrated Gurgaon skyline with leaning glass towers, a prow-shaped tower and the metro running past" viewBox="0 -10 1440 590" style="display:block;width:max(100%,900px);height:auto;margin-top:20px;position:relative;left:50%;transform:translateX(-50%)">{skyline()}<rect y="558" width="1440" height="24" fill="{K}"/></svg></section>'''
WD=[('Dink.','Start soft. Cut the idea down until it fits in one night.',M),('Drive.','Then hit hard. Put it in front of someone who never asked for it.',P2),('Deploy.','A rally counts for nothing. The point is won when it is live.',R)]
rally=f'''<svg role="img" aria-label="Two painted paddles rally a pickleball over a net" viewBox="0 0 1200 380" style="display:block;width:100%;height:auto"><path d="M170 330H1030L1150 376H50z" fill="{V}" stroke="{I}" stroke-width="6"/><path d="M452 330L424 376M748 330L776 376M170 330H1030" stroke="{I}" stroke-width="6"/><rect x="592" y="196" width="16" height="172" fill="{M}" stroke="{K}" stroke-width="4"/><path d="M430 226H770V340H430z" fill="{K}" opacity=".75"/><path d="{''.join(f'M{x} 226V340' for x in range(450,770,20))}{''.join(f'M430 {y}H770' for y in range(246,340,19))}" stroke="{I}" stroke-width="2" opacity=".6"/><path d="M424 226H776" stroke="{I}" stroke-width="13"/><g class="hitl" style="transform-origin:150px 330px">{paddle(190,170,18,OR,R,.95)}</g><g class="hitr" style="transform-origin:1050px 330px">{paddle(1010,170,-18,P2,V,.95)}</g><g class="bx"><g class="by"><g transform="translate(600 60)">{pball(0,0,32,M,K)}</g></g></g></svg>'''
dink=f'''<section style="background:{N};overflow:hidden"><div style="{W};{Y}">{h2(f'Dink. Drive. <span style="color:{M}">Deploy.</span>','#FFF6E8','text-align:center')}<div style="max-width:1000px;margin:20px auto 40px">{rally}</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:28px 40px">{''.join(f'<div class="pop" style="border-top:5px solid {c};padding-top:20px"><h3 style="margin:0 0 8px;{Z};font-size:46px;line-height:1.05;color:{c}">{t}</h3><p style="margin:0;font-size:21px">{x}</p></div>' for t,x,c in WD)}</div></div></section>'''
cities=[('Delhi','दिल्ली'),('Gurgaon','गुड़गांव'),('Jaipur','जयपुर'),('Ahmedabad','अहमदाबाद'),('Mumbai','मुंबई'),('Pune','पुणे'),('Bengaluru','बेंगलुरु'),('Chennai','चेन्नई')]
def stone(e,h):
    g=e=='Gurgaon'
    return f'<div class="pop" style="flex:1 1 124px;max-width:170px;height:{250 if g else 200}px;border-radius:80px 80px 0 0;border:5px solid {K};border-bottom:0;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;text-align:center;color:{K};background:#fff"><div style="background:{V if g else M};color:{"#fff" if g else K};flex:0 0 {104 if g else 78}px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;box-sizing:border-box;font-weight:800;font-size:19px">{"Stop here" if g else "NH 48"}</div><div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:4px"><span lang="hi" style="{Z};font-size:{27 if g else 23}px;line-height:1.25">{h}</span><span style="font-weight:800;font-size:{22 if g else 18}px">{e}</span></div></div>'
o+=f'''<section style="background:{P};overflow:hidden"><div style="{W};padding-top:clamp(72px,8.5vw,128px)">{h2('One road runs the length of this country. It passes our door.')}<p style="margin:28px 0 56px;font-size:22px;max-width:36em">National Highway 48 leaves Delhi, crosses Gurgaon and keeps going to Chennai. Not on the route? Kolkata, Guwahati, Kochi, Bhopal, Srinagar: we saved you a seat too.</p><div style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:16px">{''.join(stone(*c) for c in cities)}</div></div><div aria-hidden="true" style="height:96px;background:{K};border-top:6px solid {M};display:flex;align-items:center"><div class="road" style="height:9px;width:100%;background:repeating-linear-gradient(90deg,{I} 0 70px,transparent 70px 130px)"></div></div></section>'''
seat=[('You made something strangers use.','An app, a library, a machine, a bot your whole hostel depends on. Show us the thing.',V,I,M),('You took it apart to see how it works.','Kernels, compilers, drones, a washing machine. Curiosity counts when it leaves evidence.',N,I,P2),('You cannot leave the problem alone.','You have rebuilt it three times. You will rebuild it here, faster, with better company.',P,I,M)]
def panel(t,x,bg,fg,ac,i):
    c=f'<svg aria-hidden="true" viewBox="0 0 300 90" style="width:100%;display:block"><path d="M0 90V52C0 36 20 30 38 34 46 14 74 8 98 16 116-2 136 8 150 0 164 8 184-2 202 16 226 8 254 14 262 34 280 30 300 36 300 52V90z" fill="{K}"/><path d="M8 90V55C8 43 26 38 44 42 52 23 78 17 101 25 118 10 138 17 150 10 162 17 182 10 199 25 222 17 248 23 256 42 274 38 292 43 292 55V90z" fill="{ac}"/><g transform="translate(150 58)">{lotus(0,0,25,V if ac!=V else M,OR,R)}</g></svg>'
    return f'<article class="pop" style="--d:{i*.1:.1f}s">{c}<div style="background:{bg};color:{fg};border:8px solid {K};border-top:0;border-radius:0 0 18px 18px;padding:30px 28px 36px;min-height:270px;box-sizing:border-box"><h3 style="margin:0 0 16px;{Z};font-size:36px;line-height:1.06;color:{ac}">{t}</h3><p style="margin:0">{x}</p></div></article>'
o+=f'''<section id="seat" style="background:{R};color:{K}"><div style="{W};{Y}">{h2('We read builds, not bios.',K)}<p style="margin:26px 0 56px;font-size:22px;max-width:40em">No college filter. No follower count. No CV. You need one of these three to be true.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:36px 28px">{''.join(panel(*s,i) for i,s in enumerate(seat))}</div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:20px 36px;margin-top:56px">{btn('Show us one thing you built',V,'#fff')}<span style="font-weight:700;font-size:21px">One link, one sentence. Two minutes.</span></div></div></section>{band(K)}{dink}{band(K,P2,M,M)}'''
D=[("Friday","12 March",[("6 pm","Check-in, dinner, first serve"),("7:30 pm","Pledges: one minute to say what you will ship"),("9 pm","Build begins")]),("Saturday","13 March",[("10 am","Review one: cut the scope in half"),("5 pm","Doubles hour. Losers fix a bug for the winners"),("9 pm","Review two: put it in front of a real user")]),("Sunday","14 March",[("11 am","Code freeze. No late line calls"),("12 pm","Judging at your table"),("3 pm","Demo night: eight teams, four minutes each"),("5 pm","Awards")])]
o+=f'''<section id="hours" style="background:{I};color:{K}"><div style="{W};{Y}"><div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:36px 60px"><div style="flex:1 1 560px">{h2(f'48 hours is 2,880 minutes. <span style="color:{V}">That is 288, ten times over.</span>',K)}</div><div class="pop">{img288('clamp(200px,22vw,300px)')}</div></div><div style="margin-top:56px">'''
for d,dt,ev in D:
    o+=f'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:20px 48px;border-top:5px solid {K};padding:32px 0 40px"><div><h3 style="margin:0;{Z};font-size:clamp(44px,5vw,68px);line-height:1;color:{V}">{d}</h3><p style="margin:10px 0 0;font-weight:700">{dt}</p></div><div style="grid-column:span 1;display:flex;flex-direction:column;gap:14px;font-size:22px;line-height:1.35">'+''.join(f'<div style="display:flex;gap:20px"><strong style="flex:0 0 92px;color:{P}">{t}</strong><span>{e}</span></div>' for t,e in ev)+'</div></div>'
def med(kind):
    base=petals(150,150,24,96,142,17,[M,OR])+f'<circle cx="150" cy="150" r="104" fill="{K}"/><circle cx="150" cy="150" r="94" fill="{N}" stroke="{M}" stroke-width="4"/>'+ring(150,150,84,36,2.6,R)
    if kind==0: g=f'<path d="M78 150C104 108 196 108 222 150C196 192 104 192 78 150z" fill="{I}" stroke="{V}" stroke-width="6"/><circle cx="150" cy="150" r="31" fill="{P}"/><circle cx="150" cy="150" r="15" fill="{K}"/><circle cx="160" cy="140" r="7" fill="#fff"/><path d="M96 112C124 84 176 84 204 112" fill="none" stroke="{M}" stroke-width="8" stroke-linecap="round"/>'
    if kind==1:
        s=lambda c,r:f'<g transform="rotate({r} 150 150)"><path d="M141 126h18v82a9 9 0 0 1-18 0z" fill="{c}" stroke="{K}" stroke-width="3"/><path d="M126 84c-10 24 2 44 24 48 22-4 34-24 24-48l-8 26h-32z" fill="{c}" stroke="{K}" stroke-width="3"/></g>'
        g=s(P2,42)+s(M,-42)
    if kind==2:
        r=lambda x,y:f'<path d="M150 150L{x} {y}" stroke="{I}" stroke-width="9"/>{petals(x,y,6,3,26,8,[M,V])}<circle cx="{x}" cy="{y}" r="6" fill="{I}"/>'
        g=r(108,112)+r(192,112)+r(108,188)+r(192,188)+f'<rect x="126" y="126" width="48" height="48" rx="14" fill="{V}" stroke="{I}" stroke-width="5"/>{pball(150,150,15)}'
    return f'<svg aria-hidden="true" viewBox="0 0 300 300" style="width:min(270px,80%);display:block">{base}{g}</svg>'
T=[("AI agents and apps","Agents that finish the job while you sleep. Interfaces nobody has seen yet."),("Developer tools and infrastructure","Compilers, runtimes, databases, evals. Make every other builder faster."),("Hardware, robotics and sport tech","Drones, sensors, court vision. The court next door is your test rig.")]
o+=f'''</div></div></section>{band(K,P2,M,M)}<section id="loads" style="background:{V}"><div style="{W};{Y}">{h2('All India permit. Three loads.','#fff','text-align:center')}<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:52px 40px;margin-top:64px">{''.join(f'<article style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:18px"><div class="pop" style="width:100%;display:flex;justify-content:center;--d:{i*.12:.2f}s">{med(i)}</div><h3 style="margin:8px 0 0;{Z};font-size:36px;line-height:1.06;color:#fff;text-wrap:balance">{t}</h3><p style="margin:0;max-width:23em;font-size:20px">{x}</p></article>' for i,(t,x) in enumerate(T))}</div></div></section>
<section id="stop" style="background:{M};color:{K}"><div style="{W};{Y};display:grid;grid-template-columns:repeat(auto-fit,minmax(min(430px,100%),1fr));gap:52px 72px;align-items:center"><div style="display:flex;flex-direction:column;align-items:flex-start;gap:28px">{img288('min(420px,100%)')}{h2('Good. Great. Two88.',K,'font-size:clamp(40px,4.7vw,68px)')}<p style="margin:0;font-size:22px">Two88 is a 7,000 square foot pickleball lounge in a Sector 45 basement. Indoor courts, a café, meeting rooms and doors that never close. Stay out of the kitchen on court. Stay in it for the chai.</p>{plate('288, SECTOR 45, GURUGRAM')}</div><div style="border:8px solid {K};border-radius:22px;overflow:hidden">{''.join(f'<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 20px;background:{b};color:{f};padding:26px 28px"><span style="{Z};font-size:34px;line-height:1.15">{t}</span><span style="font-weight:700;font-size:20px">{x}</span></div>' for t,x,b,f in [('Courts one and two','Build floor',V,'#fff'),('Court three','Open for play',P,'#fff'),('Café','Meals and coffee',I,K),('Meeting rooms','Mentors, one team at a time',N,I)])}</div></div></section>
<section style="background:{P}"><div style="{W};{Y}">{h2('Warm up before March')}<div style="margin-top:52px">'''
for d,t,x in [("30 JANUARY","Builder meetup","Five demos, five minutes each. Then open tables and doubles."),("20 FEBRUARY","One-day hackathon","One brief, twelve hours, judged demos by 9&nbsp;pm."),("12–14 MARCH","Hacker House","Fifty builders, forty-eight hours, one demo night.")]:
    o+=f'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px 32px;align-items:center;border-top:5px solid {M};padding:30px 0"><div class="pop">{plate(d)}</div><h3 style="margin:0;{Z};font-size:42px;line-height:1.05;color:{M}">{t}</h3><p style="margin:0;font-size:20px">{x}</p></div>'
sl=f'width:100%;height:124px;background:#fff;color:{K};border:5px solid {K};border-radius:14px;display:flex;align-items:center;justify-content:center;font-weight:700;box-sizing:border-box'
F=[("Who can apply?","Anyone who can ship: developers, designers, hardware people, product people. Students and working builders both. Come solo or in a team of up to three."),("What does it cost?","Nothing. A ₹500 deposit holds your seat and comes back at check-in. Ask us to waive it if that is a barrier."),("I live far away. Should I still apply?","Yes. We are arranging beds near the venue for outstation builders. Say so in your application."),("How do you choose fifty people?","We look at what you have made and what you say you will ship. Every application is read by a builder."),("Do I need to play pickleball?","No. Saturday's doubles hour is for beginners too, and paddles are at the venue."),("Who owns what I build?","You do. No equity, no rights taken by the hosts or partners.")]
o+=f'''</div></div></section>{band(K)}<section style="background:{R};color:{K}"><div style="{W};{Y};display:flex;flex-direction:column;gap:80px"><div>{h2('Painted with our partners',K,'font-size:clamp(40px,4.8vw,70px);margin-bottom:36px')}<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:18px"><div style="width:100%;height:124px;background:#fff;border:5px solid {K};border-radius:14px;display:flex;align-items:center;justify-content:center;box-sizing:border-box">{img288('168px')}</div><div data-picture-slot="contain" style="{sl}">Title partner</div><div data-picture-slot="contain" style="{sl}">Track partner</div><div data-picture-slot="contain" style="{sl}">Track partner</div></div></div><div>{h2('Ustads on board',K,'font-size:clamp(40px,4.8vw,70px);margin-bottom:36px')}<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:28px">{''.join(f'<div style="text-align:center"><div data-picture-slot style="width:100%;aspect-ratio:1/1;background:{b};color:{f};border:7px solid {K};border-radius:50%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-weight:700">Photo</div><p style="margin:16px 0 0;{Z};font-size:28px">[Name]</p><p style="margin:2px 0 0">[Role, company]</p></div>' for b,f in [(P,I),(M,K),(V,'#fff'),(N,I)])}</div></div></div></section>
<section id="ask" style="background:{N}"><div style="{W};{Y};display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:44px 72px">{h2('In a pickle? Ask.')}<div>{''.join(f'<details{" open" if i==0 else ""} style="border-top:4px solid {M}"><summary style="font-weight:800;font-size:23px;line-height:1.3;padding:20px 0">{q}</summary><p style="margin:0 0 26px;max-width:34em;font-size:20px">{a}</p></details>' for i,(q,a) in enumerate(F))}</div></div></section>{band(K,M,P2,M)}
<footer id="apply" style="background:{V};color:#fff;text-align:center"><div style="{W};padding-top:clamp(64px,8vw,112px);padding-bottom:36px;display:flex;flex-direction:column;align-items:center;gap:34px">{msvg('clamp(150px,16vw,220px)',I,N,M,K)}<h2 style="margin:0;{Z};font-size:clamp(58px,11.4vw,170px);line-height:.92;color:{I};text-shadow:{','.join(f'{i}px {i}px 0 {K}' for i in range(1,10))}">Your serve, India</h2><p style="margin:0;font-size:24px;font-weight:700;max-width:28em;text-wrap:balance">Fifty seats. Applications close 21 February.</p>{btn('Apply on Devfolio')}<div style="align-self:stretch;display:flex;flex-wrap:wrap;align-items:center;gap:14px 36px;border-top:5px solid {M};padding-top:26px;margin-top:36px;font-weight:700"><div style="display:flex;align-items:center;gap:16px;margin-right:auto">{lock(N)}<span aria-hidden="true" style="font-weight:700;font-size:24px;line-height:1">×</span>{img288('clamp(68px,6vw,84px)')}</div><a href="#top" style="color:#fff">Instagram</a><a href="#top" style="color:#fff">X</a><a href="#top" style="color:#fff">Partner with us</a></div></div></footer></div>'''
CSS=f'''summary{{cursor:pointer}}a:focus-visible,button:focus-visible,summary:focus-visible{{outline:4px solid {P2};outline-offset:3px}}
@keyframes spin{{to{{transform:rotate(360deg)}}}}@keyframes tw{{0%,30%{{opacity:1}}50%,90%{{opacity:.3}}}}@keyframes sway{{0%,100%{{transform:rotate(-5deg)}}50%{{transform:rotate(5deg)}}}}@keyframes idle{{0%,100%{{transform:translateY(0)}}50%{{transform:translateY(-3px)}}}}@keyframes road{{to{{background-position:-130px 0}}}}
.spin{{animation:spin 120s linear infinite}}.b0,.b1,.b2{{animation:tw 1.5s linear infinite}}.b1{{animation-delay:-.5s}}.b2{{animation-delay:-1s}}.sway{{animation:sway 2.8s ease-in-out infinite}}.idle{{animation:idle .5s ease-in-out infinite}}.road{{animation:road 1.1s linear infinite}}.glow{{transition:opacity .15s}}
@keyframes pop{{0%{{transform:translateY(40px) scale(.7,.02);opacity:0}}20%{{opacity:1}}55%{{transform:scale(.95,1.12)}}78%{{transform:scale(1.03,.96)}}100%{{transform:none}}}}@keyframes metro{{from{{transform:translateX(-420px)}}to{{transform:translateX(1500px)}}}}@keyframes bx{{from{{transform:translateX(-350px)}}to{{transform:translateX(350px)}}}}@keyframes by{{from{{transform:translateY(120px)}}to{{transform:translateY(0)}}}}@keyframes hl{{14%,86%{{transform:rotate(0)}}0%,100%{{transform:rotate(14deg)}}}}@keyframes hr{{36%,64%{{transform:rotate(0)}}50%{{transform:rotate(-14deg)}}}}
.rise{{animation:pop .9s calc(var(--d,0s) + .1s) cubic-bezier(.3,.7,.3,1) backwards}}.wait{{opacity:0}}.go{{animation:pop .8s var(--d,0s) cubic-bezier(.3,.7,.3,1) backwards}}.metro{{animation:metro 13s linear infinite}}.bx{{animation:bx 1.1s linear infinite alternate}}.by{{animation:by .55s cubic-bezier(.2,.6,.4,1) infinite alternate}}.hitl{{animation:hl 2.2s ease-out infinite}}.hitr{{animation:hr 2.2s ease-out infinite}}
@media (prefers-reduced-motion:reduce){{.spin,.b0,.b1,.b2,.sway,.idle,.road,.rise,.go,.metro,.bx,.by,.hitl,.hitr{{animation:none}}.metro{{transform:translateX(240px)}}}}'''
IO="""if(matchMedia('(prefers-reduced-motion: reduce)').matches||!window.IntersectionObserver)return;const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.remove('wait');e.target.classList.add('go');io.unobserve(e.target)}}),{threshold:.12});document.querySelectorAll('.pop').forEach(e=>{if(e.getBoundingClientRect().top>innerHeight){e.classList.add('wait')}io.observe(e)});"""
SND='''const A=window.AudioContext||window.webkitAudioContext;if(A){const c=this.ac||(this.ac=new A()),t=c.currentTime,g=c.createGain();g.gain.value=.0001;g.connect(c.destination);[[0,392],[.16,494],[.32,587],[.48,494],[.64,392]].forEach(([d,f])=>[1,1.26].forEach(k=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=f*k;o.connect(g);o.start(t+d);o.stop(t+d+.15)}));g.gain.exponentialRampToValueAtTime(.07,t+.02);g.gain.setValueAtTime(.07,t+.74);g.gain.exponentialRampToValueAtTime(.0001,t+.82)}'''
FONT='https://fonts.googleapis.com/css2?family=Rozha+One&family=Mukta:wght@400;700;800&display=swap'
def dc(fn,title,css,body,w,h,logic):
    open('project/'+fn,'w').write(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="{FONT}">
<style>
body{{margin:0}}
{css}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
{logic}
}}
</script>
</body>
</html>
''')
H=json.load(open('h2.json'))['h'] if __import__('os').path.exists('h2.json') else 9000
dc('Hacker-House-Gurgaon.dc.html','Hacker House Gurgaon × Two88',CSS,o,1440,H,"state={on:false};\ncomponentDidMount(){"+IO+"}\nhonk(){"+SND+"this.setState({on:true});clearTimeout(this.t);this.t=setTimeout(()=>this.setState({on:false}),850)}\nrenderVals(){return {honk:()=>this.honk(),glow:this.state.on?1:.55}}")
wm=lambda c,s:f'<span style="{Z};font-size:{s}px;line-height:.95;white-space:nowrap;color:{c}">Hacker House<br>Gurgaon</span>'
lb=f'''<div style="width:1440px;height:1300px;box-sizing:border-box;font-family:Mukta,Arial,sans-serif;font-size:19px;color:{I};display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:560px 340px 400px;background:{K}">
<div style="grid-column:span 8;background:{N};display:flex;align-items:center;justify-content:center;gap:52px">{msvg('236px')}{wm(I,80)}</div>
<div style="grid-column:span 4;background:{V};display:flex;align-items:center;justify-content:center">{msvg('300px',I,N,M,K)}</div>
<div style="grid-column:span 4;background:{M};display:flex;align-items:center;justify-content:center">{msvg('200px',K,V,I,K)}</div>
<div style="grid-column:span 4;background:#fff;display:flex;align-items:center;justify-content:center;gap:24px">{msvg('108px',N,V,M,K)}{wm(N,38)}</div>
<div style="grid-column:span 4;background:{P};display:flex;align-items:center;justify-content:center">{msvg('200px',I,I,P,I)}</div>
<div style="grid-column:span 7;background:{R};color:{K};display:flex;align-items:center;justify-content:center;gap:26px">{msvg('118px',N,V,M,K)}{wm(N,46)}<span style="font-weight:700;font-size:54px;line-height:1;color:{V}">×</span>{img288('190px')}</div>
<div style="grid-column:span 5;background:{N2};display:flex;flex-direction:column;justify-content:center;gap:16px;padding:0 48px"><h1 style="margin:0;{Z};font-size:44px;line-height:1.05;color:{M}">Two Hs make a truck</h1><p style="margin:0;font-size:21px">The gaps above the bars are the windscreen. The gaps below hold two headlights, drawn as pickleballs. The painted crown on top is the house roof.</p></div></div>'''
dc('Logo-HH-Gurgaon.dc.html','HH Gurgaon logo','',lb,1440,1300,'renderVals(){return {}}')
# standalone
b=o.replace('onClick="{{ honk }}"','id="horn"').replace('{{ glow }}','.55')
assert '{{' not in b
data='data:image/png;base64,'+base64.b64encode(open('two88-logo.png','rb').read()).decode()
fav='data:image/svg+xml;base64,'+base64.b64encode(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 252 246"><rect x="-6" y="-6" width="252" height="246" rx="46" fill="{N}"/>{mark(I,V,M,K)}</svg>'.encode()).decode()
b=b.replace(LOGO,data)
open('out/hacker-house-gurgaon.html','w').write(f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hacker House Gurgaon × Two88</title><meta name="description" content="Fifty builders from every corner of India. One pickleball club in Gurgaon. Forty-eight hours to serve something real.">
<link rel="icon" href="{fav}"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{FONT}">
<style>body{{margin:0}}
{CSS}
@media (prefers-reduced-motion:no-preference){{html{{scroll-behavior:smooth}}}}</style></head><body>
<div aria-hidden="true" style="position:fixed;left:0;right:0;bottom:0;height:7px;background:{K};z-index:9;pointer-events:none"><svg id="roll" viewBox="0 0 100 100" style="position:absolute;left:0;bottom:5px;width:46px;height:46px"><circle cx="50" cy="50" r="50" fill="{K}"/>{pball(50,50,45)}</svg></div>
{b}
<script>
(function(){{{IO}}})();
const ball=document.getElementById('roll');function roll(){{const t=scrollY/(document.documentElement.scrollHeight-innerHeight)||0,x=t*(innerWidth-46);ball.style.transform=`translateX(${{x}}px) rotate(${{x*2.5}}deg)`}}addEventListener('scroll',roll,{{passive:true}});addEventListener('resize',roll);roll();
const S={{ac:null}},G=document.querySelectorAll('.glow');let T;
document.getElementById('horn').addEventListener('click',()=>{{(function(){{{SND}}}).call(S);G.forEach(g=>g.style.opacity=1);clearTimeout(T);T=setTimeout(()=>G.forEach(g=>g.style.opacity=.55),850)}});
</script></body></html>''')
# logo files
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
import glob
f=TTFont(glob.glob('node_modules/@fontsource/rozha-one/files/*latin-400-normal.woff')[0]);gs=f.getGlyphSet();cm=f.getBestCmap();u=f['head'].unitsPerEm
def txt(s,x,y,size,c):
    k=size/u;r=''
    for ch in s:
        g=gs[cm[ord(ch)]];p=SVGPathPen(gs);g.draw(p);r+=f'<path transform="translate({x:.2f} {y}) scale({k:.5f} {-k:.5f})" d="{p.getCommands()}" fill="{c}"/>';x+=g.width*k
    return r,x
for nm,h,cr,ba,do,tx in [('dark-background',I,V,M,K,I),('light-background',N,V,M,K,N)]:
    a,x1=txt('Hacker House',282,112,104,tx);c,_=txt('Gurgaon',282,212,104,tx)
    open(f'out/hh-gurgaon-logo-{nm}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {x1+16:.0f} 240"><title>Hacker House Gurgaon</title>{mark(h,cr,ba,do)}{a}{c}</svg>')
    open(f'out/hh-gurgaon-mark-{nm}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 232"><title>Hacker House Gurgaon</title>{mark(h,cr,ba,do)}</svg>')
