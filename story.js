// ============================================================
//  守灯人：梦魇防线  —  剧情数据 · 第四只杯子
// ============================================================

// ─── 0. 故事总纲与角色弧线 ─────────────────────────────────
// 《第四只杯子》：停钟、录音计时和清晨重放，是三条不同的时间线。
// 03:07 停电，周默开启电池录音，三名室友随值班老师下楼领灯，主角在床上。
// 03:14 三下敲门报平安，钥匙开门。话说完后，方键先碰外壳再切断录音。
// 清晨，室友在床边放昨晚的录音。半醒的主角把“别等我”听成了被丢下。
// 梦把同一扇门折成三条防线，在录音到达 06:59 时倒带。只有梦倒带，现实时间照走。
// 选择的 effect 是即时叙事回应；followup 在下一处主线回响，不用于结算或发奖。
const STORY_ARCS = [
  { id: 'night-watch', title: '床边的第四声', waves: [1, 10], question: '三个室友，怎么同时在门里和门外？' },
  { id: 'the-record', title: '倒放的值夜表', waves: [11, 20], question: '墙钟没走，谁又记下了第二个时间？' },
  { id: 'the-empty-place', title: '空位属于谁', waves: [21, 35], question: '值夜表上只有三个签名，窗台却有四只杯子。' },
  { id: 'the-lamp', title: '灯一直亮着', waves: [36, 50], question: '带子转了这么久，哪个声音始终没走远？' },
  { id: 'the-reply', title: '听完那条语音', waves: [51, 60], question: '那句反复响起的话，你还想照原样说吗？' },
];

// Subtle scene lighting for the five acts; future chapter titles are never
// rendered by the progress rail. Dialogue identity stays separate from G.wave.
const STORY_ACT_LOOKS=[
  {accent:'#9db9bf',ground:'#213944'},
  {accent:'#acbea8',ground:'#243b3c'},
  {accent:'#beb0cb',ground:'#2c3344'},
  {accent:'#d5bc84',ground:'#383b32'},
  {accent:'#b8cbb3',ground:'#2e3d38'},
];
const StoryPresentation={
  forDialog(data){
    if(!data)return null;
    const main=WAVE_STORY.find(s=>s===data||(s.wave===data.wave&&s.text===data.text&&s.speaker===data.speaker));
    if(!main)return null;
    const index=STORY_ARCS.findIndex(arc=>main.wave>=arc.waves[0]&&main.wave<=arc.waves[1]);
    if(index<0)return null;
    const arc=STORY_ARCS[index];
    return {id:arc.id,index,title:data.actTitle||'第'+['一','二','三','四','五'][index]+'幕 · '+arc.title,...STORY_ACT_LOOKS[index]};
  },
};

// 第 55 波的理解路线 × 第 60 波的最后回应，共同决定主线结尾。
// 结尾文案与 ui.js 的通关结算共用，档案页只展示已抵达的版本。
const STORY_ENDINGS = [
  { id: 'trust_heard', route: 'trust', reply: 'heard', title: '没鞋带的那双鞋',
    text: '你醒来，三个人刚走到门口。你冲他们喊：“我听见了！等我！”三个人齐刷刷蹲下去系鞋带。你指指她脚上那双一脚蹬。她低头看了看：“坏了，今天忘了穿有鞋带的。”' },
  { id: 'listen_heard', route: 'listen', reply: 'heard', title: '第四段录音',
    text: '醒来，你在雨声后面录下一句：“我听见了。等我一起走。”到了楼梯口，周默问你怎么还不按停。你分给他一只耳机。四双鞋在台阶上跑出一串参差不齐的拍子。这才是你想带走的声音。' },
  { id: 'trust_gratitude', route: 'trust', reply: 'gratitude', title: '换我等你们',
    text: '睁眼时，三个人还围在床头。你说：“谢谢你们留灯。”趁他们忙着卷铺盖，你先把四只杯子提到门边。赵磊探出头：“你怎么还没走？”你晃了晃手里的蓝边杯：“今天换我等你们。”' },
  { id: 'listen_gratitude', route: 'listen', reply: 'gratitude', title: '蓝边杯的回信',
    text: '醒来，你把昨夜那盘带子翻了个面，按下录音：“谢谢你们留灯。今天换我等你们。”蓝边杯在窗台上轻轻敲了一下。三只杯子挨个碰过来。周默在盒上最后一格写下：回信，四个人合录。' },
];

// 视频素材按主线节点挂接到仓库相对路径；缺失或不支持时仍可读文字剧情。
const STORY_VIDEO_SLOTS = {
  wake_0307:           { title: '03:07 · 停电', video: 'assets/story-original/01-wake_0307.mp4', poster: null, fallback: 'dialogue' },
  bedside_fourth:      { title: '床边的第四声', video: 'assets/story-original/02-bedside_fourth.mp4', poster: null, fallback: 'dialogue' },
  first_return:        { title: '走廊尽头的灯', video: 'assets/story-original/03-first_return.mp4', poster: null, fallback: 'dialogue' },
  ledger_reversed:     { title: '倒放的值夜记录', video: 'assets/story-original/04-ledger_reversed.mp4', poster: null, fallback: 'dialogue' },
  mirror_bed:          { title: '镜中空床', video: 'assets/story-original/05-mirror_bed.mp4', poster: null, fallback: 'dialogue' },
  missing_seven:       { title: '缺失的七分钟', video: 'assets/story-original/06-missing_seven.mp4', poster: null, fallback: 'dialogue' },
  lamp_returns:        { title: '应急灯回来了', video: 'assets/story-original/07-lamp_returns.mp4', poster: null, fallback: 'dialogue' },
  looping_hallway:     { title: '循环的走廊', video: 'assets/story-original/08-looping_hallway.mp4', poster: null, fallback: 'dialogue' },
  unfinished_message: { title: '未听完的留言', video: 'assets/story-original/09-unfinished_message.mp4', poster: null, fallback: 'dialogue' },
  truth_wave55:        { title: '第55波 · 真相显现', video: 'assets/story-original/10-truth_wave55.mp4', poster: null, fallback: 'dialogue' },
  morning_door:        { title: '门的两边', video: 'assets/story-original/11-morning_door.mp4', poster: null, fallback: 'dialogue' },
  rain_after:          { title: '雨停之后', video: 'assets/story-original/12-rain_after.mp4', poster: null, fallback: 'dialogue' },
};

// ─── 1. 角色档案 ───────────────────────────────────────────
// 唯一真相来源：对话框配色/头像（ui.js STORY_SPEAKERS）、角色档案面板都从这里取。
// 新增说话人时只要在这里加一条即可，不要另外在 ui.js 里再写一份。
const STORY_CHARACTERS = {
  player:   { name: '你',     icon: '🛏️', color: '#e2e8f0', glow: 'rgba(226,231,240,.08)', desc: '天一亮就要搬宿舍。你把书装好了，唯独那只蓝边杯，还舍不得包进报纸里。' },
  xiaxia:   { name: '林小夏', icon: '🌻', color: '#fbbf24', glow: 'rgba(251,191,36,.10)',  desc: '擅长假装自己也没有准备好。别人蹲下来系鞋带，她总会跟着蹲下。' },
  zhoumo:   { name: '周默',   icon: '📚', color: '#60a5fa', glow: 'rgba(96,165,250,.10)',  desc: '负责写值夜表。铅笔总削得很尖，写错了会在旁边画一只小猫。' },
  zhaolei:  { name: '赵磊',   icon: '😂', color: '#34d399', glow: 'rgba(52,211,153,.10)',  desc: '一个笑话能铺垫整整一晚。最在乎的是讲的时候，听的人都在不在。' },
  shadow:   { name: '???',    icon: '👁️', color: '#c77dff', glow: 'rgba(199,125,255,.15)', desc: '总能抢在你前面说完后半句。它连你换气的地方都学得很像。' },
  narrator: { name: '旁白',   icon: '📖', color: '#94a3b8', glow: 'rgba(148,163,184,.12)', desc: '记下灯下的细节。' },
  nightmare:{ name: '梦魇',   icon: '💀', color: '#ef4444', glow: 'rgba(239,68,68,.12)',   desc: '把一扇门变成三扇，把一句话分开来，让你只听见最怕的那半句。' },
};

// ─── 2. 波次剧情（五幕主线；sceneId 可选配入视频）────────
const WAVE_STORY = [
  // 第一幕：先让同一个声音同时来自两处。三条走廊是梦里的防线。
  {
    wave: 1, speaker: '旁白', sceneId: 'wake_0307', actTitle: '第一幕 · 床边的第四声',
    text: '停电。墙钟卡在 03:07。\n门外，是三个室友的说话声。可林小夏、周默、赵磊，明明就站在你床边。\n咚、咚、咚。门裂成三扇，黑影沿着三条走廊涌来。枕边又响了一声。\n嗒。',
    choices: [
      { text: '把灯转向门缝。', effect: '三块门牌同时晃了一下。', followup: '你看得很清楚，三块门牌缺了同一个角。' },
      { text: '先照照枕头底下。', effect: '枕边有台旧录音机，方键陷了下去。', followup: '贴着枕头的那一面，还留着个方方的小坑。' },
    ],
  },
  {
    wave: 2, speaker: '林小夏',
    text: '先别开门。昨晚收拾行李的时候，咱屋明明只有一扇门。\n天一亮就要分去不同的宿舍了。说好最后一顿早饭一起吃，怎么忽然写了张纸条，叫我们别等你？',
    choices: [
      { text: '上次就害你们等了好久。', effect: '小夏低头瞧了瞧自己的鞋。', followup: '小夏在鞋尖上点了两下。她似乎想起了同一天。' },
      { text: '我就随手一写。', effect: '她挨着你坐下，把行李推远了些。', followup: '小夏把两个书包的提手扣在了一起。' },
    ],
  },
  {
    wave: 3, speaker: '周默',
    text: '搬走前，咱们约好一人挑个声音，录下来留念。我选翻书，赵磊选笑话，小夏在等一场大雨。录音带的盒子上还空着一格。\n你想把什么声音带走？',
    choices: [
      { text: '四只杯子碰在一起的声音。', effect: '周默画了四个小杯把。', followup: '周默把纸往窗台上一挪。雨光正照着最后一个歪杯把，旁边露出一小弯蓝漆。' },
      { text: '先空着。我想录天亮时的声音。', effect: '周默把短铅笔夹进空格旁的纸套。', followup: '铅笔从纸套滑到窗台，碰响了杯沿。雨光下，一小弯蓝漆晃了一下。' },
    ],
  },
  {
    wave: 5, speaker: '旁白', inspectLabel: '凑近窗台',
    text: '窗台上，前三个粉笔圈里各有一只搪瓷杯。第四圈空着，边上蹭着一小弯蓝痕。\n你的蓝边杯倒扣在圈外，杯口磕掉了一小块瓷。杯底下压着你写的纸条：\n“明早，别等我。”',
    choices: [
      { text: '翻过纸条。', effect: '背面有你们常用的暗号，三个挨得很近的小点。', followup: '赵磊对着那三个点，用指节比画了几下。' },
      { text: '把“别”字折进去。', effect: '小夏读了一遍：“明早，等我。”', followup: '赵磊用杯底替你把折痕压实了。' },
    ],
  },
  {
    wave: 6, speaker: '赵磊', sceneId: 'bedside_fourth',
    text: '咚、咚、咚。这三下是咱们回屋的暗号，怕一下推门吓着人。\n怪就怪在第四声。你听，前三下门把跟着抖，最后那声“嗒”，门把一动也没动。',
    choices: [
      { text: '请赵磊在门上敲一遍。', effect: '他的指节敲在木头上，声音发闷。', followup: '周默给三声闷响各画了一道短线。' },
      { text: '把耳朵贴到床栏上。', effect: '“嗒。”床栏震得耳朵有点痒。', followup: '周默把第四声单独圈在纸的右边。' },
    ],
  },
  {
    wave: 8, speaker: '周默',
    text: '值夜表上写着，03:07 停电。我、赵磊、小夏跟值班老师下楼取应急灯。三个人，都签了字。\n再往下，纸粘在桌上了。给我搭把手，别让它裂开。',
    choices: [
      { text: '用书页把水吸干。', effect: '书页上印出一行反字。', followup: '那行印在书上的反字，隔着纸背才看得清。' },
      { text: '沿着纸边慢慢揭。', effect: '有一角叠进了装订线。', followup: '装订线被扯松一点，露出半个墨点。' },
    ],
  },
  {
    wave: 10, speaker: '???', actTitle: '第一幕 · 床边的第四声',
    text: '门里三个，门外也三个。守灯人，你护了一路，到底护的是哪三个？\n要是认错了，另一边的人就得在雨里站到天亮。',
    choices: [
      { text: '声音能过两次门吗？', effect: '你拿杯口罩住门缝。人声细了，雨声没变。', followup: '小夏掀开杯子，隔壁那扇门也跟着响了。' },
      { text: '谁也别走。一起停一下。', effect: '两边的人同时吸了口气。', followup: '小夏在等。门外的人也和她一起等。' },
    ],
  },

  // 第二幕：先辨背面和正面，再辨两只钟；不把失去一段记录等同于失踪。
  {
    wave: 11, speaker: '林小夏', sceneId: 'first_return',
    text: '看楼梯口！那团黄光正往上走。\n爬到转角只要一小会儿。怎么光走了半天，还在同一段楼梯上？',
    choices: [
      { text: '盯住最下面那一级。', effect: '同一滴水从第一级滚下去两次。', followup: '水滴在纸上晕开，缩回去，又晕开。' },
      { text: '把灯影描在纸上。', effect: '光绕了一圈，落回你刚描过的线。', followup: '那道铅笔线正好框住了纸背上的字。' },
    ],
  },
  {
    wave: 13, speaker: '旁白', sceneId: 'ledger_reversed',
    text: '你揭起值夜表。湿墨在纸背印出一份反着的记录，放到镜子前，字就正了。\n“03:07，下楼取灯。”\n下一行并没被撕走。它连着一只纸猫的耳朵，折进了装订线。',
  },
  {
    wave: 14, speaker: '赵磊',
    text: '这猫我认识。周默一写错字就画猫，一张纸写满了，就把整页折起来。\n帮我捏住这只耳朵。轻点，它才剩第九条命。',
    choices: [
      { text: '它第一条命都还没用呢。', effect: '“哎，叫你发现了。”他终于笑了。', followup: '门外也传来笑声，比赵磊晚了半拍。' },
      { text: '给它留只耳朵听门。', effect: '赵磊把另一边纸角竖了起来。', followup: '纸耳朵跟着门缝里漏出来的风抖了抖。' },
    ],
  },
  {
    wave: 15, speaker: '梦魇',
    text: '“明早，别等我。”\n听出来了？你的声音。原话我可是一个字都没改。要不要我替你再说一遍？',
    choices: [
      { text: '可我昨晚写的是纸条。', effect: '梦魇闭上嘴。那句话还在响。', followup: '纸条上，你写到“等”字时，笔尖戳穿了纸。' },
      { text: '把前后两句也放出来。', effect: '它朝你张开嘴，只有一串空转的齿轮声。', followup: '小夏侧着耳朵：“怎么连咳嗽都一模一样？”' },
    ],
  },
  {
    wave: 16, speaker: '林小夏',
    text: '耳朵展开了。这里有一行新写的时间，还有个奇怪的图。你看，前三格是名字，第四格没签名，就画了长短两道竖线。周默的笔很轻，中间好像还有东西。',
    choices: [
      { text: '拿到窗口，对着雨光看。', effect: '光穿过两行字，露出一小截弧。', followup: '窗上的水滴一滑，弧线也跟着晃了一下。' },
      { text: '让纸猫替我们看住这一格。', effect: '她把纸猫的爪子压在格子外面。', followup: '纸爪下露出一点压痕，笔尖在这里打过弯。' },
    ],
  },
  {
    wave: 18, speaker: '旁白',
    text: '“明早，别等我。”三遍，连咳嗽的地方都一样。\n你看向录音机。带轮根本没动。那句话是从门板里传来的。',
  },
  {
    wave: 19, speaker: '周默', sceneId: 'missing_seven',
    text: '墙钟在 03:07 停了。值夜表上第二个时间是 03:14，我照着自己的手表写的。\n同一晚，两只钟。我们要找的是中间那七分钟。',
    choices: [
      { text: '把两个时刻标在同一条线上。', effect: '线的两端各留了一个小墨点。', followup: '门缝里的黑影想把那两个点挤到一起。' },
      { text: '请周默把手表贴到墙钟边。', effect: '停住的秒针旁，有一根针还在走。', followup: '滴答，滴答。隔着衣袖也摸得出它在走。' },
    ],
  },
  {
    wave: 20, speaker: '???',
    text: '好，算你找到了七分钟。可那张纸上只有三个名字。\n第四个人呢？换宿舍的时候，谁会记得搬走一只没签名的杯子？',
    choices: [
      { text: '在纸上描出蓝边杯的缺口。', effect: '杯口没有合拢，小小的缺口朝着床。', followup: '赵磊一眼就认出了这道豁口。' },
      { text: '叫室友认一认这只杯子。', effect: '三只手同时指向你。', followup: '赵磊抢着举手，差点把自己的杯子打翻。' },
    ],
  },

  // 第三幕：照片和走廊能随倒带变化，不能用来给现实中的人点名。
  {
    wave: 21, speaker: '赵磊',
    text: '哎，蓝边杯的主人，昨晚打包时我讲到哪儿了？对，猜个谜：什么东西只要一份，四个人分，连掰都不用掰？\n你先猜，我去找找写着谜底的那张照片。',
    choices: [
      { text: '一场雨。', effect: '赵磊把杯子往檐下伸了伸：“有道理。”', followup: '雨点分落在四只杯子里，声音各不相同。' },
      { text: '你讲的冷笑话？', effect: '“这也算。不过现在还没讲到最好笑的。”', followup: '赵磊刚清了清嗓子，门板就先咳了一声。' },
    ],
  },
  {
    wave: 22, speaker: '旁白',
    text: '你刚想问一句“天亮还一起吗”，门板就用你的声音抢答：“别等我。”\n原来它只会这一句。你用指节敲了个乱七八糟的节拍。它没学会。',
  },
  {
    wave: 23, speaker: '林小夏',
    text: '我把镜子朝门口转。你站这边看。敲一下，三块门牌都在动，镜子里却只晃了一块。\n再看一眼真门牌。缺的是哪个角？',
    choices: [
      { text: '用粉笔在缺角处点一下。', effect: '三块门牌的右下角同时蓝了一点。', followup: '蓝点还在，你认得走廊尽头那扇门了。' },
      { text: '摸摸镜子里反过来的缺角。', effect: '镜面很平。落在你手心的，倒真有一粒漆。', followup: '一粒旧漆粘在你的指腹上。' },
    ],
  },
  {
    wave: 25, speaker: '???',
    text: '一扇门，还是三扇门，有什么分别？你们总得搬走。\n桌上那张合照，站着的就剩三个了。你猜，空出来的位置是谁的？',
    choices: [
      { text: '先试着走过那道门。', effect: '你往前迈了一步，桌子也往前挪了一步。', followup: '你走多远，照片就跟你走多远。' },
      { text: '把照片贴到门上作记号。', effect: '相纸的一角立刻被雨泡卷了。', followup: '走到第二扇门时，卷边的照片又在眼前。' },
    ],
  },
  {
    wave: 26, speaker: '旁白', sceneId: 'looping_hallway',
    text: '走廊转了三个弯。每次拐过去，都是那块缺了右下角的门牌。你弹掉上面的灰，三条走廊同时飘起灰来。\n梦把同一扇门折成了三面。你一直在绕着自己的床走。',
  },
  {
    wave: 27, speaker: '赵磊',
    text: '找到了。照片上仨人，围着一片白。背面写的却是“灯放好了”。\n可我昨天明明把谜底写在这儿了！你帮我瞅瞅，这张照片哪儿不对？',
    choices: [
      { text: '照片里的雨在往上落。', effect: '一颗水珠从地上跳回了伞尖。', followup: '小夏用指肚按住那颗水珠。' },
      { text: '轻轻按住录音机的带轮。', effect: '照片里刚翻到一半的纸页悬住了。', followup: '小夏比了个松手的动作，纸页才落回桌上。' },
    ],
  },
  {
    wave: 28, speaker: '林小夏',
    text: '拨一下带轮，照片上的雨也往回飞。这相片是梦拿录音冲出来的，连我手里的伞都是倒着开的。\n一会儿要点名，别拿它当准数。',
    choices: [
      { text: '先看得见什么，就写什么。', effect: '“那我来记。床边三双鞋，颜色看不清。”', followup: '小夏在纸页顶上写了两个字：看见。' },
      { text: '闭上眼，听录音里有些什么。', effect: '“雨、门响……还有一个吸鼻子的声音。”', followup: '小夏在纸页顶上写了两个字：听见。' },
    ],
  },
  {
    wave: 29, speaker: '旁白', actTitle: '第三幕 · 空位属于谁',
    text: '〔值夜表复核〕\n03:07　停电，三人下楼取灯。\n03:14　手表时间，旁边的字还没认全。\n签名三个，杯子四只。\n第四格：没签名。\n周默写下“缺席”，想想又划掉了。',
  },
  {
    wave: 30, speaker: '梦魇',
    text: '就算你认全了那些字，天亮还是得分开。要是敲过门，你没赶上，他们可真的走了。\n把这一夜再过一次吧。这样，行李就永远不用搬了。',
    choices: [
      { text: '我想看看天亮后的窗台。', effect: '窗上结了一层薄雾，你擦出个圆。', followup: '一小圈亮光从玻璃上反到镜子里。' },
      { text: '我舍不得搬。可我也饿了。', effect: '床底传来一声很不争气的肚子叫。', followup: '周默憋着笑，蹲下来往床底看。' },
    ],
  },
  {
    wave: 32, speaker: '周默', sceneId: 'mirror_bed', actTitle: '第三幕 · 空位属于谁',
    text: '别动。镜子往旁边挪一寸，刚才那张空床上，就露出一个枕头坑。\n我再拉上床帘……看，又空了。咱们一直把挡住的地方算成了没人的地方。',
    choices: [
      { text: '在镜子上描出床帘的轮廓。', effect: '线条落在照片发白的位置。', followup: '你画的线里，冒出一只戴着手环的手。' },
      { text: '沿床帘的边缘往里看。', effect: '床栏下有颗小铜扣，反了一下光。', followup: '那颗铜扣缀在一条旧手环上。' },
    ],
  },
  {
    wave: 34, speaker: '旁白',
    text: '床帘下，一只手慢慢松开。被角跟着动了一下。\n手环上刻着字。还差半寸就能看清时，整条走廊猛地往后一抽。又是 03:07。',
  },
  {
    wave: 35, speaker: '???',
    text: '每次快看清的时候，总有人按倒带。\n别瞧我。你看那只按键的手，指尖沾着蓝色的粉笔灰。你猜，它为什么不肯往下听？',
    choices: [
      { text: '它怕再听见“别等我”。', effect: '手指蜷了一下，带轮朝前转了半圈。', followup: '这回传出来的头一个字，是赵磊的“哎”。' },
      { text: '也许它在等别人先回答。', effect: '赵磊把椅子拖到你旁边。', followup: '椅子吱呀响。赵磊往你这边凑了凑。' },
    ],
  },

  // 第四幕：把“天亮会不会被落下”交给具体的小事回答。
  {
    wave: 38, speaker: '赵磊',
    text: '哎！纸盒底下这张才是我写过字的照片。看背面，谜底是闹钟。一个人定，四个人起。\n……有时候也只起三个。剩下那个把闹钟抱进被窝，接着睡。',
    choices: [
      { text: '你怎么知道我抱过？', effect: '“因为那回被窝里还塞着我的手。”', followup: '小夏也笑了。她说那天早上还发生了一件事。' },
      { text: '那三个人后来怎么办？', effect: '“能怎么办？换个法子叫呗。”', followup: '小夏朝你晃晃脚尖：“我还记得咱们怎么等的。”' },
    ],
  },
  {
    wave: 40, speaker: '林小夏',
    text: '有回你起晚了，拎着鞋追我们。赵磊蹲下系鞋带，周默也蹲下系鞋带。我看他俩蹲着，顺手也系了一下。\n走到食堂才想起来，那天我穿的是一脚蹬。',
    choices: [
      { text: '原来你们是在等我。', effect: '“你要是早看出来，我们就得想别的办法啦。”', followup: '周默在纸边画了双没鞋带的鞋。' },
      { text: '这回你们走慢一点吧。', effect: '“好啊。也省得我再装一次。”', followup: '周默听见“慢一点”，把拇指从快进键上挪开。' },
    ],
  },
  {
    wave: 42, speaker: '周默',
    text: '我记起来了。停电那一刻，我按下了录音，想替小夏把大雨收进带子里。录音机装着电池，留在你枕边。\n方键有点歪，按下去会先碰一下外壳，然后带轮才停。',
    choices: [
      { text: '摸摸方键旁那道凹痕。', effect: '指甲轻轻一刮。嗒。', followup: '凹痕里粘着一小团枕套上的蓝绒毛。' },
      { text: '把耳机分给周默一只。', effect: '你们一人捏着一边，听同一场雨。', followup: '周默侧过脸：“离话筒最近的声音，听到了吗？”' },
    ],
  },
  {
    wave: 45, speaker: '旁白',
    text: '雨点敲在搪瓷杯上，叮。被子轻轻擦过话筒，沙。接着，是绵长的呼吸。\n你往后快拨。楼梯上的脚步远了又近，枕边的呼吸从来没有断过。',
  },
  {
    wave: 48, speaker: '林小夏', sceneId: 'lamp_returns',
    text: '我把应急灯搁在床头试试。灯脚正好落在这圈水印里。\n瞧，斜着一照，第四格里那两条线中间，多出一条横线、一小段弧。你觉得像什么？',
    choices: [
      { text: '像一床没叠的被子。', effect: '“还有个歪枕头，像不像？”', followup: '你在那张小图上认出一个被压扁的角。' },
      { text: '像一道没有关紧的门。', effect: '“那就再把灯放低一点。”', followup: '门框慢慢变矮，和床栏一样高。' },
    ],
  },
  {
    wave: 50, speaker: '赵磊',
    text: '咱俩换换。我学门板说“别等我”，你听清楚：我说完会喘口气，它说完立刻又来一遍。\n我可没这么大的肺。等一下，录音机上也有个东西在打转。',
    choices: [
      { text: '查查倒带键。', effect: '每按一次，窗外的雨就往上飞。', followup: '你留意到，每次倒带前，都会闪过同一个数字。' },
      { text: '赵磊，你帮我数着。', effect: '“五十七、五十八、五十九……又是五十七？”', followup: '赵磊捏住手指，不让第五十九秒溜过去。' },
    ],
  },

  // 第五幕：时间、地点、人数在 W55 独立讲清；W58 区分昨夜和清晨两层声音。
  {
    wave: 52, speaker: '周默', sceneId: 'unfinished_message',
    text: '每次到了 06:59 就往回倒。这是录了六分五十九秒，不是早上六点五十九分。\n录音从 03:07 开始。再放一秒，就到值夜表的第二行。你想怎么听？',
    choices: [
      { text: '把耳机摘下来，大家一起听。', effect: '周默拨开小扬声器的开关。', followup: '四个人挤在床沿，连雨声也听得很近。' },
      { text: '我来扶着带轮，别再往回倒。', effect: '掌心下，齿轮轻轻往前顶。', followup: '你慢慢松手。这回，数字没往后跳。' },
    ],
  },
  {
    wave: 55, speaker: '旁白', sceneId: 'truth_wave55', actTitle: '第五幕 · 听完那条语音',
    text: '计时窗跳到 07:00。三下敲门，钥匙一响。\n周默：“03:14，灯拿回来了。”\n小夏：“嘘，他还睡着。第四格画张床吧。”\n被角外，铜扣手环上刻着你的名字。03:07 停电，三个室友下楼取灯，七分钟后回来。你一直睡在床上。\n赵磊：“等天亮啊……”',
    choices: [
      { text: '抬起头。我信你们会等我。', effect: '你伸出手，三只手伸过来。录音还在放。', storyRoute: 'trust', followup: '你没再盯着带轮。手心里，一根手指轻轻敲了三下。' },
      { text: '听完它，我想回个音。', effect: '你把带盒翻过来。背面还有一整面空白。', storyRoute: 'listen', followup: '你把铅笔搁在带盒旁，等着给最后一段起名字。' },
    ],
  },
  {
    wave: 58, speaker: '旁白',
    text: '录音里，赵磊接着说：“等天亮啊，他说别等，咱们也得敲三下，等他一起吃早饭。”\n嗒。第四声，是赵磊按下停止键。\n带轮停了，小夏还在说：“天亮啦！刚给你放的，是昨晚录的。”\n门外是昨夜的录音，床边才是此刻的他们。你摊开手，指尖还沾着蓝粉笔灰。按倒带的是你。你怕说完“别等我”，他们真回一句“好”。',
  },
  {
    wave: 60, speaker: '旁白', sceneId: 'morning_door', actTitle: '第五幕 · 亲口回答',
    text: '“醒醒，吃早饭了。”小夏在床栏上敲了三下。\n梦里，门内也有人轻轻敲了一下。是你。\n黑影还没开口，小夏抢先问：“蓝边杯的主人，今天早上你想说什么？”',
    choices: [
      { text: '我听见了！等我一起走。', effect: '三条走廊里，脚步一齐停下来。', endingReply: 'heard' },
      { text: '谢谢留灯。今天换我等你们。', effect: '你把灯往前一推，光正好铺到三个人脚边。', endingReply: 'gratitude' },
    ],
  },
];

// ─── 2. BOSS 对话（增强版）─────────────────────────────────
const BOSS_DIALOG = {
  abyss: {
    wave: 10,
    name: '深渊巨口',
    icon: '🦑',
    intro: '我把一只耳朵贴在门外，另一只贴在你枕边。你猜，哪只耳朵会说谎？',
    phase1: '第一下，木头响。',
    phase2: '第二下，门环晃。',
    phase3: '第三下。往后就别数了。',
    defeat: '它一合嘴，雨声全漏了出来。最轻的那声“嗒”，偏偏没被淹掉。',
    personality: '吞掉句子里最轻的声音，让人只听见门响。',
  },
  machine: {
    wave: 15,
    name: '机械核心',
    icon: '🛰️',
    intro: '宣读原话：“明早，别等我。”需要再听一遍吗？',
    phase1: '“明早，别等我。”',
    phase2: '“明早，别等我。”咳。',
    phase3: '“明早……”咳。',
    defeat: '齿轮倏地停住，门板却又咳了一声。',
    personality: '只会复述纸条上的一句话，连咳嗽的地方都不肯改。',
  },
  void: {
    wave: 20,
    name: '虚空之影',
    icon: '🌑',
    intro: '三个签名，四只杯子。我只要收起一只，一切就都对得上了。',
    phase1: '第一只杯子，有人应。',
    phase2: '第二、第三只，也有人应。',
    phase3: '最后一只，谁要认领？',
    defeat: '影子从窗台上滑下去。一线蓝边从它的指缝里透出来。',
    personality: '宁可丢掉眼前的杯子，也要让纸上的数目吻合。',
  },
  lord: {
    wave: 25,
    name: '梦魇领主',
    icon: '😈',
    intro: '你们搬过去以后，谁来记这扇门缺了哪个角？',
    phase1: '把合照留在昨天吧。',
    phase2: '把行李也留在昨天。',
    phase3: '只要你留下，天就不会亮。',
    defeat: '门后又是一扇门。它蹭着右下角那点旧漆，缩进了门牌。',
    personality: '用一个永远不用告别的夜晚，换走下一次见面。',
  },
  final: {
    wave: 60,
    name: '终焉梦魇',
    icon: '👁️‍🗨️',
    intro: '你说得这么轻，我没听清。要不，还是让我替你回答？',
    phase1: '再给我一次机会。我连你的咳嗽都会学。',
    phase2: '你会想念这间屋子吧？',
    phase3: '那我走了，谁来替你说那句……',
    defeat: '它等了好一会儿。没人把后半句接上。走廊在晨光里慢慢合成了一扇门。',
    personality: '每次开口前的犹豫，都能让它把同一句话多放一遍。',
  },
};

// ─── 3. 梦境碎片 ───────────────────────────────────────────
const DREAM_FRAGMENTS = [
  { id: 'frag_1', title: '失眠的夜晚', desc: '多出来的一只羊', icon: '🌙', rarity: 'common',
    text: '关灯后，你数到第九十九只羊。最后一只不肯跳，探头问：“人齐了吗？”' },
  { id: 'frag_2', title: '闹钟的诅咒', desc: '四个人的起床铃', icon: '⏰', rarity: 'common',
    text: '闹钟响了。赵磊隔着被子说：“今天谁先睁眼，谁就得叫醒另外三个。”一屋子的人都在偷偷笑。' },
  { id: 'frag_3', title: '床边的合照', desc: '照片里被遮住的轮廓', icon: '📷', rarity: 'common', revealWave: 55,
    text: '三个室友站在床边，第四个人被被子盖住，只露出戴着手环的手。背面写着：灯放好了。' },
  { id: 'frag_4', title: '七分钟录音', desc: '七分钟之后还有声音', icon: '📱', rarity: 'common', revealWave: 55,
    text: '过去七分钟，雨声从没停过。计数器跳到 07:00，门外有人敲了三下，接着是钥匙在锁里打转的声音。' },
  { id: 'frag_5', title: '空教室', desc: '讲台上的行李牌', icon: '🏫', rarity: 'common',
    text: '黑板上还留着放假前的座次表。你擦掉自己的名字，袖口却印上了完整的三个座号和半个粉笔圈。' },
  { id: 'frag_6', title: '追逐', desc: '脚步的花样', icon: '🏃', rarity: 'common',
    text: '你快一步，后面也快一步。你跳过两级台阶，背后传来赵磊的抗议：“慢点，我的箱子没轮子！”' },
  { id: 'frag_7', title: '镜中的床', desc: '站着的和躺着的', icon: '🪞', rarity: 'common', revealWave: 55,
    text: '把床帘的倒影移开，镜子里有三个站着的人，一个躺着的人。枕边那只手戴着你的手环。' },
  { id: 'frag_8', title: '消失的房间', desc: '打包时漏掉的东西', icon: '🚪', rarity: 'rare',
    text: '搬空的房间在梦里缩成了纸盒。你摇了摇，里面还有一颗从门牌上脱落的漆。' },
  { id: 'frag_9', title: '失声', desc: '来不及开口', icon: '🔇', rarity: 'rare',
    text: '你想请大家慢点走。风把你的话卷到楼上，楼上的你倒先说了句“好的”。' },
  { id: 'frag_10', title: '倒流的河', desc: '沿着伞骨往回走', icon: '🌊', rarity: 'rare',
    text: '雨水从地缝里钻出来，一滴滴爬回伞骨。小夏把伞合上，藏起一小场还没下完的雨。' },
  { id: 'frag_11', title: '永恒的走廊', desc: '有记号的转角', icon: '🏛️', rarity: 'rare',
    text: '你在墙角留下一点粉笔灰。又拐了两个弯，那一点灰还在等你。' },
  { id: 'frag_12', title: '值夜表的第四格', desc: '不是空白，是一张床', icon: '📝', rarity: 'rare', revealWave: 55,
    text: '前三格是三个人的签名，第四格画了张小床。周默嫌枕头不够扁，又擦去一个角。' },
  { id: 'frag_13', title: '灯下的压痕', desc: '铅笔在下一页的痕迹', icon: '📄', rarity: 'rare', revealWave: 55,
    text: '值夜表底下垫着一张白纸，斜光一照，能读到上面那页留下的压痕：“03:14，三人携灯回寝。”' },
  { id: 'frag_14', title: '最后一课', desc: '搬家前的点名游戏', icon: '📝', rarity: 'epic',
    text: '最后一堂班会课，老师请大家照着平时的样子应一声“到”。赵磊偏要学周默，周默偏要学你。' },
  { id: 'frag_15', title: '碎片拼图', desc: '沾着雨水的相纸', icon: '🧩', rarity: 'epic', revealWave: 55,
    text: '你试着把发白的三角拼回去。三角一转，挡住床的那幅帘子也滑开了一点。' },
  { id: 'frag_16', title: '没寄出的便笺', desc: '笑话还有下半截', icon: '📨', rarity: 'epic', revealWave: 55,
    text: '灯罩下面压着一小片纸：“灯给你留着。那个笑话，还差个结尾，睡醒了找我。”最后一个字挤到纸背，一看就是赵磊。' },
  { id: 'frag_17', title: '第一道光', desc: '被改过的影子', icon: '🌅', rarity: 'legendary', revealWave: 55,
    text: '床头那盏灯一亮，四个影子就投在墙上。有一个比别人矮些，因为他还枕着枕头。' },
  { id: 'frag_18', title: '闹钟', desc: '闹铃的另一种用途', icon: '🔔', rarity: 'legendary',
    text: '闹铃的开关坏过一阵。赵磊从没迟到过，因为小夏每天早上都拿它来敲他的床栏。' },
  { id: 'frag_19', title: '03:14', desc: '灯回到了床头', icon: '🔔', rarity: 'legendary', revealWave: 55,
    text: '墙钟停在 03:07。周默手表上的数字已经跳到 03:14。三双鞋踩进屋子，一只手把应急灯放到床头。' },
  { id: 'frag_20', title: '写给自己的信', desc: '书包夹层里的信封', icon: '💌', rarity: 'legendary', revealWave: 55,
    text: '“搬家那天别忘了带杯子。还有，要是想和谁一起吃早饭，直接开口就行。”你认出纸上是自己练字时用的方格。' },
  { id: 'frag_21', title: '走廊的第四双鞋', desc: '没有鞋底纹的水痕', icon: '👟', rarity: 'common', revealWave: 55,
    text: '三排脚印旁还有一串水迹，一滴一滴，正好停在床头的圆印子旁。提起应急灯，灯罩边缘又落了一滴。' },
  { id: 'frag_22', title: '备用灯的电量', desc: '贴在电池盖上的纸', icon: '🔋', rarity: 'common',
    text: '应急灯背后有个塑料小袋，塞着旧电池和一张字条：“旧的留给闹钟，新的装进灯里。”' },
  { id: 'frag_23', title: '手环上的名字', desc: '靠得很近才看得清', icon: '⌚', rarity: 'rare', revealWave: 55,
    text: '床帘滑开时，铜扣在灯下一闪。手环上是你的名字，还有一处你自己磕出来的小凹点。' },
  { id: 'frag_24', title: '值夜表的背面', desc: '画小床前的草稿', icon: '📋', rarity: 'rare', revealWave: 55,
    text: '纸背上排了三张小床，第一张没画枕头，第二张画得像张桌子。第三张和正面第四格里的那张一模一样。' },
  { id: 'frag_25', title: '没有发出去的短信', desc: '草稿箱里的一行字', icon: '✉️', rarity: 'rare',
    text: '你在睡前写过一条短信：“我还是想跟你们一起吃。”拇指在发送键上悬了好久。它最后留在了草稿箱。' },
  { id: 'frag_26', title: '雨声里的另一层', desc: '离话筒最近的声音', icon: '🌧️', rarity: 'epic', revealWave: 55,
    text: '脚步越走越远，呼吸声却始终很近。等三个人又走进屋子，你还在话筒旁轻轻磨牙。' },
  { id: 'frag_27', title: '床垫下的纸条', desc: '写给后来住在这里的人', icon: '📃', rarity: 'epic', revealWave: 55,
    text: '床垫下面有张旧纸条：“床头靠窗。下雨记得收书。”旁边有四种笔迹，挨个补上了自己淋湿过的书名。' },
  { id: 'frag_28', title: '第四格的名字', desc: '名字写在别处', icon: '🖋️', rarity: 'epic', revealWave: 55,
    text: '值夜表的第四格没有名字。挨着小床那幅画放下手环，铜扣正好落在枕头的位置。' },
  { id: 'frag_29', title: '录音的最后一秒', desc: '刻度后面还有一小截', icon: '▶️', rarity: 'legendary', revealWave: 55,
    text: '梦里，数字一到 06:59 就往回走。把整盘带子在光底下转个角度，七分钟那道铅笔线后面，磁带还绕了好几圈。' },
  { id: 'frag_30', title: '醒来的第一句话', desc: '留给醒着的自己', icon: '🌅', rarity: 'legendary', revealWave: 55,
    text: '你试着在纸上写好醒来的第一句话。又想了想，把纸翻过来，画了一只蓝边杯。' },
];

// ─── 4. NPC 台词 ───────────────────────────────────────────
const NPC_DIALOG = [
  {
    id: 'npc_1', name: '守梦者·艾拉', role: '治疗师', icon: '🌙', abilityId: 'healer_npc',
    intro: '这盏灯照得不远。往近了看，才瞧得见哪儿裂了缝。',
    stationed: '每秒修复所在房间内生命值最低的一座受损建筑，基础修复量为 15 点。',
    quest: '铁门和杯子一样，裂缝有时得迎着光才能看清。',
  },
  {
    id: 'npc_2', name: '记忆商人·摩伊拉', role: '道具商', icon: '🧶', abilityId: 'merchant',
    intro: '箱子里这一团线，不知道谁把两头打了结。',
    stationed: '搬家前别急着丢线头，捆书用得上。',
    quest: '摸到线头以后，顺着往回捋。',
  },
  {
    id: 'npc_3', name: '梦行者·凯恩', role: '斥候', icon: '👁️', abilityId: 'scout',
    intro: '你听，脚步停了。走廊还在学人走路。',
    stationed: '别光听回声有多响，还要听它从哪边来。',
    quest: '我在转角做了个小记号。',
  },
  {
    id: 'npc_4', name: '铁匠·赫淮斯托斯的残影', role: '强化师', icon: '🔨', abilityId: 'warrior_npc',
    intro: '搪瓷掉了一小块？杯沿收一收，别划着手。',
    stationed: '铁门上每一道凹痕，我都认得出来。',
    quest: '有个角补了好多回。有人说，留着它才找得着门。',
  },
  {
    id: 'npc_5', name: '低语者·奈亚', role: '情报员', icon: '🌀', abilityId: 'frost_mage',
    intro: '想把话听清楚，有时得先叫回声停一停。',
    stationed: '我数到三，你来听第四声。',
    quest: '有些话会抢在你开口前响。',
  },
  {
    id: 'npc_6', name: '守床人·阿尔忒弥斯', role: '守护者', icon: '🏹', abilityId: 'guardian',
    intro: '枕头底下的东西，翻身时碰得到吗？',
    stationed: '我把床帘拢到一边，让灯光照进来。',
    quest: '留意那些一动不动、却还在呼吸的东西。',
  },
];

// ─── 5. 梦中梦数据 ─────────────────────────────────────────
// 唯一真相来源：dream.js 的 DeepDream.DEEP_LEVELS 直接由这张表生成，波次/时长/数值都只在这里改。
// rules 文案必须与 modifier 里的真实数值一致（否则玩家看到的规则和游戏行为会打架）。
const DEEP_DREAM_LEVELS = [
  {
    id: 'deep_1', triggerWave: 15, duration: 3, name: '记忆走廊', icon: '🏛️',
    description: '你坠入了更深层的梦境。这里是一条没有尽头的走廊，两侧的墙上挂满了你遗忘的记忆。',
    rules: '梦魇生命 ×1.5、速度 ×1.2，并对火焰额外脆弱（弱点 +30%）；你的炮塔伤害降低 10%。时间流速不变。',
    goal: '在深层梦境中存活 3 波，即可带着记忆返回浅层。',
    reward: '30 灵魂 + 稀有符文 ×1',
    rewardSpec: { souls: 30, rune: 'rare' },
    modifier: {
      enemyBuffs: { hpMul: 1.5, spdMul: 1.2 },
      enemyNerfs: { fire: 0.3 },
      buildingBonus: { dmgMul: 0.9 },
      timeScale: 1.0,
    },
  },
  {
    id: 'deep_2', triggerWave: 30, duration: 3, name: '镜像迷宫', icon: '🪞',
    description: '无数面镜子组成的空间。每一面镜子里都是另一个版本的你——有的在哭，有的在笑，有的在尖叫。',
    rules: '梦魇生命 ×2.0、速度 ×0.8，全抗性 +20%，并对电磁额外脆弱（弱点 +40%）；你的炮塔射速 +15%，时间流速变慢（×0.85）。',
    goal: '在深层梦境中存活 3 波。镜子很多，但只有一个你。',
    reward: '60 灵魂 + 史诗符文 ×1',
    rewardSpec: { souls: 60, rune: 'epic' },
    modifier: {
      enemyBuffs: { hpMul: 2.0, spdMul: 0.8, resAll: 0.2 },
      enemyNerfs: { shock: 0.4 },
      buildingBonus: { rateMul: 1.15 },
      timeScale: 0.85,
    },
  },
  {
    id: 'deep_3', triggerWave: 45, duration: 3, name: '意识深渊', icon: '🕳️',
    description: '最底层的梦境。这里没有固定形状和颜色，只有像潮水一样起伏的意识。远处偶尔浮现熟悉的轮廓，却无法确认它来自记忆，还是正在发生。',
    rules: '梦魇生命 ×2.8、速度 ×1.1、攻击 ×1.5，并对能量额外脆弱（弱点 +50%）；你的炮塔伤害 +20%、射速 +10%，时间流速加快（×1.15）。',
    goal: '在深层梦境中存活 3 波。听清回声的方向，再决定下一步。',
    reward: '100 灵魂 + 传说符文 ×1',
    rewardSpec: { souls: 100, rune: 'legend' },
    modifier: {
      enemyBuffs: { hpMul: 2.8, spdMul: 1.1, dmgMul: 1.5 },
      enemyNerfs: { energy: 0.5 },
      buildingBonus: { dmgMul: 1.2, rateMul: 1.1 },
      timeScale: 1.15,
    },
  },
];

// ─── 6. 第四面墙数据 ───────────────────────────────────────
// 唯一真相来源：dream.js 的 FourthWall.WAVE_EVENTS 直接读取这张表（不再各写一份）。
// 字段约定必须与 FourthWall.applyEffect 一致：
//   type:  'fakeCrash' | 'uiCorrupt' | 'chatMessage' | 'saveCorrupt'
//   params.uiCorrupt: 'goldInvert' | 'buttonReplace' | 'colorInvert' | 'glitch'
//   content: 展示给玩家的完整文案（可含 \n，聊天框按原样换行显示）
const FOURTH_WALL_EVENTS = [
  {
    wave: 7, type: 'chatMessage', title: '隔墙',
    params: { msg: '咚，咚，咚。墙灰簌簌往下落。最后那声响，墙却没动。' },
    content: '咚，咚，咚。\n墙灰簌簌往下落。最后那声响，墙却没动。',
  },
  {
    wave: 13, type: 'uiCorrupt', title: '倒印',
    params: { type: 'goldInvert' },
    content: '数字也印到纸背去了。\n把这一页翻回来看看。',
  },
  {
    wave: 18, type: 'chatMessage', title: '门里的咳嗽',
    params: { msg: '咳。门板清了清嗓子，连咳三次，一模一样。' },
    content: '咳。\n门板清了清嗓子，连咳三次，一模一样。',
  },
  {
    wave: 22, type: 'saveCorrupt', title: '空格',
    params: {},
    content: '值夜表的第四格里，刚写过的问号被橡皮擦得越来越浅。',
  },
  {
    wave: 26, type: 'uiCorrupt', title: '门牌',
    params: { type: 'glitch' },
    content: '刻痕晃了一下。\n右下角，还是右下角。',
  },
  {
    wave: 29, type: 'chatMessage', title: '清点',
    params: { msg: '三支铅笔，四只杯子。铅笔可不是一人一支。' },
    content: '三支铅笔，四只杯子。\n铅笔可不是一人一支。',
  },
  {
    wave: 30, type: 'fakeCrash', title: '纸盒里的夜晚',
    params: {},
    content: '梦把明天叠好，塞进了纸盒。\n盒盖怎么也扣不上。',
  },
  {
    wave: 37, type: 'chatMessage', title: '半声铃',
    params: { msg: '铃声响到一半，像是被谁用被子蒙住了。' },
    content: '铃声响到一半，像是被谁用被子蒙住了。',
  },
  {
    wave: 43, type: 'saveCorrupt', title: '录音带的边条',
    params: {},
    content: '一张旧标签，横竖画着四格。\n最后一格还留着铅笔印。',
  },
  {
    wave: 49, type: 'fakeCrash', title: '倒放',
    params: {},
    content: '嗒。嗒。嗒。\n同一声响，梦倒着放了三回。',
  },
  {
    wave: 55, type: 'uiCorrupt', title: '灯光',
    params: { type: 'colorInvert' },
    content: '镜子里，灰白的一角慢慢有了颜色。',
  },
  {
    wave: 59, type: 'chatMessage', title: '等你',
    params: { msg: '咚，咚，咚。这一次，回声把下一拍留给了你。' },
    content: '咚，咚，咚。\n这一次，回声把下一拍留给了你。',
  },
];

// ─── 7. 不战而胜数据 ───────────────────────────────────────
const MERCY_ENCOUNTERS = [
  {
    enemyType: 'grunt', name: '迷失的梦魇', icon: '😶',
    dialogue: '我照着门牌走了好几圈。怎么又回到这片掉漆的地方了？',
  },
  {
    enemyType: 'phantom', name: '孤独的幽灵', icon: '👻',
    dialogue: '我从窗前飘过去的时候，能不能请你朝我挥挥手？',
  },
  {
    enemyType: 'healer', name: '自愈的梦魇', icon: '💚',
    dialogue: '给别人缝好裂口我就走。自己的袖子……等看得见线头再说吧。',
  },
  {
    enemyType: 'splitter', name: '碎片化的自我', icon: '💔',
    dialogue: '我记得自己原来是一张纸，还有一只耳朵。另一只呢？',
  },
  {
    enemyType: 'summoner', name: '孤独的召唤者', icon: '🌀',
    dialogue: '我叫了好多人过来。一个人走这条走廊，连脚步都会怕。',
  },
  {
    enemyType: 'vampire', name: '饥渴的吸血者', icon: '🧛',
    dialogue: '我梦到食堂开门了，蒸笼噗地一响，我就醒了。你闻见没有？',
  },
  {
    enemyType: 'berserker', name: '愤怒的孩子', icon: '😤',
    dialogue: '我就要大声说！……刚才那么小声，他们一个都没听见。',
  },
  {
    enemyType: 'wraith', name: '被遗忘的怨灵', icon: '👤',
    dialogue: '上回搬家的时候，有人把我的名字写在了箱子里面。你能陪我找一找吗？',
  },
];

// ─── 8. 声音旋律数据 ───────────────────────────────────────
const SOUND_MELODIES = [
  {
    id: 'melody_1', name: '安眠曲', icon: '🎵',
    sequence: ['bed', 'repair', 'shield'],
    hint: '床铺……修复……守护……',
    story: '有人把睡前读到一半的书合上，替你在那一页折了个小角。翻开看，原来他也只读到这里。',
  },
  {
    id: 'melody_2', name: '战鼓', icon: '🥁',
    sequence: ['turret', 'tesla', 'laser'],
    hint: '子弹……闪电……光束……',
    story: '笃，笃，笃。赵磊坐在行李箱上敲节拍。你在对面敲了个反拍。他差点笑得从箱子上滑下来。',
  },
  {
    id: 'melody_3', name: '摇钱树之歌', icon: '💰',
    sequence: ['miner', 'generator', 'bank'],
    hint: '挖掘……能量……积累……',
    story: '硬币在桌面上转了好久。周默拿杯子把它一扣：“别猜正反了。早上四个人都吃包子。”',
  },
  {
    id: 'melody_4', name: '冰与火之歌', icon: '❄️',
    sequence: ['frost', 'flame', 'frost'],
    hint: '冰……火……冰……',
    story: '冬天，搪瓷杯里盛了热水。你把一只手捂暖，再伸进被子，暖一暖冰凉的脚。',
  },
  {
    id: 'melody_5', name: '引力之舞', icon: '🌀',
    sequence: ['gravity', 'amp', 'tesla'],
    hint: '引力……增幅……电弧……',
    story: '四双鞋踩在不同的台阶上。你脚步放慢了一点，另外三双鞋也跟着慢了一点。',
  },
  {
    id: 'melody_6', name: '创世之音', icon: '🌟',
    sequence: ['generator', 'amp', 'laser', 'shield', 'bed'],
    hint: '能量……增幅……毁灭……守护……归宿……',
    story: '翻书，笑声，雨点落下来。录音里空出一小节。你用指尖轻轻敲了一下杯沿。',
  },
];
