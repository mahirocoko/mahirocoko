// Node 22+, dependency-free rendered Chrome verification; see README.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const endpoint = process.env.MEET_CDP || "http://127.0.0.1:9341";
const url = process.env.MEET_URL || "http://127.0.0.1:4181/";
const output = process.argv[2] || "/tmp/meet-me-up-evidence";
await fs.mkdir(output, { recursive: true });
const target = await (
  await fetch(`${endpoint}/json/new?about:blank`, { method: "PUT" })
).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) =>
  ws.addEventListener("open", resolve, { once: true }),
);
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const request = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) request.reject(message.error);
    else request.resolve(message.result);
  }
  if (
    ["Runtime.exceptionThrown", "Network.loadingFailed"].includes(
      message.method,
    )
  )
    errors.push(message);
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function navigate() {
  const loaded = new Promise((resolve) => {
    const listener = ({ data }) => {
      if (JSON.parse(data).method !== "Page.loadEventFired") return;
      ws.removeEventListener("message", listener);
      resolve();
    };
    ws.addEventListener("message", listener);
  });
  await send("Page.navigate", { url });
  await loaded;
  for (let attempt = 0; attempt < 600; attempt++) {
    if (await evaluate("!!document.querySelector('.group')")) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(
    `Display did not become ready: ${JSON.stringify(await evaluate("document.querySelector('#announcement')?.textContent"))}`,
  );
}
async function screenshot(name) {
  const { data } = await send("Page.captureScreenshot", {
    captureBeyondViewport: false,
  });
  await fs.writeFile(`${output}/${name}.png`, Buffer.from(data, "base64"));
}
const state = () =>
  evaluate(`({
  current: document.querySelector('#spotlight .post')?.dataset.id || null,
  phase: document.querySelector('#spotlight').dataset.phase,
  opacity: document.querySelector('#spotlight').style.getPropertyValue('--arrival-opacity'),
  y: document.querySelector('#spotlight .post') ? getComputedStyle(document.querySelector('#spotlight .post')).transform : null,
  surface: document.querySelector('#spotlight').style.getPropertyValue('--surface-opacity'),
  ids: [...document.querySelector('.group').children].map(n => n.dataset.id),
  x: new DOMMatrix(getComputedStyle(document.querySelector('#track')).transform).m41,
  segments: [...document.querySelectorAll('.segment')].map(n => ({ id: n.dataset.id, state: n.dataset.state, fill: n.firstElementChild.style.width })),
  progress: document.querySelector('.segment[data-state="current"] span')?.style.width,
  overflow: document.documentElement.scrollWidth > innerWidth,
  images: [...document.images].every(i => i.complete && i.naturalWidth),
  noScale: [...document.querySelectorAll('*')].every(n => { const t = getComputedStyle(n).transform; if(t === 'none') return true; const m = new DOMMatrix(t); return m.m11 === 1 && m.m22 === 1; })
})`);
async function segmentGeometry() {
  const clearance = await evaluate(`(() => {
    const card = document.querySelector('#spotlight .post');
    const indicator = card.querySelector('.progress').getBoundingClientRect();
    const headerContent = ['.avatar', '.post-identity', '.post-menu'].map(selector => ({
      selector, top: card.querySelector(selector).getBoundingClientRect().top
    }));
    return { viewport: [innerWidth, innerHeight], indicatorBottom: indicator.bottom,
      headerContent, clear: headerContent.every(item => indicator.bottom + 2 <= item.top) };
  })()`);
  assert(
    clearance.clear,
    `Story indicator collides with header: ${JSON.stringify(clearance)}`,
  );
  const segments =
    await evaluate(`([...document.querySelectorAll('.segment')].map(n => {
    const r = n.getBoundingClientRect(), fill = n.firstElementChild.getBoundingClientRect();
    const p = n.closest('.post').getBoundingClientRect();
    return { left: r.left, right: r.right, width: r.width, height: r.height,
      visible: r.width > 0 && r.height > 0 && r.left >= p.left && r.right <= p.right && r.top >= p.top && r.bottom <= p.bottom && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
      fraction: fill.width / r.width, expected: parseFloat(n.firstElementChild.style.width) / 100 };
  }))`);
  assert(segments.length > 0);
  segments.forEach((segment, index) => {
    assert(segment.visible, JSON.stringify(segment));
    assert(Math.abs(segment.fraction - segment.expected) < 0.02);
    assert(Math.abs(segment.width - segments[0].width) < 0.05);
    if (index) assert(segment.left - segments[index - 1].right >= 3.9);
  });
}
async function geometry() {
  const result = await evaluate(`(() => {
    const featured = document.querySelector('#spotlight .post');
    const cards = [...document.querySelector('.group').children, ...(featured ? [featured] : [])];
    return cards.map(card => {
      const r = card.getBoundingClientRect();
      const head = card.querySelector('.post-head').getBoundingClientRect();
      const photo = card.querySelector('.photo').getBoundingClientRect();
      const body = card.querySelector('.post-body').getBoundingClientRect();
      const inside = rect => rect.left >= r.left - 1 && rect.right <= r.right + 1 && rect.top >= r.top - 1 && rect.bottom <= r.bottom + 1;
      const text = ['h2', '.caption', '.likes', '.location'].every(selector => {
        const node = card.querySelector(selector), range = document.createRange();
        range.selectNodeContents(node);
        return node.scrollWidth <= node.clientWidth + 1 && [...range.getClientRects()].every(inside);
      });
      return { id: card.dataset.id, featured: card === featured, width: r.width, height: r.height,
        ratio: r.width / r.height, text, photoFraction: photo.height / r.height,
        headFraction: head.height / r.height, bodyFraction: body.height / r.height, viewportWidth: innerWidth,
        availableHeight: card === featured ? innerHeight : document.querySelector('#slider').clientHeight - 2 * parseFloat(getComputedStyle(document.querySelector('#slider')).paddingTop),
        mediaFit: getComputedStyle(card.querySelector('.photo img')).objectFit,
        noOverlap: head.bottom <= photo.top + 1 && photo.bottom <= body.top + 1,
        fits: r.top >= 0 && r.bottom <= innerHeight + 1,
        overflow: card.scrollHeight > card.clientHeight + 1 };
    });
  })()`);
  if (result.some((card) => card.featured)) {
    assert.equal(
      await evaluate(`document.querySelector('#announcement').textContent`),
      await evaluate(`(() => {
      const post = document.querySelector('#spotlight .post');
      return 'Welcome ' + post.dataset.name + '. ' + post.querySelector('.caption').textContent;
    })()`),
    );
    assert.equal(
      await evaluate(
        `document.querySelector('#announcement').getAttribute('aria-live')`,
      ),
      "polite",
    );
    assert.equal(
      await evaluate(
        `document.querySelector('.progress').getAttribute('aria-hidden')`,
      ),
      "true",
    );
  }
  for (const card of result) {
    assert(Math.abs(card.ratio - 9 / 16) < 0.001, JSON.stringify(card));
    assert(
      card.text && card.noOverlap && card.fits && !card.overflow,
      JSON.stringify(card),
    );
    assert(
      Math.abs(card.photoFraction - 0.69034) < 0.002,
      JSON.stringify(card),
    );
    assert(Math.abs(card.headFraction - 0.12234) < 0.002, JSON.stringify(card));
    assert(Math.abs(card.bodyFraction - 0.18731) < 0.002, JSON.stringify(card));
    assert.equal(card.mediaFit, "cover");
    assert(
      Math.abs(
        card.height -
          Math.min(card.availableHeight, (card.viewportWidth * 16) / 9),
      ) < 1,
      JSON.stringify(card),
    );
  }
  return result;
}
const tick = async (ms) => {
  // Exercise real app RAF/render path, exactly at each requested presentation time.
  await evaluate(`window.step(${ms})`);
  const containment = await evaluate(`(() => {
    const spotlight = document.querySelector('#spotlight');
    if (spotlight?.dataset.phase !== 'hold') return null;
    const card = spotlight.querySelector('.post');
    const bounds = card.getBoundingClientRect();
    const inside = r => r.left >= bounds.left - 1 && r.right <= bounds.right + 1 &&
      r.top >= bounds.top - 1 && r.bottom <= bounds.bottom + 1 &&
      r.left >= 0 && r.right <= innerWidth && r.top >= 0 &&
      r.bottom <= innerHeight + 1;
    const details = ['h2', '.caption', '.likes', '.location'].map(selector => {
      const element = card.querySelector(selector);
      const range = document.createRange();
      range.selectNodeContents(element);
      const lines = [...range.getClientRects()];
      return { selector, text: element.textContent,
        contained: lines.length > 0 && lines.every(inside) && inside(element.getBoundingClientRect()) };
    });
    return { id: card.dataset.id, details,
      contained: details.every(item => item.contained) && inside(bounds) && card.scrollHeight <= card.clientHeight + 1 };
  })()`);
  if (containment) {
    assert(
      containment.contained,
      `Featured content clipped: ${JSON.stringify(containment)}`,
    );
    await geometry();
  }
};
async function backgroundTick() {
  const before = await state();
  const other = await (
    await fetch(`${endpoint}/json/new?about:blank`, { method: "PUT" })
  ).json();
  try {
    await fetch(`${endpoint}/json/activate/${other.id}`);
    for (let i = 0; i < 100 && !(await evaluate("document.hidden")); i++)
      await new Promise((r) => setTimeout(r, 10));
    assert.equal(await evaluate("document.hidden"), true);
    await tick(70000);
    assert.deepEqual(await state(), before);
  } finally {
    await fetch(`${endpoint}/json/close/${other.id}`);
    await send("Page.bringToFront");
  }
  for (let i = 0; i < 100 && (await evaluate("document.hidden")); i++)
    await new Promise((r) => setTimeout(r, 10));
  assert.equal(await evaluate("document.hidden"), false);
  await tick(0);
}
const expectedPosts = [
  ["PEACHCLUB", "Peach", "แค่มาเดินเล่น ได้เพื่อนกลับมาเฉย 😂"],
  ["MINTSIDE", "Mint", "ตาหน้าเอาใหม่ ตานี้ขำก่อน 555 🤣"],
  ["SUNNYDAY", "Sunny", "ใครถ่ายรูปนี้ ยอมรับมาซะดีๆ 😂📸"],
  ["ORBITCLUB", "Orbit", "แพ้เกมไม่เป็นไร แพ้เธออีกละ 🫠"],
  ["LOOPLOOP", "Loop", "อีกตาเดียว = กลับอีกทีสามทุ่ม 🎲"],
  ["LILACROOM", "Lilac", "มาคนเดียว กลับเป็นแก๊ง งงมาก 💜"],
  ["CHAOTEA", "Cha", "ทีมงานบอกเบาได้เบา แต่โต๊ะเราไม่ 😭"],
  ["NONSTOP", "Non", "แผนมีไว้ทำไม มีไว้ลืมครับ 🫡"],
  ["JELLYBEAN", "Jelly", "หน้านิ่งๆ แต่ในใจคือกรี๊ดละ 🫣"],
  ["KHAOFANG", "Fang", "ใครหยิบขนมเราไป เราเห็นนะ 👀"],
  ["BEAMBOX", "Beam", "เกมไม่ชนะ แต่รูปเราต้องรอด 😎"],
  ["PLOYPLAY", "Ploy", "เจอกันงานหน้า ขอแก้มือก่อนนน 🔥"],
  ["HELLOJUNE", "June", "เพิ่งมาถึง ก็โดนลากเข้าโต๊ะเลย 555 😂"],
  ["SOFTSIGNAL", "Soft", "จองที่ให้แล้ว มาไว ขนมจะหมดละ 🍪"],
  ["AFTERNOON", "Noon", "รูปหมู่ห้ารอบ ไม่มีรอบไหนมองกล้องครบ 😭"],
  ["PAPERMOON", "Moon", "กลับบ้านก่อนนะ เสียงหมด แต่สนุกมากก 🫶"],
];
const initialCount = 12;
const reports = [];
try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setCacheDisabled", { cacheDisabled: true });
  const clockScript = await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `
    let callbacks = []; let clock = 0;
    window.requestAnimationFrame = cb => { callbacks.push(cb); return callbacks.length; };
    window.step = ms => { clock += ms; const batch = callbacks; callbacks = []; batch.forEach(cb => cb(clock)); };
  `,
  });
  for (const [width, height] of [
    [1440, 900],
    [1920, 1080],
    [3840, 2160],
    [390, 844],
    [320, 740],
    [320, 400],
    [844, 390],
    [740, 320],
  ]) {
    const label = `${width}x${height}`;
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
    });
    await navigate();
    for (let i = 0; i < 100; i++) {
      if (await evaluate(`!!document.querySelector('.group')`)) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    await tick(0);
    const sliderGeometry = await geometry();
    await screenshot(`${label}-slider`);
    await tick(7999);
    let s = await state();
    assert.equal(s.current, null);
    assert.equal(s.ids.length, initialCount);
    await tick(1);
    const frozen = (await state()).x;
    assert.equal((await state()).current, "HELLOJUNE");
    assert.equal((await state()).phase, "enter");
    await tick(160);
    s = await state();
    assert(Math.abs(Number(s.opacity) - 0.488) < 0.00001);
    assert.equal(s.y, "none");
    assert.equal(s.surface, "1");
    await screenshot(`${label}-enter-midpoint`);
    await backgroundTick();
    await tick(160);
    assert.equal((await state()).phase, "hold");
    assert.equal((await state()).opacity, "1");
    assert.equal((await state()).progress, "0%");
    assert.deepEqual((await state()).segments, [
      { id: "HELLOJUNE", state: "current", fill: "0%" },
    ]);
    await tick(1679); // immediately before the second real arrival
    assert.equal((await state()).segments.length, 1);
    await tick(1);
    assert.equal((await state()).segments.length, 2);
    assert.equal((await state()).progress, "16.8%");
    await screenshot(`${label}-live-addition`);
    await tick(1000);
    assert.equal((await state()).segments.length, 3);
    assert.equal((await state()).progress, "26.8%");
    await tick(320);
    s = await state();
    assert.deepEqual(
      s.segments.map((n) => n.state),
      ["current", "waiting", "waiting"],
    );
    await segmentGeometry();
    assert.equal(s.x, frozen);
    assert.equal(s.ids.length, initialCount);
    const featuredGeometry = await geometry();
    await screenshot(`${label}-queue`);
    // Resize a settled queued arrival without spending any presentation time.
    const beforeResize = await state();
    for (const [resizeWidth, resizeHeight] of [
      [740, 320],
      [390, 844],
      [3840, 2160],
      [width, height],
    ]) {
      await send("Emulation.setDeviceMetricsOverride", {
        width: resizeWidth,
        height: resizeHeight,
        deviceScaleFactor: 1,
        mobile: resizeWidth < 600,
      });
      await evaluate("new Promise(resolve => setTimeout(resolve, 60))");
      await geometry();
      const resized = await state();
      for (const key of ["current", "phase", "progress", "segments", "ids"])
        assert.deepEqual(resized[key], beforeResize[key]);
    }
    // Resize may normalize the frozen rail modulo its new group width.
    // Restore the original viewport before testing same-position resume.
    assert.equal((await state()).x, frozen);
    await backgroundTick();
    await tick(6999);
    assert.equal((await state()).current, "HELLOJUNE");
    assert.equal((await state()).ids.length, initialCount);
    assert.equal((await state()).progress, "99.99%");
    await segmentGeometry();
    await tick(1);
    assert.equal((await state()).progress, "100%");
    assert.equal((await state()).phase, "exit");
    await tick(110);
    assert.equal(Number((await state()).opacity), 0.75);
    assert.equal((await state()).surface, "1");
    await screenshot(`${label}-queue-exit-midpoint`);
    await backgroundTick();
    await tick(110);
    s = await state();
    assert.equal(s.current, "SOFTSIGNAL");
    assert.deepEqual(s.segments, [
      { id: "HELLOJUNE", state: "complete", fill: "100%" },
      { id: "SOFTSIGNAL", state: "current", fill: "0%" },
      { id: "AFTERNOON", state: "waiting", fill: "0%" },
    ]);
    await segmentGeometry();
    assert.equal(s.ids.at(-1), "HELLOJUNE");
    assert.equal(s.x, frozen);
    assert.equal(s.opacity, "0");
    assert.equal(s.surface, "1");
    await tick(320);
    await screenshot(`${label}-completed-segment`);
    await segmentGeometry();
    await tick(9999);
    assert.equal((await state()).ids.length, initialCount + 1);
    await tick(1);
    await tick(220);
    assert.equal((await state()).current, "AFTERNOON");
    assert.deepEqual(
      (await state()).segments.map((n) => n.fill),
      ["100%", "100%", "0%"],
    );
    assert.equal((await state()).ids.at(-1), "SOFTSIGNAL");
    await tick(320);
    await tick(9999);
    assert.equal((await state()).ids.length, initialCount + 2);
    await tick(1);
    await tick(180);
    assert.equal(Number((await state()).surface), 0.75);
    assert.equal((await state()).opacity, "0");
    await screenshot(`${label}-return-midpoint`);
    await tick(40);
    s = await state();
    assert.equal(s.current, null);
    assert.deepEqual(s.ids.slice(-3), ["HELLOJUNE", "SOFTSIGNAL", "AFTERNOON"]);
    assert.equal(s.x, frozen);
    await tick(1000);
    assert.equal((await state()).x, frozen - 32);
    await screenshot(`${label}-resumed`);
    assert.deepEqual(s.segments, []); // drain clears only the story, not rail posts
    // Reduced motion leaves a static rail, but still delivers 10s arrivals.
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await new Promise((r) => setTimeout(r, 80));
    const still = (await state()).x;
    await tick(23000); // simulation 63s: fourth arrival has started
    s = await state();
    assert.equal(s.current, "PAPERMOON");
    assert.equal(s.x, still);
    assert.deepEqual(s.segments, [
      { id: "PAPERMOON", state: "current", fill: "0%" },
    ]);
    await segmentGeometry();
    await screenshot(`${label}-reduced-arrival`);
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.segment[data-state="current"] span')).visibility`,
      ),
      "hidden",
    );
    await backgroundTick();
    await tick(9999);
    assert.equal((await state()).current, "PAPERMOON");
    await tick(1);
    assert.equal((await state()).current, null);
    assert.equal((await state()).ids.at(-1), "PAPERMOON");
    await screenshot(`${label}-reduced`);
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
    });
    await new Promise((r) => setTimeout(r, 80));
    // Cross two full loop seams in rendered frames; check complete viewport coverage,
    // modulo displacement and identical repeated cards on either side of each seam.
    const loopWidth = await evaluate(
      `document.querySelector('.group').getBoundingClientRect().width`,
    );
    let previous = (await state()).x;
    let seams = 0;
    for (let i = 0; i < Math.ceil((loopWidth * 2) / 64) + 3; i++) {
      await tick(2000);
      const current = (await state()).x;
      if (current > previous) seams++;
      // Chrome serializes large transform matrices to six significant digits.
      // The expanded 16-post rail crosses 10,000px, where rounding reaches .05px.
      assert(
        Math.abs(((previous - current + loopWidth) % loopWidth) - 64) < 0.11,
        JSON.stringify({ previous, current, loopWidth, viewport: label }),
      );
      assert(
        await evaluate(`(() => {
        const groups = [...document.querySelectorAll('.group')];
        const first = groups[0].getBoundingClientRect(), last = groups.at(-1).getBoundingClientRect();
        return first.left <= 0 && last.right >= innerWidth && groups.every(g => g.innerHTML === groups[0].innerHTML);
      })()`),
      );
      previous = current;
    }
    assert(seams >= 2);
    s = await state();
    assert(!s.overflow);
    assert(s.images);
    assert(s.noScale);
    await geometry(); // includes every completed arrival now in the rail
    assert.deepEqual(
      await evaluate(`([...document.querySelector('.group').children].map(post => [
        post.querySelector('h2').textContent,
        post.dataset.name,
        post.querySelector('.caption').textContent
      ]))`),
      expectedPosts,
    );
    assert.deepEqual(
      await evaluate(
        `([...document.querySelector('#accessible-posts').children].map(n => n.textContent))`,
      ),
      expectedPosts.map(([, name, caption]) => `${name}: ${caption}`),
    );
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.mock-label, .edition, .dots, .photo-stamp, .reactions, .connection, .status-dot, .caption strong, .signature span').length`,
      ),
      0,
    );
    assert.equal(
      await evaluate(`document.querySelectorAll('button').length`),
      0,
    );
    const postSurfaces =
      await evaluate(`([...document.querySelector('.group').children].map(post => ({
      avatar: post.querySelector('.avatar img').getAttribute('src'),
      scene: post.querySelector('.photo img').getAttribute('src'),
      fictionalAlt: post.querySelector('.photo img').alt.includes('AI-generated fictional'),
      location: post.querySelector('.location').textContent,
      icons: post.querySelectorAll('.post-actions svg').length,
      likes: post.querySelector('.likes').textContent,
      author: post.querySelector('.caption').dataset.author,
      id: post.dataset.id,
    })))`);
    assert.equal(new Set(postSurfaces.map((post) => post.avatar)).size, 16);
    assert.equal(new Set(postSurfaces.map((post) => post.scene)).size, 4);
    for (const post of postSurfaces) {
      assert(post.avatar.startsWith("assets/softfolk/"));
      assert(/^assets\/event-[1-4]\.png$/.test(post.scene));
      assert(post.fictionalAlt);
      assert.equal(post.location, "Location Unknown");
      assert.equal(post.icons, 4);
      assert.match(post.likes, /^[\d,]+ Likes$/);
      assert.equal(post.author, post.id);
    }
    assert.equal(
      await evaluate(
        `document.querySelectorAll('h1, .masthead, .arrival-label, #status, #pause, footer').length`,
      ),
      0,
    );
    reports.push({
      viewport: label,
      sliderGeometry,
      featuredGeometry,
      resizePreservesQueueAndHold: true,
      fifo: true,
      exactTenSeconds: true,
      frozenQueue: true,
      resumePosition: true,
      reducedMotion: true,
      storySegments: true,
      liveAdditions: true,
      completedSegmentsRetained: true,
      removedControlsAndCopy: true,
      backgroundInEveryPhase: true,
      transitionMidpoints: true,
      featuredTextContainment: true,
      allUserDetailsPreserved: true,
      fictionalThaiPosts: 16,
      softfolkPortraits: 16,
      syntheticEventVariants: 4,
      referencePostSurfaces: true,
      decorativeFillerRemoved: true,
      seams,
      final: s,
    });
    console.log(
      `PASS ${label}: FIFO, 10s boundaries, insertion, story segments/live additions, reduced motion, ${seams} seams, images, overflow, no scale`,
    );
  }
  // A stalled visible frame crosses every mock arrival. None of the newly
  // selected posts may spend their hold budget before being rendered.
  await navigate();
  for (let i = 0; i < 100; i++) {
    if (await evaluate(`!!document.querySelector('.group')`)) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  await tick(0);
  await tick(70000);
  let stalled = await state();
  assert.equal(stalled.current, "HELLOJUNE");
  assert.equal(stalled.progress, "0%");
  assert.equal(stalled.ids.length, initialCount);
  assert.equal(stalled.segments.length, 4);
  await segmentGeometry();
  const stalledX = stalled.x;
  await screenshot("stalled-first-arrival");
  await tick(70000); // entrance overshoot cannot consume the settled hold
  assert.equal((await state()).phase, "hold");
  assert.equal((await state()).progress, "0%");
  await tick(70000); // hold ends, but outgoing user still owns the exit
  assert.equal((await state()).phase, "exit");
  assert.equal((await state()).current, "HELLOJUNE");
  await tick(70000); // exit may hand off at most one user
  stalled = await state();
  assert.equal(stalled.current, "SOFTSIGNAL");
  assert.equal(stalled.progress, "0%");
  assert.equal(stalled.ids.length, initialCount + 1);
  assert.equal(stalled.x, stalledX);
  await screenshot("stalled-next-arrival");
  for (const [current, next, count] of [
    ["SOFTSIGNAL", "AFTERNOON", initialCount + 1],
    ["AFTERNOON", "PAPERMOON", initialCount + 2],
    ["PAPERMOON", null, initialCount + 3],
  ]) {
    await tick(320);
    assert.equal((await state()).progress, "0%");
    await tick(9999);
    stalled = await state();
    assert.equal(stalled.current, current);
    assert.equal(stalled.ids.length, count);
    assert.equal(stalled.x, stalledX);
    await tick(1);
    assert.equal((await state()).phase, "exit");
    await tick(220);
    stalled = await state();
    assert.equal(stalled.current, next);
    assert.equal(stalled.ids.at(-1), current);
    assert.equal(stalled.x, stalledX);
    if (next) assert.equal(stalled.progress, "0%");
  }
  await tick(1000);
  assert.equal((await state()).x, stalledX - 32);
  reports.push({
    delayedFrames: true,
    stallMs: 70000,
    eachNewFeatureGetsFullHold: true,
  });
  console.log(
    "PASS delayed visible frames: no skipped features, full subsequent 10s holds, frozen rail and same-position resume",
  );
  // A live OS preference change snaps entry, preserves a partly read hold,
  // and snaps exit to the next queued post without spending its hold.
  await navigate();
  for (let i = 0; i < 100; i++) {
    if (await evaluate(`!!document.querySelector('.group')`)) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  await tick(0);
  await tick(8000);
  await tick(160);
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await new Promise((r) => setTimeout(r, 80));
  assert.equal((await state()).phase, "hold");
  assert.equal((await state()).opacity, "1");
  assert.equal((await state()).y, "none");
  assert.equal((await state()).progress, "0%");
  await tick(4000);
  const partial = (await state()).progress;
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
  });
  await new Promise((r) => setTimeout(r, 80));
  assert.equal((await state()).progress, partial);
  await tick(6000);
  assert.equal((await state()).phase, "exit");
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await new Promise((r) => setTimeout(r, 80));
  assert.equal((await state()).current, "SOFTSIGNAL");
  assert.equal((await state()).phase, "hold");
  assert.equal((await state()).progress, "0%");
  await tick(9999);
  assert.equal((await state()).current, "SOFTSIGNAL");
  await tick(1);
  assert.equal((await state()).current, "AFTERNOON");
  reports.push({
    liveReducedMotion: true,
    snapsEntryAndExit: true,
    preservesRemainingHold: true,
  });
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
  });
  await new Promise((r) => setTimeout(r, 80));

  // Reproduce a real submission during the final exit, without adding a public
  // runtime test API or changing the demo schedule. CDP serves the actual app
  // module with a private bridge only inside this verifier's temporary tab.
  const appSource = await fs.readFile(
    new URL("./app.js", import.meta.url),
    "utf8",
  );
  const interceptApp = async ({ data }) => {
    const message = JSON.parse(data);
    if (message.method !== "Fetch.requestPaused") return;
    await send("Fetch.fulfillRequest", {
      requestId: message.params.requestId,
      responseCode: 200,
      responseHeaders: [{ name: "Content-Type", value: "text/javascript" }],
      body: Buffer.from(
        appSource + "\nwindow.__handoff = { model, render };",
      ).toString("base64"),
    });
  };
  ws.addEventListener("message", interceptApp);
  await send("Fetch.enable", {
    patterns: [{ urlPattern: "*app.js*", requestStage: "Request" }],
  });
  try {
    for (const arrivalAt of [60, 180]) {
      await navigate();
      for (let i = 0; i < 100; i++) {
        if (
          await evaluate(
            "!!window.__handoff && !!document.querySelector('.group')",
          )
        )
          break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      const advanceHandoff = async (ms) =>
        evaluate(`__handoff.model.advance(${ms}); __handoff.render()`);
      await evaluate(
        `__handoff.model.submit({ id: 'EXITA', name: 'A', caption: 'Outgoing test arrival', scene: 'plaza' }); __handoff.render()`,
      );
      await advanceHandoff(320);
      await advanceHandoff(10000);
      await advanceHandoff(arrivalAt);
      const before = await state();
      await screenshot(`exit-${arrivalAt}-before-addition`);
      await evaluate(
        `__handoff.model.submit({ id: 'EXITB', name: 'B', caption: 'Live handoff arrival', scene: 'courtyard' }); __handoff.render()`,
      );
      const after = await state();
      for (const key of [
        "current",
        "phase",
        "opacity",
        "surface",
        "y",
        "x",
        "progress",
      ])
        assert.equal(after[key], before[key], key);
      assert.equal(after.segments.length, 2);
      assert.equal(after.segments[1].fill, "0%");
      await screenshot(`exit-${arrivalAt}-after-addition`);
      const samples = [before, after];
      let elapsed = arrivalAt;
      let previous = after;
      while (elapsed < 219) {
        const delta = Math.min(10, 219 - elapsed);
        await advanceHandoff(delta);
        elapsed += delta;
        const current = await state();
        assert(Number(current.opacity) <= Number(previous.opacity));
        assert(Number(current.surface) <= Number(previous.surface));
        assert.equal(current.x, before.x);
        assert.equal(current.current, "EXITA");
        samples.push(current);
        previous = current;
      }
      await advanceHandoff(1);
      let current = await state();
      assert.equal(current.current, "EXITB");
      assert.equal(current.opacity, "0");
      assert.equal(current.surface, "0");
      assert.equal(current.progress, "0%");
      assert.equal(current.x, before.x);
      assert.deepEqual(
        current.segments.map((segment) => segment.state),
        ["complete", "current"],
      );
      samples.push(current);
      for (let i = 0; i < 16; i++) {
        await advanceHandoff(20);
        const next = await state();
        assert(Number(next.surface) >= Number(current.surface));
        assert(Number(next.opacity) >= Number(current.opacity));
        assert(Number(next.surface) === 1 || Number(next.opacity) === 0);
        assert.equal(next.progress, "0%");
        assert.equal(next.x, before.x);
        samples.push(next);
        current = next;
      }
      assert.equal(current.phase, "hold");
      await screenshot(`exit-${arrivalAt}-settled-successor`);
      await geometry();
      await segmentGeometry();
      await advanceHandoff(9999);
      assert.equal((await state()).current, "EXITB");
      assert.equal((await state()).progress, "99.99%");
      assert.equal((await state()).ids.at(-1), "EXITA");
      await advanceHandoff(1);
      assert.equal((await state()).phase, "exit");
      await advanceHandoff(220);
      assert.equal((await state()).current, null);
      assert.deepEqual((await state()).ids.slice(-2), ["EXITA", "EXITB"]);
      await fs.writeFile(
        `${output}/exit-${arrivalAt}-samples.json`,
        JSON.stringify(samples, null, 2),
      );
      reports.push({
        arrivalDuringFinalExitMs: arrivalAt,
        noOutgoingResurrection: true,
        continuousMatte: true,
        fifoAndFullHold: true,
      });
      console.log(
        `PASS live arrival at ${arrivalAt}ms final exit: no resurrection/snap, continuous rail-style entry, FIFO and full 10s hold`,
      );
    }
  } finally {
    await send("Fetch.disable");
    ws.removeEventListener("message", interceptApp);
  }

  // Complement exact-boundary RAF checks with native-clock rendered samples.
  await send("Page.removeScriptToEvaluateOnNewDocument", {
    identifier: clockScript.identifier,
  });
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await navigate();
    for (let i = 0; i < 1100; i++) {
      if (
        await evaluate(
          `document.querySelector('#spotlight')?.dataset.phase === 'enter'`,
        )
      )
        break;
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.equal((await state()).phase, "enter");
    const samplesPromise = evaluate(`new Promise(resolve => {
      const samples = [];
      function sample(now) {
        const surface = document.querySelector('#spotlight');
        const card = surface.querySelector('.post');
        samples.push({ now, phase: surface.dataset.phase,
          opacity: Number(getComputedStyle(card).opacity),
          surface: Number(surface.style.getPropertyValue('--surface-opacity')),
          transform: getComputedStyle(card).transform,
          x: getComputedStyle(document.querySelector('#track')).transform });
        if (samples.length < 50) requestAnimationFrame(sample); else resolve(samples);
      }
      requestAnimationFrame(sample);
    })`);
    for (let i = 0; i < 4; i++) {
      await screenshot(`native-${width}-arrival-${i}`);
      await new Promise((r) => setTimeout(r, 70));
    }
    const samples = await samplesPromise;
    const entering = samples.filter((s) => s.phase === "enter");
    assert(entering.length >= 2);
    assert(
      entering.every((s, i) => !i || s.opacity >= entering[i - 1].opacity),
    );
    assert(samples.some((s) => s.phase === "hold" && s.opacity === 1));
    assert(samples.every((s) => s.x === samples[0].x));
    assert(samples.every((s) => s.surface === 1 || s.opacity === 0));
    assert(samples.every((s) => s.transform === "none"));
    const gaps = samples
      .slice(1)
      .map((s, i) => s.now - samples[i].now)
      .sort((a, b) => a - b);
    await fs.writeFile(
      `${output}/native-${width}-frames.json`,
      JSON.stringify(samples, null, 2),
    );
    reports.push({
      nativeRAF: true,
      viewport: `${width}x${height}`,
      samples: samples.length,
      enteringSamples: entering.length,
      maxFrameGapMs: Math.max(...gaps),
      p95FrameGapMs: gaps[Math.floor(gaps.length * 0.95)],
    });
    console.log(
      `PASS native RAF ${width}x${height}: ${entering.length} rendered entrance samples, settled hold, frozen rail`,
    );
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(`${output}/checks.json`, JSON.stringify(reports, null, 2));
} finally {
  ws.close();
  await fetch(`${endpoint}/json/close/${target.id}`);
}
