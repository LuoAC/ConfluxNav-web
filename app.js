"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const onClick = (items, action) => items.forEach((item, i) => item.onclick = () => action(i));
const select = (items, index) => items.forEach((el, i) => el.setAttribute("aria-pressed", String(i === index)));
const dialog = $("#viewer");
const player = $(".player video");
const film = $("#submission");
const filmCover = $("#play-film");
const chain = $(".chain");
const figure = $(".open-figure");
const chapters = $(".chapters");
const details = $(".clip-details");
const demos = all(".demo");
const previews = all("#demos .preview video");
const nav = $("#nav");
const navLinks = all("nav a");
const menu = $("#open-nav");
let zh = new URL(location.href).searchParams.get("lang") === "zh";
const tr = (en, cn) => zh ? cn : en;
const translations = all("[data-zh]").map(node => [node, node.innerHTML]);
const setIcon = (button, icon) => $("use", button).setAttribute("href", "#" + icon);

// Enable the arXiv link only once the manuscript has a public identifier.
const arxiv = $("#arxiv");
const arxivId = arxiv.dataset.arxivId.trim();
if (/^\d{4}\.\d{5}(?:v[1-9]\d*)?$/.test(arxivId)) {
  arxiv.href = "https://arxiv.org/abs/" + arxivId;
  arxiv.removeAttribute("aria-disabled");
  $("small", arxiv).hidden = true;
  const bib = $("#bibtex");
  bib.textContent = bib.textContent.replace("note   = {Preprint}",
    "eprint = {" + arxivId + "},\n  archivePrefix = {arXiv},\n  url    = {" + arxiv.href + "}");
}

function showMenu(visible) {
  menu.setAttribute("aria-expanded", visible);
  nav.classList.toggle("visible", visible);
  setIcon(menu, visible ? "close" : "menu");
}
menu.onclick = () => showMenu(!nav.classList.contains("visible"));
document.addEventListener("click", e => { if (!menu.contains(e.target)) showMenu(false); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && nav.classList.contains("visible")) {
    showMenu(false);
    menu.focus();
  }
});
const sections = navLinks.map(link => $(link.hash));
function trackSection() {
  const atEnd = window.scrollY + innerHeight > document.documentElement.scrollHeight - 3;
  const current = atEnd ? sections.length - 1 : sections.reduce((last, section, i) =>
    section.getBoundingClientRect().top < Math.min(175, innerHeight * .36) ? i : last, 0);
  navLinks.forEach((a, i) => {
    if (current === i) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll", trackSection, {passive:true});
window.addEventListener("resize", trackSection);

// Reported success rates for panoramic RGB. Rows of Tables V and VI (page 13).
const teachers = [78.7,84.4,67.1,80.7,83.9,63.8,63.7,58.9,91.2,82.1];
const results = [
  {size:"4B", means:[63.3,74.2,75.8,76.0], sr:[79.5,85.3,65.8,80.1,83.8,63.0,65.3,58.0,91.2,82.1]},
  {size:"2B", means:[60.4,72.9,74.0,76.0], sr:[78.2,81.8,64.7,81.2,82.5,62.5,63.1,53.7,90.5,79.0]},
  {size:"0.8B", means:[57.7,66.3,69.4,76.0], sr:[74.0,77.1,60.7,78.8,80.1,60.8,61.1,46.9,90.2,73.5]}
];
const benchmarks = ["R2R","RxR","MP3D","HM3D v1","HM3D v2","OVON Seen","OVON Synonyms","OVON Unseen","EVT-Bench STT","EVT-Bench DT"];
// Highest prior success rate per benchmark in Tables I–IV, across all camera setups.
// Keep these separate from the three 4B teachers in Table V.
const prior = [
  ["PanoVLN",77.3], ["SimpleVLN-4B",79.2],
  ["VLingNav",58.9], ["VLingNav",79.1], ["VLingNav",83.0],
  ["VLingNav",59.3], ["Qwen-RobotNav-4B",60.1], ["SysNav",54.9],
  ["LightNav-0",91.7], ["LightNav-0",82.6]
];
let model = 0;
let compareTeachers = false;
const points = (score, reference) => Math.round(10 * (score - reference)) / 10;
function renderResults(index) {
  model = index;
  select(all(".sizes button"), index);
  const {size, means} = results[index];
  all(".bar-row").forEach((row, i) => {
    $("b", row).style.width = means[i] + "%";
    $("strong", row).textContent = means[i].toFixed(1) + "%";
  });
  const sft = points(means[2], means[0]).toFixed(1);
  const rl = points(means[2], means[1]).toFixed(1);
  $("#gains").textContent = tr(
    `The ${size} student improves on supervised fine-tuning by ${sft} percentage points and on multi-task RL by ${rl} points at the same model size.`,
    `${size} 学生的平均成功率比同规模的监督微调模型高 ${sft} 个百分点，比多任务强化学习高 ${rl} 个百分点。`
  );
  if (size !== "4B") {
    // 64.3% is the best R2R score among the five open-source 7B baselines.
    const margin = points(results[index].sr[0], 64.3).toFixed(1);
    $("#gains").textContent += tr(
      ` On R2R, the panoramic ${size} student outperforms all five open-source 7B baselines by at least ${margin} percentage points.`,
      `在 R2R 上，全景 ${size} 学生的成功率比五个开源 7B 基线模型中表现最好的模型高 ${margin} 个百分点。`
    );
  }
  renderComparison();
}
function renderComparison() {
  const {size, sr} = results[model];
  $(".compare").setAttribute("aria-label", tr("Comparison", "对比对象"));
  select(all(".compare button"), Number(compareTeachers));
  const reference = compareTeachers ? teachers : prior.map(row => row[1]);
  const deltas = sr.map((score, i) => points(score, reference[i]));
  const wins = deltas.filter(d => d > 0).length;
  const gap = Math.max(...deltas.map(Math.abs)).toFixed(1);
  $("#reference").textContent = compareTeachers ? tr("4B teacher", "4B 教师") : tr("Best prior", "已有最佳");
  $("#student").textContent = size + tr(" student", " 学生");
  $("#finding").textContent = compareTeachers ? tr(
    `Across all ten benchmarks, the largest gap between the ${size} student and its 4B teachers is ${gap} percentage points.`,
    `在十项基准上，${size} 学生与对应的 4B 教师之间的最大成功率差距为 ${gap} 个百分点。`
  ) : tr(
    `With panoramic RGB, the ${size} student outperforms every prior method listed in the paper on ${wins} of 10 benchmarks.`,
    `使用全景 RGB 输入时，${size} 学生在 10 项基准中的 ${wins} 项上超过了论文列出的所有已有方法。`
  );
  $("tbody").innerHTML = sr.map((score, i) => {
    const delta = deltas[i];
    const task = i < 2 ? "instruction" : i < 8 ? "object" : "tracking";
    const name = compareTeachers ? "" : `<small>${prior[i][0]}</small> `;
    const label = (delta > 0 ? "+" : "") + delta.toFixed(1).replace("-", "−");
    return `<tr><td><span class="${task}"></span>${benchmarks[i]}</td>
      <td>${name}${reference[i].toFixed(1)}%</td><td>${score.toFixed(1)}%</td>
      <td class="${delta > 0 ? "gain" : ""}">${label}</td></tr>`;
  }).join("");
  $("#difference").textContent = compareTeachers ? tr(
    "Δ is the student’s success rate minus the corresponding specialist’s, in percentage points. Both use panoramic RGB.",
    "差值为学生与各任务专精模型的成功率之差，单位为百分点。双方均使用全景 RGB 输入。"
  ) : tr(
    "Δ is the student’s success rate minus the highest prior rate on each benchmark, in percentage points. Camera setups and evaluation protocols vary across methods.",
    "差值为学生成功率减去该基准上已有方法的最高成功率，单位为百分点。各方法的相机配置与评测设置有所不同。"
  );
}
onClick(all(".sizes button"), renderResults);
onClick(all(".compare button"), index => {
  compareTeachers = index === 1;
  renderComparison();
});

const diagrams = [
  [2,"Action representation","动作表示"],
  [3,"Online reinforcement learning","在线强化学习"],
  [5,"Multi-teacher on-policy distillation","多教师同策略蒸馏"]
];
let stage = 0;
function renderStage(index) {
  stage = index;
  select(all(".steps button"), index);
  all(".step-text").forEach((text,i) => text.hidden = i !== index);
  $(".method-panel").classList.toggle("wide", index !== 0);
  const [number, name, cn] = diagrams[index];
  const img = $(".diagram img");
  img.src = "assets/fig-" + number + ".webp";
  img.alt = tr(name, cn);
  $(".diagram").setAttribute("aria-label", tr("Enlarge ", "放大") + img.alt);
}
onClick(all(".steps button"), renderStage);

// The overview has small previews. Deployment reuses the capped 720p clips in both views.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const previewGroups = [];
const visible = new Set();
let preferredGroup = null;
let syncTimer;

// A poster is an independent image request, even on a video with preload="none".
const posterObserver = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    target.poster = target.dataset.poster;
    posterObserver.unobserve(target);
  }
}, {rootMargin:"120px 0px"});
posterObserver.observe(chain);

function stopPreview(video) {
  video.pause();
  // pause() alone can leave a large HTTP request running after the card leaves view.
  if (video.hasAttribute("src") && video.networkState === HTMLMediaElement.NETWORK_LOADING &&
      (!video.buffered.length || video.buffered.end(video.buffered.length-1) < video.duration - .05)) {
    video.removeAttribute("src");
    video.load();
  }
}
function syncPreviews() {
  clearTimeout(syncTimer);
  const candidates = previewGroups.filter(group => group.videos.some(v => visible.has(v)));
  if (!candidates.includes(preferredGroup)) preferredGroup = null;
  // If several deployment rows are on screen, use the row closest to the viewport center.
  const distance = group => {
    const r = group.videos[0].getBoundingClientRect();
    return Math.abs((r.top+r.bottom-innerHeight)/2);
  };
  const chosen = preferredGroup || candidates.sort((a,b) => distance(a)-distance(b))[0];
  const available = !document.hidden && !dialog.open && film.paused && chain.paused;
  for (const group of previewGroups) {
    const {button, videos} = group;
    const running = available && group === chosen && !group.paused;
    group.running = running;
    setIcon(button, running ? "pause" : "play");
    button.title = running ? tr("Pause previews","暂停预览") : tr("Play previews","播放预览");
    button.setAttribute("aria-label", button.title);
    videos.forEach(video => {
      if (!running || !visible.has(video)) {
        stopPreview(video);
      } else if (video.paused) {
        if (!video.hasAttribute("src")) video.src = video.dataset.preview;
        video.muted = true;
        video.play().catch(error => {
          if (error.name === "NotAllowedError" && !group.paused) {
            group.paused = true;
            syncPreviews();
          }
        });
      }
    });
  }
}
// Wait until the scroll settles before opening new connections.
function schedulePreviews() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncPreviews, 120);
}
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.intersectionRatio >= .5) visible.add(entry.target);
    else visible.delete(entry.target);
  }
  schedulePreviews();
}, {threshold:[0,.5]});
function registerPreviews(button, videos) {
  const group = {button, videos, paused: reduced.matches || Boolean(navigator.connection?.saveData)};
  previewGroups.push(group);
  videos.forEach(video => {
    posterObserver.observe(video);
    observer.observe(video);
  });
  button.onclick = () => {
    group.paused = group.running;
    preferredGroup = group;
    if (!group.paused) {
      film.pause();
      chain.pause();
    }
    syncPreviews();
  };
}
registerPreviews($("#motion"), previews);
window.addEventListener("scroll", schedulePreviews, {passive:true});
document.addEventListener("visibilitychange", syncPreviews);
for (const full of [film, chain]) {
  full.addEventListener("play", syncPreviews);
  full.addEventListener("pause", schedulePreviews);
}

const gallery = $(".gallery");
const dots = all(".dots button");
onClick(dots, i => gallery.scrollTo({
  left: demos[i].offsetLeft - (gallery.clientWidth - demos[i].offsetWidth)/2,
  behavior: reduced.matches ? "instant" : "smooth"
}));
gallery.addEventListener("scroll", () => {
  const center = gallery.getBoundingClientRect().left + gallery.clientWidth / 2;
  const distances = demos.map(demo => Math.abs(demo.getBoundingClientRect().left + demo.offsetWidth / 2 - center));
  select(dots, distances.indexOf(Math.min(...distances)));
}, {passive:true});

// Each real-world clip contains both cameras on a single timeline.
const environments = ["dual", "sim"];
let view = 0;
const clipURL = (index, environment) => "media/" + demos[index].dataset.task + "-" + environments[environment];
onClick(all("#demos .views button"), index => {
  if (view === index) return;
  view = index;
  select(all("#demos .views button"), view);
  $("#demos").classList.toggle("simulation", environments[view] === "sim");
  previews.forEach((video, i) => {
    const base = clipURL(i, view);
    video.dataset.poster = base + ".jpg";
    if (video.hasAttribute("poster")) video.poster = video.dataset.poster;
    video.dataset.preview = base.replace("media/", "media/preview/") + ".mp4";
    video.removeAttribute("src");
    video.load();
  });
  syncPreviews();
});

function showViewer(title, mode) {
  $("#viewer-title").textContent = title;
  figure.hidden = mode !== "figure";
  player.hidden = mode === "figure";
  player.loop = mode !== "figure";
  runDetails.hidden = mode !== "run";
  dialog.classList.toggle("illustration", mode === "figure");
  details.hidden = mode !== "demo";
  film.pause();
  chain.pause();
  dialog.showModal();
  syncPreviews();
}
$(".close").onclick = () => dialog.close();
dialog.addEventListener("click", event => {
  const r = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right ||
      event.clientY < r.top || event.clientY > r.bottom)) dialog.close();
});
dialog.addEventListener("close", () => {
  player.pause();
  player.removeAttribute("src");
  player.removeAttribute("poster");
  player.load();
  player.classList.remove("map");
  syncPreviews();
});
function showFigure(img) {
  figure.href = img.src;
  $("img", figure).src = img.src;
  $("img", figure).alt = img.alt;
  figure.title = tr("Open at full resolution", "查看原图");
  showViewer(img.alt, "figure");
}
$(".diagram").onclick = () => showFigure($(".diagram img"));
const paperFigures = all(".paper-figure");
onClick(paperFigures, i => showFigure($("img", paperFigures[i])));
const simulationNotes = [
  ["The blue path shows the robot’s route. The dashed green line marks the reference route.","蓝线表示机器人实际行进路线，绿色虚线表示参考路线。"],
  ["The red star marks the goal on the map.","地图上的红星标记目标。"],
  ["The orange dashed line traces the person’s path. The blue line traces the robot’s path.","橙色虚线表示行人轨迹，蓝线表示机器人轨迹。"]
];
function playClip(base, start = 0, autoplay = true) {
  player.poster = base + ".jpg";
  player.preload = "metadata";
  player.src = base + ".mp4";
  if (start) player.currentTime = start;
  if (autoplay) player.play().catch(() => {});
}
onClick(demos, index => {
  const picker = $("#demos .views").cloneNode(true);
  $(".clip-switch").replaceChildren(picker);
  const options = all("button", picker);
  const positions = environments.map((_, i) => i === view ? previews[index].currentTime : 0);
  let current = -1;
  function changeView(next) {
    if (current === next) return;
    if (current !== -1) positions[current] = player.currentTime;
    const play = current === -1 || !player.paused;
    current = next;
    select(options, next);
    const simulated = environments[next] === "sim";
    player.classList.toggle("map", simulated);
    playClip(clipURL(index, next), positions[next], play);
    const task = demos[index];
    const instruction = $(simulated ? ".sim" : ".real", task).textContent;
    const prefix = simulated ? "" : $("small", task).textContent + "  ";
    $(".clip-details p").textContent = prefix + "“" + instruction + "”";
    $(".map-key").hidden = !simulated;
    $(".map-key").textContent = simulated ? tr(...simulationNotes[index]) : "";
  }
  onClick(options, changeView);
  showViewer($(".label span", demos[index]).textContent, "demo");
  changeView(view);
});
// Instructions follow the edited real-world trials. Each MP4 includes both camera views at 2×.
const runSets = [
  {icon:"route", title:["Instruction following","指令跟随"], clips:[
    ["g1-if-chair", "Turn right and go straight. Stop at the black chair next to the white table.", "右转后直行，停在白桌旁的黑色椅子前。"],
    ["go2-if-outdoor", "Go straight, turn right after the ramp, then turn right again and find the red fire extinguisher box.", "直走，过了坡道右转，再往前走一段后右转，找到红色灭火器箱。"],
    ["go2-if-vending", "Turn left and go straight. Turn right after the door and stop at the blue vending machine.", "左转后直走，出门右转，找到蓝色自动售货机后停下。"],
    ["go2-if-elevator", "Go straight, turn left at the first intersection, then head to the front right and stop near the elevator.", "直行，在第一个路口左转，再向右前方走，停在电梯附近。"],
    ["go2-if-screen", "Go straight to the end, turn right at the white screen, and stop at the black chair next to the white table.", "直走到尽头，在白色屏幕处右转，停在白桌旁的黑色椅子前。"]
  ]},
  {icon:"box", title:["Object navigation","物体导航"], clips:[
    ["go2-on-outdoor-bin", "Find the yellow trash bin.", "找到黄色垃圾桶。"],
    ["g1-on-firebox", "Find the red fire extinguisher box.", "找到红色灭火器箱。"],
    ["go2-on-humanoid", "Find the silver humanoid robot.", "找到银色的人形机器人。"],
    ["go2-on-orange", "Turn around, then find the orange on the floor.", "转身，找到地上的橙子。"],
    ["go2-on-box", "Find the wooden box.", "找到木箱。"],
    ["go2-on-pipe", "Find the white water pipe.", "找到白色水管。"],
    ["go2-on-plastic-box", "Find the plastic box.", "找到塑料箱。"],
    ["go2-on-firebox", "Find the red fire extinguisher box.", "找到红色灭火器箱。"]
  ]},
  {icon:"track", title:["Visual tracking","视觉跟踪"], clips:[
    ["go2-track-ball", "Follow the black ball.", "跟随黑色的球。"],
    ["g1-track-person", "Follow the person in the brown sweater and black trousers.", "跟随穿棕色毛衣和黑色长裤的人。"],
    ["go2-track-chair", "Follow the black chair.", "跟随黑色椅子。"],
    ["go2-track-distractor", "Follow the person in the black T-shirt and black trousers.", "跟随穿黑色短袖和黑色长裤的人。"]
  ]}
];
const runDetails = $(".run-details");
function labelArrows(root, single = true) {
  $(".prev", root).setAttribute("aria-label", single ? tr("Previous video","上一段视频") : tr("Previous videos","上一组视频"));
  $(".next", root).setAttribute("aria-label", single ? tr("Next video","下一段视频") : tr("Next videos","下一组视频"));
}
function viewRun(set, index) {
  const count = set.clips.length;
  const [name, en, cn] = set.clips[index];
  const title = tr(...set.title) + " · " + (name.startsWith("g1-") ? "G1" : "Go2") +
                " · 2×  (" + (index+1) + "/" + count + ")";
  if (!dialog.open) showViewer(title, "run");
  else $("#viewer-title").textContent = title;
  $("p", runDetails).textContent = "“" + tr(en, cn) + "”";
  $(".prev", runDetails).onclick = () => viewRun(set, (index+count-1)%count);
  $(".next", runDetails).onclick = () => viewRun(set, (index+1)%count);
  playClip("media/deployment/" + name);
}
dialog.addEventListener("keydown", event => {
  if (runDetails.hidden || event.target === player) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    $(event.key === "ArrowLeft" ? ".prev" : ".next", runDetails).click();
  }
});
function buildRunRow(set) {
  const row = $("#run-row").content.firstElementChild.cloneNode(true);
  const strip = $(".run-strip", row);
  const heading = $("h3", row);
  heading.id = "runs-" + set.icon;
  row.setAttribute("aria-labelledby", heading.id);
  setIcon(heading, set.icon);
  const cards = set.clips.map(([name], i) => {
    const card = $("#run-clip").content.firstElementChild.cloneNode(true);
    const video = $("video", card);
    video.dataset.poster = "media/deployment/" + name + ".jpg";
    video.dataset.preview = "media/deployment/" + name + ".mp4";
    card.classList.toggle("inset-right", name === "g1-if-chair");
    $("small", card).textContent = (name.startsWith("g1-") ? "G1" : "Go2") + " · 2×";
    card.onclick = () => viewRun(set, i);
    strip.append(card);
    return card;
  });
  $("#field-runs").append(row);
  registerPreviews($(".run-motion", row), all("video", strip));

  // Read the actual snap interval so swiping, keyboard focus and resizing share one position.
  function position() {
    const step = cards[1].offsetLeft - cards[0].offsetLeft;
    const width = Math.round(strip.clientWidth / step);
    const last = cards.length - width;
    const first = Math.max(0, Math.min(last, Math.round(strip.scrollLeft / step)));
    return {first, width, last, step};
  }
  function updatePosition() {
    const {first, width} = position();
    const range = width === 1 ? String(first+1) : (first+1) + "–" + (first+width);
    const label = range + " / " + cards.length;
    const counter = $(".run-position", row);
    if (label !== counter.textContent) {
      counter.textContent = label;
      labelArrows(row, width === 1);
    }
  }
  function move(direction) {
    const {first, width, last, step} = position();
    let next = first + direction * width;
    if (direction > 0 && first === last) next = 0;
    else if (direction < 0 && first === 0) next = last;
    else if (direction < 0 && first === last && last % width) next = last - last % width;
    strip.scrollTo({left:next * step, behavior:reduced.matches ? "instant" : "smooth"});
  }
  $(".prev", row).onclick = () => move(-1);
  $(".next", row).onclick = () => move(1);
  strip.addEventListener("scroll", updatePosition, {passive:true});
  strip.addEventListener("keydown", event => {
    if (!["ArrowRight","ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    const i = cards.indexOf(event.target);
    const delta = event.key === "ArrowRight" ? 1 : -1;
    cards[(i+delta+cards.length)%cards.length].focus();
  });
  new ResizeObserver(updatePosition).observe(strip);
  return () => {
    $("span", heading).textContent = tr(...set.title);
    labelArrows(row, position().width === 1);
    cards.forEach((card, i) => {
      const [, en, cn] = set.clips[i];
      $(".command", card).textContent = tr(en, cn);
      card.title = tr("Open video","放大播放");
    });
    updatePosition();
  };
}
const translateRuns = runSets.map(buildRunRow);

const timeline = [
  [0,"Overview","概览"], [15.4,"Method","方法"], [56.267,"Simulation","仿真"],
  [85.633,"Tracking","跟踪"], [123.867,"Instructions","指令跟随"], [154.6,"ObjectNav","物体导航"]
];
// The original film carries English captions. Keep translations outside its frames.
const narration = [
  [4.21,7.0,"一个策略能否达到三位专家的水平？"],
  [7,10.96,"ConfluxNav 根据专家对自身动作的反馈进行学习。"],
  [10.96,14.68,"通过多教师同策略蒸馏，一个策略就能接近三位教师的表现。"],
  [15.96,23.83,"从示范数据出发，通过强化学习训练三位专家，再将它们的能力蒸馏到一个策略中。"],
  [26.03,33.8,"给定指令和相机图像，策略用一段简短的词元序列预测两个点和一条路径。"],
  [35.95,44.37,"从相同起点出发，对比八次试验。超过平均水平的回报会强化产生这些回报的决策。"],
  [46.96,54.59,"学生自己选择路径。每一步都由对应任务的专家为学生生成的词元打分。"],
  [56.58,58.76,"我们在仿真中测试了全部三类任务。"],
  [59.67,65.35,"绿色虚线表示参考路线，蓝线表示机器人的实际轨迹。"],
  [67.17,75.4,"现在指令只给出目标物体的名称。左上角的机器人寻找一辆健身车，最后停在车旁。"],
  [77.26,84.19,"跟踪任务的目标会移动。橙色虚线表示行人轨迹，蓝线表示机器人轨迹。"],
  [85.91,89.25,"两台机器人使用同一个策略，各配一台相机。"],
  [90.61,99.81,"四足机器人跟随穿黑色 T 恤的人。即使另一人多次遮挡，它依然能够准确跟踪目标。"],
  [103.43,109.1,"人形机器人跟随穿棕色毛衣的人，四足机器人跟随人形机器人。"],
  [109.1,113.84,"左上角是四足机器人的视角，右上角是人形机器人的视角。"],
  [115.41,121.26,"目标也可以是移动的物体，例如室内的滑轮椅，或者院子里的球。"],
  [124.31,130.71,"四足机器人在第一个路口左转，然后向右偏转，停在电梯旁。"],
  [136.58,142.2,"白色屏幕标记转弯的位置，桌旁的黑色座椅标记停下的位置。"],
  [146.26,150.83,"两台机器人都能在室内和室外按指令导航。"],
  [155.06,161.79,"在物体导航任务中，红点标记目标，橙点表示机器人下一步应该前往的位置。"],
  [164.15,169.05,"我们在室内和室外测试了多种物体导航任务。"],
  [179.67,182.9,"一个策略让两台机器人都能完成三类任务。"]
];
function markChapter() {
  if (zh) {
    const cue = narration.find(([a,b]) => film.currentTime >= a && film.currentTime < b);
    $(".spoken").textContent = cue?.[2] || "";
  }
  all("button", chapters).forEach((button, i) => {
    if (timeline[i][0] <= film.currentTime && (!timeline[i+1] || timeline[i+1][0] > film.currentTime))
      button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
}
function revealControls() {
  film.controls = true;
  filmCover.hidden = true;
}
function playFilm(start) {
  revealControls();
  if (start !== undefined) film.currentTime = start;
  film.play().catch(() => { /* Native play remains available if playback was blocked. */ });
}
function renderChapters() {
  chapters.setAttribute("aria-label",tr("Video chapters","视频章节"));
  film.setAttribute("aria-label",tr("ConfluxNav project video","ConfluxNav 完整视频"));
  filmCover.setAttribute("aria-label",tr("Play full video, 3 minutes 3 seconds","播放完整视频，时长 3 分 03 秒"));
  $(".spoken").hidden = !zh || filmCover.hidden === false;
  chapters.replaceChildren();
  timeline.forEach(([start,en,cn]) => {
    const button = document.createElement("button");
    const time = Math.floor(Math.round(start) / 60) + ":" + String(Math.round(start) % 60).padStart(2,"0");
    button.innerHTML = "<span>" + time + "</span>" + tr(en,cn);
    button.onclick = () => playFilm(start);
    chapters.append(button);
  });
  markChapter();
}
film.addEventListener("timeupdate", markChapter);
film.addEventListener("play", () => {
  revealControls();
  $(".spoken").hidden = !zh;
  chain.pause();
});
chain.addEventListener("play", () => film.pause());
filmCover.onclick = () => playFilm();
$("#watch").onclick = event => {
  event.preventDefault();
  $("#film").scrollIntoView({block: "center", behavior: reduced.matches ? "instant" : "smooth"});
  playFilm();
};
// Keep native controls as the fallback when JavaScript is unavailable.
film.controls = false;
filmCover.hidden = false;

let copyTimeout;
const copy = $("#copy");
function resetCopy() {
  setIcon(copy, "copy-icon");
  $("span",copy).textContent = tr("Copy","复制");
}
copy.onclick = async () => {
  clearTimeout(copyTimeout);
  const code = $("#bibtex");
  try {
    await navigator.clipboard.writeText(code.textContent);
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
    if (!document.execCommand("copy")) {
      $("span",copy).textContent = tr("Select & copy","请手动复制");
      return;
    }
    selection.removeAllRanges();
  }
  setIcon(copy,"check");
  $("span",copy).textContent = tr("Copied","已复制");
  copyTimeout = setTimeout(resetCopy, 1900);
};

function renderLanguage() {
  document.documentElement.lang = tr("en","zh-Hans");
  translations.forEach(([el, en]) => el.innerHTML = zh ? el.dataset.zh : en);
  dots.forEach((dot, i) => dot.setAttribute("aria-label", $(".label span", demos[i]).textContent));
  const lang = $("#language span");
  lang.textContent = tr("中文","English");
  lang.lang = tr("zh-Hans","en");
  $(".close").setAttribute("aria-label",tr("Close","关闭"));
  $("#demos .views").setAttribute("aria-label",tr("Environment","演示环境"));
  $(".dots").setAttribute("aria-label",tr("Tasks","选择任务"));
  const titles = [tr("ConfluxNav at a glance","ConfluxNav 总览"),
                  tr("R2R success rate and latency per policy call","R2R 成功率与单次策略调用时延")];
  paperFigures.forEach((button, i) => {
    $("img", button).alt = titles[i];
    button.setAttribute("aria-label",tr("Enlarge ","放大") + titles[i]);
  });
  labelArrows(runDetails);
  translateRuns.forEach(update => update());
  renderChapters();
  menu.setAttribute("aria-label",tr("Menu","菜单"));
  renderResults(model);
  renderStage(stage);
  syncPreviews();
  trackSection();
}
$("#language").onclick = () => {
  zh = !zh;
  renderLanguage();
  if (location.protocol !== "file:") {
    const url = new URL(location.href);
    if (zh) url.searchParams.set("lang","zh");
    else url.searchParams.delete("lang");
    history.replaceState(null,"",url);
  }
};
renderLanguage();
