"""Sauropode et quetzalcoatlus, même méthode que les théropodes."""
from theropodes import *
def tube(P,k,nom,ch,n=14): return Loft(P,n=n,k=k,nom=nom,chaine=ch)
def tete_simple(E,L):
    T=Tete(*E['tete']); H,J=T.H,T.J; g=E['g']
    L.append(Loft([H(a,b)+[w,u,d] for a,b,w,u,d in E['crane']],n=30,k=.05*g,exp=2.3,nom='crane',chaine='crane')); L.append(Loft([J(a,0)+[w,u,d] for a,w,u,d in E['mach']],n=22,k=.014*g,exp=2.2,nom='mach',chaine='mach'))
    for nom,ch,k,st in E['reliefs']: L.append(Loft([H(a,b,z)+[w,u,d] for a,b,z,w,u,d in st],n=max(6,3*len(st)),k=k,nom=nom,chaine=ch))
    ox=E['oeil']; L.append(Loft([H(ox[0]-ox[3]*.5,ox[1],ox[2]+ox[3]*.55)+[ox[3]]*3,H(ox[0]+ox[3]*.5,ox[1],ox[2]+ox[3]*.55)+[ox[3]]*3],k=.7*ox[3],nom='orbite',sous=True))
    nx=E['narine']; L.append(Loft([H(*nx[:3])+[nx[3]]*3,H(nx[0]+nx[3]*2,nx[1]-nx[3]*.4,nx[2])+[nx[3]*.8]*3],k=nx[3],nom='narine',sous=True)); return T
SAURO=dict(g=3.2,long=17.,genre='sauropode',axe=[(-9.2,1.95,.03,.04,.04),(-7.6,2.15,.11,.13,.13),(-6.0,2.50,.22,.26,.27),(-4.5,2.92,.38,.44,.48),(-3.1,3.28,.62,.66,.82),(-1.9,3.48,.92,.84,1.18),(-.6,3.56,1.14,.90,1.44),(.6,3.62,1.22,.92,1.52),(1.7,3.78,1.16,.94,1.44),(2.6,4.12,.96,.90,1.20),(3.3,4.68,.72,.75,.90),(3.9,5.38,.55,.58,.67),(4.5,6.17,.45,.475,.53),(5.1,6.95,.375,.40,.435),(5.75,7.62,.32,.34,.36),(6.4,8.10,.28,.295,.305)],
 tete=((6.48,8.14),-24,(.05,-.155),9),crane=[(-.09,.0,.20,.20,.20),(.08,.05,.245,.25,.22),(.25,.085,.245,.27,.215),(.43,.04,.205,.215,.18),(.61,.0,.185,.155,.16),(.78,-.02,.165,.125,.145),(.89,-.04,.115,.08,.10),(.935,-.05,.05,.04,.05)],
 mach=[(-.04,.17,.06,.09),(.10,.20,.06,.10),(.30,.17,.055,.09),(.52,.155,.05,.08),(.70,.14,.05,.075),(.80,.09,.035,.05),(.835,.04,.02,.03)],
 reliefs=[('arcade','crane',.05,[(.12,.23,.15,.04,.04,.04),(.24,.27,.17,.045,.04,.04),(.36,.22,.14,.035,.03,.03)])],oeil=(.235,.155,.215,.040),narine=(.52,.19,.075,.028))
def bati_sauro(E=SAURO):
    L=[Loft([[x,y,0,w,u,d] for x,y,w,u,d in E['axe']],n=80,k=.18,nom='axe',chaine='axe')]; T=tete_simple(E,L)
    av=[A3(1.95,3.30,.74),A3(1.70,1.95,.84),A3(1.90,.66,.80),A3(1.95,.12,.80)]; ar=[A3(-1.60,3.15,.64),A3(-1.18,1.88,.78),A3(-1.52,.66,.74),A3(-1.42,.12,.74)]
    c=lambda p,*r:list(p)+list(r)
    L.append(tube([c(A3(2.05,3.75,.62),.30,.62,.60),c(av[0],.42,.52,.52),c((av[0]+av[1])/2,.38,.40,.42),c(av[1],.31,.33,.34)],.42,'bras','bras',16))
    L.append(tube([c(av[1],.31,.33,.34),c((av[1]+av[2])/2,.265,.27,.29),c(av[2],.245,.25,.26)],.12,'avant','bras',12)); L.append(tube([c(av[2],.245,.25,.26),c(A3(1.92,.34,.80),.27,.28,.28),c(A3(1.96,.02,.80),.33,.34,.33)],.08,'main','bras',9))
    L.append(tube([c(A3(-1.75,3.65,.50),.34,.72,.78),c(ar[0],.50,.68,.76),c(ar[0]*.5+ar[1]*.5,.44,.48,.54),c(ar[1],.355,.38,.40)],.50,'cuisse','patte',16))
    L.append(tube([c(ar[1],.355,.38,.40),c(ar[1]*.55+ar[2]*.45,.31,.31,.38),c(ar[2],.265,.27,.30)],.13,'jambe','patte',12)); L.append(tube([c(ar[2],.265,.27,.30),c(A3(-1.46,.34,.74),.30,.32,.32),c(A3(-1.38,.02,.74),.36,.40,.36)],.08,'pied','patte',9))
    griffes=[]
    for b,s in ((A3(1.95,.10,.80),.30),(A3(-1.38,.10,.74),.36)):
        for a in (-34,0,34): q=A3(math.cos(R(a)),0,math.sin(R(a))); griffes.append(([b+q*s*.86,b+q*s*1.02+A3(0,.0,0),b+q*s*1.13+A3(0,-.05,0)],[.075,.062,.022],'avant' if b[0]>0 else 'pied'))
    return dict(lofts=L,T=T,griffes=griffes,dents=[],axe=np.array([[x,y] for x,y,*_ in E['axe']]),patte=tuple(ar),bras=tuple(av[:3]),oeil=E['oeil'],E=E)
QUETZ=dict(g=.9,long=9.,genre='pterosaure',axe=[(-.66,-.02,.02,.02,.02),(-.46,.0,.12,.10,.12),(-.18,.02,.215,.18,.22),(.12,.04,.255,.21,.265),(.38,.06,.235,.20,.24),(.56,.09,.165,.155,.165),(.80,.14,.105,.112,.112),(1.30,.20,.084,.094,.094),(1.85,.25,.076,.086,.086),(2.38,.32,.074,.084,.084),(2.56,.345,.078,.086,.088)],
 tete=((2.58,.35),-14,(.03,-.062),8),crane=[(-.09,.0,.080,.085,.09),(.06,.02,.108,.112,.10),(.19,.03,.104,.108,.09),(.36,.02,.072,.092,.066),(.68,.005,.047,.068,.045),(1.12,-.01,.033,.047,.034),(1.58,-.025,.022,.030,.023),(1.93,-.035,.010,.013,.012)],
 mach=[(-.02,.068,.024,.034),(.13,.078,.026,.040),(.42,.050,.024,.034),(.92,.031,.020,.027),(1.42,.019,.013,.018),(1.74,.008,.007,.009)],
 reliefs=[('crete','crane',.05,[(-.02,.13,0,.020,.07,.06),(.20,.19,0,.024,.11,.10),(.44,.15,0,.018,.07,.07),(.62,.09,0,.012,.03,.03)])],oeil=(.175,.055,.094,.024),narine=(.70,.045,.030,.012))
def bati_quetz(E=QUETZ):
    L=[Loft([[x,y,0,w,u,d] for x,y,w,u,d in E['axe']],n=60,k=.05,nom='axe',chaine='axe')]; T=tete_simple(E,L)
    ep,co,po,f1,bt=A3(.28,.09,.17),A3(.0,.15,1.02),A3(.36,.13,2.10),A3(-.26,.09,3.95),A3(-1.08,.03,5.35); c=lambda p,*r:list(p)+list(r); up=(0,1,0)
    a=lambda P,k,n,m: L.append(Loft(P,n=m,k=k,side=up,nom=n,chaine='aile'))
    a([c(ep+A3(0,0,-.08),.10,.13,.13),c(ep*.6+co*.4,.075,.085,.09),c(co,.050,.055,.058)],.10,'aile1',12); a([c(co,.050,.055,.058),c((co+po)/2,.046,.050,.052),c(po,.038,.040,.042)],.03,'aile2',12)
    a([c(po,.040,.042,.044),c((po+f1)/2,.028,.030,.032),c(f1,.021,.023,.024),c((f1+bt)/2,.014,.016,.016),c(bt,.006,.006,.006)],.02,'aile3',18)
    for q in (A3(.10,-.06,.0),A3(.12,-.05,.05),A3(.08,-.07,-.05)): L.append(Loft([c(po,.02,.02,.02),c(po+q,.013,.013,.013)],k=.012,nom='doigts',chaine='aile'))
    h,k,b,o=A3(-.36,-.04,.13),A3(-.66,-.02,.42),A3(-1.30,-.04,.36),A3(-1.56,-.05,.37)
    L.append(Loft([c(h,.085,.09,.09),c((h+k)/2,.060,.064,.064),c(k,.040,.042,.042)],n=9,k=.07,nom='cuisse',chaine='patte')); L.append(Loft([c(k,.040,.042,.042),c(k*.7+b*.3,.040,.042,.044),c(b,.021,.022,.023),c(o,.022,.013,.013)],n=12,k=.02,nom='jambe',chaine='patte'))
    # membrane : grille entre le bord d'attaque et une courbe tendue jusqu'à la cheville
    bord=[ep,co,po,f1,bt]; s=np.r_[0,np.cumsum([np.linalg.norm(q-p) for p,q in zip(bord,bord[1:])])]; ch=b+A3(.10,.0,.0); m=A3(-.98,.06,2.3)
    nu,nv=34,9; G=np.zeros((nu,nv,3))
    for i,u in enumerate(np.linspace(0,.995,nu)):
        l=np.array([np.interp(u*s[-1],s,[q[j] for q in bord]) for j in range(3)]); v_=u**1.12; t=(1-v_)**2*ch+2*v_*(1-v_)*m+v_**2*bt
        for j,v in enumerate(np.linspace(0,1,nv)): G[i,j]=l*(1-v)+t*v+A3(0,.085*math.sin(math.pi*v)*(1-u)**.5,0)
    P=np.array([[ep+A3(.26,.02,-.05),po+A3(.02,.0,-.02),ep],[co*.45+po*.55+A3(.10,.0,-.05),po,co]])  # petit voile avant : deux triangles
    return dict(lofts=L,T=T,griffes=[],dents=[],axe=np.array([[x,y] for x,y,*_ in E['axe']]),patte=(h,k,b,o),bras=(ep,co,po,f1,bt),oeil=E['oeil'],E=E,membrane=G,avant=[ep+A3(.27,.02,-.03),co*.35+po*.65+A3(.09,0,-.04),po,co,ep])
