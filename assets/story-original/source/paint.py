#!/usr/bin/env python3
# Lantern at 03:07 · original ink-and-cut-paper scenes. No video/image input.
# SPDX-License-Identifier: Apache-2.0
import sys, pathlib, json, os, random, argparse, subprocess, math, hashlib
import numpy as np
try: import cairo
except ImportError: import cairocffi as cairo
from math import sin,cos,pi,sqrt,atan2,exp
from functools import lru_cache
from contextlib import contextmanager
TAU=2*pi
W,H=1280,720
FPS=24
ROOT=pathlib.Path(__file__).resolve().parents[1]
TITLES=['wake_0307','bedside_fourth','first_return','ledger_reversed','mirror_bed','missing_seven','lamp_returns','looping_hallway','unfinished_message','truth_wave55','morning_door','rain_after']
DUR=[7,7,7,7,7,7,7,8,7,12,9,9]
def clamp(x):return max(0.,min(1.,x))
def smooth(x):x=clamp(x);return x*x*(3-2*x)
def e(t,a,b):return smooth((t-a)/(b-a))
def mix(x,y,m):return x+(y-x)*m
def bell(t,at,sig):return exp(-((t-at)/sig)**2)
def osc(t,at,spd=19):return (sin((t-at)*spd)*exp(-6*(t-at))) if t>=at else 0.
def rnd(seed):return random.Random(seed)
@lru_cache(None)
def color(h):
    h=h.lstrip('#')
    if len(h)==3: h=''.join(x*2 for x in h)
    return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def setcol(f,a=1):
    if isinstance(f,str):C.set_source_rgba(*color(f),clamp(a))
    else:C.set_source(f)
def stops(g,pts):
    for d in pts:g.add_color_stop_rgba(d[0],*color(d[1]),clamp(d[2] if len(d)>2 else 1))
    return g
def lin(x0,y0,x1,y1,*pts):return stops(cairo.LinearGradient(x0,y0,x1,y1),pts)
def grad(x0,y0,x1,y1,*cols):return lin(x0,y0,x1,y1,*[(i/(len(cols)-1),k) for i,k in enumerate(cols)])
def rad(x,y,r,*pts):return stops(cairo.RadialGradient(x,y,0,x,y,max(r,0.01)),pts)
def paint(f,a=1,edge=None,lw=1):
    if f is not None:
        setcol(f,a)
        if edge is not None:C.fill_preserve()
        else:C.fill()
    if edge is not None:
        setcol(edge,a);C.set_line_width(lw);C.stroke()
def box(x,y,w,h,f,a=1,r=0,edge=None,lw=1):
    C.new_path()
    if r:
        r=min(r,abs(w)*.5,abs(h)*.5)
        for i,(xx,yy) in enumerate([(x+w-r,y+r),(x+w-r,y+h-r),(x+r,y+h-r),(x+r,y+r)]): C.arc(xx,yy,r,(i-1)*pi/2,i*pi/2)
        C.close_path()
    else:C.rectangle(x,y,w,h)
    paint(f,a,edge,lw)
def ell(x,y,rx,ry,f,a=1,edge=None,lw=1):
    if rx<=0 or ry<=0:return
    C.new_path();C.save();C.translate(x,y);C.scale(rx,ry);C.arc(0,0,1,0,TAU);C.restore();paint(f,a,edge,lw)
def disc(x,y,r,f,a=1,edge=None,lw=1):ell(x,y,r,r,f,a,edge,lw)
def halo(x,y,rx,ry,col,a,hard=.28):
    if rx<=0 or ry<=0 or a<.001:return
    C.save();C.translate(x,y);C.scale(rx,ry)
    box(-1,-1,2,2,rad(0,0,1,(0,col,a),(.4,col,a*hard),(1,col,0)))
    C.restore()
def segment(x1,y1,x2,y2,col,lw=2,a=1):
    C.new_path();C.move_to(x1,y1);C.line_to(x2,y2);setcol(col,a);C.set_line_width(lw);C.stroke()
def path(points,close=False):
    C.new_path();C.move_to(*points[0])
    for p in points[1:]:
        if len(p)==2:C.line_to(*p)
        else:C.curve_to(*p)
    if close:C.close_path()
def poly(points,f,a=1,edge=None,lw=1):
    path(points,True);paint(f,a,edge,lw)
def ink(points,col,lw=2,a=1):
    path(points);setcol(col,a);C.set_line_width(lw);C.stroke()
def arc(x,y,r,start,end,col,lw=1,a=1):
    C.new_path();C.arc(x,y,r,start,end);setcol(col,a);C.set_line_width(lw);C.stroke()
@contextmanager
def pose(x=0,y=0,s=1,sy=None,rot=0):
    C.save();C.translate(x,y)
    if rot:C.rotate(rot)
    C.scale(s,s if sy==None else sy)
    try:yield
    finally:C.restore()
@contextmanager
def view(x,y,s=1,rot=0):
    C.save();C.translate(640,360);C.rotate(rot);C.scale(s,s);C.translate(-x,-y)
    try:yield
    finally:C.restore()
@contextmanager
def clip(x,y,w,h):
    C.save();C.rectangle(x,y,w,h);C.clip()
    try:yield
    finally:C.restore()
@contextmanager
def cut(points):
    C.save();path(points,True);C.clip()
    try:yield
    finally:C.restore()
@contextmanager
def group(alpha):
    C.save();C.push_group()
    try:yield
    finally:C.pop_group_to_source();C.paint_with_alpha(clamp(alpha));C.restore()
def screen(left,right,t,a,b):
    if t<=a:left()
    elif t>=b:right()
    else:
        left()
        with group(e(t,a,b)):right()
def plate(top='13293b',bot='101d2c'):
    box(-400,-360,2100,1500,grad(0,-10,0,775,top,bot))
def rough(x,y,w,h,seed,amount=400,bright='e8eece',dark='001427',scale=1):
    g=rnd(seed)
    for i in range(amount):
        a=x+w*g.random();b=y+h*g.random();s=scale*(1+g.random()**3*16)
        segment(a,b,a+s,b-g.random()*s*.26,bright if i%3==0 else dark,.6+g.random()*1.7,.05+g.random()*.12)
def cracks(x,y,angle,size,seed=18):
    g=rnd(seed)
    with pose(x,y,size,rot=angle):
        xx,yy=0,0
        for i in range(9):
            nx=xx+g.uniform(-12,16);ny=yy+g.uniform(9,20)
            segment(xx+1,yy,nx+1,ny,'96b5ad',1,.3);segment(xx,yy,nx,ny,'031119',1.9,.68)
            if i in [1,5]:ink([(nx,ny),(nx+12,ny-1),(nx+25,ny+14)],'08171e',1,.45)
            xx,yy=nx,ny
def screw(x,y,r=5):
    disc(x,y+1,r+1,'111e25');disc(x,y,r,grad(x-r,y-r,x+r,y+r,'f2cb87','785331','412f2a'))
    segment(x-r*.58,y+r*.37,x+r*.58,y-r*.37,'281c1b',max(1,r*.32))
def star(x,y,s,a=1):
    poly([(x,y-s),(x+s*.15,y-s*.16),(x+s*.8,y),(x+s*.12,y+s*.14),(x,y+s),(x-s*.1,y+s*.16),(x-s*.7,y),(x-s*.14,y-s*.13)],'fff2ba',a)
def medallion(x,y,r,col,a=1):
    with pose(x,y,r):
        disc(0,0,1,None,a,edge=col,lw=.05)
        for i in range(8):
            t=i*TAU/8
            with pose(0,0,rot=t):poly([(0,-.93),(.1,-.4),(0,-.25),(-.1,-.4)],col,a)
        disc(0,0,.12,col,a)
def patinaWall(x=-200,y=-200,w=1700,h=1080):
    box(x,y,w,h,grad(x,y,x+w*.6,y+h,'203642','396063','284349','122932'))
    rough(x,y,w,h,17,1000,scale=1.5)
    g=rnd(1032)
    for i in range(115):
        a=x+w*g.random();b=y+h*g.random()
        poly([(a,b),(a+g.random()*55,b+4),(a+2,b+15),(a-1,b+g.random()*100)],'8fb89c' if i%3==0 else '142833',.045)
    for xx in range(-180,1570,118):
        segment(xx,-100,xx,820,'071625',2,.3)
        segment(xx+3,-70,xx+3,820,'a4cec2',1,.15)
    cracks(1049,66,-.28,1.45);cracks(214,368,.58,.85);cracks(820,-20,.2,.85)
def wood(x,y,w,h,start='4b3a32',end='1b1e21',seed=10):
    box(x,y,w,h,grad(x,y,x+w*.28,y+h,start,end));g=rnd(seed)
    with clip(x,y,w,h):
        for i in range(int(h*.35)):
            a=x+g.random()*w;b=y+g.random()*h
            ink([(a,b),(a+16,b+2,a+34,b-5,a+52,b-2),(a+80+g.random()*200,b)],'ffd288' if i%3==1 else '110c0c',g.random()*2+.5,.15*g.random())
def air(t,col='ffeca9',n=52,a=.7,seed=41):
    g=rnd(seed)
    for i in range(n):
        x=g.uniform(-100,1380);y=g.uniform(-100,855);size=g.uniform(.65,2.5);q=g.uniform(0,7)
        x+=sin(q+.8*t)*9+t*size*2;y+=cos(t*1.2+q)*3-t*size*5
        aa=(.58+.4*sin(q+.9*t))*a
        disc(x,y,size,col,aa)
        if i%3==2:halo(x,y,size*5,size*5,col,aa*.5)
def rain(x,y,w,h,t,alpha=1,seed=243,n=105,phase=1):
    g=rnd(seed)
    with clip(x,y,w,h):
        for i in range(n):
            xx=g.random()*(w+200); yy=g.random()*(h+100)
            speed=100+350*g.random()
            length=5+33*g.random(); sy=(yy+t*speed*phase)%(h+100)-60+y
            sx=(xx-t*speed*.18)%(w+200)-70+x
            segment(sx,sy,sx-.18*length,sy+length,'c4eeef',g.uniform(.7,2.6),g.uniform(.11,.45)*alpha)
        for i in range(int(n*.72)):
            a=x+g.random()*w;b=y+(g.random()*(h+120)+t*g.uniform(4,16)*phase)%(h+120)-40
            s=.8+g.random()**2*4
            if i%4==0:ink([(a+1,b),(a-2,b-12,a+6,b-25,a+3,b-56)],'cdece7',s*.45,.29*alpha)
            ell(a,b,s*.83,s*1.15,'102d40',.4*alpha)
            ell(a-.2*s,b+.5*s,s*.65,s*.64,'d7ede0',.63*alpha)
            disc(a+.8,b-s*.5,s*.28,'ffffff',.64*alpha)
def window(x,y,w,h,t,day=0,wet=1,seed=16,bars=3):
    with clip(x,y,w,h):
        box(x,y,w,h,grad(x,y,x+w*.2,y+h,'122941','49728b','7dbbbb','456b75'))
        if day:box(x,y,w,h,lin(x,y,x,y+h,(0,'83b6d2',day),(.46,'f7d5b0',day),(1,'fff4cf',day)))
        g=rnd(seed)
        for k in range(2):
            xx=x-25
            while xx<x+w:
                ww=g.uniform(30,100);yy=y+h*(g.uniform(.38,.7)+k*.2)
                box(xx,yy,ww+2,y+h-yy,'243f52' if k==0 else '152d40',.26+.26*k)
                box(xx,yy,ww,3,'d2ffe3',.2)
                if g.random()>.35:
                    box(xx+4,yy-8,ww*.42,8,'233645',.55)
                    segment(xx+9,yy-7,xx+9,yy-35,'233645',2,.55)
                for j in range(4):
                    for i in range(3):
                        if g.random()<.32:box(xx+ww*(.14+i*.275),yy+10+j*21,ww*.11,9,'ffdea1',.64*(1-day*.84))
                xx+=ww
        if day:
            halo(x+w*.58,y+h*.43,w*.65,w*.65,'ffefbc',day*.92,.7)
            disc(x+w*.58,y+h*.43,w*.077,'fffbe6',day)
        if wet>0:rain(x,y,w,h,t,wet,n=int(w*.21))
        for xx in [x+w*.28,x+w*.38,x+w*.83]:
            poly([(xx,y),(xx+w*.055,y),(xx-w*.2,y+h),(xx-w*.29,y+h)],'defff8',.05)
    for xx in [x,x+w]+[x+w*i/bars for i in range(1,bars)]:
        box(xx-12,y-10,24,h+22,grad(xx-12,0,xx+12,0,'122432','0c1e2b','345056','112734'))
        segment(xx-10,y,xx-10,y+h,'81a8ac',2,.67)
    for yy in [y,y+h*.44,y+h]:
        box(x-10,yy-11,w+20,20,grad(x,yy-11,x,yy+9,'527779','223d4a','0a1721'))
        segment(x,yy-11,x+w,yy-11,'cdece0',2,.55)
    box(x-33,y+h+9,w+66,22,'0c1823');box(x-32,y+h+9,w+62,6,'49686a')
    halo(x+w*.52,y+h*.43,w*.64,h*.75,'addedf',.12)
def curtain(x,y,w,h,t,side=1,day=0,force=1):
    # Swelling pleats with the hem dragged by a gust.
    with pose(x,y,side,1):
        for i in range(7):
            xr=i*w/7;R=xr+w*.24
            s1=force*(15+22*sin(.9*t+i*.3));s2=force*(14+22*sin(.9*t+(i+1)*.3))
            yy=h+10*cos(i*5+t*.7);sy=h+6*sin(i*2+.6*t)
            color1='416263' if not day else '71877e'
            color2='18313c' if not day else '304e58'
            p=[(xr,-20),(R,-20),(R-6,h*.39,R+s2-76,h*.6,R+s2+5,sy),(R+s2-20,sy+8,xr+s1+7,yy-12,xr+s1-14,yy),(xr+s1-68,h*.6,xr+3,h*.4,xr,-20)]
            poly(p,grad(xr,h*.4,xr+w*.23,h*.38,color2,color1,'1c3442'),.94)
            ink([(R-2,-10),(R-7,h*.39,R+s2-78,h*.6,R+s2+3,sy)],'97b7a7',1.6,.28)
            ink([(xr+s1-19,yy-12),(R+s2-12,sy-12)],'c6c4a2',2,.31)
def hangingWire(x,y,p,t):
    sx=x+sin(.85*t+.4)*p*.055
    ink([(x,y),(x-3,y+p*.48,sx-3,y+p*.86,sx,y+p)],'081623',4)
    segment(sx,y+p,sx,y+p+12,'c49659',7)
    poly([(sx-8,y+p+12),(sx+8,y+p+12),(sx+12,y+p+40),(sx-12,y+p+40)],'8d5e3a',1,'1c1b23',3)
    segment(sx-6,y+p+17,sx-8,y+p+34,'ffdfa2',2,.64)
def clock(x,y,r,minute=7,second=0,lit=1,ghost=False):
    # Brass case with machined crown, raised dial, bevelled glass and needle.
    with pose(x,y,r/184):
        halo(5,27,247,237,'020c14',.86,.85)
        for rad_,clr in [(193,'071320'),(187,grad(-180,-135,156,149,'2d2626','d9b678','bd7c33','6b4735','ead49f')),(178,'52382c'),(174,'18232a'),(169,'7b6748'),(166,'18262b')]:
            disc(0,0,rad_,clr)
        disc(0,0,161,grad(-50,-143,43,149,'a7b09b','e6cea1','b19870'))
        disc(0,0,161,rad(-12,25,178,(0,'fff2bd',.14),(.72,'937255',.07),(.9,'2f2f2b',.39),(1,'170f1b',.79)))
        for j in range(60):
            with pose(rot=j*TAU/60):
                segment(0,-148,0,-131 if j%5==0 else -142,'242c29',5 if j%5==0 else 1.8)
                if j%5==0:disc(0,-154,2.7,'765235')
        for i in [0,1,2,3]:
            with pose(rot=i*pi/2):
                poly([(0,-131),(6,-114),(0,-118),(-6,-114)],'473d31')
        disc(0,0,104,None,.47,'604934',1)
        disc(0,0,98,None,.25,'604934',2)
        medallion(0,64,13,'795836',.6)
        rng=rnd(78)
        for _ in range(195):
            a=rng.random()*TAU;d=rng.random()*154
            disc(cos(a)*d,sin(a)*d,rng.random()*1.5,'463931',rng.uniform(.12,.35))
        for a,l,w in [((3+minute/60)*pi/6,94,11),(minute*TAU/60,139,7)]:
            with pose(rot=a):
                poly([(-w*.55,20),(-w,-l*.54),(0,-l),(w,-l*.54),(w*.55,20)],'202927')
                segment(0,-l*.19,0,-l*.74,'835735',2,.86)
        with pose(rot=second*TAU/60):
            segment(0,-139,0,41,'a33a2d',2.4)
            disc(0,36,6,None,.95,'a33a2d',3)
        disc(0,0,13,'2c2926');disc(0,0,7,'ce924f');screw(0,0,5)
        arc(0,0,181,3.5,4.61,'fff2ad',3,.84)
        arc(0,0,187,5.4,6.2,'ffce80',2,.58)
        arc(0,0,150,3.65,4.29,'fff9cb',5,.37)
        poly([(-150,-51),(-101,-144,29,-186,108,-108),(67,-104,-53,-69,-135,-3)],'fffddd',.12)
        if lit<1:disc(0,0,193,'122e46',.60*(1-lit))
        if ghost:halo(0,0,146,146,'a4e6f8',.3)
def bulb(x,y,t,light,scale=1):
    with pose(x,y,scale,rot=sin(t*1.4)*.018):
        segment(0,-270,0,0,'051525',8)
        box(-24,-30,48,63,grad(-24,0,24,0,'29292d','715336','211e23'),1,8)
        for yy in [3,8,13]:segment(-20,yy,21,yy,'131a1b',2)
        if light:halo(0,94,375,328,'ffae44',.48*light,.57)
        poly([(-44,68),(-48,117,-22,135,0,135),(32,135,49,104,45,70)],grad(-39,60,51,118,'3e5659','476664','253c47'))
        if light:
            disc(0,87,44,'ffdf88',light)
            halo(0,95,131,127,'fff3b7',light*.95)
        ink([(-16,78),(-10,110,10,109,14,79)],'ffe58f',4,light)
        poly([(-111,65),(-82,47,-45,8,-26,7),(28,7),(66,13,84,51,117,65)],grad(-101,54,104,47,'102734','485953','1a2730','141c27'))
        ell(2,69,117,16,'0e1921');ell(2,70,105,10,'a96c35',.79*light)
        arc(0,93,36,.7,1.7,'fffbd5',4,light)
        segment(-112,66,115,66,'a6946c',3,.89)
def plaque(x,y,s,pulse=0):
    with pose(x,y,s):
        poly([(-102,-38),(102,-38),(102,6),(84,6),(68,20),(58,21),(55,41),(-102,41)],'091826')
        poly([(-98,-33),(98,-33),(98,1),(81,1),(67,15),(55,16),(50,36),(-98,36)],grad(-86,-40,91,22,'9c6b3f','f5d187','986234'),1,'241e20',2)
        poly([(-90,-27),(90,-27),(90,-7),(77,-7),(64,8),(49,9),(43,29),(-90,29)],grad(-20,-32,10,30,'0f252f','183d48'),1)
        for xx in [-72,66]:screw(xx,-9 if xx>0 else 0,4)
        medallion(0,0,19,'f1d19a')
        for d in [-1,1]:
            segment(28*d,0,59*d,0,'f9d38f',2)
            segment(33*d,-5,47*d,-5,'b6945d',1.2)
            segment(33*d,5,47*d,5,'b6945d',1.2)
        ink([(51,36),(55,16),(67,15),(81,1),(98,1)],'fff2bf',3,.94)
        ink([(53,33),(48,10),(28,5),(36,-6),(27,-20)],'b27f49',2,.78)
        if pulse:halo(4,1,105,49,'ffbe68',pulse)
def door(x,y,w,h,t,gap=.3,tap=0,pl=True):
    with pose(x,y,w/440,h/760):
        box(-43,-36,526,797,'0b1924');box(-35,-29,510,789,'435455')
        box(-24,-16,488,778,'1c3039');box(-12,-8,464,772,'051523')
        glow='ffe99d'
        if gap:
            box(0,0,439,760,grad(0,10,0,765,'693d23','c98f4a','ffeca1'))
            poly([(-240,943),(0,756),(440,756),(650,943)],lin(0,750,0,950,(0,'ffd374',gap*.93),(1,'feb565',0)))
        with pose(tap*5,0,1-.064*gap,1):
            box(0,0,440,750,grad(-60,-50,440,730,'365054','24404c','193244','101f2d'),1,3,'030e1a',5)
            rough(0,0,440,750,37,360)
            for y1,y2 in [(43,374),(431,704)]:
                box(34,y1,372,y2-y1,'0a1a29',1,4,'486468',4)
                box(43,y1+8,355,y2-y1-16,grad(43,y1,273,y2,'162b39','294752','18313f'),1,3,'112b36',3)
                segment(45,y1+10,395,y1+10,'609295',3,.34)
                segment(45,y2-8,395,y2-8,'74938d',3,.55)
            for xx in (58,113,166,227,300,351):
                segment(xx,64,xx,357,'a3cdbc',1,.09)
                segment(xx,461,xx,689,'a3cdbc',1,.09)
            if pl:plaque(220,159,.97,tap)
            box(355,339,48,127,grad(354,340,405,430,'654d37','ca9d5d','503529'),1,12,'172029',3)
            for y1 in [351,454]:screw(379,y1,4)
            disc(379,390,26,'091f2a')
            disc(378,387,24,grad(359,364,397,404,'efce8b','7e4e2f','503330'))
            box(291,377,89,21,grad(300,378,300,397,'f4cb7b','a27642','52352c'),1,10,'16242a',2)
            disc(377,432,7,'111a1d');segment(377,435,377,445,'161b1b',7)
            for yy in [130,600]:
                box(-8,yy,19,81,'101822',1,3);segment(5,yy+4,5,yy+70,'938b6b',3,.78)
            if gap:segment(438,4,438,747,glow,5,gap)
        if gap:halo(437-10*gap,497,113,457,'ffc16d',gap*.5)
        if tap:
            for a in range(3):
                arc(211,263,62+a*21,3.6,5.7,'ffe1a7',3.4-a*.45,tap*(1-a*.22))
                arc(211,263,62+a*21,.1,2.3,'ffe1a7',3-a*.55,tap*.75*(1-a*.22))
            halo(220,245,215,236,'ffb45b',tap*.56)
def clockShot(t):
    light=1-e(t,1.05,1.16)+bell(t,1.34,.066)*.62
    with view(615+21*t,334,1.05+.065*t,-.021+.004*t):
        patinaWall()
        window(-42,-120,348,786,t,wet=1.1,bars=2)
        curtain(-32,-118,168,804,t)
        box(322,-55,12,839,'102633')
        box(345,-60,5,835,'9ab4aa',.3)
        for yy in [568,585]:segment(288,yy,1556,yy,'0e242d',8)
        for xx in [400,425,530,647,741,838,970,1110,1244]:segment(xx,592,xx,771,'101f27',3)
        ink([(317,24),(660,102,933,-67,1184,76),(1420,121)],'111d24',6)
        ink([(320,32),(694,145,973,-35,1181,96),(1420,150)],'101522',2)
        hangingWire(988,-66,273,t)
        seconds=59.0+e(t,.6,1.045)+osc(t,1.045)*.24
        clock(671,306,225,7,seconds,light)
        poly([(-300,-90),(259,-70),(1248,782),(865,838)],'c5fffb',.058)
        box(-240,-240,1900,1210,'0b1b38',.37*(1-light))
        halo(185,185,764,765,'63aac2',.23)
        bulb(1115,102,t,light,1.2)
        if light>0:halo(984,251,849,863,'ffa848',.36*light,.57)
        air(t,n=55,a=.34+.36*light)
        # Shadow from the high bed rail.
        ink([(-50,824),(-146,515,122,559,128,796),(140,840)],'081522',29)
        box(-65,680,1605,175,'091925')
        box(-65,681,1605,7,'34515b')
def entryDoor(t):
    taps=[3.92,4.56,5.2];pulse=sum(bell(t,k,.117) for k in taps);vib=sum(osc(t,k) for k in taps)
    with view(650+25*(t-3),365,1.14+.044*(t-3),.009-.004*(t-3)):
        patinaWall()
        window(61,-35,276,684,t,wet=1.2,bars=2)
        curtain(-82,-54,256,768,t,1,0,1.4)
        door(482,-40,510,870,t,.13+.11*pulse,pulse)
        hangingWire(1098,-53,317,t)
        poly([(-45,0),(115,0),(975,656),(876,718)],'a5e7ec',.068)
        for i,k in enumerate(taps):
            yy=240+95*i
            glow=bell(t,k+.15,.38)
            h=yy-110+195*e(t,k-.42,k+.74)
            halo(989,h,109,132,'ffc66b',glow,.61)
            segment(985,h-25,985,h+22,'fff2cd',4,glow)
        halo(701,287,332,350,'fbc385',.17*pulse)
        box(-30,-40,1470,880,'0c2344',.13)
        air(t,a=.56)
        # Foreground iron bedpost silhouette, racking with the door.
        with pose(170+10*t+5*vib,60):
            box(0,420,40,416,'091926',1,13)
            disc(19,419,35,'0b1721');arc(19,419,29,4.7,5.9,'2b4552',3)
            ink([(21,514),(97,417,178,476,226,620),(283,780)],'091927',23)
def sc01(t):
    screen(lambda:clockShot(t),lambda:entryDoor(t),t,2.62,3.29)
def digital(x,y,s,txt,col,lit=1):
    chars={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg'}
    edges={'a':(1,0,21,0),'b':(23,2,23,20),'c':(23,24,23,42),'d':(1,44,21,44),'e':(0,24,0,42),'f':(0,2,0,20),'g':(1,22,21,22)}
    with pose(x,y,s):
        dx=0
        for letter in txt:
            if letter==':':
                for yy in [13,32]:disc(dx+1,yy,2.8,col,lit)
                dx+=13
            else:
                for k,p in edges.items():
                    line=(p[0]+dx,p[1],p[2]+dx,p[3])
                    if k in chars[letter]:
                        segment(*line,col,7,.13*lit)
                        segment(*line,col,3.7,lit)
                    else:segment(*line,col,3,.08*lit)
                dx+=34
def reel(x,y,r,spin,n):
    with pose(x,y,r/96):
        disc(0,0,99,'050d16')
        disc(0,0,94,grad(-70,-84,81,70,'8a7760','4a3d35','1c2226','4e5147'))
        disc(0,0,89,'0d1c21')
        disc(0,0,n,'5e3b2d')
        for q in range(44,n,4):
            disc(0,0,q,None,.42,'1c121b',1)
        arc(0,0,n,1.6,3.2,'d99054',2,.57)
        with pose(rot=spin):
            for i in range(3):
                with pose(rot=i*TAU/3):
                    poly([(-22,8),(-20,-46,-14,-73,-10,-85),(11,-85),(20,-59,30,-14,23,8)],grad(-24,8,20,-84,'6a7e79','ddc998','645a46'),1,'142634',2)
                    segment(14,-64,15,-45,'cfc59d',1.7,.6)
            for i in range(12):
                with pose(rot=i*TAU/12):
                    segment(0,-81,0,-77,'ffdaa2',1.5,.53)
            disc(0,0,35,grad(-25,-35,38,28,'ddc594','867458','615646'))
            disc(0,0,27,'14242b')
            disc(0,0,18,grad(-20,-20,22,22,'a7b1a2','555951','88816d'))
            for i in range(6):
                with pose(rot=i*TAU/6):box(-3,-16,6,9,'171e24',1,1)
            disc(0,0,6,'0b1319');disc(-2,-2,3,'bcb696')
        arc(0,0,88,3.7,5.7,'e3efe3',2.3,.58)
        halo(-37,-55,98,73,'e4f6da',.13)
def recorder(x,y,s,t,rot=0,spin=0,read=None,key=0,lamp=.85,playing=None):
    with pose(x,y,s,rot=rot):
        halo(22,57,702,470,'000c13',.79,.93)
        box(-430,-238,862,530,'07131b',1,54)
        box(-426,-242,850,507,grad(-414,-212,318,259,'49717a','1a2e3a','122934','573e2d'),1,49,'050d14',6)
        box(-409,-222,816,467,grad(-390,-202,387,223,'415963','162833','172332'),1,38,'a9946a',3)
        box(-398,-209,793,437,grad(-362,-191,296,161,'263d47','33484c','1e303d'),1,34,'121e29',3)
        for a in [-377,377]:
            for b in [-187,206]:screw(a,b,8)
        rough(-365,-180,716,408,51,310,scale=.6)
        # Reel compartment under low-reflection glass.
        box(-362,-184,522,253,'0d1519',1,23,'57645f',4)
        box(-352,-172,502,229,grad(-200,-160,-107,82,'1d303d','07171f'),1,17,'020e18',4)
        ink([(-237,-125),(-312,41),(-279,47),(60,47),(102,29),(29,-114)],'83603e',3)
        reel(-226,-63,94,-spin*1.1,64)
        reel(27,-63,94,-spin,73)
        for x_ in [-306,103]:
            disc(x_,35,12,'111313');screw(x_,35,8)
        with clip(-344,-169,486,221):
            f=-240+sin(.48*t)*40
            poly([(f-100,-180),(f+121,-180),(f-65,80),(f-272,80)],'ced8d8',.075)
            poly([(f+143,-180),(f+170,-180),(f+5,80),(f-56,80)],'daebe7',.08)
        box(183,-182,177,253,'09171e',1,19,'596457',3)
        box(194,-170,156,91,grad(215,-171,225,-78,'132021','1d2e2e','0c191d'),1,11,'0d1216',4)
        if read:
            halo(271,-125,118,90,'ef9843',.26*lamp)
            digital(207,-146,.945,read,'ffd28b',lamp)
        else:
            for i in range(9):
                segment(212+i*15,-131,212+i*15,-136-abs(sin(i*.9))*16,'e3a365',7,.4*lamp)
        for i in range(10):
            y_=-57+i*11
            segment(203,y_,336,y_,'344952',6,.84)
            segment(203,y_-2,336,y_-2,'030c12',5,.97)
        box(-362,88,723,20,'0d1a24',1,8)
        segment(-357,95,349,95,'ac8a5c',2,.8)
        for i in range(35):
            height=4 if i%5 else 10
            segment(-349+i*20.3,95,-349+i*20.3,95+height,'dcb988',1.5,.76)
        z=-175+e(t,.1,5)*264
        poly([(z-8,89),(z+8,89),(z,102)],'e6754b')
        box(-359,120,492,96,'0d161a',1,10)
        for i in range(5):
            xx=-349+96*i
            down=(1-key)*12 if i==2 else ((1-key if playing is None else playing)*13 if i==3 else 0)
            yy=124+down
            box(xx,yy+10,85,74,'081b22',1,6)
            box(xx,yy,85,69,grad(xx,yy,xx,yy+69,'cab589','8a7d61','65563f') if i==2 else grad(xx,yy,xx,yy+72,'72827c','445b60','334650'),1,7,'121c22',3)
            segment(xx+8,yy+4,xx+73,yy+4,'eee4b8',2,.64)
            if i==2:
                box(xx+29,yy+19,28,28,'192834',1,3)
            elif i==3:
                poly([(xx+31,yy+16),(xx+31,yy+51),(xx+59,yy+33)],'cee5cc')
            elif i in [0,1]:
                for d in (0,1):
                    with pose(xx+43+(-10+d*17),yy+34,-1 if i==0 else 1,1):
                        poly([(-6,-11),(-6,11),(9,0)],'c6c2a3')
            else:disc(xx+42,yy+33,13,'c06443')
        disc(273,155,57,'030e19')
        disc(273,153,48,grad(238,106,306,194,'f9daa3','73634d','2a2826','8e6949'))
        disc(273,152,37,'162e39');arc(273,153,31,2.6,5.2,'d6c698',2,.36);segment(273,152,299,139,'f9dc9a',4)
        for i in range(17):
            with pose(273,155,rot=(i-8)*.218):segment(0,-59,0,-66,'e6dcb1',1.4,.8)
        disc(180,158,16,'040e18');disc(180,157,10,'db5e3b',.33+lamp*.67)
        halo(180,157,65,69,'ff5e33',lamp*.7)
        halo(176,154,10,13,'ffc478',lamp)
        if playing is None and key>0:halo(-118,161,91,70,'ffdb95',key*.27)
def tabletop(t,teal=False):
    plate()
    wood(-260,-110,1900,1030,'254353' if teal else '594633','112536' if teal else '26333a')
    for y_ in [-2,218,471,622,807]:
        segment(-150,y_,1560,y_+18,'091b28',6,.64)
        segment(-150,y_+5,1560,y_+20,'cba67e',2,.42)
    rough(-120,-90,1600,960,60,730,scale=1.3)
    for i in range(2):
        x=90+i*1060
        ink([(x,-210),(x+285,-18,x-200,296,x+40,393),(x+169,491,x+140,686,x-157,737)],'061320',16)
        ink([(x,-210),(x+285,-18,x-200,296,x+40,393),(x+169,491,x+140,686,x-157,737)],'46565b',2,.5)
    # High window casts blades of moonlight across the table.
    for j in range(4):
        a=-282+405*j+43*sin(t*.73)
        poly([(a,-80),(a+340,-80),(a+43,810),(a-278,819)],'94e2ef',.065)
def sc02(t):
    def knocks():
        taps=[.56,1.25,1.96]
        q=sum(bell(t,k,.134) for k in taps);v=sum(osc(t,k) for k in taps)
        with view(655+19*t,320,1.9+.086*t,-.074+.01*t):
            patinaWall()
            door(360,-70,532,902,t,.035+.056*q,q)
            x=470+2*v
            box(268,-29,53,1060,'1c2f3f')
            halo(487,140,493,395,'a0e9ed',.19)
            halo(776,358,249,164,'ffb669',.14+q*.48)
            hangingWire(956,20,219+4*v,t)
            air(t,n=38,a=.72)
    def recoil():
        key=e(t,4.18,4.30)+osc(t,4.30,33)*.27
        with view(622-12*(t-3),348,1.12+.035*(t-3),.053):
            tabletop(t,True)
            recorder(712,64,1.72,t,-.066,2.4*min(4.27,t),None,key,.05)
            box(-180,-100,1800,1190,'05131c',.44)
            pulse=bell(t,4.31,.26)
            halo(533,336,441,385,'ffbc68',.10+.53*pulse,.45)
            for ang in [0,.45,.9]:
                with pose(533,342,rot=ang-.45):
                    segment(0,-87,0,-106-pulse*19,'ffdd96',4,pulse)
            air(t,n=52,a=.52)
    screen(knocks,recoil,t,2.52,2.91)
def sc09(t):
    sp=min(t,4.69)
    keytime=min(59,54+math.floor(t+.35))
    with view(mix(476,785,e(t,.1,5.4)),mix(342,249,e(t,.1,5.4)),mix(1.24,1.85,e(t,0,5.2)),mix(-.09,.008,e(t,.2,6.4))):
        tabletop(t)
        recorder(610,359,1.05,t,-.04,2.86*sp+.21*osc(t,4.72,35),'06:%02d'%keytime,1,.94,1)
        halo(770,183,451,370,'f19351',.15+.06*sin(1.5*t),.3)
        halo(198,132,233,356,'9adfe1',.16)
        air(t,n=44,a=.5)
        q=bell(t,4.86,.2)+.44*bell(t,5.73,.21)
        halo(883,205,184,127,'f9cc88',q*.4)
        # Tape has stalled: unlike the reels, the airborne particles keep moving.
def lantern(x,y,s,t,tilt=0,lit=1):
    # Anchor (x,y) is the bottom of the lamp. Rounded wire bail, glints,
    # translucent ribbed glass and enamel base recur in scenes 03/07/10.
    with pose(x,y,s,rot=tilt):
        halo(0,-122,366,357,'ff8f29',lit*.54,.44)
        halo(0,-122,168,209,'ffc353',lit*.85,.45)
        ink([(-93,-179),(-134,-384,137,-391,93,-179)],'141e23',13)
        ink([(-91,-182),(-132,-377,132,-389,93,-172)],'bb8548',6)
        ink([(-89,-211),(-99,-286,-81,-331,-18,-334)],'ffdc83',3)
        ink([(-44,-326),(0,-343,19,-337,44,-327)],'263134',13)
        box(-88,-208,176,163,grad(-89,-152,83,-152,'954926','e49032','f8c467','b56830','834027'),1,31,'2e2625',4)
        box(-81,-196,162,149,grad(0,-194,0,-45,'dd7c26','ffe898','fff7c3','ffe483','f69327'),lit,26)
        for xx in range(-58,72,18):
            segment(xx,-187,xx,-58,'c9611e',2,.2)
            segment(xx+6,-187,xx+6,-58,'fff9d3',3,.58)
        halo(0,-120,106,88,'fff9c0',.89*lit,.83)
        box(-102,-224,204,39,grad(-103,0,100,0,'17282c','764d30','db9b4b','825632','292129'),1,13,'141d21',5)
        box(-80,-245,160,32,grad(-84,0,81,0,'543629','c98739','83592f','2e2727'),1,13,'212225',4)
        for j in range(9):box(-55+13*j,-240,6,17,'301c1c',.88,3)
        segment(-88,-215,86,-215,'ffd37c',3,.54)
        segment(-90,-192,85,-192,'ffd37c',4,.93)
        for d in [-1,1]:
            with pose(0,0,d,1):
                box(68,-192,15,156,grad(67,-111,84,-111,'8a4a1c','f4a440','453029'),1,4,'332422',2)
                ink([(71,-53),(36,-89,10,-134,-67,-186)],'6e4223',5,.94)
                ink([(72,-55),(37,-91,12,-136,-65,-188)],'ffe096',2,.69)
                disc(93,-199,14,'563622')
                screw(93,-199,9)
        box(-102,-58,204,52,grad(-103,0,100,0,'282d32','83613d','a56632','533829','1b2229'),1,12,'161f27',5)
        segment(-86,-51,86,-51,'ffbf4c',4)
        box(-108,-18,216,17,grad(-107,-12,86,-12,'32231f','795333','4b3728','272629'),1,8,'231e20',3)
        disc(0,-35,15,'2b2926');screw(0,-35,10)
        halo(0,-137,139,119,'ffc453',.34*lit)
        if lit>.1:star(62,-186,7+sin(t*1.4)*3,lit)
def stair(t,x0=675,y0=403):
    # Stacked treads cut the rising spill, so the warm front is occluded as it climbs.
    light=e(t,.35,5.35);lx=509+192*light+11*sin(t*3.4);ly=590-281*light+6*sin(t*5.8)
    box(360,-25,658,860,grad(364,165,917,512,'0b1a25','193846','173042'))
    window(480,15,391,318,t,wet=.78,bars=3)
    poly([(321,201),(1014,501),(1115,709),(115,689)],'101f2c')
    poly([(315,233),(1111,568),(1103,686),(303,320)],'213747')
    for i in range(9):
        xx=329+i*70; yy=223+i*31
        segment(xx,yy,xx,yy-140,'203b46',9)
        segment(xx+3,yy,xx+3,yy-132,'6a9591',2,.81)
    segment(290,65,1002,382,'091c26',15)
    segment(299,59,1001,369,'597b75',3,.83)
    halo(lx,ly,310,295,'ffa92f',light*.93,.66)
    if light>.24:
        with clip(380,84,535,425):
            carrying(lx,ly+68,.32+.19*light,t,.12*sin(2.8*t),light)
    for i in range(10,-1,-1):
        x=350+18*i;y=707-27*i;w=580-36*i
        lit=clamp((light-.05)*1.24-(10-i)*.085)
        box(x,y,w,33,grad(x,y,x,y+31,'385659','1c303f','122733'))
        box(x,y,w,5,'627569')
        box(x+3,y+5,w-6,5,'030e1c',.37)
        if lit:
            box(x,y,w,31,lin(x,y,x+w,y,(0,'f4a448',0),(.6,'ffb048',.55*lit),(1,'ea8b31',.05)))
            segment(x+w*.11,y,x+w*.9,y,'fee098',4,lit)
    for side in [-1,1]:
        pts=[]
        for i in range(11):
            x=640+side*(288-i*18);y=702-i*27
            pts.append((x,y-163+i*5))
            if i%2==0:
                segment(x,y,x,y-163+i*5,'091927',11)
                segment(x-3*side,y-3,x-3*side,y-158+i*5,'547b79',2)
        ink(pts,'0a1924',21)
        ink([(x,y-7) for x,y in pts],grad(450,662,696,368,'3b5957','47524a','bca361'),4)
    halo(lx,ly,281,309,'ffd473',light*.32,.33)
def sc03(t):
    with view(610+42*e(t,0,6.5),408-43*e(t,.4,6.84),1.1+.24*e(t,0,6.8),.017-.017*e(t,0,6.3)):
        plate()
        stair(t)
        for d in [-1,1]:
            with pose(640,0,d,1):
                box(254,-10,558,869,grad(254,385,727,358,'172c36','27404a','081625'))
                box(243,-12,36,888,grad(242,112,279,119,'0e1b2a','2d5259','162732'))
                box(280,425,470,447,grad(288,420,712,820,'132833','0c1d2d'))
                for i in range(5):
                    segment(297+82*i,426,297+82*i,851,'386069',1.8,.59)
                segment(281,422,911,422,'65766b',4,.78)
                segment(281,427,911,427,'0c1d2d',7)
                box(373,134,102,149,'162936',1,3,'385455',4)
                box(384,147,80,126,'30494e',1,4)
                for i in range(6):segment(396,176+13*i,449-i%2*18,176+13*i,'84968a',3,.39)
                ink([(264,-37),(421,49,409,48,573,12),(693,13)],'0a1724',6)
                rough(272,32,430,619,20,420)
        hangingWire(830,-181,312,t)
        poly([(454,27),(496,33),(853,764),(680,863)],'bed7ce',.05)
        halo(683,458,532,386,'fcb56b',e(t,.4,5)*.32,.51)
        air(t,n=66,a=.76)
        box(-148,-45,1542,130,'071522')
        box(-148,79,1542,14,'25434a')
        box(-148,93,1542,12,'050f1b')
        # A foreground bannister masks the first steps.
        ink([(-130,475),(345,698),(531,886)],'081522',40)
        ink([(-130,458),(345,681),(531,869)],'34525b',6)
        for i in range(5):segment(7+i*77,572+i*30,7+i*77,881,'071a29',19)
def hall(t,u,opening=0):
    plate('101f32','1b3240')
    vx=639+sin(t*1.6)*9;vy=308+sin(t*2.2)*5
    def P(d,x,y):
        return (vx+x*d,vy+y*d)
    for side in [-1,1]:
        poly([P(.1,side*384,-272),P(2.7,side*384,-272),P(2.7,side*384,339),P(.1,side*384,339)],grad(vx,vy,vx+660*side,vy-40,'558080','31545d','11263a','132a3b'))
        poly([P(.1,side*384,72),P(2.7,side*384,72),P(2.7,side*384,339),P(.1,side*384,339)],grad(vx,vy,vx+660*side,vy,'233f47','182e42','0e1e31'))
    for yi in [-272,339]:
        poly([P(.1,-384,yi),P(.1,384,yi),P(2.7,384,yi),P(2.7,-384,yi)],grad(vx,vy,vx,vy+1.5*yi,'344d57','1e3544','101e2c'))
    for x in range(-385,386,96):segment(*P(.1,x,339),*P(2.5,x,339),'83b6b4',1.7,.24)
    box(vx-97,vy-67,194,149,'132434')
    door(vx-38,vy-53,76,136,t,.035+.82*opening,pl=True)
    halo(vx,vy+34,165,222,'ffbf65',.13+.57*opening,.56)
    for i in range(8,-2,-1):
        z=2.4+i-u
        if z<.6:continue
        k=1.94/z
        k2=1.94/(z+.62)
        segment(*P(k,-386,339),*P(k,386,339),'07192f',2*k,.75)
        segment(*P(k,-386,339+3),*P(k,386,339+3),'79a6a0',1.55*k,.42)
        segment(*P(k,-386,-272),*P(k,386,-272),'091723',14*k,.89)
        for side in [-1,1]:
            def M(a,b):return P(a,side*379,b)
            wall=[M(k,-231),M(k2,-231),M(k2,334),M(k,334)]
            poly(wall,'142635',1,'0b1725',10*k)
            poly([M(k*.98,-220),M(k2*1.01,-220),M(k2*1.01,319),M(k*.98,319)],grad(*M(k,-232),*M(k,334),'203742','1c3544','0f2032'))
            for a in [-139,-123,43,58,264]:
                segment(*M(k,a),*M(k2,a),'7aa6a0',max(.8,k*1.7),.31)
            segment(*M(k2,-224),*M(k2,321),'78968e',2*k,.66)
            segment(*M(k,-231),*M(k,328),'9da97a',3*k,.53)
            segment(*M(k,334),*M(k2,334),'fbba78',2.1*k,.85 if i%3==0 else .26)
            ell(*M(k*.97,80),3*k,6.5*k,'dcb173')
            if side>0:
                xx,yy=M(k,-138)
                segment(xx,yy-61*k,xx-173*k,yy-61*k,'071927',6*k)
                for a in [36,141]:segment(xx-k*a,yy-57*k,xx-k*a,yy-20*k,'577878',2*k)
                plaque(xx-79*k,yy-9*k,.865*k,.35*opening)
            else:
                for y in [-217,-210]:
                    segment(*M(k,y),*M(k2,y),'83bfb7',k*1.8,.7)
        if i%2==0:
            x,y=P(k,0,-238)
            segment(x-54*k,y,x+54*k,y,'122533',14*k)
            segment(x-44*k,y+4*k,x+44*k,y+4*k,'c1efd9',5*k,.59)
            halo(x,y,145*k,74*k,'b4ffff',.25)
            x,y=P(k,0,325)
            halo(x,y,139*k,22*k,'d8f0bb',.17)
    for side in [-1,1]:
        for y in [80,270,-254]:
            segment(*P(.25,side*369,y),*P(3.5,side*369,y),'416267',2,.83)
    halo(vx,vy+57,233,384,'6bb0c8',.24,.58)
    if opening:halo(vx-6,vy+37,130,218,'ffb351',.28*opening)
    air(t,n=72,a=.58)
def sc08(t):
    # Repeating chipped brass marker gives away a loop. No strobing.
    v=t*.75;u=v%2
    with view(640,360,mix(1.012,1.56,e(t,5.88,7.97)),.012*sin(t*2.15)):
        hall(t,u,e(t,5.73,7.7))
        for a in [2/.75,4/.75]:
            sig=bell(t,a,.24)
            box(-100,-170,1580,960,'6495ab',sig*.22)
        if 1.75<t<5.87:
            with pose(80+30*sin(.9*t),160,rot=-.11):
                for j in range(15):
                    box(4,50*j,24,28,'bddfc7',(.055+.03*sin(3.5*t))*e(t,1.75,2.4)*(1-e(t,5,5.6)),3)
def carrying(x,y,s,t,tilt,lit=1,start=1):
    # Right sleeve moving into shot; joints attached to the lamp, then lifting away.
    with pose(x,y,s,rot=tilt):
        with pose(620*(1-start),-333-210*(1-start)):
            poly([(700,-230),(327,-164),(234,-112),(146,-69),(93,-61),(49,-54,31,-57,6,-39),(-30,-20),(-61,-15,-53,23,-32,28),(39,39),(80,37,104,2,122,-5),(242,-34),(420,-58),(671,-49)],grad(38,-90,38,50,'563a36','b5774a','e8ac6c'),1,'2c2023',4)
            poly([(667,-266),(391,-231,316,-180,141,-116),(161,-21),(351,-5,452,-82,723,-72)],grad(150,-128,170,-15,'253444','335356','192735'),1,'0d1a26',5)
            poly([(123,-107),(174,-121),(195,-19),(145,-4)],grad(140,-112,187,-4,'4f695f','a39569','464637'),1,'1c2225',4)
            segment(137,-98,158,-13,'ffcb72',3,.7)
            segment(145,-99,166,-12,'62493a',3,.81)
            segment(209,-42,319,-76,'eab663',3,.34)
            ink([(184,-92),(265,-75),(233,-118)],'5c7b74',3,.46)
    lantern(x,y,s,t,tilt,lit)
    if start>0:
        with group(1):
            with pose(x,y,s,rot=tilt):
                with pose(620*(1-start),-333-210*(1-start)):
                    poly([(-40,1),(-49,-24,-47,-42,-28,-47),(11,-55,42,-49,64,-53),(61,-5),(2,16)],'855039',1,'59312b',2)
                    for i in range(4):
                        xx=-47+21*i;yy=-8+2*i-7*sin(i*1.1)
                        with pose(xx,yy,rot=-.03*i):
                            box(-9,-26,21,54-i*3,grad(0,-20,0,25,'8c5838','bb7c4a','e5a467'),1,10,'462928',2)
                            segment(-5,9,4,8,'7b4a33',1.8,.73)
                    ink([(53,-40),(68,-12,59,-6,34,1)],'7e5038',5)
                    ink([(56,-42),(69,-31,61,-17,44,-10)],'cb8d56',8)
def seal(x,y,s,which,red=False,groupOpacity=.9):
    a='a64032' if red else '29485a'
    with pose(x,y,s,rot=[.093,-.06,.029][which]):
        box(-28,-28,56,56,None,.64*groupOpacity,4,a,2)
        box(-25,-25,50,50,None,.35*groupOpacity,3,a,1)
        def stroke(pts):ink(pts,a,2.4,groupOpacity)
        if which==0: # 夏
            stroke([(-18,-19),(19,-19)])
            stroke([(0,-19),(-3,-14)])
            stroke([(-13,-14),(13,-14),(13,3),(-13,3),(-13,-14)])
            for yy in [-8,-3]:stroke([(-13,yy),(13,yy)])
            stroke([(-5,3),(-16,13)])
            stroke([(-7,8),(12,8),(3,15),(-5,19),(-18,21)])
            stroke([(-8,10),(4,17),(19,21)])
        elif which==1: # 默
            stroke([(-19,-18),(0,-18),(-1,-1),(-19,-1),(-19,-18)])
            stroke([(-10,-17),(-10,11)]);stroke([(-16,-14),(-13,-8)]);stroke([(-4,-14),(-7,-8)])
            stroke([(-18,4),(-2,4)]);stroke([(-20,10),(0,10)])
            for xx in [-19,-14,-8,-3]:stroke([(xx,14),(xx-1,19)])
            stroke([(2,-6),(21,-6)]);stroke([(10,-19),(10,-4),(8,8),(2,20)]);stroke([(11,-5),(14,7),(20,19)]);stroke([(15,-18),(19,-13)])
        else: # 磊
            for u,v in [(0,-11),(-11,10),(11,10)]:
                stroke([(u-9,v-7),(u+8,v-7)]);stroke([(u-1,v-7),(u-4,v-1),(u-9,v+4)])
                stroke([(u-4,v-1),(u+7,v-1),(u+7,v+8),(u-4,v+8),(u-4,v-1)])
def pencil(x,y,s,r):
    with pose(x,y,s,rot=r):
        box(6,-6,445,28,'180e13',.54,6)
        box(47,-14,401,28,grad(0,-14,0,14,'b67639','ffbe59','ad582b','753728'),1,3,'3f2822',2)
        poly([(1,1),(53,-14),(48,0),(54,14)],grad(8,-10,8,14,'d0965e','ffe1a2','b77d53'))
        poly([(0,0),(13,-4),(15,4)],'13242a')
        box(432,-15,25,30,grad(0,-15,0,15,'ca9264','ffdead','71543c'))
        box(457,-14,27,28,grad(0,-14,0,14,'db8977','925147'),1,3)
def book(x,y,s,angle=0,fold=0,time2=False,t=1):
    with pose(x,y,s,rot=angle):
        halo(17,34,665,490,'081321',.96,.89)
        box(-478,-275,956,569,grad(-474,-275,476,275,'59452e','5b4235','222329'),1,17,'0d1720',4)
        box(-465,-262,930,540,None,.8,10,'b78b50',3)
        for n in [1,-1]:
            with pose(0,0,n,1):
                for i in range(5):
                    poly([(1,-234+i*2),(431-i*3,-253+i*6),(447-i*3,256+i*3),(1,273-i*3)],'8e7554',1,'493d35',2)
                poly([(0,-233),(101,-267,283,-235,426,-253),(437,241),(231,218,103,217,2,259)],grad(0,-60,443,70,'937a54','e2c88d','c8ad79','e2c089','b89a64'),1,'604a37',2)
                for i in range(8):
                    yy=-172+i*51
                    ink([(20,yy+8),(135,yy-7,275,yy+1,413,yy-10)],'60716b',1.5,.5)
                segment(66,-212,70,221,'a14c35',1.5,.68)
                rough(23,-226,398,427,11+n,384,'e2cf9a','73553d',.42)
                for sty in [-191,-1,190]:
                    arc(0,sty,15,-1.45,1.2,'806034',2,.58)
        ink([(0,-234),(-13,-141,-3,110,0,261)],'564532',3)
        for yy in range(-197,245,42):
            ink([(-8,yy),(0,yy-6),(9,yy)],'fff1aa',2,.5)
        # A brass sun like the one on the door.
        medallion(-233,-146,42,'81513b',.85)
        digital(-327,-52,1.53,'03:07','334652',.94)
        if time2:digital(-327,42,1.53,'03:14','984a3f',.87)
        else:
            for xy in [-297,-270,-243]:segment(xy,43,xy-5,75,'324f60',6,.8)
            segment(-143,32,-148,82,'924332',4,.38)
        for k in range(5):
            a=k*pi/5
            arc(-310,151,83+3*k,a,a+2.4,'6d4f37',2,.2)
        for xx in [113,199,282,371]:
            box(xx-33,-123,66,67,None,.65,2,'625c4d',2)
            segment(xx-26,8,xx+27,8,'574e40',2,.49)
        for i,v in enumerate([113,199,282]):seal(v,-90,1,i,i==2)
        if not time2:
            # Relief only: raking light moves across the reverse of the paper tab.
            for i,dy in enumerate([14,22,29]):
                a=.07+.74*bell(t,4.05+.15*i,1)
                ink([(282,67+dy),(315,54+dy,326,62+dy,357,54+dy),(395,49+dy)],'725536',2.1,a)
                ink([(282,69+dy),(315,56+dy,326,64+dy,357,56+dy),(395,51+dy)],'fff2c6',2.1,.86*a)
            for j in range(5):
                x_=90+j*78;segment(x_,45,x_+38,42,'624a32',3,.3)
            seam=-22-54*fold
            poly([(92,218),(178,186,307,161,431,153),(398,seam),(258,seam+34,170,seam+58,91,127)],'482d1e',.28)
            p=[(77,211),(119,185,327,138,432,139),(429,15+35*fold),(319,16+28*fold,136,105,96,121+46*fold)]
            poly(p,grad(346,44,376,167,'ead6a9','b3a577','d3af78'),.94,'76634a',2)
            with cut(p):
                for j,v in enumerate([143,215,287]):
                    with pose(v,121-j*14,-1,1):seal(0,0,.87,j,j==2,.49)
                for xx in range(82,425,43):
                    segment(xx,85,xx+6,192,'44656c',1,.49)
                ink([(320,40),(342,58,363,48,374,39),(386,88,418,94,412,42)],'fff4c7',3,.58)
            ink([(81,209),(130,180,320,139,432,139)],'fff4b5',2,.67)
            poly([(432,139),(428,35+28*fold),(361,138)],grad(361,131,449,50,'a98f58','e1c68d','a07848'),.84,'917448',2)
        else:
            # Empty four-way row. No final identity shown here.
            medallion(239,129,54,'9b6147',.45)
            for i in range(3):segment(215+i*24,88,208+i*24,164,'b45840',4,.46)
def sc04(t):
    with view(675+84*e(t,.1,6.6),339+23*e(t,0,6.8),1.06+.20*e(t,.2,6.6),mix(.018,.047,e(t,.1,5))):
        tabletop(t)
        book(632,346,1,-.061,e(t,2,4.05),t=t)
        pencil(725,635,1.04,.031)
        halo(418,337,572,492,'4e7375',.23)
        # A moving blade of reflected light finds the pressure marks.
        xx=1220-560*e(t,1.65,5.88)
        box(180,26,1015,595,lin(xx-130,386,xx+120,492,(0,'ffe095',0),(.46,'fff2ac',.41),(.6,'ffecac',.33),(1,'ffdb78',0)))
        dropX=793;dropY=299
        if t<1.43:
            a=e(t,.22,1.43)
            xx=mix(835,dropX,a);yy=mix(-111,dropY,a)
            ell(xx,yy,11,18,'81abc2',.61);arc(xx,yy,7,.7,2.3,'eaf7f7',2,.97)
        else:
            for k in range(3):
                u=clamp((t-1.43-.12*k)/1.04)
                if 0<u<1:ell(dropX,dropY,12+90*u,7+44*u,None,(1-u)*.74,'e9ffff',2.5)
            wet=1-exp(-3.1*(t-1.43))
            for i in range(14):
                a=i*TAU/14
                ell(dropX+15*wet*sin(a),dropY+10*wet*cos(a),18*wet,14*wet,'27495a',.059)
            ell(dropX,dropY,12,8,'34667d',.4)
            ink([(785,299),(789,304,794,308,802,301)],'fff4cd',2,.94)
            for j in range(5):
                xx=dropX+6*j-17;yy=dropY-8+(j%3)*9
                disc(xx,yy,1.6,'123340',.63*wet)
        air(t,n=40,a=.5)
def sc06(t):
    f=e(t,1.05,5.44)
    with view(607+45*e(t,.4,6.2),338,1.05+.062*e(t,.9,6.3),-.028+.045*f):
        patinaWall()
        window(179,-70,938,807,t,wet=1.1,bars=3)
        box(-200,-50,1830,947,'0e2234',.41)
        for x in [305,884]:
            ink([(x-110,240),(x,5),(x+130,240)],'142a31',4)
        # The power-cut clock never moves. An amber annotation traces seven minutes.
        clock(349,310,221,7,0,.77)
        if f:
            arc(349,310,145,-pi/2+TAU*7/60,-pi/2+TAU*(7+7*f)/60,'dd7528',10,.61)
            for i in range(8):
                a=TAU*(7+i)/60-pi/2
                if i and f>=i/7:disc(349+145*cos(a),310+145*sin(a),5,'fff6bd',.79)
        with pose(872,344,rot=.044-.036*f):
            box(-215,-147,431,318,'071625',.84,12)
            box(-219,-155,430,319,grad(-210,0,204,0,'663d2f','a3733f','46372e'),1,9,'111c25',4)
            box(-200,-136,390,288,grad(7,-150,31,155,'e6cd9c','c7ac79','b69258'),1,4)
            for i in range(6):segment(-187,-97+43*i,175,-97+43*i,'715f4d',1.5,.37)
            box(-75,-172,144,47,'243238',1,6,'73563e',4)
            box(-61,-169,117,21,grad(0,-169,0,-148,'d0bd80','88774a','c9b976'),1,6)
            rough(-193,-121,374,262,61,350,scale=.44)
            digital(-145,-90,2.02,'03:07','234a5b',.88)
            segment(-166,18,151,18,'8b5f45',2,.7)
            with clip(-164,27,338*e(t,2.38,5.43),116):digital(-145,34,1.95,'03:14','8e372d',.92)
            for j in range(7):
                a=e(t,1.05+j*.55,1.41+j*.55)
                disc(-112+35*j,17,6.5,'9a452a',a)
        halo(847,452,436,326,'ffc26b',.34*f)
        rain(-130,-130,1720,943,t,.37,seed=77,n=68)
        air(t,n=47,a=.48)
def pillow(x,y,s,dent=1):
    with pose(x,y,s,rot=.042):
        halo(60,28,266,116,'101b2a',.85,.85)
        poly([(-191,57),(-183,26,-195,-51,-221,-71),(-191,-67,-143,-90,-87,-74),(-36,-55,14,-46,63,-67),(159,-96,190,-57,224,-95),(216,-39,234,34,215,62),(118,91,-95,53,-202,82)],grad(-40,-89,2,87,'b7c6b4','d9ceab','8d9a8b','415b63'),1,'243742',4)
        ink([(-186,50),(-135,15,-54,58,171,36),(188,34,206,48,215,23)],'677d7b',3,.88)
        ink([(-181,-29),(-90,-43,-92,12,-26,21)],'e6e3c0',3,.6)
        halo(8,-11,134,56,'26384c',.71*dent,.64)
        ink([(-119,-50),(-67,1,51,20,129,-52)],'4d6e72',3,.47*dent)
        for d in [-1,1]:
            with pose(0,0,d,1):
                for j in range(3):
                    ink([(204,20-j*30),(172,11-j*29,152,-7-j*17,116,2-j*18)],'58635b',2.3,.44)
def dreamer(x,y,s,t):
    with pose(x,y+1.9*sin(1.7*t),s,rot=.079):
        # In profile, with one eye closed against the edge of the quilt.
        poly([(-95,19),(-146,-58,-94,-121,-17,-115),(49,-121,90,-76,89,-24),(119,4,108,48,47,63),(-59,89,-70,60,-95,19)],'10202d',1,'11202f',4)
        poly([(-50,-57),(-65,-22,-54,-12,-62,-1),(-75,11,-77,14,-57,18),(-52,45,-25,52,4,53),(50,55,89,-3,62,-37),(51,-83,-14,-97,-50,-57)],grad(-49,-53,3,53,'98624b','dc9a6b','ad7356'),1,'503e38',3)
        ell(49,3,12,16,'bc7752',1,'724739',2.4)
        ink([(44,5),(54,-3,55,8,46,11)],'754838',2.6,.8)
        poly([(-115,-8),(-151,-91,-60,-121,-12,-116),(36,-118,118,-82,98,-26),(84,-11,109,19,115,24),(89,32,66,13,58,-9),(22,-28),(8,-13),(-9,-47,-38,-15,-77,-13),(-56,-34,-44,-41,-42,-50),(-90,-22,-83,6,-115,9)],grad(11,-133,0,13,'35434a','152b37','101e29'))
        ink([(-111,-38),(-93,-124,31,-127,76,-63)],'f2bc6e',4,.73)
        ink([(-89,-47),(-40,-89,-20,-94,16,-81)],'7e8274',3,.52)
        ink([(-48,-2),(-40,9,-28,6,-22,-2)],'432e2f',3.9)
        ink([(-54,29),(-44,34,-35,32,-28,29)],'7a4131',2.4)
        ell(-27,13,14,7,'d97d58',.58)
def bed(x,y,s,t,sleeping=False,crease=0):
    with pose(x,y,s):
        for xx in [-146,162,495,797]:
            box(xx,47,39,229,'11212b',1,7)
        box(-155,75,995,65,grad(-108,67,-106,139,'3d5056','1b2830','071323'),1,12,'0a1420',5)
        box(-156,69,988,21,'586663',1,8)
        box(-166,90,1020,53,grad(0,87,0,143,'27444a','101d25'),1,6,'061526',4)
        for xx in [-142,-12,265,541,798]:screw(xx,114,7)
        # Tubular headboard and small brass finials.
        for xx in [-176,26]:
            box(xx,-235,23,394,grad(xx,-6,xx+23,-6,'0e2130','486975','1c3441'),1,8,'081926',3)
            disc(xx+12,-236,18,grad(xx,-254,xx+23,-217,'ddb476','553c29','70563a'),1,'121d26',3)
        for yy in [-183,-92]:
            segment(-156,yy,31,yy-18,'193645',18)
            segment(-156,yy-7,31,yy-25,'609495',3,.8)
        box(-155,-40,984,122,grad(0,-30,0,82,'869d91','b4bda0','61797b'),1,27,'304959',4)
        pillow(73,-59,.94)
        if sleeping:dreamer(72,-124,.94,t)
        rise=5*sin(2.01*t) if sleeping else 0
        p=[(-72,49),(-26,6,4,-21,74,-38),(133,-65+rise,213,-129+rise,329,-97+rise),(444,-91,497,-27,608,-41),(740,-61,834,-20,851,66),(840,203),(712,184,617,221,487,193),(346,179,210,211,107,174),(38,139,15,81,-72,49)]
        poly(p,grad(215,-127,198,191,'507a7b','3b696d','1d4855','15303d'),1,'132a37',5)
        with cut(p):
            for j in range(11):
                xx=-7+j*89
                ink([(xx,-131),(xx+55,-14,xx-32,77,xx-30,209)],'081f30',8,.24)
                ink([(xx+8,-128),(xx+63,-14,xx-24,77,xx-21,209)],'adc6a9',2,.45)
            for j in range(5):
                yy=-99+68*j
                ink([(-55,yy),(117,yy+18,262,yy-22,417,yy-11),(560,yy-6,656,yy+42,903,yy+24)],'92b0a1',2,.54)
            poly([(225,13),(283,-68,457,-40,520,99),(471,71,328,27,225,13)],'305560',.67)
            for j in range(4):
                xx=230+j*63
                a=1 if j<3 else crease
                ink([(xx,19),(xx-24,38,xx-27,94,xx-45,151)],'0b2033',7,.45*a)
                ink([(xx+5,20),(xx-18,38,xx-19,94,xx-38,151)],'98b898',3,.56*a)
            if crease:
                medallion(474,101,28,'f1ce83',.84*crease)
                halo(437,86,164,139,'ebba77',.33*crease,.54)
        # Folded cotton edge over the chest.
        poly([(-77,43),(-41,-1,-3,-21,66,-53),(143,-88,214,-107+rise,274,-107+rise),(231,-74,226,42,209,90),(193,118,153,144,150,160),(88,147,55,79,-77,43)],grad(17,-63,153,137,'cbb481','a59e77','4c635b'),1,'223740',3)
        ink([(-58,42),(8,-15,167,-66,243,-93)],'e0c997',3,.62)
        ink([(-29,42),(16,-4,95,-25,164,-43)],'586454',7,.57)
        ink([(169,124),(191,113,217,28,214,-4)],'334b47',4,.71)
        for j in range(13):
            b=j/12
            segment(1+135*b,63+76*b,9+135*b,53+75*b,'b8a980',1.4,.83)
def sc05(t):
    ca=e(t,.61,3.54)
    f=e(t,3.85,6.5)
    with view(634+16*t,344,1.01+.105*e(t,.1,6.7),-.021+.027*e(t,.02,6.95)):
        patinaWall()
        halo(645,398,752,468,'000b1b',.92,.84)
        for pad,col in [(0,'06121b'),(6,'684439'),(12,'ad8251'),(15,'5a3a31'),(30,'cb9760'),(35,'17212b')]:
            box(134+pad,30+pad,1007-pad*2,650-pad*2,col,1,84-pad)
        for xx in [180,1096]:
            for yy in [74,637]:medallion(xx,yy,16,'ffe5a3',.86)
        with clip(176,71,924,568):
            box(176,71,924,568,grad(130,145,684,570,'203546','305565','183040'))
            with pose(1280+16*sin(.7*t),0,-1,1):
                window(759,-67,392,524,t,wet=.61,bars=2)
                poly([(224,97),(892,240),(892,326),(213,264)],'92b6b5',.075)
                bed(475,421,.92,t)
                curtain(1090,5,137+413*f,697,t,-1,0,1.44)
                box(113,495,1196,340,lin(127,525,131,700,(0,'132d3f',0),(1,'071526',.83)))
            # Cold breath clears from the centre but leaves a cloudy perimeter.
            h=57+462*ca
            box(136,69,993,613,rad(657,354,h,(0,'9dcdcf',.63*(1-ca)),(.6,'a0c5c5',.55*(1-ca)+.06),(.91,'b9d6cd',.42),(1,'a2c2c3',.65)))
            g=rnd(44)
            for i in range(235):
                xx=178+924*g.random();yy=(568*g.random()+t*g.uniform(2,9))%568+71
                alpha=clamp((math.hypot(xx-657,yy-354)-h*.52)/107)
                q=g.random()**2*3.3+.55
                if alpha<.016:continue
                ell(xx,yy,q,1.55*q,'294e5a',alpha*.32)
                disc(xx,yy+1.31*q,q*.74,'f1fff7',alpha*.54)
                if i%3==0:segment(xx,yy-q,xx+2,yy-21-q,'c5ddcf',q*.51,alpha*.54)
            for i in range(3):
                x1=325+i*65-52*ca
                poly([(x1,67),(x1+42,67),(x1+357,651),(x1+286,651)],'eaf6e6',.053)
            halo(340,132,394,402,'9dc6cc',.14)
        # The reflection slides behind the stationary etched edge.
        segment(188,75,1083,75,'d6e1b6',2,.58)
        segment(178,77,178,622,'e5cd95',2,.58)
        hangingWire(1199,-20,277,t)
        air(t,n=59,a=.54)
def sc07(t):
    f=e(t,.15,3.15)
    put=e(t,2.51,3.14)
    release=e(t,3.41,4.96)
    lampX=982-175*f+9*sin(2.21*t)*(1-f)
    lampY=282+257*f+3*osc(t,3.19)
    with view(716-74*e(t,.23,6.74),353+31*e(t,.43,6.4),1.16-.105*e(t,.2,5.87),.019-.025*e(t,.11,6.61)):
        patinaWall()
        window(227,-142,582,499,t)
        curtain(144,-143,178,561,t,1,0,.65)
        bed(60,426,1.05,t,False,put)
        box(623,314,767,500,lin(661,303,1288,713,(0,'07202f',0),(.63,'061422',.83),(1,'050e1a',.96)))
        halo(606,424,471,231,'ffc382',.29*f)
        poly([(608,498),(1188,494),(1472,706),(546,702)],grad(630,551,810,673,'a78356','6a523b','342e2d'),1,'101926',5)
        wood(548,649,863,199,'664738','231d24')
        segment(551,657,1391,657,'cb9965',5,.8)
        for j in range(11):segment(607+75*j,502,575+107*j,648,'221c21',1.9,.42)
        halo(lampX,549,378,113,'ffb04e',f*.64,.66)
        ell(lampX,543,123,21,'341f20',.77*put)
        poly([(lampX,387),(468,326),(149,528),(471,603),(lampX,476)],lin(lampX,441,231,506,(0,'ffbb4f',.3*f),(1,'ffcf72',0)))
        if release<.999:carrying(lampX,lampY,1.05,t,.2*sin(t*3.2)*(1-f),.67+.31*f,1-release)
        else:lantern(lampX,lampY,1.05,t,0,.98)
        halo(lampX,lampY-148,708,587,'ffdb89',.16*f,.29)
        air(t,n=68,a=.24+.59*f)

def companion(x,y,s,who,t,bob,tilt=0):
    """Cut-paper returnees. Face, hair, eyes and coat are different cels."""
    with pose(x,y+bob,s,rot=tilt):
        # Backlit shoulders and rain-heavy jacket.
        light=['34494e','33565b','454758'][who]
        dark=['102335','152b3a','151e33'][who]
        rim=['75bbbc','9fcfc6','66a3b2'][who]
        p=[(-49,64),(-66,91,-153,90,-180,159),(-224,280,-217,429,-257,701),(254,717),(211,586,209,270,174,151),(159,106,99,107,57,64)]
        poly(p,grad(-198,198,160,258,dark,light,dark,'081829'),1,'0a1725',5)
        ink([(-48,67),(-81,91,-156,99,-181,158),(-196,202,-199,234,-206,267)],rim,4,.74)
        ink([(56,69),(94,99,147,101,171,146)],'a6d4be',3,.51)
        poly([(-61,82),(56,68),(17,217),(-35,178)],grad(0,75,0,200,'81755d','36505a'))
        poly([(-36,46),(-33,101),(-7,121),(27,95),(34,41)],grad(0,52,0,109,'261f28','956849'),1,'201f26',2)
        for side in [-1,1]:
            with pose(0,0,side,1):
                poly([(39,53),(75,86),(60,160),(12,128),(33,106)],grad(45,73,62,147,'6d8678','445355','375264'),1,'112431',3)
                ink([(70,89),(57,150),(22,126)],'efbc70',2,.6)
                ink([(142,208),(124,349,157,422,159,625)],'0c1c2a',7,.67)
                segment(128,214,117,264,'7aa4a0',3,.37)
                segment(54,76,69,89,'91d4c7',2,.63)
        segment(3,176,3,607,'0b1b28',6)
        segment(8,175,8,599,'598389',1.7,.68)
        for yy in range(185,580,64):screw(10,yy,4.5)
        if who!=1:
            box(43,181,72,73,'132738',1,4,'739689',2)
            segment(44,192,115,192,'9aac8a',1.3,.78)
            medallion(79,219,12,'e4ba74',.8)
        else:
            poly([(-19,125),(21,126),(11,174),(-11,174)],grad(-21,126,20,155,'703932','cc7047','733c35'),1,'281e25',2)
            poly([(-10,170),(9,171),(15,229),(-5,244),(-17,226)],'954438',1,'482c2c',2)
        # A small acknowledging nod, one blink. Faces remain in half-light.
        nod=e(t,.82+who*.29,2.32+who*.24)
        with pose(0,1+7*nod,1,1-.054*nod,rot=(who-1)*-.07+.034*sin(t*1.42+who)):
            if who==1:
                with pose(76,-41,rot=.11*sin(t*4.3)):
                    poly([(-18,-17),(32,-66,74,-8,57,44),(54,57,62,89,81,111),(27,121,-24,82,-10,2)],grad(20,-27,20,103,'19323e','0c1b2a'))
                    ink([(15,-21),(63,-41,68,15,57,38)],'80b9b6',3,.72)
                    box(-12,-18,28,26,'bf6844',1,6,'4f3736',3)
            base='212535'
            poly([(-85,-2),(-111,-52,-58,-111,2,-106),(79,-108,108,-38,83,32),(62,65,23,80,-48,54)],'0c1c28',1,'122333',4)
            for sign in [-1,1]:
                ell(sign*74,9,15,21,'73523f',1,'30262b',2)
                arc(sign*75,7,7,3,5.6,'c08258',1.7,.74)
            face=[(-75,-44),(-80,-20,-71,36,-51,53),(-32,69,-11,78,-2,78),(19,78,35,67,54,51),(73,34,76,-17,67,-49),(59,-99,-51,-105,-75,-44)]
            poly(face,grad(2,-58,-5,83,base,'34404b' if who!=1 else '454448','935f46' if who!=1 else 'c18458','c4885c' if who!=1 else 'e7a969'),1,'25232e',3)
            with cut(face):
                poly([(-101,-55),(83,-58),(78,6),(6,-11),(-31,9),(-22,-6),(-97,15)],'102038',.39)
                halo(-13,84,115,78,'f5b360',.28)
            if who==0:
                bangs=[(-82,22),(-116,-59,-68,-123,-4,-107),(44,-108,92,-78,88,-19),(74,23),(59,-16),(24,-32),(12,-49),(-52,-6),(-40,-24),(-64,-7),(-77,30)]
            elif who==1:
                bangs=[(-77,47),(-126,-22,-80,-104,-13,-109),(47,-122,114,-59,82,17),(84,55),(64,11),(62,-16),(18,-31),(23,-16),(-17,-37),(-49,-17),(-44,-30),(-66,-16)]
            else:
                bangs=[(-84,24),(-96,-17),(-88,-43),(-111,-52),(-78,-74),(-88,-97),(-61,-89),(-4,-124),(-6,-108),(46,-114),(36,-100),(92,-75),(75,-69),(97,-24),(76,12),(62,-17),(31,-40),(32,-21),(3,-38),(-43,-9),(-40,-29),(-65,-12),(-72,20)]
            poly(bangs,grad(-69,-101,12,10,'314b5a','112637','0c1c29'),1,'0c1b2a',4)
            if who!=2:
                ink([(-86,-19),(-92,-90,-18,-126,37,-103)],rim,3.8,.8)
                ink([(-78,-44),(-54,-91,-20,-97,5,-100)],'77a09d',2,.54)
                ink([(2,-97),(65,-92,69,-59,74,-47)],'2b4652',3,.7)
            else:
                ink([(-97,-54),(-77,-72),(-86,-93),(-61,-86),(-5,-122)],rim,3,.79)
                ink([(3,-104),(43,-114),(35,-97),(77,-79)],rim,2.6,.58)
            blink=1-bell(t,1+who*.7,.083)
            for sign in [-1,1]:
                u=sign*34;v=10+2*nod
                with pose(u,v,sign,1):
                    ink([(-18,-15),(-10,-14,8,-19,20,-13)],'182332',3.6)
                    ink([(-13,1),(1,-3*blink,10,-3*blink,16,0)],'141e27',4)
                    if blink>.15:
                        ell(-1-sign*4,3,5,8*blink,'10202b')
                        disc(-2-sign*4,4,1.7,'ffeea7',blink*.86)
                    ink([(-9,16),(0,18,8,17,11,15)],'884b40',1.8,.55)
                if who==0:
                    box(u-26,v-13,52,36,'213c47',.31,12)
                    box(u-26,v-13,52,36,None,.89,12,'abaf93',3)
                    ink([(u-21,v-4),(u-8,v-11),(u+6,v-11)],'95d4cd',2,.82)
            if who==0:segment(-7,6,7,6,'acb393',3)
            ink([(-3,14),(-7,27),(-1,29)],'684535',2.5,.8)
            ink([(-15,46),(-10,49,7,51,16,45)],'562f2a',3,.86)
            ink([(-55,48),(-29,67,-15,77,0,76)],'ffcf85',2,.65)
            for xx,yy in ((-71,-43),(76,-26)):
                ell(xx,yy,1.9,4.9,'c5efe2',.52)
                ell(xx+6,yy+11,1.3,2.1,'c5efe2',.45)

def arrival(t):
    v=e(t,0,3.45)
    gait=(1-e(t,1.24,3.15))
    with view(639,342+8*v,1.04+.076*v,-.015+.013*v):
        patinaWall()
        window(196,-100,902,747,t,wet=.83,bars=4)
        box(160,-90,985,954,'18273a',.24)
        for i in range(3):
            xx=401+i*298
            halo(xx,163,223,253,'a7ede0',.36,.57)
        wood(-90,624,1605,261,'335056','0d1621')
        for j in range(8):segment(187+133*j,626,13+186*j,870,'1a2c39',4,.77)
        # Shoulders advance at three offsets while the lamp traces a pendulum.
        with pose(645,356,.776+.194*v):
            with pose(-645,-356):
                companion(392+7*sin(t*4)*gait,252,.89,0,t,10*sin(6*t)*gait,-.085)
                companion(902-8*cos(t*3.65)*gait,220,.94,2,t,10*sin(5.9*t+1.6)*gait,.072)
                bx=650+6*sin(t*4.1+.85)*gait
                by=197+9*sin(6*t+1.07)*gait
                companion(bx,by,1.05,1,t,0,-.012)
                tilt=.104*sin(t*3.88)*gait+.027*sin(t*2)
                xx=bx-59+39*v+7*sin(t*4.1)
                yy=by+227-62*v
                # A bent sleeve crosses the front of the green school jacket.
                poly([(bx+109,by+114),(bx+194,by+127,bx+224,by+225,bx+200,by+267),(bx+179,by+298,bx+96,by+259,xx+62,yy+11),(xx+76,yy-44),(bx+140,by+174)],grad(bx+164,by+125,xx+111,yy+84,'293d49','244758','132936'),1,'102231',4)
                ink([(bx+158,by+126),(bx+188,by+143,bx+224,by+231,bx+197,by+257)],'7abeba',3,.54)
                ink([(xx+73,yy+10),(bx+93,by+257,bx+184,by+298,bx+198,by+257)],'eda959',3,.59)
                with pose(xx,yy,rot=tilt):
                    box(48,-43,29,60,grad(52,-42,72,7,'3b595a','ad9256','735536'),1,4,'2c2c2d',3)
                    segment(54,-36,54,11,'fbd186',2,.81)
                    poly([(-30,-7),(3,-41,31,-31,50,-31),(50,6),(33,10,28,32,16,30),(-23,16)],grad(0,-35,0,20,'834735','cf8f5c'),1,'422b26',3)
                    lantern(0,235,.7,t,0,.95)
                    for j in range(4):
                        with pose(-27+j*15,-6+abs(j-1.2)*3,rot=.044*j):
                            box(-8,-16,16,35-j,grad(0,-16,0,15,'8a5038','d3945b','ffb562'),1,7,'5c3228',1.8)
                            segment(-3,4,3,4,'733f32',1.2,.73)
                    ink([(40,-20),(48,-1,30,7,25,8)],'875038',5)
                halo(xx,yy+82,543,421,'fbb049',.34,.39)
                halo(bx-7,by+55,148,120,'ffbc60',.18,.4)
        # Foreground door jambs establish the reverse angle from inside.
        for side in [-1,1]:
            with pose(640,0,side,1):
                box(435,-50,411,970,'0c1d2b')
                box(432,-50,39,961,grad(432,8,471,13,'192936','395764','192c38'))
                segment(434,-40,434,808,'68968e',3,.63)
                with pose(469,-70,.5,.98):
                    door(23,-37,432,970,t,0,0,False)
        box(-94,-135,1644,171,'0d1824')
        box(-64,35,1664,9,'425b62')
        air(t,n=94,a=.62)
        # Mattress foot in front of the threshold; the returnees stay still.
        poly([(-160,627),(142,610,485,685,743,729),(1416,649),(1428,917),(-187,949)],grad(0,641,0,794,'28414d','0f1c2b'),1,'131f2d',6)
        halo(635,679,440,131,'fdac55',.11+.18*v)

def lampSleeper(t):
    v=e(t,3.19,6.9)
    focus=e(t,6.46,8.8)
    with view(596-127*v-26*focus,347-16*v+145*focus,1.19+.21*v+.73*focus,.022-.033*v-.028*focus):
        patinaWall()
        window(299,-255,978,587,t,wet=.67)
        curtain(178,-248,193,608,t,1,0,.71)
        bed(378,491,1.3,t,True,.99)
        restingHand(434,483+2.7*sin(t*1.92),.84,t)
        poly([(820,468),(1325,473),(1510,787),(751,794)],grad(802,459,941,630,'a9804a','624936','332526'),1,'321d21',6)
        for i in range(6):segment(832+i*108,476,772+i*136,754,'392523',2,.49)
        halo(892,533,361,141,'ffbb61',.58,.61)
        lantern(984,548,1.09,t,.008*sin(t*3),.96)
        halo(729,327,536,414,'f8ad58',.29,.6)
        halo(448,341,165,126,'ffb666',.13+.095*v)
        for i in range(2):
            # The fold rises a little with each breath.
            u=clamp((t-3.86-1.58*i)/1.51)
            if 0<u<1:
                halo(424-35*u,358-27*u,10+29*u,7+16*u,'fff7cf',.21*sin(pi*u))
        air(t,n=61,a=.75)

def bangle(x,y,s,rot,t,gleam=0):
    with pose(x,y,s,rot=rot):
        # Soft blue cloth strap; the shallow nick beneath the catch is real.
        band=[(-29,-49),(-1,-59,19,-54,28,-45),(19,-10,23,25,33,43),(22,48,-8,54,-21,48),(-34,19,-36,-12,-29,-49)]
        poly(band,grad(0,-51,0,48,'213749','387886','254655','102635'),1,'192a34',4)
        with cut(band):
            for j in range(12):
                yy=-47+j*8
                segment(-24+yy*.04,yy,-24+yy*.04,yy+3,'b5c2a3',2,.72)
                segment(18+yy*.04,yy,18+yy*.04,yy+3,'b5c2a3',2,.72)
                segment(-42,yy+1,31,yy-4,'114356',.8,.56)
        box(-26,-20,49,49,'081829',1,7)
        box(-24,-23,47,48,grad(-21,-21,19,21,'976342','eabe72','724325'),1,6,'4c342c',2)
        disc(-1,1,19,grad(-21,-15,17,22,'774327','dfa55c','93613a'),1,'694528',2)
        medallion(-1,0,15,'ffe19b',.85)
        disc(13,16,2.8,'5c402c');arc(13,16,3.4,1,3,'ffe69c',1.25,.8)
        if gleam:
            halo(-12,-14,79,68,'ffe893',.44*gleam)
            star(-13,-16,17*gleam+.01,gleam)
def restingHand(x,y,s,t):
    with pose(x,y,s,rot=.154):
        halo(2,33,245,68,'232027',.65,.82)
        # All four fingertips lie softly on the mattress; thumb rests above.
        skin=grad(-66,-49,-65,48,'f3b77c','d38c5b','976449')
        poly([(-112,-43),(-82,-55,-45,-47,-21,-42),(49,-43),(117,-41),(121,41),(16,41),(-22,36,-48,45,-83,42),(-115,38),(-122,20)],skin,1,'5a3930',3)
        for j in range(4):
            length=[79,98,107,93][j]
            yy=31-21*j
            with pose(-82,yy,rot=.01*(j-1)):
                p=[(0,11),(-43,11,-length+34,3,-length+12,14),(-length+2,17,-length-3,8,-length,2),(-length+9,-16,-length+29,-11,-length+47,-16),(-11,-16,7,-10,18,-11)]
                poly(p,grad(-9,-19,-9,13,'d99a6b' if j!=3 else 'f0b981','cc8859','a36343'),1,'774a37',2)
                ink([(-length+28,0),(-length+24,1,-length+29,6,-length+24,8)],'8d563f',1.6,.66)
                ink([(-length+8,5),(-length+7,2,-length+5,-1,-length+4,4)],'f3bd88',2,.7)
        # Blend the back of the hand over the proximal joints.
        poly([(-98,-43),(-70,-47,-45,-43,-17,-40),(28,-32),(32,32),(-18,34,-76,45,-102,37),(-88,16,-93,-22,-98,-43)],skin)
        ink([(-106,-29),(-90,-20,-69,-29,-54,-21)],'a76441',2,.44)
        ink([(-100,12),(-79,16,-61,11,-43,18)],'a76441',2,.44)
        poly([(-31,-37),(-65,-46,-88,-71,-135,-64),(-167,-60,-163,-36,-142,-38),(-122,-38,-115,-25,-87,-23),(-60,-18,-45,-19,-29,-21)],grad(-75,-62,-61,-18,'ffc889','ce844f'),1,'834b34',2.3)
        ink([(-156,-49),(-140,-44,-140,-50,-135,-57)],'f0c795',2,.76)
        # Pajama sleeve falls in from the quilt; no visible label or initials.
        poly([(59,-54),(90,-57,134,-72,188,-56),(197,-31,207,34,183,62),(164,62,146,58,126,50),(63,49)],grad(147,-67,147,61,'d0d3b5','89a293','435e60','364953'),1,'233d47',3)
        for yy in [-26,7,28]:
            ink([(87,yy),(147,yy-7,172,yy+5,193,yy+10)],'4c6967',3,.6)
            ink([(87,yy-3),(147,yy-10,172,yy+3,193,yy+7)],'f7ecb9',1.6,.6)
        box(43,-54,43,110,grad(75,-54,75,54,'cbbf8a','719184','546e68','354c54'),1,9,'32434a',3)
        segment(51,-49,51,49,'f5daa1',2,.54);segment(77,-50,77,49,'233d46',2,.63)
        bangle(0,0,1.02,-.055,t,bell(t,8.08,.3))
        # Blanket overlap keeps the sleeve connected to the body.
        poly([(153,-82),(198,-115,263,-116,319,-94),(318,48),(259,70,218,96,140,83),(173,55,199,6,153,-82)],lin(160,-78,288,-77,(0,'d9bd7f',1),(.32,'b5a275',1),(.84,'738065',.17),(1,'738065',0)))
        ink([(153,-82),(199,6,173,55,140,83)],'5f5d48',4,.83)
        ink([(161,-79),(199,4,179,56,150,84)],'f5deb0',2.6,.85)
        ink([(155,-74),(166,-85,196,-94,237,-94)],'5b674c',2.3,.47)
        ink([(144,83),(188,74,226,81,251,66)],'756f4c',1.8,.68)
        halo(202,-49,88,58,'f1c273',.28)
def resumedTape(t):
    v=e(t,0,2.33)
    elapsed=419+int(max(0,t+.21))
    read='%02d:%02d'%(elapsed//60,elapsed%60)
    with view(770-55*v,256+8*v,1.82-.27*v,.008-.037*v):
        tabletop(t+7)
        recorder(610,359,1.05,t+7,-.04,2.86*(4.69+t*e(t,.05,.52)),read,1,.97,1)
        halo(843,211,253,185,'ffc36a',.14+.32*bell(t,.82,.28))
        air(t+7,n=44,a=.5)
def sc10(t):
    # Seven minutes is an elapsed recording position, not another clock.
    # The stop key is not pressed here; its real source is revealed at W58.
    def rest():lampSleeper(t-2.45)
    def returned():arrival(t-2.17)
    if t<5.4:screen(lambda:resumedTape(t),returned,t,1.93,2.38)
    else:screen(returned,rest,t,5.4,5.94)

def closedHand(x,y,s,angle,t,player=False):
    """A soft, curled knuckle, no object in hand. Furthest knuckle at 0, 0."""
    with pose(x,y,s,rot=angle):
        shape=[(24,-39),(46,-69,87,-79,127,-66),(177,-77,185,-49,219,-48),(335,-62),(371,57),(202,58),(144,70,136,89,88,76),(43,64,15,46,20,6)]
        poly(shape,grad(27,-69,26,83,'f5bf82','d29560','b26f4d','764635'),1,'472c2b',3.8)
        # First knuckle, folded middle, ring and little fingers.
        for i in [3,2,1,0]:
            xx=[8,0,12,31][i];yy=[-39,-9,21,48][i]
            with pose(xx,yy,1-i*.036,rot=.04+i*.041):
                p=[(92,-17),(66,-29,36,-23,18,-17),(-2,-13,-5,17,14,22),(41,24,83,40,107,24),(114,14,105,-1,98,-4)]
                poly(p,grad(38,-17,34,27,'e6a570','c48154','9e5d3b'),1,'724335',2.8)
                ink([(8,-6),(18,-16,22,-13,29,-13)],'ffcf88',2.3,.78)
                ink([(34,1),(29,7,35,11,39,13)],'8f5537',1.8,.67)
                ink([(71,9),(88,20,96,15,99,13)],'edb17a',1.4,.59)
        # Thumb lies diagonally over the second joint of the folded index.
        thumb=[(171,-50),(154,-77,126,-88,101,-75),(75,-62,54,-44,36,-26),(22,-7,32,8,49,6),(73,3,86,-11,105,-20),(138,-10,157,2,178,-5),(186,-22,182,-36,171,-50)]
        poly(thumb,grad(77,-67,104,0,'fbc78a','df9963','b77249'),1,'824632',3)
        poly([(52,-33),(35,-21,31,-10,39,-3),(48,3,60,-9,67,-17)],'f4c192',.87,'b97850',1.5)
        ink([(98,-44),(102,-39,104,-31,111,-32)],'925335',2,.7)
        ink([(135,29),(147,19,169,17,178,16)],'7d4e39',2.5,.6)
        ink([(159,-59),(181,-52,190,-42,211,-41)],'ffdc9b',3,.5)
        if player:
            bangle(235,4,1.31,-.032,t,bell(t,4.42,.27))
            poly([(306,-63),(486,-81,673,-115,946,-106),(982,190),(477,117),(316,69)],grad(342,-84,332,97,'c2c9aa','739185','426260','30444e'),1,'203d42',4)
            for yy in [-44,-16,42]:
                ink([(314,yy),(424,yy-14,492,yy+16,697,yy+17)],'334d52',4,.44)
                ink([(314,yy+5),(424,yy-10,492,yy+21,697,yy+22)],'d4dfb8',3,.34)
            box(281,-71,57,146,grad(312,-72,312,76,'e2d8a8','819988','466667','1b3440'),1,12,'213640',4)
            for xx in [293,327]:
                segment(xx,-65,xx,68,'ccdebc',2.4,.62)
        else:
            poly([(252,-57),(421,-93,494,-113,790,-118),(840,155),(444,102),(246,62)],grad(240,-59,273,98,'4f7166','254654','152738'),1,'173039',4)
            box(215,-67,59,137,grad(219,-69,237,70,'64907f','859972','525943','273636'),1,8,'112434',4)
            for xx in [224,264]:
                segment(xx,-59,xx,63,'ffcd78',3,.66)
            ink([(279,-26),(367,-41,436,-38,510,-64)],'b3d3ad',2.3,.38)
            ink([(280,41),(363,22,396,48,507,47)],'f0af61',3,.34)
def tapPulse(x,y,t,at,angle,radius):
    u=clamp((t-at+.053)/.77)
    if 0<u<1:
        fade=clamp((1-u)**1.78*1.46)
        halo(x,y,radius*1.15,radius*.92,'ffd982',fade*.38,.55)
        with pose(x,y,rot=angle):
            for i in range(3):
                w=radius*(.12+.81*u+i*.09)
                arc(0,0,w,2.54,3.73,'ffdf9e',3-i*.28,fade*(1-i*.16))
            for a in [-1,1]:
                with pose(0,0,rot=a*.84):
                    segment(-radius*(.3+.31*u),0,-radius*(.47+.31*u),0,'fff3b5',4,fade*.85)
def bedrail(t):
    taps=[12/24,27/24,43/24]
    v=sum([bell(t,k,.114) for k in taps])
    shake=sum(osc(t,k,34) for k in taps)
    with view(630+18*t,359-6*t,1.12+.024*t,-.025+.009*t):
        patinaWall()
        window(196,-61,928,648,t,day=.77,wet=.15)
        curtain(52,-72,304,686,t,1,1,.8)
        curtain(1231,-60,198,682,t,-1,1,.74)
        halo(624,238,621,561,'fff0bd',.26,.67)
        wood(109,541,1279,287,'8e724a','453f35')
        lantern(1028,558,.76,t,0,.39)
        pillow(452,631,1.63,.29)
        # Brass finials and the resonant rail share the same damped movement.
        dy=3.3*shake
        for xx in [263,1087]:
            box(xx-30,297+dy,60,601,grad(xx-30,0,xx+30,0,'0d222d','4c6869','183747','0b1c28'),1,20,'0d1e27',6)
            for yy in [311,327,363]:
                box(xx-34,yy+dy,68,14,grad(xx-30,yy,xx+32,yy,'5c4838','f5c67c','8a633c','433528'),1,4,'2c2827',2.6)
            disc(xx,282+dy,49,grad(xx-31,238,xx+29,320,'eabaa0','b58b54','7c4a31','3d2d2a'),1,'172733',5)
            arc(xx,282+dy,38,3.35,4.36,'fff6b5',5,.84)
            medallion(xx,284+dy,20,'fbe29f',.58)
        for yy in [405+dy,565+dy]:
            box(292,yy,767,42,grad(320,yy,320,yy+42,'9bc2ae','4d7a7e','223d4a','102631'),1,13,'06202c',5)
            segment(306,yy+6,1047,yy+6,'fff3c3',2,.73)
            segment(336,yy+30,1032,yy+30,'90bcaf',1.2,.37)
            for xx in [292,1034]:box(xx,yy-4,26,48,grad(xx,yy-4,xx,yy+48,'927048','d6ac6d','67412a','392820'),1,4,'253033',2.7)
        hd=bell(t,.48,.19)+bell(t,1.14,.19)+bell(t,1.8,.19)
        x=628+8*sin(t*5.2);y=293+115*v-169*e(t,2.01,2.73)
        closedHand(x,y,.99,-1.271+.068*(1-v),t)
        halo(x,397,143,26,'ffeb9c',.43*hd)
        for at in taps:tapPulse(x,402,t,at,-pi/2,149)
        air(t,n=54,a=.7)
def doorReply(t):
    drop=e(t,5.19,7.65)
    at=4.25
    hit=bell(t,at,.132)
    light=e(t,5.26,8.37)
    with view(649,354+618*drop,1.062-.04*drop,.018-.016*drop):
        patinaWall(-211,-289,1960,1920)
        wood(-139,1130,1560,466,'3c4440','192635')
        for j in range(-2,11):
            segment(102+119*j,1130,-331+204*j,1514,'101f27',5)
            segment(104+119*j,1133,-316+204*j,1514,'a88056',1.9,.51)
        for yy in [1172,1249,1365,1491]:
            segment(-173,yy,1457,yy,'101a24',3,.9)
        door(148,-194,944,1326,t,0,0,True)
        hangingWire(1208,-95,383,t)
        halo(411,318,505,367,'9ad7c8',.12)
        halo(539,333,406,317,'f9ac5b',.18+.16*hit,.46)
        approach=e(t,2.53,3.68);retreat=e(t,4.89,6.15)
        x=1220-561*approach-148*hit+748*retreat
        y=542-181*approach-29*hit+377*retreat+4*sin(t*6)
        with pose(x+18,y+28,1.36,rot=.183):
            halo(63,36,388,156,'000e1c',.66,.77)
        if t<6.1:closedHand(x,y,1.38,.18-.088*hit+.09*retreat,t,True)
        tapPulse(518,331,t,at,0,226)
        # One returned tap. The response is light, not another knock.
        if light>0:
            center=608
            spread=474*light
            x0=center-spread;x1=center+spread
            box(x0,1115,x1-x0,20,lin(x0,1116,x1,1116,(0,'e0954c',0),(.14,'ffd085',light),(.57,'ffffdb',light),(1,'f7b552',0)))
            poly([(x0,1132),(x1,1132),(1590,1567),(-296,1567)],lin(530,1134,509,1496,(0,'ffe091',.81*light),(.38,'f4ac4b',.42*light),(1,'e99e4d',0)))
            for j in range(4):
                q=.12+.221*j
                xl=mix(x0,x1,q)
                poly([(xl,1132),(xl+48,1132),(xl+371*q-184,1521),(xl+342*q-267,1521)],lin(613,1132,612,1466,(0,'fff4c9',.42*light),(1,'fff4c9',0)))
            halo(center,1129,835,275,'faba5d',.72*light,.38)
            halo(center,1129,397,49,'fff2ac',.81*light,.65)
            # Catch on the worn threshold.
            for j in range(17):
                xx=198+49*j;yy=1166+66*(.5+.46*sin(j*22))
                segment(xx,yy,xx+17,yy+1,'fff3c4',1.9,(.38+.23*sin(j*3+t))*light)
        with pose(0,607*drop):
            air(t,n=88,a=.7)
def sc11(t):
    screen(lambda:bedrail(t),lambda:doorReply(t),t,2.16,2.68)

def swallow(x,y,s,t):
    wing=sin(10*t)
    with pose(x,y,s,rot=-.18+.23*sin(4*t)):
        poly([(-12,4),(-16,-8,-25,-20*wing,-42,-20*wing-10),(-19,-17*wing-6,-7,-5,0,-1),(12,-19*wing-8,16,-23*wing-10,41,-17*wing-11),(29,-14*wing-4,17,-10*wing,11,0),(23,1),(17,4),(3,6),(-14,17),(-9,7),(-26,8)],'2a424a',.87)
def dawnWindow(t,day,wet):
    box(-120,-92,1560,717,grad(575,-71,551,501,'284967','50778b','91bbbf','c0cbb5'))
    box(-120,-92,1560,717,lin(721,-9,721,450,(0,'78b5c9',day),(.38,'d0d4c5',day),(.67,'ffd091',day),(.87,'ffeabf',day),(1,'f6d5a6',day)))
    # The moving layers of cloud are cut from a warm translucent wash.
    for k in range(5):
        xx=[-60,650,884,103,846][k]+t*(8.5-k*.9)
        yy=[147,65,176,242,285][k]+sin(t*.44+k)*4
        with pose(xx,yy,.91-.07*k):
            p=[(-162,8),(-5,4,1,-12,83,-6),(108,-24,145,-29,176,-18),(199,-34,238,-22,265,-12),(330,-18,363,8,579,1),(285,16,231,8,146,12),(47,20,-14,11,-162,8)]
            poly(p,'fbeedb',.21+.23*day)
    sx=770+11*day;sy=308-126*day
    halo(sx,sy,446,324,'ffd07c',.46+.42*day,.59)
    disc(sx,sy,67,'fff4bc',.21+.73*day)
    halo(sx,sy,204,179,'fffdd6',.29+.59*day,.57)
    # Distant ridges, neighboring dormitories and rooftop water tanks.
    for j in range(2):
        x=-177+80*j
        p=[(x,303),(114,292,105,197,329,302),(438,331,536,226+54*j,627,273),(756,312,960,203+93*j,1056,251),(1205,257,1297,198+58*j,1553,264),(1553,610),(-214,610)]
        poly(p,'588487' if j else '99aa9e',.31+.16*j)
    for band in range(3):
        g=rnd(187+band);xx=-114
        while xx<1410:
            w=g.uniform(38,136)
            yy=g.uniform(263,375)+69*band
            f=['688585','455e6a','29424d'][band]
            a=.51+.19*band
            box(xx,yy,w+1,545-yy,f,a)
            box(xx,yy,w,4,'ebcb8c',.42*day)
            if g.random()>.52:
                box(xx+9,yy-23,w*.45,24,f,a)
                segment(xx+16,yy-68,xx+16,yy-16,f,2,a)
                segment(xx+3,yy-58,xx+39,yy-58,f,2,a)
                for dy in [0,6]:segment(xx+6,yy-51+dy,xx+27,yy-51+dy,f,1.8,a)
            for r in range(4):
                for c in range(4):
                    box(xx+w*(.1+c*.23),yy+9+r*24,w*.104,14,'ffe998' if g.random()<.38 else '273441',.34*(1-day*.65))
            xx+=w
    halo(sx,sy,772,444,'fff2c2',day*.47,.56)
    for j in range(4):
        c=t-3.1-j*.41
        xx=20+206*c;yy=170+23*j-c*22+sin(1.74*c+j)*10
        if 0<xx<1334:swallow(xx,yy,.52-j*.044,c+j)
    # As rain stops, the drops on the glass continue down the frame.
    rain(-116,-98,1545,665,t,wet,seed=198,n=222)
    rain(-118,-101,1544,665,t,.24*(1-day)+.1,seed=97,n=37,phase=.17)
    g=rnd(92)
    for i in range(74):
        x=g.uniform(-90,1343);y=g.uniform(-122,487)
        size=g.uniform(1,4.7)
        y+=t*(1.71+.46*size)
        a=.71-.34*day
        ell(x,y,size,size*1.21,'2c5a64',.53*a)
        disc(x-1,y+1,size*.64,'fff7e4',a)
    # One lingering tear of water runs down the pane at the chipped rim.
    u=e(t,.07,2.81);xx=963+4*sin(u*9);yy=197+344*u
    ink([(963,163),(956,177,xx+7,yy-46,xx,yy)],'fffaf0',3.4,.37*(1-e(t,2.55,5.8)))
    ell(xx,yy,8,12,'31474e',.45);ell(xx,yy+5,7,6,'ffde97',.76)
    disc(xx-3,yy-6,2.4,'fffadb',.9)
    for j in range(4):
        x=211+j*360+8*sin(t*.6)
        poly([(x,-71),(x+74,-71),(x-178,538),(x-304,538)],'f2fff8',.084)
    for xx in [76,525,1044,1276]:
        box(xx-21,-172,42,789,grad(xx-21,110,xx+21,114,'1f3a45','405b58','2d4342','223e48','102636'))
        segment(xx-14,-112,xx-14,554,'ffecc0',3,.53)
        segment(xx+16,-112,xx+16,554,'efddaf',2,.4)
    for yy in [27,507]:
        box(-160,yy,1641,32,grad(5,yy,7,yy+32,'718a79','3a5354','233d46','142c39'))
        segment(-58,yy+1,1390,yy+1,'ffebc0',3,.83)
    halo(sx,sy,515,438,'ffcf7d',day*.19,.62)
def enamel(x,y,s,kind,side,t,light):
    # A tiny chip in the blue enamel catches the last glint of sunlight.
    palette=[('924331','df7250','602f30'),('246454','55a77b','144747'),('9a6522','efb640','583425'),('204675','4a97c9','113052')]
    base,hot,dark=palette[kind]
    with pose(x,y,s):
        # Chalk circles and a few small surviving chalk grains.
        ell(0,1,98,23,None,.57,'c7e1cd' if kind<3 else '87c7e5',3.7)
        ell(2,0,101,22,None,.27,'f5edcf',1.5)
        g=rnd(48+kind)
        for j in range(51):
            a=TAU*g.random();r=g.uniform(.93,1.14)
            disc(98*cos(a)*r,23*sin(a)*r,g.uniform(.5,1.6),'d9ead4' if kind<3 else '75b4d6',g.uniform(.3,.85))
        halo(2,7,124,28,'1c2021',.75,.86)
        ell(-2,3,74,15,'40342d',.64)
        with pose(0,0,side,1):
            handle=[(69,-141),(184,-172,156,-33,64,-29)]
            ink(handle,'263434',28)
            ink(handle,base,23)
            ink([(73,-146),(176,-168,147,-47,65,-33)],hot,7,.87)
            ink([(76,-150),(121,-161,140,-131,135,-106)],'ffefb9',2,.84)
            ink([(81,-41),(123,-50,128,-99,128,-116)],dark,4,.57)
        p=[(-85,-180),(-82,-146,-79,-67,-73,-16),(-68,12,54,11,70,-16),(77,-55,83,-127,85,-180)]
        poly(p,grad(-87,-85,84,-88,'52696b','9aafa2','e1dcb0','f9e2b1','d4cda7','6a7e73','354e56'),1,'1e343b',4)
        with cut(p):
            box(-93,-181,190,200,lin(12,-183,17,3,(0,'fff5c3',.58),(.3,'fff6cc',.32),(.74,'daac70',.17),(1,'153847',.42)))
            halo(-45,-104,34,125,'fffcef',.24,.76)
            for i in range(97):
                xx=g.uniform(-78,79);yy=g.uniform(-170,-11)
                segment(xx,yy,xx+g.random()*3.3,yy-1,'735c42' if i%3 else 'fffce4',g.uniform(.7,1.7),g.uniform(.05,.24))
            # Low strip of bounced color from the sill.
            ink([(-81,-34),(-47,-9,56,-9,79,-37)],base,5,.76)
            ink([(-81,-40),(-47,-16,56,-16,79,-43)],hot,1.7,.98)
            ink([(-82,-25),(-39,-1,57,-1,76,-25)],'ffedab',2,.64)
            ink([(-59,-152),(-59,-128,-57,-88,-57,-69)],'fff9df',5.4,.57)
            ink([(-49,-145),(-46,-140,-46,-117,-46,-115)],'fff9df',2,.62)
            ink([(65,-159),(61,-117,60,-84,58,-63)],'37575d',4,.29)
            # Each cup has a few tiny chips at the foot but no mark or logo.
            for j in range(3):
                x_=(-42 if kind%2 else 34)+8*j
                ell(x_,-25+5*(j%2),2+j*.41,1.65,dark,.52)
        ell(0,-180,88,22,dark,1,'162d37',3.5)
        ell(0,-181,84,20,grad(-65,-192,71,-171,base,hot,base,dark))
        ell(0,-182,78,14,grad(-64,-196,18,-167,'233f4b','72867e','c4b994','ffe2a0'))
        ink([(-86,-183),(-80,-161,70,-153,83,-180)],base,8)
        ink([(-84,-180),(-74,-159,69,-157,83,-178)],hot,2.4)
        ink([(-72,-191),(-44,-201,39,-203,64,-193)],'fff6ce',2.1,.83)
        ink([(-43,-163),(-24,-161,-9,-160,5,-161)],'fff9d1',2.1,.67)
        if kind==3:
            poly([(9,-167),(19,-162),(29,-168),(35,-163),(31,-154),(27,-153),(24,-145),(17,-147),(17,-152),(11,-154)],'372f29',1,'3f3833',1.5)
            poly([(11,-165),(20,-161),(28,-166),(33,-164),(28,-157),(21,-154),(14,-158)],'917966')
            ink([(9,-158),(16,-151),(19,-146),(24,-145),(28,-152),(33,-154)],'fff5c4',2.5,.9)
            ink([(25,-145),(29,-133),(26,-125)],'796951',1.7,.69)
            q=bell(t,1.63,.42)+.58*bell(t,6.31,.63)
            star(29,-156,10*q+.024,.92*q)
            halo(30,-154,52,42,'ffefb4',.29*q)
        halo(12,-127,174,144,'f9d876',light*.13,.51)
def sc12(t):
    # A final neutral shot, before anyone in any of the four endings leaves.
    day=.16+.84*e(t,.8,6.72)
    wet=.93*(1-e(t,.87,4.88))
    back=e(t,.63,6.73)
    with view(970-335*back,408-83*back,2.28-1.23*back,-.024+.023*back):
        dawnWindow(t,day,wet)
        # Deep beveled, well-used wooden windowsill.
        poly([(-155,508),(1431,508),(1459,667),(-155,667)],grad(50,512,56,693,'86785a','c19860','816044','4a3a30'),1,'283c40',5)
        wood(-131,646,1589,267,'75513c','342e30',207)
        rough(-173,524,1627,118,663,459,scale=.88)
        segment(-60,509,1441,509,'ffebb3',3,.73)
        segment(-60,627,1441,627,'684c36',3,.88)
        segment(-60,649,1441,649,'e9ba74',5,.81)
        for xx in [216,715,1141]:
            screw(xx,675,5)
        for x in [49,305,692,1050,1190]:
            poly([(x,513),(x+173,513),(x+90,647),(x-104,647)],'ffe8a9',.07+.28*day)
        # Long shadows shorten as the light rises. The objects themselves stay put.
        specs=[(295,579,.93,0,-1),(522,562,.88,1,-1),(742,581,.92,2,-1),(954,574,1.01,3,1)]
        for x,y,s,i,d in specs:
            h=(x-747)*(.44-.19*day)
            poly([(x-60,y-4),(x+56,y-8),(x+h+64,647),(x+h-84,647)],lin(x,y,x+h,647,(0,'23303a',.44),(.7,'203640',.35),(1,'203640',.11)))
        for x,y,s,i,d in specs:enamel(x,y,s,i,d,t,day)
        # Light rays creep up to the four chalk circles without covering the rims.
        for j in range(3):
            x=668+88*j
            poly([(x,48),(x+37,48),(x-126+70*day,660),(x-316+70*day,660)],lin(x,90,x-249,660,(0,'fff6c4',0),(.58,'ffecaa',.12*day),(1,'fff5b4',.012*day)))
        curtain(-136,-52,230,698,t,1,1,.5)
        curtain(1410,-73,217+40*sin(t*.94),737,t,-1,1,1.42)
        halo(761,205,744,551,'fff1ba',day*.29,.57)
        box(-260,-269,1873,1358,'08223b',.14*(1-day))
        air(t,'fff8cc',n=81,a=.24+.46*day,seed=99)
