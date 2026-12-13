"""Actual menu start and ordinary wave/story triggers; accelerated real fixed steps."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os

root = Path(__file__).resolve().parents[1]
entry = (Path(os.getenv('STORY_CLUE_BUILD', str(root))) / 'index.html').as_uri()
cases = [('story', 0, True, False, 1440, 900), ('story', 1, False, True, 390, 844),
         ('story', 1, True, True, 320, 568), ('combat', 0, False, False, 1440, 900)]
results = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None)
    for mode, w3, observe, touch, width, height in cases:
        page = b.new_page(viewport={'width':width, 'height':height}, is_mobile=touch, has_touch=touch)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.set_default_timeout(6500)
        page.add_init_script("""(()=>{
          localStorage.setItem('tangping_tutorial_v1','1'); localStorage.setItem('tangping_story_playback','on');
          const nativeRAF=window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame=fn=>fn.name==='loop' ? 0 : nativeRAF(fn);
          let seed=20261106;
          Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        })()""")
        page.goto(entry)
        def hit(sel):
            loc = page.locator(sel)
            if touch:
                loc.tap()
            else:
                loc.click()
        hit(f'[data-experience="{mode}"]')
        hit('#phoneMenuStart' if touch else '#btnStart')
        hit('#tutorialSkip')
        page.wait_for_function("mode=>G?.experience===mode && $('overlay').style.display!=='flex'",arg=mode)
        page.evaluate("()=>{SFX.on=false; Music.setEnabled(false); Graphics.set('low'); }")
        observed = []
        for wave in range(1,7):
            start = page.evaluate("""()=>{
              if(paused || G.state!=='build') throw Error('not at prep '+G.wave+' '+paused+' '+G.state);
              Cmd.skipPrep(); return G.wave;
            }""")
            assert start == wave, (mode,start,wave)
            if mode=='story' and wave in (1,2,3,5,6):
                page.wait_for_function("wave=>currentStory?.wave===wave && StoryFlow.key(currentStory)==='wave:'+wave",arg=wave)
                observed.append(wave)
                hit('#storyText')
                get_state = """()=>JSON.stringify([G.gold,G.souls,G.power,G.runeBag,G.doors,G.buildings,G.bed,G.stats,META.gold,META.inv])"""
                before=page.evaluate(get_state)
                if wave==5:
                    echo=page.locator('#storyEcho').inner_text()
                    assert '蓝漆' in echo and '窗台' in echo, echo
                    assert '蓝痕' in page.locator('#storyText').inner_text()
                    assert page.locator('#storyInspectOpen').inner_text() == '凑近窗台 ›'
                    assert page.locator('#storyChoices button').count()==2
                    assert not page.evaluate("()=>StoryProps.observations(G).length")
                    if observe:
                        hit('#storyInspectOpen')
                        hit('#storyPropAct')
                        hit('#storyPropRight')
                        hit('#storyPropRight')
                        assert page.evaluate("()=>StoryProps.get(currentStory).done")
                        hit('#storyInspectBack')
                if wave==6:
                    echo=page.locator('#storyEcho').inner_text()
                    assert ('第四只杯子的缺口' in echo)==observe, echo
                hit('#storyChoices [data-idx="%s"]' % (w3 if wave==3 else 0))
                hit('#storyNext')
                after=page.evaluate(get_state)
                assert after==before, (mode,wave,[(i,x,y) for i,(x,y) in enumerate(zip(json.loads(before),json.loads(after))) if x!=y])
            if wave==6:
                break
            finish = page.evaluate("""()=>{
              let t=0, orders=0;
              const plan=[['miner',2,0],['turret',0,0],['turret',0,2],['turret',0,4],
                          ['frost',0,1],['repair',1,1],['generator',2,4],['repair',1,3],
                          ['laser',1,0],['tesla',1,2],['poison',1,4],['frost',0,3]];
              for(; t<180*60 && !G.over && G.state==='wave'; t++){
                if(paused){
                  if(!currentStory || /^wave:/.test(StoryFlow.key(currentStory))) break;
                  if(storyTyping) $('storyText').click();
                  $('storyChoices').querySelector('button')?.click();
                  $('storyNext').click();
                  continue;
                }
                if(t%60===0){
                  const n=plan.find(([,c,r])=>!G.grid[r*COLS+c]);
                  if(n&&tryBuild(...n)) orders++;
                  const towers=G.buildings.filter(b=>b.type==='turret' && b.level<4);
                  for(const tower of towers) if(canAfford(upgradeCost(tower.def,tower.level))) tryUpgrade(tower);
                  if(G.enemies.filter(e=>!e.dead).length>=6) useSkill('meteor');
                  if(G.doors.some(d=>d.hp<d.maxHp*.55)) useSkill('mend');
                }
                statFrame++; step(1/60);
              }
              return [G.state,G.over,G.wave,t,orders,G.stats.kills,paused,currentStory?.speaker,currentStory?.storyId];
            }""")
            assert finish[0]=='build' and not finish[1] and finish[2]==wave and finish[3]>0 and not finish[6], finish
        if mode=='combat':
            assert not page.locator('#storyDialog').is_visible()
            assert page.evaluate("()=>StoryProps.observations(G).length===0 && StoryFlow.answerAt(3)===null")
        else:
            state = page.evaluate("""()=>{
              const data=JSON.parse(JSON.stringify(SaveSystem.capture()));
              newGame(data);
              return StoryProps.observations(G).map(p=>p.wave);
            }""")
            assert state==([5] if observe else []), state
        assert not errors, errors
        results.append({'mode':mode,'w3_answer':w3,'observed_cup':observe,'viewport':[width,height],
                        'main_story_waves':observed,'real_step_policy':True,'physical_device':False})
        page.close()
    b.close()
print(json.dumps(results, ensure_ascii=False))
