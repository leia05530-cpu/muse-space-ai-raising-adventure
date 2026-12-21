import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";

/* ---------------- types & data ---------------- */

type Kind = "cat" | "robot" | "elf" | "bunny" | "slime";
type ColorKey = "peach" | "mint" | "sky" | "lavender" | "lemon" | "rose";

interface Profile {
  name: string;
  kind: Kind;
  personality: string;
  color: ColorKey;
  favorite: string;
  home: string;
}
interface Stats {
  mood: number;
  energy: number;
  fullness: number;
  affection: number;
  coins: number;
  xp: number;
}
interface LogEntry {
  id: string;
  day: number;
  clock: string;
  text: string;
  kind: "life" | "interact" | "adventure" | "game" | "system";
}
interface Souvenir {
  name: string;
  from: string;
  day: number;
}
interface World {
  profile: Profile;
  stats: Stats;
  day: number;
  minute: number; // minutes into the in-world day
  activity: string;
  bubble: string;
  logs: LogEntry[];
  souvenirs: Souvenir[];
  completed: string[];
  games: {
    memoryBest: number | null;
    starsBest: number;
    rpsWins: number;
    rpsPlays: number;
    totalPlays: number;
  };
  voiceOn: boolean;
  autoObserve: boolean;
  lastSeen: number;
  example: boolean;
}

const KINDS: { id: Kind; label: string; desc: string }[] = [
  { id: "cat", label: "猫耳伙伴", desc: "黏人又好奇" },
  { id: "robot", label: "小机器人", desc: "认真又呆萌" },
  { id: "elf", label: "森林精灵", desc: "亲近自然" },
  { id: "bunny", label: "垂耳兔", desc: "软乎乎的" },
  { id: "slime", label: "史莱姆", desc: "Q 弹治愈" },
];
const PERSONALITIES = ["温柔好奇", "元气满满", "安静文艺", "调皮爱闹", "沉稳可靠", "梦幻浪漫"];
const HOMES = ["树屋小窝", "海边小屋", "星空阁楼", "花园洋房", "云朵公寓", "山间木屋"];
const COLORS: { id: ColorKey; label: string; main: string; dark: string; soft: string }[] = [
  { id: "peach", label: "蜜桃粉", main: "#ffb59e", dark: "#e07a5f", soft: "#ffe3d6" },
  { id: "mint", label: "薄荷绿", main: "#8fe3c0", dark: "#3aa97c", soft: "#d8f5e7" },
  { id: "sky", label: "天空蓝", main: "#93c5fd", dark: "#4a7fc9", soft: "#dbeafe" },
  { id: "lavender", label: "薰衣草紫", main: "#c4b5fd", dark: "#7c5cd6", soft: "#ede9fe" },
  { id: "lemon", label: "柠檬黄", main: "#fde68a", dark: "#d99a26", soft: "#fef3c7" },
  { id: "rose", label: "玫瑰粉", main: "#fda4af", dark: "#d64f6e", soft: "#ffe4e6" },
];
const colorOf = (k: ColorKey) => COLORS.find((c) => c.id === k) ?? COLORS[0]!;

interface Activity {
  id: string;
  label: string;
  scene: "home" | "garden" | "library" | "kitchen" | "nap" | "stars";
  hours: [number, number];
  lines: string[];
  log: string;
  mood: number;
  energy: number;
  fullness: number;
}
const ACTIVITIES: Activity[] = [
  { id: "sleep", label: "呼呼大睡", scene: "nap", hours: [22, 6], lines: ["Zzz…梦见了好大一片草原…", "（睡得正香，偶尔蹬一下腿）"], log: "睡得很沉，做了个香甜的梦", mood: 4, energy: 14, fullness: -3 },
  { id: "breakfast", label: "做早餐", scene: "kitchen", hours: [6, 10], lines: ["煎蛋要翻面啦，香不香？", "今天的早餐也要元气满满！"], log: "哼着歌做了一顿早餐", mood: 5, energy: 2, fullness: 12 },
  { id: "garden", label: "在花园浇花", scene: "garden", hours: [7, 18], lines: ["这朵花今天开得特别好！", "小芽又长高了一点点。"], log: "给花园里的植物浇了水，还和蝴蝶打了招呼", mood: 6, energy: -3, fullness: -3 },
  { id: "read", label: "窝在窗边看书", scene: "library", hours: [8, 22], lines: ["这一页好精彩，再看一会儿…", "书里说，远方有会唱歌的山。"], log: "看完了一章冒险小说，眼睛亮晶晶的", mood: 5, energy: -2, fullness: -3 },
  { id: "draw", label: "画画", scene: "home", hours: [8, 21], lines: ["我在画我们一起去过的地方。", "这个颜色，配星空刚刚好。"], log: "画了一幅画，小心翼翼地收进了抽屉", mood: 6, energy: -3, fullness: -3 },
  { id: "exercise", label: "做伸展操", scene: "garden", hours: [6, 19], lines: ["一、二、三、四，伸个大懒腰！", "活动活动，身体轻飘飘的。"], log: "认真做了一套伸展操", mood: 4, energy: -5, fullness: -4 },
  { id: "tea", label: "泡茶发呆", scene: "home", hours: [10, 22], lines: ["热茶配窗外的云，刚刚好。", "发呆也是一种充电哦。"], log: "泡了杯茶，望着窗外发了会儿呆", mood: 5, energy: 5, fullness: 2 },
  { id: "clean", label: "整理小窝", scene: "home", hours: [8, 20], lines: ["把纪念品都擦得亮亮的！", "干净的小窝，心情也会变好。"], log: "把小窝收拾得整整齐齐", mood: 4, energy: -4, fullness: -3 },
  { id: "nap", label: "午后小憩", scene: "nap", hours: [12, 16], lines: ["就眯一小会儿…真的…", "阳光暖暖的，好舒服。"], log: "在阳光下打了个盹", mood: 5, energy: 12, fullness: -3 },
  { id: "cook", label: "研究新菜谱", scene: "kitchen", hours: [10, 20], lines: ["加点这个试试…哇，好香！", "新菜谱大成功，记下来！"], log: "研究了一道新菜，自己先尝了一大口", mood: 6, energy: -3, fullness: 10 },
  { id: "stars", label: "看星星", scene: "stars", hours: [19, 24], lines: ["那颗星星在对我眨眼。", "许个愿吧，小声一点。"], log: "数了好久的星星，还认出了一条星河", mood: 7, energy: -2, fullness: -2 },
  { id: "music", label: "哼歌跳舞", scene: "home", hours: [9, 21], lines: ["啦啦啦~跟我一起转圈！", "这首歌的节奏超棒！"], log: "放着音乐在屋里转了好几圈", mood: 8, energy: -4, fullness: -3 },
];
const activityOf = (id: string) => ACTIVITIES.find((a) => a.id === id) ?? ACTIVITIES[3]!;

interface NodeChoice {
  label: string;
  outcome: string;
  coins: number;
  xp: number;
  mood: number;
  souvenir?: string;
}
interface MapNode {
  id: string;
  name: string;
  tag: string;
  desc: string;
  event: string;
  sky: [string, string];
  motif: "meadow" | "forest" | "river" | "lighthouse" | "cloud" | "cave" | "snow" | "rainbow";
  choices: NodeChoice[];
}
const NODES: MapNode[] = [
  {
    id: "meadow", name: "晨光草甸", tag: "第一站 · 微风", motif: "meadow", sky: ["#fde9c8", "#a8e6cf"],
    desc: "露珠还没干的草甸，风里有青草和野花的味道。",
    event: "草甸中央有一只纸风车，正在没有风的时候自己慢慢转。旁边压着一张小纸条：「转满十圈的人，会收到草甸的礼物。」",
    choices: [
      { label: "对着风车轻轻吹气", outcome: "风车越转越快，洒下一圈金色的光点，落在掌心变成了一枚晨露徽章。", coins: 12, xp: 20, mood: 8, souvenir: "晨露徽章" },
      { label: "躺下来看云", outcome: "云朵慢慢拼成了一条小船的样子。{name}看得入迷，心情像被阳光晒过一样暖。", coins: 6, xp: 14, mood: 12 },
      { label: "追一只蝴蝶", outcome: "蝴蝶领着{name}绕过花丛，在一丛三叶草里找到了一小袋闪闪的星币。", coins: 18, xp: 16, mood: 6 },
    ],
  },
  {
    id: "forest", name: "雾林小径", tag: "第二站 · 薄雾", motif: "forest", sky: ["#cfe8d8", "#5f8f7b"],
    desc: "雾气在树干之间流动，脚步声变得很轻很轻。",
    event: "小径分叉口立着一块木牌，左边写着「捷径」，右边画着一颗小小的星星。雾里传来若有若无的铃铛声。",
    choices: [
      { label: "跟着铃铛声走右边", outcome: "铃铛声来自一棵挂满小铃的古树，风一吹，整片林子都在轻轻唱歌。树下有一颗雾林铃果。", coins: 10, xp: 22, mood: 9, souvenir: "雾林铃果" },
      { label: "走左边的捷径", outcome: "捷径果然很快，还顺路捡到了旅行者落下的一小袋星币。", coins: 20, xp: 12, mood: 4 },
      { label: "在木牌下休息一会儿", outcome: "雾气慢慢散开，阳光一束束落下来。{name}把这一刻记进了心里。", coins: 4, xp: 18, mood: 11 },
    ],
  },
  {
    id: "river", name: "河边集市", tag: "第三站 · 热闹", motif: "river", sky: ["#ffe3c2", "#8ecae6"],
    desc: "小船靠岸的地方，摊位沿着河岸排开，飘着烤红薯的香气。",
    event: "一位老奶奶的摊位上摆着会发光的玻璃瓶，她说：「瓶子里装的是河水做过的梦，挑一个带走吧。」",
    choices: [
      { label: "挑一个蓝色的梦瓶", outcome: "瓶子里有一条小小的银河在流动。老奶奶笑着说，这个梦会陪{name}睡个好觉。", coins: 8, xp: 20, mood: 10, souvenir: "河水梦瓶" },
      { label: "帮忙招呼客人", outcome: "{name}认真地帮忙吆喝，摊位前排起了小队。老奶奶塞过来一袋星币当工钱。", coins: 24, xp: 18, mood: 7 },
      { label: "买一份烤红薯分着吃", outcome: "烤红薯甜得冒热气，两个人坐在河边慢慢吃，看船来船往。", coins: 0, xp: 16, mood: 13 },
    ],
  },
  {
    id: "lighthouse", name: "旧灯塔", tag: "第四站 · 海风", motif: "lighthouse", sky: ["#ffd9a0", "#6a8caf"],
    desc: "灯塔站在礁石上，旋转的光扫过海面，也扫过晚归的船。",
    event: "灯塔的门虚掩着，楼梯上落着一串小小的脚印，通向塔顶。守塔人留了字条：「今晚的灯，拜托你了。」",
    choices: [
      { label: "爬上塔顶点亮灯", outcome: "灯光亮起的瞬间，远处的船鸣笛致谢。塔顶的窗台上放着一枚灯塔纪念币。", coins: 14, xp: 24, mood: 10, souvenir: "灯塔纪念币" },
      { label: "在礁石边听海浪", outcome: "海浪一遍遍讲着同一个故事，{name}听得安安静静，心里很满。", coins: 6, xp: 18, mood: 12 },
      { label: "帮守塔人整理工具间", outcome: "工具间变得整整齐齐，守塔人回来后连连道谢，送了一袋星币。", coins: 22, xp: 16, mood: 6 },
    ],
  },
  {
    id: "cloud", name: "云端车站", tag: "第五站 · 高空", motif: "cloud", sky: ["#e0c3fc", "#8ec5fc"],
    desc: "车站建在云层之上，列车进站时，云朵会被轻轻推开。",
    event: "站台的时刻表上只有一行字：「下一班车，去往你最想去的地方。」售票窗口后，一位戴帽子的站长在打盹。",
    choices: [
      { label: "买一张去远方的票", outcome: "车票上印着一朵小云。列车带着{name}绕云海转了一圈，窗外全是晚霞。", coins: 10, xp: 26, mood: 12, souvenir: "云朵车票" },
      { label: "轻轻叫醒站长聊天", outcome: "站长讲了许多列车与旅客的故事，最后送{name}一小袋星币：「拿去买热可可。」", coins: 20, xp: 20, mood: 8 },
      { label: "在站台上看云海", outcome: "云海翻涌如潮，{name}小声说：原来站在高处看，心事会变小。", coins: 5, xp: 22, mood: 13 },
    ],
  },
  {
    id: "cave", name: "星屑洞穴", tag: "第六站 · 微光", motif: "cave", sky: ["#2b2d5c", "#6d5ba8"],
    desc: "洞壁上嵌满了星屑，走进去像走进一片倒置的夜空。",
    event: "洞穴深处有一汪小小的水潭，水面倒映着洞顶的星屑，分不清哪边是天。潭边放着一艘纸船。",
    choices: [
      { label: "把纸船放进水潭", outcome: "纸船载着一点星光漂向深处，回来时船上多了一颗星屑结晶。", coins: 12, xp: 28, mood: 11, souvenir: "星屑结晶" },
      { label: "对着洞壁轻轻唱歌", outcome: "回声一层层叠起来，像许多个{name}在合唱。星屑随着歌声明明灭灭。", coins: 8, xp: 24, mood: 14 },
      { label: "仔细记录星屑的分布", outcome: "{name}画下了一张星图，洞口的探险者协会愿意用星币收购这份记录。", coins: 26, xp: 22, mood: 6 },
    ],
  },
  {
    id: "snow", name: "雪山温泉", tag: "第七站 · 暖意", motif: "snow", sky: ["#dbeafe", "#fbcfe8"],
    desc: "雪落在温泉的水面上，化成一圈圈小小的涟漪。",
    event: "温泉边的小木屋挂着牌子：「泡汤前，请先堆一个雪人陪你。」雪地里已经有大大小小许多雪人了。",
    choices: [
      { label: "堆一个小雪人", outcome: "雪人堆好了，还给它围了条小围巾。木屋主人送来一枚雪花温泉牌。", coins: 10, xp: 26, mood: 12, souvenir: "雪花温泉牌" },
      { label: "直接泡进温泉", outcome: "暖意从脚尖漫到头顶，{name}舒服得眯起眼睛，雪花落在鼻尖上。", coins: 4, xp: 20, mood: 15 },
      { label: "帮木屋劈柴烧水", outcome: "柴火噼啪作响，温泉的热气更足了。主人送了一袋星币和一杯热牛奶。", coins: 24, xp: 20, mood: 8 },
    ],
  },
  {
    id: "rainbow", name: "彩虹城堡", tag: "终点站 · 彩虹", motif: "rainbow", sky: ["#ffe5ec", "#a2d2ff"],
    desc: "城堡的塔尖挂着一条彩虹，桥下是开满花的护城河。",
    event: "城堡大门上刻着一行字：「走完这条路的人，请把最开心的事说给彩虹听。」彩虹的光落在门前的石阶上。",
    choices: [
      { label: "把最开心的事说给彩虹听", outcome: "彩虹轻轻晃了晃，洒下一片光雨，凝成一枚彩虹之心。{name}笑得眼睛弯弯。", coins: 20, xp: 36, mood: 16, souvenir: "彩虹之心" },
      { label: "登上塔顶看全景", outcome: "从塔顶望去，草甸、雾林、河流与云海都在脚下。这条路，{name}一步步走完了。", coins: 16, xp: 32, mood: 14 },
      { label: "在护城河边野餐", outcome: "花香和点心香混在一起。{name}说，这是冒险里最舒服的一站。", coins: 8, xp: 28, mood: 15 },
    ],
  },
];

/* ---------------- helpers ---------------- */

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)] ?? arr[0]!;
const uid = () => Math.random().toString(36).slice(2, 9);
const fmtClock = (minute: number) => {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};
const levelOf = (xp: number) => Math.floor(xp / 100) + 1;

function newWorld(profile: Profile, example = false): World {
  const w: World = {
    profile,
    stats: { mood: 72, energy: 80, fullness: 65, affection: 20, coins: 30, xp: 0 },
    day: 1,
    minute: 9 * 60,
    activity: "garden",
    bubble: `你好呀，我是${profile.name}！这里就是我们的${profile.home}。`,
    logs: [],
    souvenirs: [],
    completed: [],
    games: { memoryBest: null, starsBest: 0, rpsWins: 0, rpsPlays: 0, totalPlays: 0 },
    voiceOn: true,
    autoObserve: true,
    lastSeen: Date.now(),
    example,
  };
  w.logs = [
    { id: uid(), day: 1, clock: "09:00", text: `${profile.name}搬进了${profile.home}，把小窝转了一圈，满意地点点头。`, kind: "system" },
    { id: uid(), day: 1, clock: "09:05", text: `${profile.name}说最喜欢${profile.favorite}，还认真记在了小本子上。`, kind: "life" },
  ];
  return w;
}

function pushLog(w: World, text: string, kind: LogEntry["kind"]): World {
  const entry: LogEntry = { id: uid(), day: w.day, clock: fmtClock(w.minute), text, kind };
  return { ...w, logs: [entry, ...w.logs].slice(0, 200) };
}

function gain(w: World, coins: number, xp: number): World {
  const before = levelOf(w.stats.xp);
  const stats = { ...w.stats, coins: Math.max(0, w.stats.coins + coins), xp: w.stats.xp + xp };
  let next = { ...w, stats };
  const after = levelOf(stats.xp);
  if (after > before) {
    next = pushLog(next, `${w.profile.name}升到了 Lv.${after}！眼睛里全是小星星。`, "system");
  }
  return next;
}

function advance(w: World, minutes: number, quiet = false): World {
  let minute = w.minute + minutes;
  let day = w.day;
  while (minute >= 24 * 60) {
    minute -= 24 * 60;
    day += 1;
  }
  const hour = Math.floor(minute / 60);
  const pool = ACTIVITIES.filter((a) => {
    const [s, e] = a.hours;
    return s <= e ? hour >= s && hour < e : hour >= s || hour < e;
  });
  const act = pick(pool.length ? pool : ACTIVITIES);
  const stats: Stats = {
    ...w.stats,
    mood: clamp(w.stats.mood + act.mood + (Math.random() * 4 - 2)),
    energy: clamp(w.stats.energy + act.energy),
    fullness: clamp(w.stats.fullness + act.fullness),
    affection: clamp(w.stats.affection + (Math.random() < 0.3 ? 1 : 0)),
  };
  let next: World = {
    ...w,
    day,
    minute,
    stats,
    activity: act.id,
    bubble: pick(act.lines),
    lastSeen: Date.now(),
  };
  if (!quiet) next = pushLog(next, `${w.profile.name}${act.log}。`, "life");
  if (day > w.day) next = pushLog(next, `新的一天开始了，这是和${w.profile.name}一起的第 ${day} 天。`, "system");
  return next;
}

function speak(text: string) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN";
    u.rate = 0.95;
    u.pitch = 1.1;
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("zh"));
    if (voice) u.voice = voice;
    synth.speak(u);
  } catch {
    /* TTS unavailable */
  }
}
function stopSpeak() {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* noop */
  }
}

/* ---------------- avatar & scenes ---------------- */

function Avatar({ profile, size = 150, happy = true }: { profile: Profile; size?: number; happy?: boolean }) {
  const c = colorOf(profile.color);
  const ink = "#2b3a42";
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={`${profile.name}的形象`}>
      {/* ears / extras behind body */}
      {profile.kind === "cat" && (
        <>
          <path d="M48 62 L38 18 L84 40 Z" fill={c.main} stroke={c.dark} strokeWidth="4" strokeLinejoin="round" />
          <path d="M152 62 L162 18 L116 40 Z" fill={c.main} stroke={c.dark} strokeWidth="4" strokeLinejoin="round" />
          <path d="M52 52 L47 30 L72 42 Z" fill={c.soft} />
          <path d="M148 52 L153 30 L128 42 Z" fill={c.soft} />
          <path d="M158 150 Q196 138 188 104" fill="none" stroke={c.dark} strokeWidth="11" strokeLinecap="round" />
        </>
      )}
      {profile.kind === "bunny" && (
        <>
          <ellipse cx="62" cy="42" rx="15" ry="42" fill={c.main} stroke={c.dark} strokeWidth="4" transform="rotate(-14 62 42)" />
          <ellipse cx="138" cy="42" rx="15" ry="42" fill={c.main} stroke={c.dark} strokeWidth="4" transform="rotate(14 138 42)" />
          <ellipse cx="62" cy="46" rx="7" ry="30" fill={c.soft} transform="rotate(-14 62 46)" />
          <ellipse cx="138" cy="46" rx="7" ry="30" fill={c.soft} transform="rotate(14 138 46)" />
        </>
      )}
      {profile.kind === "elf" && (
        <>
          <path d="M42 92 L8 74 L38 118 Z" fill={c.main} stroke={c.dark} strokeWidth="4" strokeLinejoin="round" />
          <path d="M158 92 L192 74 L162 118 Z" fill={c.main} stroke={c.dark} strokeWidth="4" strokeLinejoin="round" />
          <path d="M100 30 Q118 8 140 16 Q132 40 104 42 Z" fill="#57b368" />
          <path d="M100 34 Q96 14 78 12 Q82 34 98 40 Z" fill="#7cc98a" />
        </>
      )}
      {profile.kind === "robot" && (
        <>
          <line x1="100" y1="34" x2="100" y2="12" stroke={c.dark} strokeWidth="5" strokeLinecap="round" />
          <circle cx="100" cy="10" r="8" fill="#ffd166" stroke={c.dark} strokeWidth="3" />
          <rect x="30" y="86" width="14" height="30" rx="7" fill={c.dark} />
          <rect x="156" y="86" width="14" height="30" rx="7" fill={c.dark} />
        </>
      )}
      {/* body */}
      {profile.kind === "slime" ? (
        <path d="M34 168 Q28 78 100 62 Q172 78 166 168 Q100 182 34 168 Z" fill={c.main} fillOpacity="0.85" stroke={c.dark} strokeWidth="4" />
      ) : profile.kind === "robot" ? (
        <rect x="40" y="34" width="120" height="112" rx="34" fill={c.main} stroke={c.dark} strokeWidth="4" />
      ) : (
        <ellipse cx="100" cy="112" rx="64" ry="60" fill={c.main} stroke={c.dark} strokeWidth="4" />
      )}
      <ellipse cx="100" cy="146" rx="34" ry="24" fill={c.soft} opacity="0.9" />
      {/* face */}
      {happy ? (
        <>
          <path d="M62 104 Q72 92 82 104" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          <path d="M118 104 Q128 92 138 104" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="72" cy="100" r="6" fill={ink} />
          <circle cx="128" cy="100" r="6" fill={ink} />
          <circle cx="74" cy="98" r="2" fill="#fff" />
          <circle cx="130" cy="98" r="2" fill="#fff" />
        </>
      )}
      <path d="M90 120 Q100 130 110 120" fill="none" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />
      <ellipse cx="56" cy="118" rx="10" ry="6" fill="#ff9d9d" opacity="0.75" />
      <ellipse cx="144" cy="118" rx="10" ry="6" fill="#ff9d9d" opacity="0.75" />
      {profile.kind === "robot" && <circle cx="100" cy="146" r="7" fill="#ffd166" stroke={c.dark} strokeWidth="3" />}
      {/* feet */}
      <ellipse cx="72" cy="176" rx="16" ry="8" fill={c.dark} />
      <ellipse cx="128" cy="176" rx="16" ry="8" fill={c.dark} />
    </svg>
  );
}

function SceneBackdrop({ scene, hour }: { scene: Activity["scene"]; hour: number }) {
  const night = hour >= 19 || hour < 6;
  const sky = night
    ? "linear-gradient(180deg,#1d2b53 0%,#3a4a7a 55%,#6d7fb8 100%)"
    : hour < 9
      ? "linear-gradient(180deg,#ffe3c2 0%,#ffd9a0 45%,#b8e6c9 100%)"
      : hour >= 17
        ? "linear-gradient(180deg,#ffb59e 0%,#ffd9a0 50%,#a8d8b9 100%)"
        : "linear-gradient(180deg,#aee3f5 0%,#d8f3dc 60%,#b8e6c9 100%)";
  return (
    <div className="absolute inset-0" style={{ background: sky }} aria-hidden>
      {night &&
        [
          [12, 14], [28, 8], [46, 18], [64, 10], [80, 20], [90, 12], [36, 26], [72, 30],
        ].map(([x, y], i) => (
          <span
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              left: `${x}%`, top: `${y}%`, width: 4, height: 4,
              animation: `twinkle ${2 + (i % 3)}s ease-in-out ${i * 0.3}s infinite`,
            }}
          />
        ))}
      <div
        className="absolute rounded-full"
        style={{
          width: 52, height: 52,
          right: "10%", top: night ? "9%" : "12%",
          background: night ? "#f4f1de" : "#ffd166",
          boxShadow: night ? "0 0 24px 6px rgba(244,241,222,.45)" : "0 0 34px 12px rgba(255,209,102,.55)",
        }}
      />
      <div className="absolute rounded-full bg-white/70" style={{ width: 92, height: 26, left: "6%", top: "16%" }} />
      <div className="absolute rounded-full bg-white/50" style={{ width: 64, height: 20, left: "52%", top: "10%" }} />
      <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 400 130" preserveAspectRatio="none" style={{ height: "42%" }}>
        <path d="M0 70 Q90 30 200 58 Q310 86 400 48 L400 130 L0 130 Z" fill={night ? "#2e5e4e" : "#7bc98a"} />
        <path d="M0 96 Q120 66 240 90 Q330 106 400 86 L400 130 L0 130 Z" fill={night ? "#24503f" : "#57b368"} />
      </svg>
      {(scene === "home" || scene === "nap" || scene === "library" || scene === "kitchen") && (
        <svg className="absolute" style={{ left: "4%", bottom: "16%", width: 104, height: 104 }} viewBox="0 0 100 100">
          <rect x="18" y="44" width="64" height="50" rx="6" fill="#fff7e6" stroke="#b08968" strokeWidth="3" />
          <path d="M8 48 L50 14 L92 48 Z" fill="#e07a5f" stroke="#b85c43" strokeWidth="3" strokeLinejoin="round" />
          <rect x="42" y="64" width="17" height="30" rx="8" fill="#8a5a44" />
          <rect x="24" y="54" width="14" height="14" rx="3" fill={night ? "#ffd166" : "#aee3f5"} />
          <rect x="64" y="54" width="14" height="14" rx="3" fill={night ? "#ffd166" : "#aee3f5"} />
        </svg>
      )}
      {(scene === "garden" || scene === "stars") && (
        <svg className="absolute anim-sway" style={{ right: "5%", bottom: "14%", width: 92, height: 118 }} viewBox="0 0 80 110">
          <rect x="35" y="62" width="10" height="44" rx="4" fill="#8a5a44" />
          <circle cx="40" cy="42" r="30" fill={night ? "#2e7d5b" : "#40916c"} />
          <circle cx="18" cy="56" r="18" fill={night ? "#359268" : "#52b788"} />
          <circle cx="62" cy="56" r="18" fill={night ? "#359268" : "#52b788"} />
          <circle cx="30" cy="36" r="4" fill="#ff8fa3" />
          <circle cx="52" cy="48" r="4" fill="#ffd166" />
          <circle cx="42" cy="24" r="4" fill="#ff8fa3" />
        </svg>
      )}
      {scene === "garden" &&
        [18, 30, 68, 82].map((x, i) => (
          <span key={i} className="absolute" style={{ left: `${x}%`, bottom: `${7 + (i % 2) * 4}%`, fontSize: 17 }}>
            {["🌷", "🌼", "🌸", "🌻"][i]}
          </span>
        ))}
    </div>
  );
}

function MotifArt({ motif }: { motif: MapNode["motif"] }) {
  const common = "absolute bottom-0 left-0 w-full";
  if (motif === "rainbow")
    return (
      <svg className={common} viewBox="0 0 400 220" preserveAspectRatio="none" style={{ height: "78%" }} aria-hidden>
        {["#ff8fa3", "#ffb59e", "#ffd166", "#95d5b2", "#74c0fc", "#b197fc"].map((col, i) => (
          <path key={col} d={`M ${30 + i * 13} 220 A ${170 - i * 13} ${170 - i * 13} 0 0 1 ${370 - i * 13} 220`} fill="none" stroke={col} strokeWidth="13" opacity="0.85" />
        ))}
        <path d="M0 190 Q120 160 240 184 Q330 200 400 178 L400 220 L0 220 Z" fill="#74b98a" />
      </svg>
    );
  if (motif === "forest" || motif === "meadow")
    return (
      <svg className={common} viewBox="0 0 400 220" preserveAspectRatio="none" style={{ height: "72%" }} aria-hidden>
        <path d="M0 150 Q110 110 220 140 Q320 166 400 132 L400 220 L0 220 Z" fill={motif === "forest" ? "#3d7a5c" : "#7bc98a"} />
        {[36, 92, 318, 362].map((x, i) => (
          <g key={x}>
            <rect x={x - 4} y={150 - (i % 2) * 18} width="8" height="42" fill="#6f4a35" />
            <path d={`M${x} ${84 - (i % 2) * 20} L${x - 26} ${156 - (i % 2) * 18} L${x + 26} ${156 - (i % 2) * 18} Z`} fill={motif === "forest" ? "#2e6b4f" : "#40916c"} />
          </g>
        ))}
      </svg>
    );
  if (motif === "river" || motif === "lighthouse")
    return (
      <svg className={common} viewBox="0 0 400 220" preserveAspectRatio="none" style={{ height: "72%" }} aria-hidden>
        <path d="M0 150 Q60 132 120 150 T240 150 T400 146 L400 220 L0 220 Z" fill="#4a90c4" />
        <path d="M0 178 Q60 162 120 178 T240 178 T400 174 L400 220 L0 220 Z" fill="#35709e" />
        {motif === "lighthouse" ? (
          <g>
            <path d="M322 150 L334 44 L356 44 L368 150 Z" fill="#fff7e6" />
            <path d="M328 112 L362 112 L365 132 L325 132 Z" fill="#e07a5f" />
            <path d="M332 72 L358 72 L360 90 L330 90 Z" fill="#e07a5f" />
            <rect x="330" y="28" width="30" height="18" rx="4" fill="#ffd166" />
            <path d="M326 28 L345 12 L364 28 Z" fill="#b85c43" />
          </g>
        ) : (
          <g>
            <path d="M52 146 L118 146 L104 168 L66 168 Z" fill="#8a5a44" />
            <rect x="82" y="106" width="5" height="42" fill="#6f4a35" />
            <path d="M88 108 L118 140 L88 140 Z" fill="#fff7e6" />
          </g>
        )}
      </svg>
    );
  if (motif === "cloud")
    return (
      <svg className={common} viewBox="0 0 400 220" preserveAspectRatio="none" style={{ height: "70%" }} aria-hidden>
        {[40, 150, 270].map((x, i) => (
          <g key={x} fill="#ffffff" opacity={0.92 - i * 0.12}>
            <ellipse cx={x + 40} cy={176 - i * 16} rx="72" ry="30" />
            <ellipse cx={x + 78} cy={160 - i * 16} rx="46" ry="26" />
          </g>
        ))}
      </svg>
    );
  if (motif === "cave")
    return (
      <svg className={common} viewBox="0 0 400 220" preserveAspectRatio="none" style={{ height: "82%" }} aria-hidden>
        <path d="M0 220 L0 60 Q200 -30 400 60 L400 220 L322 220 Q318 110 200 104 Q82 110 78 220 Z" fill="#23234a" />
        {[[70, 60], [140, 34], [230, 28], [320, 52], [110, 88], [290, 86], [200, 60]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={3 + (i % 3)} fill="#ffe9a8" opacity="0.95" />
        ))}
        <ellipse cx="200" cy="208" rx="90" ry="12" fill="#4a5aa8" opacity="0.8" />
      </svg>
    );
  // snow
  return (
    <svg className={common} viewBox="0 0 400 220" preserveAspectRatio="none" style={{ height: "76%" }} aria-hidden>
      <path d="M-10 220 L110 60 L220 220 Z" fill="#c9dcef" />
      <path d="M110 60 L142 104 L110 118 L80 102 Z" fill="#ffffff" />
      <path d="M150 220 L290 84 L410 220 Z" fill="#b7d2ea" />
      <path d="M290 84 L318 120 L290 132 L264 118 Z" fill="#ffffff" />
      <path d="M0 196 Q140 176 260 192 Q340 202 400 190 L400 220 L0 220 Z" fill="#eef6fd" />
    </svg>
  );
}

/* ---------------- small UI ---------------- */

function StatBar({ label, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-xs text-[var(--dim)]">
        {icon} {label}
      </span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]/60">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${value}%`, background: color }} />
      </div>
      <span className="w-8 text-right text-xs font-semibold">{value}</span>
    </div>
  );
}

function Chip({
  active, onClick, children, label,
}: {
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-3.5 py-2 text-sm font-medium transition ${
        active
          ? "bg-[var(--teal)] text-[#f4efe4] shadow"
          : "bg-[var(--surface2)] text-[var(--text)] border border-[var(--border)]"
      }`}
    >
      {children}
    </button>
  );
}

const LOG_ICON: Record<LogEntry["kind"], string> = {
  life: "🌿",
  interact: "💗",
  adventure: "🧭",
  game: "🎲",
  system: "✨",
};

function Timeline({ logs, limit }: { logs: LogEntry[]; limit?: number }) {
  const shown = limit ? logs.slice(0, limit) : logs;
  if (!shown.length) return <p className="py-4 text-center text-sm text-[var(--dim)]">还没有记录，故事马上开始。</p>;
  return (
    <ol className="relative space-y-3 border-l-2 border-dashed border-[var(--border)] pl-5">
      {shown.map((l) => (
        <li key={l.id} className="relative">
          <span className="absolute -left-[27px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--surface)] text-[10px]">
            {LOG_ICON[l.kind]}
          </span>
          <p className="text-[11px] font-medium text-[var(--dim)]">
            第 {l.day} 天 · {l.clock}
          </p>
          <p className="text-sm leading-relaxed">{l.text}</p>
        </li>
      ))}
    </ol>
  );
}

/* ---------------- main app ---------------- */

type Tab = "observe" | "adventure" | "games" | "diary";

export function App() {
  const [world, setWorld] = useState<World | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>("observe");
  const [hearts, setHearts] = useState<number[]>([]);
  const [notice, setNotice] = useState("");
  const lastSaved = useRef<string>("");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stateQuery = useQuery({ queryKey: ["world-state"], queryFn: () => api.getState({}) });
  const saveMutation = useMutation({
    mutationFn: (data: string) => api.saveState({ data }),
    onError: () => setNotice("保存失败，检查一下网络再试试。"),
  });
  const resetMutation = useMutation({
    mutationFn: () => api.resetState({}),
    onError: () => setNotice("清空失败，请再试一次。"),
  });

  // initial load (+ offline progress)
  useEffect(() => {
    if (loaded || stateQuery.data === undefined) return;
    let w: World | null = null;
    if (stateQuery.data.data) {
      try {
        w = JSON.parse(stateQuery.data.data) as World;
      } catch {
        w = null;
      }
    }
    if (w) {
      const elapsedMin = Math.floor((Date.now() - (w.lastSeen || Date.now())) / 60000);
      if (elapsedMin >= 90) {
        const steps = Math.min(6, Math.floor(elapsedMin / 90));
        let next = w;
        for (let i = 0; i < steps; i++) next = advance(next, 90, true);
        next = pushLog(
          next,
          `你不在的这段时间，${w.profile.name}自己把日子过得好好的，还给你留了个小小的惊喜。`,
          "system",
        );
        next = { ...next, bubble: `你回来啦！我刚刚${activityOf(next.activity).label}，正想你呢。` };
        w = next;
      }
      lastSaved.current = stateQuery.data.data ?? "";
    }
    setWorld(w);
    setLoaded(true);
  }, [stateQuery.data, loaded]);

  // debounced persistence
  useEffect(() => {
    if (!loaded || !world) return;
    const json = JSON.stringify({ ...world, lastSeen: Date.now() });
    if (json === lastSaved.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      lastSaved.current = json;
      saveMutation.mutate(json);
    }, 600);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, loaded]);

  // auto-observe tick
  const autoOn = world?.autoObserve ?? false;
  useEffect(() => {
    if (!autoOn || !world) return;
    const t = setInterval(() => {
      setWorld((prev) => (prev ? advance(prev, 30) : prev));
    }, 12000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOn, !!world]);

  const update = (fn: (w: World) => World) => setWorld((prev) => (prev ? fn(prev) : prev));

  const burstHearts = () => {
    const ids = [Date.now(), Date.now() + 1, Date.now() + 2];
    setHearts((h) => [...h, ...ids]);
    setTimeout(() => setHearts((h) => h.filter((x) => !ids.includes(x))), 1200);
  };

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <p className="text-sm text-[var(--dim)]">正在打开观察窗…</p>
      </div>
    );
  }

  if (!world) {
    return (
      <Setup
        onCreate={(profile, example) => {
          const w = newWorld(profile, example);
          lastSaved.current = "";
          setWorld(w);
          setTab("observe");
        }}
      />
    );
  }

  const { profile, stats } = world;
  const hour = Math.floor(world.minute / 60);
  const act = activityOf(world.activity);
  const level = levelOf(stats.xp);

  const interact = (kind: string) => {
    burstHearts();
    update((w) => {
      const name = w.profile.name;
      let next = w;
      const s = { ...w.stats };
      if (kind === "pat") {
        s.mood = clamp(s.mood + 6);
        s.affection = clamp(s.affection + 3);
        next = { ...w, stats: s, bubble: pick(["嘿嘿，再摸一下嘛。", "头顶暖暖的，好舒服。", "被你摸头的时候最开心了。"]) };
        next = pushLog(next, `你摸了摸${name}的头，${name}开心地眯起眼睛。`, "interact");
      } else if (kind === "snack") {
        if (s.coins < 5) {
          return { ...w, bubble: "星币不够啦，去冒险或玩游戏赚一点吧。" };
        }
        s.coins -= 5;
        s.fullness = clamp(s.fullness + 14);
        s.mood = clamp(s.mood + 5);
        s.affection = clamp(s.affection + 2);
        next = { ...w, stats: s, bubble: `是${w.profile.favorite}！你怎么知道我想吃这个？` };
        next = pushLog(next, `你给${name}投喂了${w.profile.favorite}，吃得心满意足。`, "interact");
      } else if (kind === "read") {
        s.mood = clamp(s.mood + 5);
        s.energy = clamp(s.energy - 3);
        s.affection = clamp(s.affection + 3);
        next = { ...w, stats: s, activity: "read", bubble: "这一页你来念，我负责听。" };
        next = pushLog(next, `你和${name}一起读了一会儿书，读到好笑的地方一起笑出声。`, "interact");
      } else if (kind === "nap") {
        s.energy = clamp(s.energy + 16);
        s.mood = clamp(s.mood + 4);
        next = { ...w, stats: s, activity: "nap", bubble: "那我眯一会儿，你要在旁边哦。" };
        next = pushLog(next, `${name}靠着你打了个盹，醒来精神多了。`, "interact");
      }
      return gain(next, 0, 4);
    });
  };

  const chat = (topic: string) => {
    burstHearts();
    update((w) => {
      const name = w.profile.name;
      const replies: Record<string, string[]> = {
        happy: [
          `今天心情有 ${w.stats.mood} 分！${w.stats.mood >= 70 ? "因为你在呀。" : "再陪我一会儿就满分啦。"}`,
          `刚刚${activityOf(w.activity).label}的时候，想到你就很开心。`,
        ],
        adventure: [
          `想去${NODES[Math.min(w.completed.length, NODES.length - 1)]?.name ?? "远方"}看看，听说那里特别美。`,
          "只要和你一起，去哪儿都算冒险。",
        ],
        secret: [
          `偷偷告诉你，我把最喜欢的${w.profile.favorite}藏在抽屉第二层了。`,
          "其实我每天都会数一遍我们的纪念品，数完就很安心。",
        ],
        dream: [
          `昨晚梦见我们在${w.profile.home}的屋顶上看流星，还许了同一个愿。`,
          "梦见一条会飞的河，河里游着发光的鱼。",
        ],
      };
      const reply = pick(replies[topic] ?? replies.happy!);
      const s = { ...w.stats, mood: clamp(w.stats.mood + 3), affection: clamp(w.stats.affection + 2) };
      let next: World = { ...w, stats: s, bubble: reply };
      next = pushLog(next, `你和${name}聊了会儿天：${reply}`, "interact");
      return gain(next, 0, 3);
    });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-2xl px-4 pb-32 pt-3">
        {/* status strip */}
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[var(--teal)] px-3 py-1.5 font-semibold text-[#f4efe4]">
            第 {world.day} 天 · {fmtClock(world.minute)}
          </span>
          <span className="rounded-full bg-[var(--surface)] px-3 py-1.5 font-semibold border border-[var(--border)]">
            ⭐ Lv.{level}
          </span>
          <span className="rounded-full bg-[var(--surface)] px-3 py-1.5 font-semibold border border-[var(--border)]">
            🪙 {stats.coins} 星币
          </span>
          <span className="rounded-full bg-[var(--surface)] px-3 py-1.5 font-semibold border border-[var(--border)]">
            💗 好感 {stats.affection}
          </span>
          {world.example && (
            <span className="rounded-full bg-[#ffe3d6] px-3 py-1.5 font-semibold text-[#9a4a2f]">示例角色 · 可在日记页清空</span>
          )}
        </div>
        {notice && (
          <p role="status" className="mb-3 rounded-xl bg-[#ffe3d6] px-3 py-2 text-sm text-[#9a4a2f]">
            {notice}
          </p>
        )}

        {tab === "observe" && (
          <section className="anim-pop">
            {/* observation window */}
            <div className="relative overflow-hidden rounded-[28px] border-4 border-[var(--teal)]/80 shadow-xl" style={{ height: 340 }}>
              <SceneBackdrop scene={act.scene} hour={hour} />
              <div className="absolute left-3 top-3 rounded-full bg-black/35 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                {profile.home} · 正在{act.label}
              </div>
              <button
                type="button"
                aria-label={`朗读${profile.name}的话`}
                onClick={() => speak(`${profile.name}说：${world.bubble}`)}
                className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-lg text-white backdrop-blur-sm"
              >
                🔊
              </button>
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2">
                <div className="anim-floaty relative">
                  <Avatar profile={profile} size={168} happy={stats.mood >= 55} />
                  {hearts.map((id, i) => (
                    <span
                      key={id}
                      className="heart-particle absolute text-xl"
                      style={{ left: `${30 + i * 22}%`, top: "6%" }}
                      aria-hidden
                    >
                      💗
                    </span>
                  ))}
                </div>
              </div>
              <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-black/45 px-4 py-3 text-white backdrop-blur-sm">
                <p className="text-xs font-semibold text-[#ffd166]">{profile.name} · {profile.personality}</p>
                <p className="mt-0.5 text-[15px] leading-snug">{world.bubble}</p>
              </div>
            </div>

            {/* stats */}
            <div className="mt-4 space-y-2 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
              <StatBar label="心情" value={stats.mood} color="#ff7a59" icon="😊" />
              <StatBar label="精力" value={stats.energy} color="#57b368" icon="⚡" />
              <StatBar label="饱腹" value={stats.fullness} color="#e9a13b" icon="🍞" />
              <div className="flex items-center gap-2 pt-1">
                <span className="w-14 shrink-0 text-xs text-[var(--dim)]">⭐ 经验</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]/60">
                  <div className="h-full rounded-full bg-[#7c5cd6] transition-all duration-500" style={{ width: `${stats.xp % 100}%` }} />
                </div>
                <span className="w-12 whitespace-nowrap text-right text-xs font-semibold">{stats.xp % 100}/100</span>
              </div>
              {(stats.fullness < 30 || stats.energy < 30) && (
                <p className="pt-1 text-xs text-[#c05a2e]">
                  {stats.fullness < 30 ? `${profile.name}有点饿了，投喂一下吧。` : `${profile.name}有点累了，陪它小憩一会儿吧。`}
                </p>
              )}
            </div>

            {/* interactions */}
            <div className="mt-4 grid grid-cols-4 gap-2">
              {[
                { id: "pat", label: "摸摸头", icon: "🫳" },
                { id: "snack", label: "投喂 · 5币", icon: "🍮" },
                { id: "read", label: "一起看书", icon: "📖" },
                { id: "nap", label: "陪它小憩", icon: "💤" },
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  aria-label={b.label}
                  onClick={() => interact(b.id)}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-[var(--surface)] px-1 py-3 text-xs font-medium shadow-sm transition active:scale-95"
                >
                  <span className="text-2xl" aria-hidden>{b.icon}</span>
                  {b.label}
                </button>
              ))}
            </div>

            {/* chat */}
            <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
              <h2 className="font-display text-base">和{profile.name}聊聊天</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <Chip label="问它今天开心吗" onClick={() => chat("happy")}>今天开心吗？</Chip>
                <Chip label="问它想去哪冒险" onClick={() => chat("adventure")}>想去哪冒险？</Chip>
                <Chip label="让它讲个小秘密" onClick={() => chat("secret")}>讲个小秘密</Chip>
                <Chip label="问它昨晚梦见什么" onClick={() => chat("dream")}>昨晚梦见什么？</Chip>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-label="推进时间半小时"
                  onClick={() => update((w) => advance(w, 30))}
                  className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white shadow transition active:scale-95"
                >
                  ⏩ 推进时间
                </button>
                <button
                  type="button"
                  aria-label={world.autoObserve ? "暂停自动观察" : "开始自动观察"}
                  aria-pressed={world.autoObserve}
                  onClick={() => update((w) => ({ ...w, autoObserve: !w.autoObserve }))}
                  className="rounded-full border border-[var(--border)] bg-[var(--surface2)] px-4 py-2.5 text-sm font-medium"
                >
                  {world.autoObserve ? "👀 自动观察中 · 点暂停" : "▶ 开始自动观察"}
                </button>
              </div>
              <p className="mt-2 text-xs text-[var(--dim)]">自动观察开启时，{profile.name}会自己过日子，活动和心情都会慢慢变化。</p>
            </div>

            {/* recent timeline */}
            <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
              <h2 className="font-display text-base">生活时间线</h2>
              <div className="mt-3">
                <Timeline logs={world.logs} limit={6} />
              </div>
            </div>
          </section>
        )}

        {tab === "adventure" && (
          <Adventure world={world} update={update} onNotice={setNotice} />
        )}

        {tab === "games" && <Games world={world} update={update} />}

        {tab === "diary" && (
          <Diary
            world={world}
            update={update}
            onClear={() => {
              stopSpeak();
              resetMutation.mutate();
              lastSaved.current = "";
              setWorld(null);
              setTab("observe");
            }}
          />
        )}
      </main>

      {/* bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-safe backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-4">
          {(
            [
              { id: "observe", label: "观察", icon: "👀" },
              { id: "adventure", label: "冒险地图", icon: "🗺️" },
              { id: "games", label: "小游戏", icon: "🎮" },
              { id: "diary", label: "日记", icon: "📔" },
            ] as { id: Tab; label: string; icon: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-label={t.label}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                tab === t.id ? "text-[var(--accent)]" : "text-[var(--dim)]"
              }`}
            >
              <span className="text-[22px] leading-none" aria-hidden>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

/* ---------------- adventure ---------------- */

function Adventure({
  world, update, onNotice,
}: {
  world: World;
  update: (fn: (w: World) => World) => void;
  onNotice: (s: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [result, setResult] = useState<{ node: MapNode; choice: NodeChoice; first: boolean } | null>(null);
  const unlockedCount = Math.min(NODES.length, world.completed.length + 1);
  const openNode = NODES.find((n) => n.id === openId) ?? null;

  const choose = (node: MapNode, choice: NodeChoice) => {
    const first = !world.completed.includes(node.id);
    const coins = first ? choice.coins : Math.ceil(choice.coins / 2);
    const xp = first ? choice.xp : Math.ceil(choice.xp / 2);
    update((w) => {
      let next: World = {
        ...w,
        stats: { ...w.stats, mood: clamp(w.stats.mood + choice.mood), affection: clamp(w.stats.affection + 2), energy: clamp(w.stats.energy - 6) },
        completed: first ? [...w.completed, node.id] : w.completed,
        bubble: `刚刚在${node.name}的冒险，我会记很久很久。`,
      };
      if (first && choice.souvenir && !w.souvenirs.some((s) => s.name === choice.souvenir)) {
        next = { ...next, souvenirs: [...next.souvenirs, { name: choice.souvenir, from: node.name, day: w.day }] };
      }
      next = gain(next, coins, xp);
      next = pushLog(next, `在${node.name}：${choice.outcome.replaceAll("{name}", w.profile.name)}（+${coins} 星币）`, "adventure");
      return advance(next, 60, true);
    });
    setResult({ node, choice: { ...choice, coins, xp }, first });
    if (world.voiceOn) speak(choice.outcome.replaceAll("{name}", world.profile.name));
  };

  if (openNode) {
    const done = world.completed.includes(openNode.id);
    return (
      <section className="anim-pop">
        <button
          type="button"
          aria-label="返回冒险地图"
          onClick={() => {
            stopSpeak();
            setOpenId(null);
            setResult(null);
          }}
          className="mb-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium"
        >
          ← 返回地图
        </button>
        {/* CG scene card */}
        <div
          className="relative overflow-hidden rounded-[28px] border-4 border-[var(--teal)]/80 shadow-xl"
          style={{ height: 380, background: `linear-gradient(180deg, ${openNode.sky[0]} 0%, ${openNode.sky[1]} 100%)` }}
        >
          <MotifArt motif={openNode.motif} />
          <div className="absolute left-3 top-3 rounded-full bg-black/35 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {openNode.tag} · {openNode.name}
            {done ? " · 已完成" : ""}
          </div>
          <button
            type="button"
            aria-label="语音朗读这段冒险"
            onClick={() => speak(`${openNode.name}。${openNode.desc}${result ? result.choice.outcome.replaceAll("{name}", world.profile.name) : openNode.event}`)}
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-lg text-white backdrop-blur-sm"
          >
            🔊
          </button>
          <div className="absolute bottom-28 left-1/2 -translate-x-1/2">
            <div className="anim-floaty">
              <Avatar profile={world.profile} size={158} happy />
            </div>
          </div>
          <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-black/50 px-4 py-3 text-white backdrop-blur-sm">
            <p className="text-xs font-semibold text-[#ffd166]">
              {result ? world.profile.name : openNode.name}
            </p>
            <p className="mt-0.5 text-[15px] leading-relaxed">
              {result ? result.choice.outcome.replaceAll("{name}", world.profile.name) : openNode.event}
            </p>
            {result && (
              <p className="mt-1.5 text-xs text-[#a8e6cf]">
                获得 🪙 {result.choice.coins} 星币 · ⭐ {result.choice.xp} 经验
                {result.first && result.choice.souvenir ? ` · 🎁 纪念品「${result.choice.souvenir}」` : ""}
                {!result.first ? "（重游奖励减半）" : ""}
              </p>
            )}
          </div>
        </div>

        <p className="mt-3 px-1 text-sm text-[var(--dim)]">{openNode.desc}</p>

        {!result ? (
          <div className="mt-3 space-y-2">
            <h2 className="font-display px-1 text-base">{world.profile.name}看向你：「我们怎么做？」</h2>
            {openNode.choices.map((c) => (
              <button
                key={c.label}
                type="button"
                aria-label={c.label}
                onClick={() => choose(openNode, c)}
                className="w-full rounded-2xl bg-[var(--surface)] px-4 py-3.5 text-left text-[15px] font-medium shadow-sm transition active:scale-[0.98]"
              >
                {c.label}
                <span className="mt-0.5 block text-xs font-normal text-[var(--dim)]">
                  🪙 {done ? Math.ceil(c.coins / 2) : c.coins} · ⭐ {done ? Math.ceil(c.xp / 2) : c.xp}
                  {!done && c.souvenir ? ` · 可能获得「${c.souvenir}」` : ""}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              aria-label="回到地图继续冒险"
              onClick={() => {
                stopSpeak();
                setOpenId(null);
                setResult(null);
                const idx = NODES.findIndex((n) => n.id === openNode.id);
                if (result.first && idx === NODES.length - 1) onNotice("🎉 你陪它走完了整条冒险之路！可以随时重游任意一站。");
              }}
              className="rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white shadow transition active:scale-95"
            >
              🗺️ 回到地图
            </button>
            <button
              type="button"
              aria-label="再朗读一遍结果"
              onClick={() => speak(result.choice.outcome.replaceAll("{name}", world.profile.name))}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-medium"
            >
              🔊 再听一遍
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="anim-pop">
      <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="font-display text-lg">出门冒险地图</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          和{world.profile.name}沿着小路一站站走下去。已完成 {world.completed.length} / {NODES.length} 站，点亮的站点可以随时重游。
        </p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--border)]/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#57b368] to-[#ffd166] transition-all duration-500"
            style={{ width: `${(world.completed.length / NODES.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="relative mt-2 px-2 py-4">
        <div className="absolute bottom-6 left-1/2 top-6 -translate-x-1/2 border-l-[3px] border-dashed border-[var(--dim)]/50" aria-hidden />
        <div className="relative space-y-5">
          {NODES.map((node, i) => {
            const done = world.completed.includes(node.id);
            const unlocked = i < unlockedCount;
            const left = i % 2 === 0;
            return (
              <div key={node.id} className={`flex ${left ? "justify-start" : "justify-end"}`}>
                <button
                  type="button"
                  disabled={!unlocked}
                  aria-label={unlocked ? `前往${node.name}` : `${node.name}尚未解锁`}
                  onClick={() => setOpenId(node.id)}
                  className={`w-[72%] rounded-3xl p-3.5 text-left shadow-sm transition active:scale-[0.98] ${
                    unlocked ? "bg-[var(--surface)]" : "bg-[var(--surface2)] opacity-60"
                  }`}
                >
                  <span
                    className="flex h-16 items-end justify-between rounded-2xl px-3 pb-2"
                    style={{ background: `linear-gradient(135deg, ${node.sky[0]}, ${node.sky[1]})` }}
                  >
                    <span className="text-2xl" aria-hidden>
                      {done ? "✅" : unlocked ? "📍" : "🔒"}
                    </span>
                    <span className="rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-medium text-white">{node.tag}</span>
                  </span>
                  <span className="font-display mt-2 block text-[15px]">{node.name}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--dim)]">
                    {unlocked ? node.desc : "完成前一站后解锁这里的故事。"}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
      {world.completed.length === NODES.length && (
        <p className="rounded-2xl bg-[#fff3d6] px-4 py-3 text-center text-sm font-medium text-[#8a5a12]">
          🎉 整条冒险之路都走完啦！纪念品都收在日记页里，随时可以重游。
        </p>
      )}
    </section>
  );
}

/* ---------------- games ---------------- */

function Games({ world, update }: { world: World; update: (fn: (w: World) => World) => void }) {
  const [game, setGame] = useState<"menu" | "rps" | "memory" | "stars">("menu");

  const reward = (coins: number, xp: number, logText: string, patch?: Partial<World["games"]>) => {
    update((w) => {
      let next: World = {
        ...w,
        games: { ...w.games, ...patch, totalPlays: w.games.totalPlays + 1 },
        stats: { ...w.stats, mood: clamp(w.stats.mood + 4), affection: clamp(w.stats.affection + 1) },
      };
      next = gain(next, coins, xp);
      next = pushLog(next, logText, "game");
      return next;
    });
  };

  if (game === "menu") {
    const cards = [
      { id: "rps" as const, icon: "✊", name: "猜拳对决", desc: `和${world.profile.name}石头剪刀布，赢了得星币`, record: `胜场 ${world.games.rpsWins} / ${world.games.rpsPlays} 局` },
      { id: "memory" as const, icon: "🃏", name: "记忆翻牌", desc: "翻开卡牌，找出全部 6 对相同图案", record: world.games.memoryBest ? `最佳 ${world.games.memoryBest} 步` : "还没玩过" },
      { id: "stars" as const, icon: "⭐", name: "接星星", desc: "15 秒内点中尽可能多的星星", record: world.games.starsBest ? `最佳 ${world.games.starsBest} 颗` : "还没玩过" },
    ];
    return (
      <section className="anim-pop">
        <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
          <h2 className="font-display text-lg">互动小游戏</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">
            和{world.profile.name}一起玩，奖励星币和经验。已一起玩过 {world.games.totalPlays} 局。
          </p>
        </div>
        <div className="mt-3 space-y-3">
          {cards.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-label={`玩${c.name}`}
              onClick={() => setGame(c.id)}
              className="flex w-full items-center gap-4 rounded-3xl bg-[var(--surface)] p-4 text-left shadow-sm transition active:scale-[0.98]"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface2)] text-3xl" aria-hidden>
                {c.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-display block text-base">{c.name}</span>
                <span className="mt-0.5 block text-sm text-[var(--dim)]">{c.desc}</span>
                <span className="mt-1 block text-xs font-medium text-[var(--accent)]">{c.record}</span>
              </span>
              <span className="text-xl text-[var(--dim)]" aria-hidden>›</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="anim-pop">
      <button
        type="button"
        aria-label="返回小游戏列表"
        onClick={() => setGame("menu")}
        className="mb-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium"
      >
        ← 小游戏列表
      </button>
      {game === "rps" && <RpsGame world={world} reward={reward} />}
      {game === "memory" && <MemoryGame world={world} reward={reward} />}
      {game === "stars" && <StarsGame world={world} reward={reward} />}
    </section>
  );
}

type RewardFn = (coins: number, xp: number, logText: string, patch?: Partial<World["games"]>) => void;

function RpsGame({ world, reward }: { world: World; reward: RewardFn }) {
  const hands = [
    { id: "rock", label: "石头", icon: "✊" },
    { id: "scissors", label: "剪刀", icon: "✌️" },
    { id: "paper", label: "布", icon: "✋" },
  ] as const;
  const beats: Record<string, string> = { rock: "scissors", scissors: "paper", paper: "rock" };
  const [mine, setMine] = useState<string | null>(null);
  const [theirs, setTheirs] = useState<string | null>(null);
  const [msg, setMsg] = useState(`「来猜拳吧，赢了有星币哦！」${world.profile.name}已经把手背到身后了。`);
  const [streak, setStreak] = useState(0);

  const play = (id: string) => {
    const opp = pick(hands).id;
    setMine(id);
    setTheirs(opp);
    const myLabel = hands.find((h) => h.id === id)?.label ?? id;
    const oppLabel = hands.find((h) => h.id === opp)?.label ?? opp;
    if (id === opp) {
      setMsg(`都是${myLabel}，平局！${world.profile.name}笑得直晃：「再来再来！」`);
      reward(2, 3, `和${world.profile.name}猜拳打成平局，气氛超好。`, { rpsPlays: world.games.rpsPlays + 1 });
    } else if (beats[id] === opp) {
      const s = streak + 1;
      setStreak(s);
      setMsg(`你的${myLabel}赢了${oppLabel}！${world.profile.name}鼓起脸：「哼，下次一定赢回来。」${s >= 2 ? `（${s} 连胜！）` : ""}`);
      reward(8 + s * 2, 8, `猜拳赢了${world.profile.name}${s >= 2 ? `，达成 ${s} 连胜` : ""}。`, {
        rpsPlays: world.games.rpsPlays + 1,
        rpsWins: world.games.rpsWins + 1,
      });
    } else {
      setStreak(0);
      setMsg(`${world.profile.name}的${oppLabel}赢了你的${myLabel}！它开心地转了个圈。`);
      reward(1, 4, `猜拳输给了${world.profile.name}，它开心地转了个圈。`, { rpsPlays: world.games.rpsPlays + 1 });
    }
  };

  const iconOf = (id: string | null) => hands.find((h) => h.id === id)?.icon ?? "❓";
  return (
    <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <h2 className="font-display text-lg">猜拳对决</h2>
      <div className="mt-4 flex items-center justify-around">
        <div className="text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--surface2)] text-5xl">{iconOf(mine)}</div>
          <p className="mt-1.5 text-xs text-[var(--dim)]">你</p>
        </div>
        <span className="font-display text-xl text-[var(--dim)]">VS</span>
        <div className="text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--surface2)] text-5xl">{iconOf(theirs)}</div>
          <p className="mt-1.5 text-xs text-[var(--dim)]">{world.profile.name}</p>
        </div>
      </div>
      <p className="mt-4 min-h-10 text-center text-sm leading-relaxed" role="status">{msg}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {hands.map((h) => (
          <button
            key={h.id}
            type="button"
            aria-label={`出${h.label}`}
            onClick={() => play(h.id)}
            className="flex flex-col items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] py-3.5 text-sm font-medium transition active:scale-95"
          >
            <span className="text-3xl" aria-hidden>{h.icon}</span>
            {h.label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-[var(--dim)]">胜场 {world.games.rpsWins} / {world.games.rpsPlays} 局 · 连胜奖励更多星币</p>
    </div>
  );
}

const MEMORY_SYMBOLS = ["★", "♥", "♣", "◆", "●", "▲"];
function shuffledDeck() {
  const deck = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS].map((s, i) => ({ key: i, symbol: s }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

function MemoryGame({ world, reward }: { world: World; reward: RewardFn }) {
  const [deck, setDeck] = useState(shuffledDeck);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [done, setDone] = useState(false);
  const busy = useRef(false);

  const flip = (idx: number) => {
    if (busy.current || open.includes(idx) || matched.includes(idx) || done) return;
    const nextOpen = [...open, idx];
    setOpen(nextOpen);
    if (nextOpen.length === 2) {
      const [a, b] = nextOpen as [number, number];
      const newMoves = moves + 1;
      setMoves(newMoves);
      if (deck[a]?.symbol === deck[b]?.symbol) {
        const newMatched = [...matched, a, b];
        setMatched(newMatched);
        setOpen([]);
        if (newMatched.length === deck.length) {
          setDone(true);
          const coins = Math.max(12, 42 - newMoves * 2);
          const best = world.games.memoryBest === null ? newMoves : Math.min(world.games.memoryBest, newMoves);
          reward(coins, 16, `和${world.profile.name}玩记忆翻牌，${newMoves} 步全部配对成功。`, { memoryBest: best });
        }
      } else {
        busy.current = true;
        setTimeout(() => {
          setOpen([]);
          busy.current = false;
        }, 750);
      }
    }
  };

  const restart = () => {
    setDeck(shuffledDeck());
    setOpen([]);
    setMatched([]);
    setMoves(0);
    setDone(false);
  };

  return (
    <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg">记忆翻牌</h2>
        <span className="text-sm text-[var(--dim)]">
          步数 {moves} · 已配对 {matched.length / 2}/6
        </span>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">{world.profile.name}在旁边小声提示：「记住图案的位置哦。」</p>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {deck.map((card, idx) => {
          const faceUp = open.includes(idx) || matched.includes(idx);
          return (
            <button
              key={card.key}
              type="button"
              aria-label={faceUp ? `卡牌 ${card.symbol}` : `翻开第 ${idx + 1} 张卡牌`}
              onClick={() => flip(idx)}
              className={`flex aspect-[3/4] items-center justify-center rounded-2xl text-3xl font-bold transition active:scale-95 ${
                matched.includes(idx)
                  ? "bg-[#d8f5e7] text-[#2e7d5b]"
                  : faceUp
                    ? "bg-[#fff3d6] text-[#b8791a]"
                    : "bg-[var(--teal)] text-[#ffd166]"
              }`}
            >
              {faceUp ? card.symbol : "?"}
            </button>
          );
        })}
      </div>
      {done && (
        <p className="mt-4 rounded-2xl bg-[#d8f5e7] px-4 py-3 text-center text-sm font-medium text-[#2e7d5b]" role="status">
          🎉 全部配对成功！{moves} 步完成，奖励已发放。
        </p>
      )}
      <button
        type="button"
        aria-label="重新开始记忆翻牌"
        onClick={restart}
        className="mt-4 w-full rounded-full bg-[var(--accent)] py-3 text-sm font-semibold text-white shadow transition active:scale-[0.98]"
      >
        🔀 洗牌重开
      </button>
      {world.games.memoryBest !== null && (
        <p className="mt-2 text-center text-xs text-[var(--dim)]">最佳成绩 {world.games.memoryBest} 步</p>
      )}
    </div>
  );
}

function StarsGame({ world, reward }: { world: World; reward: RewardFn }) {
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const scoreRef = useRef(0);

  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          setPhase("done");
          const finalScore = scoreRef.current;
          reward(finalScore * 2, Math.min(20, 4 + finalScore), `和${world.profile.name}玩接星星，15 秒接住了 ${finalScore} 颗。`, {
            starsBest: Math.max(world.games.starsBest, finalScore),
          });
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(15);
    setPos({ x: 20 + Math.random() * 60, y: 20 + Math.random() * 60 });
    setPhase("playing");
  };

  const hit = () => {
    scoreRef.current += 1;
    setScore(scoreRef.current);
    setPos({ x: 8 + Math.random() * 84, y: 10 + Math.random() * 78 });
  };

  return (
    <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg">接星星</h2>
        <span className="text-sm text-[var(--dim)]">
          {phase === "playing" ? `⏱ ${timeLeft} 秒 · ⭐ ${score}` : `最佳 ${world.games.starsBest} 颗`}
        </span>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">星星会到处闪现，15 秒内点中越多越好，{world.profile.name}在旁边给你加油。</p>
      <div
        className="relative mt-4 overflow-hidden rounded-3xl"
        style={{ height: 320, background: "linear-gradient(180deg,#1d2b53,#3a4a7a)" }}
      >
        {[[14, 18], [82, 12], [30, 70], [66, 82], [48, 30], [90, 55]].map(([x, y], i) => (
          <span key={i} className="absolute rounded-full bg-white/70" style={{ left: `${x}%`, top: `${y}%`, width: 3, height: 3 }} aria-hidden />
        ))}
        {phase === "playing" && (
          <button
            type="button"
            aria-label="点中这颗星星"
            onClick={hit}
            className="absolute flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-5xl transition-all duration-150"
            style={{ left: `${pos.x}%`, top: `${pos.y}%`, filter: "drop-shadow(0 0 12px rgba(255,209,102,.9))" }}
          >
            ⭐
          </button>
        )}
        {phase !== "playing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
            {phase === "done" ? (
              <>
                <p className="font-display text-2xl">接住了 {score} 颗星星！</p>
                <p className="text-sm text-white/80">奖励 🪙 {score * 2} 星币已发放。{world.profile.name}把星星都收进了小罐子。</p>
              </>
            ) : (
              <p className="text-sm text-white/85">准备好了吗？星星马上开始闪现。</p>
            )}
            <button
              type="button"
              aria-label={phase === "done" ? "再玩一次接星星" : "开始接星星"}
              onClick={start}
              className="rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white shadow transition active:scale-95"
            >
              {phase === "done" ? "⭐ 再玩一次" : "⭐ 开始游戏"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- diary / settings ---------------- */

function Diary({
  world, update, onClear,
}: {
  world: World;
  update: (fn: (w: World) => World) => void;
  onClear: () => void;
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [editName, setEditName] = useState(world.profile.name);
  const [editFav, setEditFav] = useState(world.profile.favorite);
  const [savedMsg, setSavedMsg] = useState("");

  const saveProfile = () => {
    const name = editName.trim();
    if (!name) {
      setSavedMsg("名字不能为空哦。");
      return;
    }
    update((w) => ({
      ...w,
      profile: { ...w.profile, name, favorite: editFav.trim() || w.profile.favorite },
    }));
    setSavedMsg("已保存，它对新名字很满意。");
  };

  return (
    <section className="anim-pop space-y-4">
      <div className="flex items-center gap-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
        <div className="shrink-0 rounded-3xl bg-[var(--surface2)] p-1">
          <Avatar profile={world.profile} size={84} happy />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-lg">
            {world.profile.name}
            <span className="ml-2 text-sm font-medium text-[var(--dim)]">
              {KINDS.find((k) => k.id === world.profile.kind)?.label}
            </span>
          </h2>
          <p className="mt-0.5 text-sm text-[var(--dim)]">
            {world.profile.personality} · 住在{world.profile.home} · 最爱{world.profile.favorite}
          </p>
          <p className="mt-1 text-xs text-[var(--dim)]">
            一起生活第 {world.day} 天 · Lv.{levelOf(world.stats.xp)} · 好感 {world.stats.affection} · 冒险 {world.completed.length}/{NODES.length} 站
          </p>
        </div>
      </div>

      <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
        <h3 className="font-display text-base">🎁 纪念品收藏（{world.souvenirs.length}）</h3>
        {world.souvenirs.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">还没有纪念品，去冒险地图走一站，选对路线就能带回纪念品。</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {world.souvenirs.map((s) => (
              <div key={s.name} className="rounded-2xl bg-[var(--surface2)] px-3 py-2.5">
                <p className="text-sm font-semibold">✨ {s.name}</p>
                <p className="mt-0.5 text-xs text-[var(--dim)]">{s.from} · 第 {s.day} 天获得</p>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-[var(--surface2)] px-2 py-3">
            <p className="font-display text-lg">{world.games.totalPlays}</p>
            <p className="text-xs text-[var(--dim)]">一起玩的局数</p>
          </div>
          <div className="rounded-2xl bg-[var(--surface2)] px-2 py-3">
            <p className="font-display text-lg">{world.games.memoryBest ?? "—"}</p>
            <p className="text-xs text-[var(--dim)]">翻牌最佳步数</p>
          </div>
          <div className="rounded-2xl bg-[var(--surface2)] px-2 py-3">
            <p className="font-display text-lg">{world.games.starsBest}</p>
            <p className="text-xs text-[var(--dim)]">接星星最佳</p>
          </div>
        </div>
      </div>

      <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
        <h3 className="font-display text-base">📔 完整日记</h3>
        <div className="mt-3 max-h-[420px] overflow-y-auto pr-1">
          <Timeline logs={world.logs} />
        </div>
      </div>

      <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
        <h3 className="font-display text-base">设置</h3>
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="edit-name" className="text-sm font-medium">它的名字</label>
            <input
              id="edit-name"
              aria-label="它的名字"
              value={editName}
              maxLength={12}
              onChange={(e) => setEditName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-[15px] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <label htmlFor="edit-fav" className="text-sm font-medium">最喜欢的食物 / 东西</label>
            <input
              id="edit-fav"
              aria-label="最喜欢的食物或东西"
              value={editFav}
              maxLength={16}
              onChange={(e) => setEditFav(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-[15px] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <p className="text-sm font-medium">性格</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {PERSONALITIES.map((p) => (
                <Chip
                  key={p}
                  label={`性格 ${p}`}
                  active={world.profile.personality === p}
                  onClick={() => update((w) => ({ ...w, profile: { ...w.profile, personality: p } }))}
                >
                  {p}
                </Chip>
              ))}
            </div>
          </div>
          <button
            type="button"
            aria-label="保存资料修改"
            onClick={saveProfile}
            className="rounded-full bg-[var(--teal)] px-5 py-2.5 text-sm font-semibold text-[#f4efe4] transition active:scale-95"
          >
            保存修改
          </button>
          {savedMsg && <p role="status" className="text-sm text-[var(--dim)]">{savedMsg}</p>}

          <div className="flex flex-wrap gap-2 pt-1">
            <Chip
              label="冒险结果自动语音朗读开关"
              active={world.voiceOn}
              onClick={() => update((w) => ({ ...w, voiceOn: !w.voiceOn }))}
            >
              🔊 冒险自动朗读：{world.voiceOn ? "开" : "关"}
            </Chip>
            <Chip
              label="自动观察开关"
              active={world.autoObserve}
              onClick={() => update((w) => ({ ...w, autoObserve: !w.autoObserve }))}
            >
              👀 自动观察：{world.autoObserve ? "开" : "关"}
            </Chip>
          </div>
        </div>

        <div className="mt-5 border-t border-dashed border-[var(--border)] pt-4">
          {!confirmClear ? (
            <button
              type="button"
              aria-label="清空全部数据"
              onClick={() => setConfirmClear(true)}
              className="rounded-full border border-[#e0a193] px-5 py-2.5 text-sm font-medium text-[#c05a2e]"
            >
              🗑️ 清空全部数据
            </button>
          ) : (
            <div className="rounded-2xl bg-[#ffe9e2] p-3.5">
              <p className="text-sm text-[#9a4a2f]">
                确定要清空吗？{world.profile.name}、日记、纪念品和全部进度都会被删除，回到首次创建。
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  aria-label="确认清空全部数据"
                  onClick={onClear}
                  className="rounded-full bg-[#d64f2e] px-5 py-2.5 text-sm font-semibold text-white transition active:scale-95"
                >
                  确认清空
                </button>
                <button
                  type="button"
                  aria-label="取消清空"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-medium"
                >
                  再想想
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------- setup ---------------- */

function Setup({ onCreate }: { onCreate: (profile: Profile, example: boolean) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("cat");
  const [personality, setPersonality] = useState(PERSONALITIES[0]!);
  const [color, setColor] = useState<ColorKey>("peach");
  const [favorite, setFavorite] = useState("");
  const [home, setHome] = useState(HOMES[0]!);
  const [error, setError] = useState("");

  const preview: Profile = {
    name: name.trim() || "小伙伴",
    kind,
    personality,
    color,
    favorite: favorite.trim() || "草莓布丁",
    home,
  };

  const submit = () => {
    if (!name.trim()) {
      setError("先给它起个名字吧，它正等着呢。");
      return;
    }
    onCreate({ ...preview, name: name.trim() }, false);
  };

  const useExample = () => {
    onCreate(
      { name: "小团", kind: "cat", personality: "温柔好奇", color: "peach", favorite: "草莓布丁", home: "树屋小窝" },
      true,
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-4">
        <div className="relative overflow-hidden rounded-[28px] border-4 border-[var(--teal)]/80 shadow-xl" style={{ height: 280 }}>
          <SceneBackdrop scene="garden" hour={10} />
          <div className="absolute bottom-14 left-1/2 -translate-x-1/2">
            <div className="anim-floaty">
              <Avatar profile={preview} size={150} happy />
            </div>
          </div>
          <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-black/45 px-4 py-3 text-white backdrop-blur-sm">
            <p className="font-display text-base">迎接你的 AI 小伙伴</p>
            <p className="mt-0.5 text-sm text-white/85">
              它会自己过日子、写日记，还能陪你出门冒险、玩小游戏。先为它填一份小档案吧。
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-5 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
          <div>
            <label htmlFor="setup-name" className="font-display text-sm">它的名字 *</label>
            <input
              id="setup-name"
              aria-label="它的名字"
              value={name}
              maxLength={12}
              placeholder="比如：小团、阿布、星野…"
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-3 text-base outline-none focus:border-[var(--accent)]"
            />
            {error && <p role="alert" className="mt-1.5 text-sm text-[#c05a2e]">{error}</p>}
          </div>

          <div>
            <p className="font-display text-sm">它是什么样的伙伴？</p>
            <div className="mt-2 grid grid-cols-5 gap-2">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  aria-label={`${k.label}，${k.desc}`}
                  aria-pressed={kind === k.id}
                  onClick={() => setKind(k.id)}
                  className={`flex flex-col items-center rounded-2xl px-1 py-2 transition active:scale-95 ${
                    kind === k.id ? "bg-[var(--surface2)] ring-2 ring-[var(--accent)]" : "bg-[var(--surface2)]/60"
                  }`}
                >
                  <Avatar profile={{ ...preview, kind: k.id }} size={52} happy />
                  <span className="mt-1 text-[11px] font-medium leading-tight">{k.label}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[var(--dim)]">{KINDS.find((k) => k.id === kind)?.desc}</p>
          </div>

          <div>
            <p className="font-display text-sm">毛色 / 主色</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`主色 ${c.label}`}
                  aria-pressed={color === c.id}
                  onClick={() => setColor(c.id)}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium transition active:scale-95 ${
                    color === c.id ? "border-[var(--accent)] bg-[var(--surface2)] ring-1 ring-[var(--accent)]" : "border-[var(--border)] bg-[var(--surface2)]/60"
                  }`}
                >
                  <span className="h-4 w-4 rounded-full border" style={{ background: c.main, borderColor: c.dark }} aria-hidden />
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="font-display text-sm">性格</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {PERSONALITIES.map((p) => (
                <Chip key={p} label={`性格 ${p}`} active={personality === p} onClick={() => setPersonality(p)}>
                  {p}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="setup-fav" className="font-display text-sm">最喜欢的食物 / 东西</label>
            <input
              id="setup-fav"
              aria-label="最喜欢的食物或东西"
              value={favorite}
              maxLength={16}
              placeholder="比如：草莓布丁、热可可、亮晶晶的石头…"
              onChange={(e) => setFavorite(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-3 text-base outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <p className="font-display text-sm">住在哪里？</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {HOMES.map((h) => (
                <Chip key={h} label={`住处 ${h}`} active={home === h} onClick={() => setHome(h)}>
                  {h}
                </Chip>
              ))}
            </div>
          </div>

          <button
            type="button"
            aria-label="开始一起生活"
            onClick={submit}
            className="w-full rounded-full bg-[var(--accent)] py-3.5 text-base font-semibold text-white shadow transition active:scale-[0.98]"
          >
            🏠 开始一起生活
          </button>
          <button
            type="button"
            aria-label="先用示例角色看看"
            onClick={useExample}
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface2)] py-3 text-sm font-medium transition active:scale-[0.98]"
          >
            先用示例角色「小团」看看（之后可在日记页一键清空）
          </button>
        </div>
      </main>
    </div>
  );
}
