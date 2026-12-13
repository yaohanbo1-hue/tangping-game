"""Build first. Real file:// controls and hit tests in isolated Chromium profiles.
Quest drops are seeded for UI coverage; this does not simulate an entire campaign.
Optionally set QUEST_READER_BUILD and CHROMIUM_EXECUTABLE.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import os

root = Path(__file__).resolve().parents[1]
build = Path(os.getenv('QUEST_READER_BUILD', root)).resolve()
out = root / 'artifacts' / 'quest-reader'
out.mkdir(parents=True, exist_ok=True)
scenarios = [('landscape', 568, 320, True), ('small', 320, 568, True),
             ('phone', 390, 844, True), ('desktop', 1440, 900, False),
             ('laptop', 1280, 720, False)]
rows = []

# A hidden dialog can be display:block with perfectly normal bounding boxes.
# Check which element actually receives the tap above the panel and shade.
hit_test = """id => {
    const reader = $('itemDetail'), close = $('itemClose');
    function hits(el) {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return el.contains(hit) ? 'self' : hit?.closest('[id]')?.id || 'miss';
    }
    return {
        id, text: $('itemLore').textContent === QUEST_ITEMS[id].lore,
        reader: hits($('itemLore')), close: hits(close), height: close.getBoundingClientRect().height,
        focused: document.activeElement.id, overflow: reader.scrollWidth - reader.clientWidth,
        panelZ: getComputedStyle($('questPanel')).zIndex, readerZ: getComputedStyle(reader).zIndex
    };
}"""
state = '()=>JSON.stringify([G.gold,G.souls,G.power,G.runeBag,G.bed,G.doors,G.stats,G.quest,META.gold,META.inv,paused])'
active_item = '()=>document.activeElement.dataset.item'
closed = "()=>!$('itemDetail').classList.contains('show')"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,
                                args=['--no-sandbox'])
    for name, w, h, touch in scenarios:
        entry = 'shoudengren.html' if name in ['small', 'laptop'] else 'index.html'
        page = browser.new_page(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(6000)
        page.add_init_script("localStorage.setItem('tangping_tutorial_v1','1');")
        page.goto((build / entry).as_uri())

        def hit(selector):
            target = page.locator(selector)
            target.tap() if touch else target.click()

        hit('[data-experience=story]')
        hit('#phoneMenuStart' if touch else '#btnStart')
        hit('#tutorialSkip')
        page.wait_for_function("G?.experience === 'story' && !paused && !$('overlay').getClientRects().length")
        ids = page.evaluate("""()=> {
            paused = true; SFX.on = false; Music.setEnabled(false);
            if (innerWidth < 1300) Accessibility.set('textSize','large');
            openQuestItem('last_clock');
            const ids = Object.keys(QUEST_ITEMS);
            for (const id of ids) QuestSystem._s.items[id] = 1;
            return ids;
        }""")
        assert page.evaluate(closed), 'unowned item opened'
        if touch:
            hit('#phoneMore')
            hit('[data-panel=questPanel]')
        else:
            page.keyboard.press('l')
        before = page.evaluate(state)
        for index, item in enumerate(ids):
            if touch:
                hit(f'#questItems [data-item="{item}"]')
            else:
                if index:
                    page.keyboard.press('Tab')
                assert page.evaluate(active_item) == item, 'keyboard cannot select ' + item
                page.keyboard.press('Space' if index % 2 else 'Enter')
            page.locator('#itemDetail.show').wait_for()
            page.evaluate("()=>Promise.all($('itemDetail').getAnimations().map(a=>a.finished))")
            result = page.evaluate(hit_test, item)
            rows.append({'viewport': name, **result})
            if item == ids[0]:
                page.screenshot(path=out / f'{name}.png')
            assert result['reader'] == result['close'] == 'self', result
            assert result['text'] and result['focused'] == 'itemClose' and result['overflow'] <= 1, result
            assert not touch or result['height'] >= 44, result
            if touch:
                hit('#itemClose')
            else:
                page.keyboard.press('Shift+Tab')
                page.keyboard.press('Tab')
                assert page.evaluate("document.activeElement.id") == 'itemClose'
                page.keyboard.press(['Escape', 'Enter', 'Space'][index % 3])
            assert page.evaluate(closed) and page.evaluate(active_item) == item, item
        assert before == page.evaluate(state), 'reading changed gameplay or reward state'
        # Repeated progress updates should not detach a focused button.
        assert page.evaluate("""()=> {
            const focused = document.activeElement;
            renderQuestPanel(true);
            return focused === document.activeElement && focused.isConnected;
        }""")
        page.evaluate("()=>{QuestSystem._s.items.mist_tear++; renderQuestPanel()}")
        assert page.evaluate(active_item) == ids[-1]
        hit('#questItems [data-item=mist_tear]')
        if name == 'small':
            page.set_viewport_size({'width': h, 'height': w})
            page.wait_for_function('innerWidth>innerHeight')
            assert page.evaluate(hit_test, 'mist_tear')['close'] == 'self'
        # The later story gets priority; skipping it must restore the reader.
        page.evaluate("()=>{G.wave=5; showStoryDialog(WAVE_STORY.find(s=>s.wave===5))}")
        hit('#storySkip')
        page.wait_for_function("document.activeElement.id === 'itemClose'")
        assert page.evaluate(hit_test, 'mist_tear')['close'] == 'self'
        page.keyboard.press('g')
        assert page.evaluate(closed) and page.locator('#runePanel.open').is_visible(), 'stale reader'
        assert not errors and not page.evaluate('G.loopErrors || 0'), errors
        print(name, entry, len(ids), 'items: OK')
        page.close()
    browser.close()
(out / 'results.json').write_text(json.dumps(rows, indent=2), encoding='utf-8')
