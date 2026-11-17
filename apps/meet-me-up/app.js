import { Presentation, HOLD_MS, ENTER_MS, EXIT_MS } from "./engine.mjs";

const scenes = ["plaza", "courtyard", "terrace", "arcade"];
const sceneSources = Object.fromEntries(
  scenes.map((scene, index) => [scene, `assets/event-${index + 1}.png`]),
);
const initial = [
  ["PEACHCLUB", "Peach", "แค่มาเดินเล่น ได้เพื่อนกลับมาเฉย 😂", "plaza"],
  ["MINTSIDE", "Mint", "ตาหน้าเอาใหม่ ตานี้ขำก่อน 555 🤣", "courtyard"],
  ["SUNNYDAY", "Sunny", "ใครถ่ายรูปนี้ ยอมรับมาซะดีๆ 😂📸", "terrace"],
  ["ORBITCLUB", "Orbit", "แพ้เกมไม่เป็นไร แพ้เธออีกละ 🫠", "arcade"],
  ["LOOPLOOP", "Loop", "อีกตาเดียว = กลับอีกทีสามทุ่ม 🎲", "plaza"],
  ["LILACROOM", "Lilac", "มาคนเดียว กลับเป็นแก๊ง งงมาก 💜", "courtyard"],
  ["CHAOTEA", "Cha", "ทีมงานบอกเบาได้เบา แต่โต๊ะเราไม่ 😭", "terrace"],
  ["NONSTOP", "Non", "แผนมีไว้ทำไม มีไว้ลืมครับ 🫡", "arcade"],
  ["JELLYBEAN", "Jelly", "หน้านิ่งๆ แต่ในใจคือกรี๊ดละ 🫣", "courtyard"],
  ["KHAOFANG", "Fang", "ใครหยิบขนมเราไป เราเห็นนะ 👀", "plaza"],
  ["BEAMBOX", "Beam", "เกมไม่ชนะ แต่รูปเราต้องรอด 😎", "arcade"],
  ["PLOYPLAY", "Ploy", "เจอกันงานหน้า ขอแก้มือก่อนนน 🔥", "terrace"],
].map(([id, name, caption, scene]) => ({ id, name, caption, scene }));
const arrivals = [
  {
    at: 8000,
    id: "HELLOJUNE",
    name: "June",
    caption: "เพิ่งมาถึง ก็โดนลากเข้าโต๊ะเลย 555 😂",
    scene: "arcade",
  },
  {
    at: 10000,
    id: "SOFTSIGNAL",
    name: "Soft",
    caption: "จองที่ให้แล้ว มาไว ขนมจะหมดละ 🍪",
    scene: "terrace",
  },
  {
    at: 11000,
    id: "AFTERNOON",
    name: "Noon",
    caption: "รูปหมู่ห้ารอบ ไม่มีรอบไหนมองกล้องครบ 😭",
    scene: "courtyard",
  },
  {
    at: 62000,
    id: "PAPERMOON",
    name: "Moon",
    caption: "กลับบ้านก่อนนะ เสียงหมด แต่สนุกมากก 🫶",
    scene: "plaza",
  },
];
const avatars = [
  "aoi-everyday",
  "juno-signature",
  "kai-work",
  "mira-yukata",
  "zuri-everyday",
  "omar-formal",
  "moon-cat-signature",
  "cloud-bunny-everyday",
  "moss-capybara-signature",
  "rain-frog-yukata",
  "ember-fox-everyday",
  "honey-bear-work",
  "ines-signature",
  "sora-everyday",
  "noa-work",
  "lumi-yukata",
];
[...initial, ...arrivals].forEach((user, index) => {
  user.avatar = avatars[index];
});
const model = new Presentation(initial);
const track = document.querySelector("#track");
const spotlight = document.querySelector("#spotlight");
const announcement = document.querySelector("#announcement");
const media = matchMedia("(prefers-reduced-motion: reduce)");
let time = 0;
let last = null;
let arrivalIndex = 0;
let renderedCount = 0;
let currentId = null;
let offset = 0;
let distance = 0;
let cycleWidth = 1;
let ready = false;

function post(user) {
  const article = document.createElement("article");
  article.className = "post";
  article.dataset.id = user.id;
  article.dataset.name = user.name;
  const likes = new Intl.NumberFormat("en-US").format(
    180 +
      [...user.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) * 3,
  );
  const icon = (content) =>
    `<svg viewBox="0 0 32 32" aria-hidden="true">${content}</svg>`;
  // All data is local, fictional and fixed; no remote or user HTML is accepted.
  // The action row is a noninteractive visual part of this unattended display.
  article.innerHTML = `<header class="post-head"><span class="avatar" aria-hidden="true"><img src="assets/softfolk/${user.avatar || avatars[0]}.png" alt="" width="256" height="256" /></span><div class="post-identity"><h2>${user.id}</h2><p class="location">Location Unknown</p></div><span class="post-menu" aria-hidden="true">•••</span></header><div class="photo"><img src="${sceneSources[user.scene]}" alt="AI-generated fictional attendees at a colorful event booth; not a real event photograph" width="1024" height="1536" /></div><div class="post-body"><div class="post-actions" aria-hidden="true"><span class="heart">${icon('<path d="M16 28 4.5 16.8C-3 9.3 7.3-1.1 16 7.7 24.7-1.1 35 9.3 27.5 16.8Z"/>')}</span>${icon('<path d="M27 23.5 29 29l-7.2-1.6A12 12 0 1 1 27 23.5Z"/>')}${icon('<path d="m2 4 28 0-18 26-2-16L2 4Zm8 10L30 4"/>')}<span class="bookmark">${icon('<path d="M7 3h18v26l-9-8-9 8Z"/>')}</span></div><p class="likes">${likes} Likes</p><p class="caption" lang="th" data-author="${user.id}">${user.caption}</p></div>`;
  return article;
}
function rebuild() {
  const group = document.createElement("div");
  group.className = "group";
  model.users.forEach((user) => group.append(post(user)));
  track.replaceChildren(group);
  cycleWidth = group.getBoundingClientRect().width;
  const copies = Math.ceil(innerWidth / cycleWidth) + 1;
  for (let i = 0; i < copies; i++) track.append(group.cloneNode(true));
  offset %= cycleWidth;
  document.querySelector("#accessible-posts").replaceChildren(
    ...model.users.map((user) => {
      const item = document.createElement("li");
      item.textContent = `${user.name}: ${user.caption}`;
      return item;
    }),
  );
  renderedCount = model.users.length;
}
function render() {
  if (renderedCount !== model.users.length) rebuild();
  if (currentId !== model.current?.id) {
    currentId = model.current?.id;
    spotlight.replaceChildren();
    spotlight.hidden = !model.current;
    if (model.current) {
      const progress = document.createElement("div");
      progress.className = "progress";
      progress.setAttribute("aria-hidden", "true");
      const featuredPost = post(model.current);
      featuredPost.append(progress);
      spotlight.append(featuredPost);
      announcement.textContent = `Welcome ${model.current.name}. ${model.current.caption}`;
    }
  }
  offset = (offset + model.distance - distance) % cycleWidth;
  distance = model.distance;
  track.style.transform = `translateX(${-offset}px)`;
  spotlight.dataset.phase = model.phase;
  if (model.current) {
    // One presentation clock owns visuals and holds, including interruption.
    const entering = model.phase === "enter";
    const exiting = model.phase === "exit";
    const fromRail = entering && model.fromRail;
    // Exit choreography is latched at the hold boundary. Live submissions
    // must not resurrect the outgoing photo or snap its matte back to opaque.
    const toRail = exiting && model.exitToRail;
    // Establish the matte before revealing the photo; clear the photo before
    // returning to the rail. Never superimpose two dense photo compositions.
    const unit = (value) => Math.max(0, Math.min(1, value));
    const fraction = entering
      ? unit(
          (model.phaseElapsed - (fromRail ? 120 : 0)) /
            (ENTER_MS - (fromRail ? 120 : 0)),
        )
      : unit(model.phaseElapsed / (toRail ? 140 : EXIT_MS));
    const visibility = entering
      ? 1 - (1 - fraction) ** 3
      : exiting
        ? 1 - fraction ** 2
        : 1;
    spotlight.style.setProperty("--arrival-opacity", visibility);
    const surface = fromRail
      ? 1 - (1 - unit(model.phaseElapsed / 120)) ** 3
      : toRail
        ? 1 - unit((model.phaseElapsed - 140) / (EXIT_MS - 140)) ** 2
        : 1;
    spotlight.style.setProperty("--surface-opacity", surface);
    const progress = spotlight.querySelector(".progress");
    // Reconcile real arrivals only. New submissions extend this same batch;
    // handoffs retain completed segments, without resetting the current hold.
    if (progress.children.length !== model.batch.length) {
      progress.replaceChildren(
        ...model.batch.map((id) => {
          const segment = document.createElement("div");
          segment.className = "segment";
          segment.dataset.id = id;
          segment.append(document.createElement("span"));
          return segment;
        }),
      );
    }
    const active = model.batch.indexOf(model.current.id);
    [...progress.children].forEach((segment, index) => {
      segment.dataset.state =
        index < active ? "complete" : index === active ? "current" : "waiting";
      segment.firstElementChild.style.width = `${index < active ? 100 : index === active ? (100 * model.elapsed) / HOLD_MS : 0}%`;
    });
  }
}
function advance(ms) {
  if (!ready || document.hidden) return;
  // Split the mock schedule at arrival boundaries, but never charge time to a
  // feature first selected during this frame: it has not reached the screen yet.
  const displayedId = model.current?.id;
  const displayedPhase = model.phase;
  const advanceDisplayed = (delta) => {
    if (model.current?.id === displayedId && model.phase === displayedPhase)
      model.advance(delta);
  };
  const end = time + ms;
  while (arrivalIndex < arrivals.length && arrivals[arrivalIndex].at <= end) {
    const arrival = arrivals[arrivalIndex++];
    advanceDisplayed(arrival.at - time);
    time = arrival.at;
    model.submit(arrival);
  }
  advanceDisplayed(end - time);
  time = end;
  render();
}
function frame(now) {
  if (last !== null) advance(now - last);
  last = now;
  requestAnimationFrame(frame);
}
function motion() {
  model.setReducedMotion(media.matches);
  render();
}
media.addEventListener("change", motion);
document.addEventListener("visibilitychange", () => {
  last = null;
});
addEventListener("resize", () => {
  if (ready) {
    rebuild();
    render();
  }
});

async function start() {
  // Bound startup requests for simple local HTTP servers as well as real hosts.
  for (const src of [
    ...Object.values(sceneSources),
    ...avatars.map((avatar) => `assets/softfolk/${avatar}.png`),
  ]) {
    const image = new Image();
    image.src = src;
    await image.decode();
  }
  await document.fonts.ready;
  ready = true;
  rebuild();
  motion();
  requestAnimationFrame(frame);
}
start().catch(() => {
  announcement.textContent =
    "Images could not load. Please reload the display.";
});
