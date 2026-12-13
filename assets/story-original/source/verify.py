#!/usr/bin/env python3
"""Decode all outputs, audit the delivery format and export contact sheets.

No reference images or other movies are read. Sample times are editorial
checkpoints within each independent clip, not interactive timecodes.
"""
# SPDX-License-Identifier: Apache-2.0
from pathlib import Path
from argparse import ArgumentParser
from hashlib import sha256
import json, re, subprocess
import numpy as np
from PIL import Image, ImageDraw
from run import DUR, FPS, TITLES, ROOT, filename

# Source-order keys deliberately do not correspond to a simple wave sort.
WAVES=[1,6,11,13,32,19,48,26,52,55,60,None]
ALT=[
 '雨夜，吊灯熄灭，挂钟停在三点零七。门上接连晃过三道光。',
 '三下轻响过后，桌边还有一声短促的回弹，暗处的方键抬了起来。',
 '楼梯口传来暖黄的光，一只手提着灯，从低处一步一步向上。',
 '水珠落在值夜簿上，潮湿的纸角翻动，前三格有名字，斜光照到空白的第四格和纸上压痕。',
 '镜上的雾散开，被沿旁的枕头仍有凹痕。帘子一动，镜中的床又被挡住。',
 '挂钟仍停在三点零七，弧线逐格标出七分钟。纸上多了第二个时刻：三点十四。',
 '一只手把灯轻放在床旁。光沿被子铺开，照出第四道褶痕。',
 '越过一扇又一扇门，同一块缺了右下角的黄铜牌总在前面。尽头透出一线光。',
 '录音机的卷轴转动，播放计时跳到六分五十九秒卡住。指示灯还亮着。',
 '录音过了七分钟，三个人提灯回来。第四个人仍睡在被子里，腕上的铜扣在灯下闪了一下。',
 '早晨，床栏响了三下。梦里，戴铜扣手环的人从门里只回敲了一下，暖光漫过地面。',
 '雨停了。清晨，四只搪瓷杯排在窗边，其中一只蓝边缺了一小块，帘子还在动。',
]
SAMPLES=[
 [.64,2.13,4.58],[1.25,4.31,6.34],[.61,3.69,6.09],[.96,3.03,6.46],
 [.4,3.44,6.65],[.51,3.48,6.32],[.91,3.31,6.41],[.86,4.47,7.46],
 [.61,3.3,5.84],[1.18,4.63,9.12],[1.14,4.25,8.19],[.67,4.42,8.25]
]

def atoms(buf):
    off=0
    kinds=[]
    while off+8<=len(buf):
        n=int.from_bytes(buf[off:off+4],'big')
        tag=buf[off+4:off+8].decode('ascii')
        if n==1:n=int.from_bytes(buf[off+8:off+16],'big')
        if n==0:n=len(buf)-off
        if n<8:raise ValueError('Malformed MP4 atom')
        kinds.append(tag)
        off+=n
    assert off==len(buf) and kinds.index('moov')<kinds.index('mdat'),kinds
    return kinds

def verify(k):
    src=ROOT/filename(k)
    buf=src.read_bytes()
    order=atoms(buf)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(src)]))
    assert len(probe['streams'])==1,'designed for external game music; expected 1 silent video stream'
    stm=probe['streams'][0]
    assert (stm['codec_name'],stm['pix_fmt'],stm['width'],stm['height'],stm['r_frame_rate'])==('h264','yuv420p',1280,720,'24/1')
    assert stm['profile']=='High' and stm['field_order']=='progressive' and stm['level']==31 and stm['color_space']=='bt709'
    assert abs(float(probe['format']['duration'])-DUR[k-1])<1e-4
    # -xerror: abort even if ffmpeg could otherwise conceal a decode error.
    cmd=['ffmpeg','-nostdin','-loglevel','error','-xerror','-threads','2','-i',str(src),'-vf','scale=384:216:flags=lanczos','-pix_fmt','rgb24','-f','rawvideo','-']
    decoded=subprocess.check_output(cmd)
    frames=np.frombuffer(decoded,dtype=np.uint8).reshape((-1,216,384,3))
    assert len(frames)==int(stm['nb_frames'])==DUR[k-1]*FPS
    small=frames[:,::4,::4].astype(np.float32)
    light=small.mean(axis=(1,2,3))
    assert light.min()>9 and light.max()<244,(light.min(),light.max())
    d=np.abs(np.diff(small,axis=0)).mean(axis=(1,2,3))
    distinct=len({sha256(b.tobytes()).hexdigest() for b in frames})
    assert distinct>.92*len(frames),'too many repeated frames'
    assert float(d.mean())>.08,'movie appears static'
    ss=[int(round(t*FPS)) for t in SAMPLES[k-1]]
    grabs=[Image.fromarray(frames[i]) for i in ss]
    info=dict(sceneId=TITLES[k-1],wave=WAVES[k-1],video='assets/story-original/'+src.name,seconds=DUR[k-1],frames=len(frames),alt=ALT[k-1],bytes=len(buf),sha256=sha256(buf).hexdigest())
    qa=dict(**info,field_order=stm['field_order'],range=stm['color_range'],width=stm['width'],height=stm['height'],stream_count=len(probe['streams']),duration_decoded=len(frames)/FPS,atom_order=order,codec=stm['codec_name'],profile=stm['profile'],level=stm['level'],pixel_format=stm['pix_fmt'],color_space=stm['color_space'],fps=stm['r_frame_rate'],distinct_frames=distinct,mean_rgb_min=round(float(light.min()),2),mean_rgb_max=round(float(light.max()),2),mean_abs_frame_delta=round(float(d.mean()),3),sample_frames=ss)
    return info,qa,grabs

def main():
    ap=ArgumentParser()
    ap.add_argument('scenes',type=int,nargs='*')
    ap.add_argument('--out',default=Path('qa'),type=Path)
    ap.add_argument('--manifest',action='store_true',help='Write manifest.json only for a successful full run.')
    opts=ap.parse_args();opts.out.mkdir(parents=True,exist_ok=True)
    scene_ids=opts.scenes or list(range(1,13))
    if opts.manifest and scene_ids!=list(range(1,13)):ap.error('manifest requires all twelve scenes in order')
    reports=[];records=[]
    for base in range(0,len(scene_ids),6):
        group=scene_ids[base:base+6]
        sheet=Image.new('RGB',(1184,252*len(group)+8),(10,23,34))
        d=ImageDraw.Draw(sheet)
        for j,k in enumerate(group):
            info,qa,grabs=verify(k)
            reports.append(qa);records.append(info)
            print('%02d %s   %.2f MiB   %s/%s distinct   MAD=%s'%(k,info['sceneId'],info['bytes']/1048576,qa['distinct_frames'],info['frames'],qa['mean_abs_frame_delta']),flush=True)
            for i,im in enumerate(grabs):
                x=8+i*392;y=8+j*252
                label='%02d   %s    |    %s    |    %0.2f s'%(k,info['sceneId'],('W%02d'%info['wave']) if info['wave'] else 'END',qa['sample_frames'][i]/FPS)
                d.text((x+1,y+4),label,fill=(246,207,144))
                sheet.paste(im,(x,y+28))
        sheet.save(opts.out/('decoded-%02d-%02d.jpg'%(group[0],group[-1])),quality=93,subsampling=0)
    outcome=dict(total_seconds=sum(m['seconds'] for m in reports),total_frames=sum(m['frames'] for m in reports),total_bytes=sum(m['bytes'] for m in reports),audit=reports)
    reportname='verification.json' if not opts.scenes else 'partial-verification.json'
    (opts.out/reportname).write_text(json.dumps(outcome,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    if opts.manifest:
        assert len({m['sha256'] for m in records})==12
        data=dict(title='守灯人：梦魇防线 · 三点零七分',format='H.264 High@3.1, 1280×720, 24p, yuv420p, BT.709 matrix, MP4 fast start',audio=None,notes='无内嵌声轨；由游戏负责配乐。按原始场景表顺序列出，非波次排序。rain_after 用于四种结局。',scenes=records)
        (ROOT/'manifest.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('PASS: %d films / %d frames / %d s / %d bytes'%(len(reports),outcome['total_frames'],outcome['total_seconds'],outcome['total_bytes']))

if __name__=='__main__':main()
