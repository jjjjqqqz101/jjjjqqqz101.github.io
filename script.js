const root = document.documentElement;
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const panels = all("main > section");
const nav = one("nav");
const bar = one(".bar");
const themeButtons = all(".themes button");

function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem("homepage-" + key);
    localStorage.setItem("homepage-" + key, value);
  } catch {
    // Preferences remain usable in memory when storage is disabled.
  }
}

function setTheme(theme) {
  root.dataset.theme = theme;
  themeButtons.forEach(button => {
    button.ariaPressed = String(button.dataset.theme === theme);
  });
}

// Each curve interpolates between two profiles of the same wave.
const horizon = one(".horizon svg");
for (let i = 0; i <= 32; i++) {
  const t = i / 32;
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", `M-20 ${135 + t * 165}
    C180 ${310 - t * 275} 450 ${320 + t * 90} 640 ${245 + t * 109}
    S854 ${82 + t * 220} 1020 ${202 + t * 117}
    S1300 ${256 - t * 295} 1460 ${103 + t * 137}`);
  path.setAttribute("opacity", .25 + .5 * t);
  horizon.append(path);
}

const motion = one("#motion");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function setMotion(enabled) {
  root.classList.toggle("motion", enabled);
  motion.ariaPressed = String(enabled);
  motion.title = root.lang === "zh-CN"
    ? (enabled ? "暂停动效" : "开启动效")
    : (enabled ? "Pause animation" : "Enable animation");
}
motion.addEventListener("click", () => {
  setMotion(!root.classList.contains("motion"));
  preference("motion", motion.ariaPressed);
});
reducedMotion.addEventListener("change", () => setMotion(!reducedMotion.matches));

// Keep the translation next to each text node, independent of item ordering.
const translations = [];
for (const [selector, attribute] of [["zh", ""], ["label", "aria-label"], ["alt", "alt"]]) {
  for (const element of all("[data-" + selector + "]")) {
    const en = attribute ? element.getAttribute(attribute) : element.textContent;
    translations.push(zh => {
      const value = zh ? element.dataset[selector] : en;
      if (attribute) element.setAttribute(attribute, value);
      else element.textContent = value;
    });
  }
}

function setLanguage(lang) {
  const zh = lang === "zh";
  root.lang = zh ? "zh-CN" : "en";
  document.title = zh ? "张锦权 · Jinquan Zhang | 机器人学习" : "Jinquan Zhang · 张锦权 | Robot Learning";
  translations.forEach(update => update(zh));
  all("[data-lang]").forEach(button => button.ariaPressed = String(button.dataset.lang === lang));
  themeButtons.forEach(button => button.title = button.getAttribute("aria-label"));
  setMotion(root.classList.contains("motion"));
  revealActiveLink();
}

function revealActiveLink() {
  const link = one("nav [aria-current]");
  if (!link) return;
  nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.clientWidth) / 2;
}

const papers = all("[data-paper]");
const filters = all("[data-filter]");
const matchesFilter = (paper, filter) =>
  filter === "all" || paper.dataset.paper.split(" ").includes(filter);

function filterPapers(filter) {
  papers.forEach(paper => paper.hidden = !matchesFilter(paper, filter));
  filters.forEach(button => button.ariaPressed = String(button.dataset.filter === filter));
}
filters.forEach(button => {
  const filter = button.dataset.filter;
  button.querySelector("b").textContent = papers.filter(paper => matchesFilter(paper, filter)).length;
  button.addEventListener("click", () => filterPapers(filter));
});

// Native fragment links work without JavaScript and preserve shared URLs.
function showPanel(initial = false) {
  const id = location.hash.slice(1);
  const target = document.getElementById(id);
  if (target?.closest("[data-paper]")?.hidden) filterPapers("all");
  if (!initial && target && !target.closest("main")) {
    target.scrollIntoView();
    return;
  }
  const panel = target?.closest("main > section") || panels[0];
  for (const section of panels) {
    section.hidden = section !== panel;
    if (section.hidden) section.querySelectorAll("video").forEach(video => video.pause());
  }
  for (const link of nav.querySelectorAll("a")) {
    if (link.hash === "#" + panel.id) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  revealActiveLink();
  if (!target) {
    if (!initial) window.scrollTo(0, 0);
    return;
  }
  const destination = target === panel ? bar : target;
  destination.scrollIntoView({ block: "start" });
  if (!initial && (target !== panel || !nav.contains(document.activeElement))) {
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
}
window.addEventListener("hashchange", () => showPanel());
all('a[href^="#"]').forEach(link => link.addEventListener("click", event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.id === "top-link") {
    event.preventDefault();
    one("h1").tabIndex = -1;
    one("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } else if (link.hash === location.hash) {
    event.preventDefault();
    showPanel();
  }
}));

all("[data-lang]").forEach(button => button.addEventListener("click", () => {
  setLanguage(button.dataset.lang);
  preference("language", button.dataset.lang);
}));
themeButtons.forEach(button => button.addEventListener("click", () => {
  setTheme(button.dataset.theme);
  preference("theme-v2", button.dataset.theme);
}));

const tasks = all(".tasks button");
tasks.forEach((button, index) => button.addEventListener("click", () => {
  tasks.forEach(item => item.ariaPressed = String(item === button));
  for (const row of all(".bars > div")) {
    const value = row.dataset.values.split(" ")[index];
    row.querySelector("meter").value = Number(value);
    row.querySelector("b").textContent = value + "%";
  }
}));

const videos = all("video");
videos.forEach(video => video.addEventListener("play", () => {
  videos.forEach(other => { if (other !== video) other.pause(); });
}));

// Each player owns its selection. The links also work without JavaScript.
all(".rollouts").forEach(group => {
  const player = group.querySelector("video");
  const clips = group.querySelectorAll(".clip-choices a");
  const title = player.getAttribute("aria-labelledby").split(" ")[0];
  clips.forEach(clip => clip.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (player.src !== clip.href) {
      clips.forEach(item => item.removeAttribute("aria-current"));
      clip.setAttribute("aria-current", "true");
      player.setAttribute("aria-labelledby", title + " " + clip.id);
      player.classList.toggle("portrait-clip", clip.hasAttribute("data-portrait"));
      player.poster = clip.dataset.poster;
      player.src = clip.href;
    }
    // Native controls remain available if the browser requires another tap.
    player.play().catch(() => {});
  }));
});

const citation = one("#citation");
const statusText = citation.querySelector("[role=status]");
const bib = citation.querySelector("pre");
all("[data-cite]").forEach(button => button.addEventListener("click", () => {
  bib.textContent = document.getElementById(button.dataset.cite).content.textContent;
  statusText.textContent = "";
  citation.showModal();
}));
one(".copy").addEventListener("click", async () => {
  const zh = root.lang === "zh-CN";
  try {
    await navigator.clipboard.writeText(bib.textContent);
    statusText.textContent = zh ? "已复制" : "Copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(bib);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    statusText.textContent = zh ? "请按 ⌘C 或 Ctrl+C" : "Press ⌘C or Ctrl+C";
  }
});

const viewer = one("#viewer");
all('.figure[href^="assets/"]').forEach(link => {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const image = viewer.querySelector("img");
    viewer.querySelector("a").href = link.href;
    image.src = link.href;
    image.alt = link.querySelector("img")?.alt || link.textContent;
    viewer.showModal();
  });
});
all("dialog").forEach(dialog => {
  dialog.querySelector(".close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
});

const savedTheme = preference("theme-v2");
setTheme(themeButtons.some(button => button.dataset.theme === savedTheme) ? savedTheme : themeButtons[0].dataset.theme);
setMotion(!reducedMotion.matches && preference("motion") !== "false");
setLanguage(preference("language") || (navigator.language.startsWith("zh") ? "zh" : "en"));
root.classList.add("ready");
showPanel(true);
