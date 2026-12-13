#!/usr/bin/env python3
# Local reproducible offline video assembly; no media input or network access.
# SPDX-License-Identifier: Apache-2.0
import paint
from paint import ROOT, TITLES, DUR, W, H, FPS, cairo, np, os, pathlib, argparse, subprocess, hashlib, json
def filename(k):return '%02d-%s.mp4'%(k,TITLES[k-1])
def loadgrain(seed):
    g=np.random.default_rng(seed)
    a=g.standard_normal((H,W)).astype('float32')*1.5
    for s,sigma in [(2,1.2),(4,.6),(10,.67)]:
        a+=np.repeat(np.repeat(g.standard_normal((H//s,W//s)),s,axis=0),s,axis=1)*sigma
    return np.clip(np.round(a),-23,23).astype('int16')[:,:,None]
GRAIN=loadgrain(79)
def frame(k,t):
    s=cairo.ImageSurface(cairo.FORMAT_RGB24,W,H)
    paint.C=cairo.Context(s);c=paint.C
    c.set_line_join(cairo.LINE_JOIN_ROUND);c.set_line_cap(cairo.LINE_CAP_ROUND)
    getattr(paint,'sc%02d'%k)(t)
    # Optical fall-off; subtle lit lens border rather than letterboxing.
    paint.box(0,0,W,H,paint.rad(635,339,808,(0,'091728',0),(.52,'091728',.025),(.77,'040e1b',.26),(1,'030b14',.67)))
    s.flush()
    data=np.frombuffer(s.get_data(),dtype=np.uint8).reshape((H,W,4))
    pixels=data[:,:,:3].astype('int16')
    pixels+=GRAIN
    return np.clip(pixels,0,255).astype('uint8')
def still(k,t,out):
    from PIL import Image
    a=frame(k,t)
    Image.fromarray(a[:,:,::-1]).save(out)
def render(k):
    out=ROOT/filename(k); temp=ROOT/('rendering-%02d.mp4'%k)
    cmd=['ffmpeg','-hide_banner','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1280x720','-r',str(FPS),'-i','-','-an','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','medium','-crf','22','-profile:v','high','-level:v','3.1','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-threads','2','-g','48','-movflags','+faststart',str(temp)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as worker:
        for j in range(DUR[k-1]*FPS):
            worker.stdin.write(frame(k,j/FPS).tobytes())
        worker.stdin.close()
        if worker.wait():raise RuntimeError('FFmpeg encode error')
    os.replace(temp,out)
    print(out.name,out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest(),flush=True)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('scenes',nargs='*',type=int,help='Scene indices, inclusive range 1 to 12. Default: all.')
    ap.add_argument('--still',type=float,nargs='+',help='Only render these times as PNG, in seconds.')
    ap.add_argument('--out',type=pathlib.Path,default=pathlib.Path('qa'),help='Temporary stills directory.')
    a=ap.parse_args()
    if a.still:a.out.mkdir(parents=True,exist_ok=True)
    for k in a.scenes or range(1,13):
        if not 1<=k<=12:ap.error('Expected scenes 1 to 12.')
        if a.still:
            for t in a.still:still(k,t,a.out/('%02d-%04d.png'%(k,round(100*t))))
        else:render(k)
