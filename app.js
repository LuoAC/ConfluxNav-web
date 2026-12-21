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
  $("#gains").textContent = `The ${size} student improves on supervised fine-tuning by ${sft} percentage points and on multi-task RL by ${rl} points at the same model size.`;
  if (size !== "4B") {
    // 64.3% is the best R2R score among the five open-source 7B baselines.
    const margin = points(results[index].sr[0], 64.3).toFixed(1);
    $("#gains").textContent += ` On R2R, the panoramic ${size} student outperforms all five open-source 7B baselines by at least ${margin} percentage points.`;
  }
  renderComparison();
}
function renderComparison() {
  const {size, sr} = results[model];
  select(all(".compare button"), Number(compareTeachers));
  const reference = compareTeachers ? teachers : prior.map(row => row[1]);
  const deltas = sr.map((score, i) => points(score, reference[i]));
  const wins = deltas.filter(d => d > 0).length;
  const gap = Math.max(...deltas.map(Math.abs)).toFixed(1);
  $("#reference").textContent = compareTeachers ? "4B teacher" : "Best prior";
  $("#student").textContent = size + " student";
  $("#finding").textContent = compareTeachers
    ? `Across all ten benchmarks, the largest gap between the ${size} student and its 4B teachers is ${gap} percentage points.`
    : `With panoramic RGB, the ${size} student outperforms every prior method listed in the paper on ${wins} of 10 benchmarks.`;
  $("tbody").innerHTML = sr.map((score, i) => {
    const delta = deltas[i];
    const task = i < 2 ? "instruction" : i < 8 ? "object" : "tracking";
    const name = compareTeachers ? "" : `<small>${prior[i][0]}</small> `;
    const label = (delta > 0 ? "+" : "") + delta.toFixed(1).replace("-", "−");
    return `<tr><td><span class="${task}"></span>${benchmarks[i]}</td>
      <td>${name}${reference[i].toFixed(1)}%</td><td>${score.toFixed(1)}%</td>
      <td class="${delta > 0 ? "gain" : ""}">${label}</td></tr>`;
  }).join("");
  $("#difference").textContent = compareTeachers
    ? "Δ is the student’s success rate minus the corresponding specialist’s, in percentage points. Both use panoramic RGB."
    : "Δ is the student’s success rate minus the highest prior rate on each benchmark, in percentage points. Camera setups and evaluation protocols vary across methods.";
}
onClick(all(".sizes button"), renderResults);
onClick(all(".compare button"), index => {
  compareTeachers = index === 1;
  renderComparison();
});

const diagrams = [
  [2,"Action representation"],
  [3,"Online reinforcement learning"],
  [5,"Multi-teacher on-policy distillation"]
];
function renderStage(index) {
  select(all(".steps button"), index);
  all(".step-text").forEach((text,i) => text.hidden = i !== index);
  $(".method-panel").classList.toggle("wide", index !== 0);
  const [number, name] = diagrams[index];
  const img = $(".diagram img");
  img.src = "assets/fig-" + number + ".webp";
  img.alt = name;
  $(".diagram").setAttribute("aria-label", "Enlarge " + img.alt);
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
    button.title = running ? "Pause previews" : "Play previews";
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
  showViewer(img.alt, "figure");
}
$(".diagram").onclick = () => showFigure($(".diagram img"));
const paperFigures = all(".paper-figure");
onClick(paperFigures, i => showFigure($("img", paperFigures[i])));
const simulationNotes = [
  "The blue path shows the robot’s route. The dashed green line marks the reference route.",
  "The red star marks the goal on the map.",
  "The orange dashed line traces the person’s path. The blue line traces the robot’s path."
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
    $(".map-key").textContent = simulated ? simulationNotes[index] : "";
  }
  onClick(options, changeView);
  showViewer($(".label span", demos[index]).textContent, "demo");
  changeView(view);
});
// Instructions follow the edited real-world trials. Each MP4 includes both camera views at 2×.
const runSets = [
  {icon:"route", title:"Instruction following", clips:[
    ["g1-if-chair", "Turn right and go straight. Stop at the black chair next to the white table."],
    ["go2-if-outdoor", "Go straight, turn right after the ramp, then turn right again and find the red fire extinguisher box."],
    ["go2-if-vending", "Turn left and go straight. Turn right after the door and stop at the blue vending machine."],
    ["go2-if-elevator", "Go straight, turn left at the first intersection, then head to the front right and stop near the elevator."],
    ["go2-if-screen", "Go straight to the end, turn right at the white screen, and stop at the black chair next to the white table."]
  ]},
  {icon:"box", title:"Object navigation", clips:[
    ["go2-on-outdoor-bin", "Find the yellow trash bin."],
    ["g1-on-firebox", "Find the red fire extinguisher box."],
    ["go2-on-humanoid", "Find the silver humanoid robot."],
    ["go2-on-orange", "Turn around, then find the orange on the floor."],
    ["go2-on-box", "Find the wooden box."],
    ["go2-on-pipe", "Find the white water pipe."],
    ["go2-on-plastic-box", "Find the plastic box."],
    ["go2-on-firebox", "Find the red fire extinguisher box."]
  ]},
  {icon:"track", title:"Visual tracking", clips:[
    ["go2-track-ball", "Follow the black ball."],
    ["g1-track-person", "Follow the person in the brown sweater and black trousers."],
    ["go2-track-chair", "Follow the black chair."],
    ["go2-track-distractor", "Follow the person in the black T-shirt and black trousers."]
  ]}
];
const runDetails = $(".run-details");
function labelArrows(root, single = true) {
  $(".prev", root).setAttribute("aria-label", single ? "Previous video" : "Previous videos");
  $(".next", root).setAttribute("aria-label", single ? "Next video" : "Next videos");
}
function viewRun(set, index) {
  const count = set.clips.length;
  const [name, instruction] = set.clips[index];
  const title = set.title + " · " + (name.startsWith("g1-") ? "G1" : "Go2") +
                " · 2×  (" + (index+1) + "/" + count + ")";
  if (!dialog.open) showViewer(title, "run");
  else $("#viewer-title").textContent = title;
  $("p", runDetails).textContent = "“" + instruction + "”";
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
  $("span", heading).textContent = set.title;
  const cards = set.clips.map(([name, instruction], i) => {
    const card = $("#run-clip").content.firstElementChild.cloneNode(true);
    const video = $("video", card);
    video.dataset.poster = "media/deployment/" + name + ".jpg";
    video.dataset.preview = "media/deployment/" + name + ".mp4";
    card.classList.toggle("inset-right", name === "g1-if-chair");
    $("small", card).textContent = (name.startsWith("g1-") ? "G1" : "Go2") + " · 2×";
    $(".command", card).textContent = instruction;
    card.title = "Open video";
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
  updatePosition();
}
runSets.forEach(buildRunRow);

const timeline = [
  [0,"Overview"], [15.4,"Method"], [56.267,"Simulation"],
  [85.633,"Tracking"], [123.867,"Instructions"], [154.6,"ObjectNav"]
];
function markChapter() {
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
  timeline.forEach(([start, label]) => {
    const button = document.createElement("button");
    const time = Math.floor(Math.round(start) / 60) + ":" + String(Math.round(start) % 60).padStart(2,"0");
    button.innerHTML = "<span>" + time + "</span>" + label;
    button.onclick = () => playFilm(start);
    chapters.append(button);
  });
  markChapter();
}
film.addEventListener("timeupdate", markChapter);
film.addEventListener("play", () => {
  revealControls();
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
  $("span",copy).textContent = "Copy";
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
      $("span",copy).textContent = "Select & copy";
      return;
    }
    selection.removeAllRanges();
  }
  setIcon(copy,"check");
  $("span",copy).textContent = "Copied";
  copyTimeout = setTimeout(resetCopy, 1900);
};

labelArrows(runDetails);
renderChapters();
renderResults(model);
renderStage(0);
syncPreviews();
trackSection();
