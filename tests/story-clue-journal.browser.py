from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os

root=Path(__file__).resolve().parents[1]
out=root/'artifacts'/'story-clue-journal'
out.mkdir(exist_ok=True)
rows=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox'])
    for name,w,h,touch in [('desktop',1440,900,False),('phone',390,844,True),('small',320,568,True),('landscape',568,320,True)]:
        page=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch)
        errs=[]
        page.on('pageerror',lambda e:errs.append(str(e)))
        page.set_default_timeout(5000)
        page.add_init_script("localStorage.setItem('tangping_tutorial_v1','1'); localStorage.setItem('tangping_story_playback','on');")
        page.goto((Path(os.getenv('STORY_CLUE_BUILD', str(root))) / 'index.html').as_uri())
        def hit(s):
            l=page.locator(s)
            if touch: l.tap()
            else: l.click()
        hit('[data-experience=story]')
        hit('#phoneMenuStart' if touch else '#btnStart')
        hit('#tutorialSkip')
        page.wait_for_function("G?.experience==='story' && $('overlay').style.display!=='flex'")
        page.evaluate("()=>{paused=true;SFX.on=false;Music.setEnabled(false); if(innerWidth<570) Accessibility.set('textSize','large');}")
        stat="()=>JSON.stringify([G.gold,G.souls,G.power,G.runeBag,G.doors,G.buildings,G.bed,G.stats,META.gold,META.inv])"
        before=page.evaluate(stat)
        # Test fixture positions the wave; actual user controls open and solve the close-up.
        page.evaluate("()=>{G.wave=5;showStoryDialog(WAVE_STORY.find(s=>s.wave===5))}")
        hit('#storyText')
        hit('#storyInspectOpen')
        hint=page.locator('.story-prop-hint')
        assert not hint.evaluate('e=>e.open')
        if touch: hit('.story-prop-hint summary')
        else:
            hint.locator('summary').focus()
            page.keyboard.press('Enter')
            assert page.evaluate("()=>document.activeElement.tagName")== 'SUMMARY'
            page.keyboard.press('Tab')
            assert page.evaluate("()=>document.activeElement.id")=='storyInspectBack'
        assert hint.evaluate('e=>e.open')
        assert hint.locator('p').is_visible()
        hit('.story-prop-hint summary')
        assert not hint.evaluate('e=>e.open')
        hit('#storyPropAct')
        hit('#storyPropRight')
        hit('#storyPropRight')
        assert page.evaluate("()=>StoryProps.get(currentStory).done")
        assert page.evaluate(stat)==before
        page.screenshot(path=str(out/f'{name}-object.png'))
        hit('#storyInspectBack')
        hit('#storyChoices [data-idx="0"]')
        hit('#storyNext')
        assert page.evaluate(stat)==before
        assert page.evaluate("()=>WatchUI.open('finds')")
        cards=page.locator('#watchStoryClues li')
        assert cards.count()==1 and '蓝边杯' in cards.first.inner_text()
        assert not page.locator('#watchStoryClues').inner_text().count('录音')
        cards.first.scroll_into_view_if_needed()
        page.screenshot(path=str(out/f'{name}-journal.png'))
        page.evaluate("()=>WatchUI.close()")
        state=page.evaluate("""()=>{
          const captured=JSON.parse(JSON.stringify(SaveSystem.capture()));
          newGame(captured); paused=true;
          return [StoryProps.observations(G).map(c=>c.wave),
            StoryProps.observations({...G,experience:'combat'}),
            StoryProps.observations({...G,wave:1}),
            StoryProps.observations({...G,storyState:StoryFlow.blank()})];
        }""")
        assert state==[[5],[],[],[]],state
        if not touch:
            # Simulate dense pointer sampling at the same mark. The clock illustration
            # only needs one DOM rebuild, rather than one for each same-value event.
            writes=page.evaluate("""()=>{
              const prior=G.storyState;G.storyState=StoryFlow.blank();G.wave=19;paused=true;
              showStoryDialog(WAVE_STORY.find(s=>s.wave===19));
              $('storyText').click();$('storyInspectOpen').click();
              const el=$('storyPropDrawing'),r=el.getBoundingClientRect(),a=9*Math.PI/30;
              el.hasPointerCapture=()=>true;
              const observer=new MutationObserver(()=>{});
              observer.observe(el,{childList:true});
              for(let i=0;i<100;i++) el.onpointermove({pointerId:1,clientX:r.x+r.width*(.5+.4*Math.sin(a)),clientY:r.y+r.height*(.5-.4*Math.cos(a))});
              const count=observer.takeRecords().length;observer.disconnect();
              const pos=StoryProps.get(currentStory).position;hideStoryDialog();G.storyState=prior;return [count,pos];
            }""")
            assert writes==[1,9],writes
        # Complete the other two props with real controls, and prove the notebook
        # does not expose partial or later observations.
        for wave in (19,52):
            page.evaluate("(wave)=>{hideStoryDialog();G.wave=wave;paused=true;showStoryDialog(WAVE_STORY.find(s=>s.wave===wave));}",wave)
            hit('#storyText')
            hit('#storyInspectOpen')
            assert not page.evaluate("()=>StoryProps.get(currentStory).done")
            assert page.evaluate("()=>StoryProps.observations(G).every(clue=>clue.wave<G.wave)")
            if wave==19:
                for _ in range(7):hit('#storyPropRight')
            else:
                hit('#storyPropAct')
                assert not page.evaluate("()=>StoryProps.get(currentStory).done")
                for _ in range(4):hit('#storyPropRight')
                assert not page.evaluate("()=>StoryProps.get(currentStory).done")
                hit('#storyPropAct')
            assert page.evaluate("()=>StoryProps.get(currentStory).done")
            assert page.locator('.story-prop-hint').is_hidden()
            hit('#storyInspectBack')
            hit('#storyChoices [data-idx="0"]')
            hit('#storyNext')
        assert page.evaluate("()=>WatchUI.open('finds')")
        assert cards.count()==3
        assert page.evaluate("()=>StoryProps.observations(G).map(c=>c.wave)")==[5,19,52]
        assert errs==[],errs
        rows.append({'profile':name,'viewport':[w,h],'touch_emulation':touch,'observations_after_save_reload':state[0]})
        page.close()
    b.close()
(out/'browser-evidence.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
print(json.dumps(rows,ensure_ascii=False))
