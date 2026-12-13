// Gameplay identity belongs to a run; playback belongs to this device.
// Presentation never owns combat events, wave progression or quest rewards.
const StoryKnowledge = {
  canReveal(wave) {
    if(!wave)return true;
    if((META.storySeen || []).includes(wave))return true;
    if(wave>=55 && (META.endingIds || []).some(id=>STORY_ENDINGS.some(ending=>ending.id===id)))return true;
    const event=G && G.storyState && G.storyState.events && G.storyState.events['wave:'+wave];
    return !!(G && G.experience!=='combat' && event && event.method==='legacy' && G.wave>=wave);
  },
  record(data) {
    if(!data || !G || !StoryFlow.allowed() || StoryFlow.key(data)!=='wave:'+data.wave || !WAVE_STORY.some(s=>s.wave===data.wave))return;
    if(!Array.isArray(META.storySeen))META.storySeen=[];
    if(!META.storySeen.includes(data.wave)){META.storySeen.push(data.wave);saveMeta();}
  },
};
const StoryFlow = {
  playback: true,
  init() { this.playback = Store.get('tangping_story_playback', 'on') !== 'off'; },
  allowed() { return !!G && G.experience !== 'combat' && this.playback; },
  blank() { return { events: {}, props: {} }; },
  state() {
    if (!G.storyState || !G.storyState.events) G.storyState = this.blank();
    if (!G.storyState.props) G.storyState.props = {};
    return G.storyState;
  },
  key(data) {
    if (data.storyId) return data.storyId;
    if (typeof QUEST_CHAPTERS !== 'undefined') {
      const chapter = QUEST_CHAPTERS.find(q => q.hook === data || q.done === data);
      if (chapter) return 'quest:' + chapter.id + (chapter.hook === data ? ':hook' : ':done');
    }
    const main = WAVE_STORY.find(s => s === data || (s.wave === data.wave && s.text === data.text && s.speaker === data.speaker));
    if (main) return 'wave:' + main.wave;
    let hash = 2166136261;
    const text = [data.wave || G.wave, data.speaker || '', data.text || ''].join('|');
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return 'dialog:' + (hash >>> 0);
  },
  // Suggested lines for scripted playtests only. Skipping never submits an answer.
  defaults: { 1: 1, 2: 1, 3: 1, 5: 1, 6: 1, 8: 1, 10: 0, 11: 0,
    14: 1, 15: 0, 16: 0, 19: 1, 20: 1, 21: 1, 23: 0, 25: 0,
    27: 1, 28: 0, 30: 0, 32: 0, 35: 0, 38: 0, 40: 0, 42: 0,
    48: 0, 50: 0, 52: 1, 55: 0, 60: 0 },
  begin(data, reserved) {
    if (!G || !data) return false;
    if (!this.allowed()) { this.skip(data); return false; }
    const key = this.key(data), events = this.state().events;
    // Replace the exact, unconsumed receipt in place. Deleting and re-adding
    // it reverses the order of Q6's answer and coda on a second save.
    if (events[key] && (events[key] !== reserved || reserved.status !== 'pending')) return false;
    // A main scene without a choice is still unread until Continue.
    // Old 'shown' records remain compatible; only new pending records replay.
    events[key] = { wave: G.wave, status: data.choices?.length || key.startsWith('wave:') || key.startsWith('quest:') ? 'pending' : 'shown' };
    return true;
  },
  acknowledge(data) {
    if (!G || !data || data.choices?.length || !this.allowed()) return;
    const event = this.state().events[this.key(data)];
    if (event?.status === 'pending') {
      event.status = 'shown';
      event.method = 'manual';
      StoryKnowledge.record(data);
    }
  },
  settle(data, choice, method) {
    if (!G || !data || !choice) return false;
    const key = this.key(data), events = this.state().events, old = events[key];
    if (old && old.status !== 'pending') return false;
    const manual = method === 'manual' && this.allowed();
    const answer = (data.choices || []).indexOf(choice);
    if (manual && answer < 0) return false;
    // Reserve before notifying the diary. A reply stores only its index; words
    // are never parsed as instructions, even when loading an older save.
    const event = events[key] = { wave: G.wave, status: 'settled', method: manual ? 'manual' : 'default' };
    if (manual) {
      event.answer = answer;
      StoryKnowledge.record(data);
      if (data.mercyId && typeof MercyPath !== 'undefined') MercyPath.answer(data.mercyId, answer === 0);
    } else if (data.mercyId) this.cancelMercy();
    return true;
  },
  answerAt(wave) {
    const event = this.state().events['wave:' + wave];
    if (event?.status !== 'settled' || event.method !== 'manual' || !Number.isInteger(event.answer)) return null;
    return WAVE_STORY.find(s => s.wave === wave)?.choices?.[event.answer] || null;
  },
  echo(data) {
    if (!this.allowed() || this.key(data) !== 'wave:' + data.wave) return '';
    const index = WAVE_STORY.findIndex(s => s.wave === data.wave);
    if (index < 1) return '';
    const prev = WAVE_STORY[index - 1].wave;
    const answer = this.answerAt(prev);
    const note = answer && this.state().props[prev]?.done && StoryProps.defs[prev]?.after;
    return [note, answer?.followup].filter(Boolean).join(' ');
  },
  skip(data) {
    if (!G || !data) return;
    const key = this.key(data), choices = data.choices || [];
    if (!choices.length) {
      const event = this.state().events[key];
      if (!event || event.status === 'pending') this.state().events[key] = { wave: G.wave, status: 'skipped' };
      return;
    }
    this.settle(data, choices[0], 'default');
  },
  cancelMercy() {
    if (typeof MercyPath === 'undefined') return;
    MercyPath._activeDialogue = null;
    MercyPath._dialogueStep = 0;
  },
  onWave(wave) {
    if (this.allowed()) return;
    const data = WAVE_STORY.find(s => s.wave === wave);
    if (data) this.skip(data); // resolve before the first spawn, not in a presentation timer
  },
  waitForFinalAnswer() {
    // Boss death callbacks run in real time even while the reading pause is
    // held. An instant kill must not bypass the last unanswered scene or its
    // visible response. A skipped or absent dialog must never deadlock play.
    if (!this.allowed() || G.wave !== 60 || typeof showStoryDialog !== 'function') return false;
    if (!this.state().events['wave:60']) {
      const scene = WAVE_STORY.find(s => s.wave === 60);
      if (scene) showStoryDialog(scene);
    }
    // Do not wait for an unrelated late quest or a stale boss intro.
    // The final choice can also be queued behind a nonblocking line.
    return typeof currentStory !== 'undefined' && !!currentStory &&
      (this.key(currentStory) === 'wave:60' || this.state().events['wave:60']?.status === 'pending');
  },
  endingEligible() {
    if (!G || G.experience === 'combat') return false;
    const e = this.state().events;
    return [55, 60].every(w => e['wave:' + w] && ['manual', 'legacy'].includes(e['wave:' + w].method));
  },
  restore(raw, wave) {
    const state = this.blank();
    if (raw && raw.events && typeof raw.events === 'object') {
      Object.keys(raw.events).slice(0, 1000).forEach(key => {
        const item = raw.events[key];
        if (!/^(wave:\d+|dialog:\d+|quest:q[1-6]:(?:hook|done)|quest:q6:outro|mercy:[a-z0-9_]+)$/.test(key) || !item) return;
        if (!['pending', 'shown', 'skipped', 'settled', 'legacy'].includes(item.status)) return;
        state.events[key] = { wave: Math.max(0, Math.min(9999, +item.wave || 0)), status: item.status,
          method: ['default', 'manual', 'legacy'].includes(item.method) ? item.method : undefined };
        if (item.method === 'manual' && item.status === 'settled' &&
            Number.isInteger(item.answer) && item.answer >= 0 && item.answer < 8) state.events[key].answer = item.answer;
      });
      for (const [w, def] of Object.entries(StoryProps.defs)) {
        const row = raw.props?.[w];
        if (!row || !Number.isInteger(row.position) || row.position < def.min || row.position > def.max) continue;
        state.props[w] = { position: row.position, done: row.position === def.target && row.done === true };
      }
    } else {
      WAVE_STORY.filter(s => s.wave <= wave).forEach(s => {
        state.events['wave:' + s.wave] = { wave: s.wave, status: 'legacy', method: 'legacy' };
      });
    }
    G.storyState = state;
  },
  // Reserve a reading receipt *before* the act card. A wave-end autosave can
  // otherwise contain the completed objective but lose its last conversation.
  deferQuest(scene, delay) {
    if (!this.allowed()) { this.skip(scene); return; }
    const key = this.key(scene), events = this.state().events;
    if (events[key]) return;
    events[key] = { wave: G.wave, status: 'pending' };
    this._deliverLater(key, scene, delay);
  },
  _deliverLater(key, scene, delay) {
    const events = this.state().events, event = events[key], run = G;
    setTimeout(() => {
      if (G !== run || G.over || events[key] !== event || event.status !== 'pending') return;
      const [kind, id, phase] = key.split(':');
      if (kind === 'quest' && phase === 'hook' && QuestSystem.isDone(id)) { this.skip(scene); return; }
      showStoryDialog(scene, event);
    }, delay);
  },
  recoverPending() {
    // UI callbacks do not survive reload. A battle save restarts its own wave;
    // release that pending main scene for the normal 800 ms cue, without
    // fabricating the player's W55/W60 answer. Re-present other saved choices
    // from authored data only (not arbitrary strings supplied by a save).
    const events = this.state().events;
    for (const [key, event] of Object.entries(events)) {
      if (event.status !== 'pending') continue;
      const [, id, phase] = key.split(':');
      const main = key.startsWith('wave:') && WAVE_STORY.find(s => 'wave:' + s.wave === key);
      const quest = key.startsWith('quest:') && QUEST_CHAPTERS.find(q => q.id === id);
      const scene = main || (quest && quest[phase]);
      if (!scene) {
        // Enemy instances are rebuilt from the wave, not restored by identity.
        delete events[key];
      } else if (main && G.resumeWave && main.wave === G.wave) {
        delete events[key];
      } else {
        this._deliverLater(key, scene, 850);
      }
    }
  },
  setPlayback(on) {
    this.playback = !!on;
    Store.set('tangping_story_playback', on ? 'on' : 'off');
    if (!this.playback && typeof resetStoryPresentation === 'function') resetStoryPresentation(true);
    // Disabling playback also dismisses cues still waiting behind an act card.
    // Turning it back on later must not resurrect that card's prompt.
    if (!this.playback && G) {
      for (const [key, event] of Object.entries(this.state().events)) {
        if (!key.startsWith('quest:') || event.status !== 'pending') continue;
        const [, id, phase] = key.split(':');
        this.skip(QUEST_CHAPTERS.find(q => q.id === id)?.[phase]);
      }
    }
    if (typeof syncStoryPlaybackUI === 'function') syncStoryPlaybackUI();
  },
};
// Pocket-size reconstructions. State contains no inventory keys, timestamps or
// prose: restored observations always use the same authored view and bounds.
const StoryProps = {
  defs: {
    5: { min: 0, max: 4, target: 3, name: '缺口的蓝边杯',
      after: '窗台上，第四只杯子的缺口对着那道蓝痕。' },
    19: { min: 7, max: 22, target: 14, name: '挂钟与手表',
      after: '周默把夹在笔记里的描图纸压平，七格铅笔印透了出来。' },
    52: { min: 415, max: 423, target: 419, name: '录音机的计时窗',
      after: '那条越过七分钟的细线，还留在录音机的计时窗上。' },
  },
  observations(game) {
    if (game?.experience !== 'story' || !this.defs) return [];
    const props = game.storyState?.props;
    if (!props) return [];
    return Object.entries(this.defs).flatMap(([key, def]) => {
      const wave = Number(key), mark = props[key];
      return wave <= game.wave && mark?.done === true && mark.position === def.target
        ? [{wave, name:def.name, note:def.after}] : [];
    });
  },
  get(data) {
    const def = data && this.defs[data.wave];
    if (!def || !StoryFlow.allowed() || G.over || StoryFlow.key(data) !== 'wave:' + data.wave) return null;
    const state = StoryFlow.state();
    if (state.events['wave:' + data.wave]?.status !== 'pending') return null;
    return state.props[data.wave] || { position: def.min, done: false };
  },
  move(data, position, examine = false) {
    const prev = this.get(data);
    if (!prev || prev.done) return prev;
    const def = this.defs[data.wave];
    if (!Number.isInteger(position) || position < def.min || position > def.max) return prev;
    const done = position === def.target && (data.wave !== 52 || (examine && prev.position === position));
    return StoryFlow.state().props[data.wave] = { position, done };
  },
};
StoryFlow.init();
