const { courses, faults, interviews, xqq } = JSON.parse(document.querySelector("#course-data").textContent);
const main = document.querySelector("main");
if (location.protocol === "file:" && location.pathname.endsWith("/public/courses.html")) {
  document.querySelector(".studio").href = "../offline-pages/index.html";
  for (const course of courses) {
    for (const topic of course.topics) topic.route = "../offline-pages/" + topic.route;
  }
}
const repository = "https://github.com/xiaolengWangWang/huawei-network-engineer/blob/main/";
const storeKey = "netlab.courses.v1.";
const memory = new Map();
let level = "全部";
let query = "";

function read(course) {
  try {
    const data = JSON.parse(localStorage.getItem(storeKey + course.id));
    if (Array.isArray(data?.done) && data.answers) {
      if (memory.get(course.id)?.time > data.time) return memory.get(course.id);
      return data;
    }
  } catch {
    document.querySelector("#notice").hidden = false;
    document.querySelector("#notice").textContent = "浏览器限制了存储，本次记录仅在当前页面保留。";
  }
  return memory.get(course.id) || { done: [], notes: "", answers: {} };
}

function save(course, progress) {
  progress.time = Date.now();
  memory.set(course.id, progress);
  try {
    localStorage.setItem(storeKey + course.id, JSON.stringify(progress));
  } catch {
    const notice = document.querySelector("#notice");
    notice.textContent = "暂时无法保存到浏览器，请在离开前导出实验记录。";
    notice.hidden = false;
  }
}

function escapeText(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function rich(value) {
  return escapeText(value).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

function paragraphs(value) {
  return value.split(/\n\n+/).map(text => `<p>${rich(text)}</p>`).join("");
}

function original(ref, title = ref.title) {
  return `<a target="_blank" rel="noopener" href="${repository}${encodeURI(ref.path)}">${escapeText(title)} ↗</a>`;
}

function destination(course, progress) {
  if (progress.result) return "result";
  if (progress.last === "lab" || course.chapters[Number(progress.last) - 1]) return progress.last;
  const next = course.chapters.findIndex((_, index) => !progress.done.includes(index));
  return next < 0 ? "lab" : next + 1;
}

function renderCard(course) {
  const progress = read(course);
  const count = progress.done.length;
  const score = progress.result?.score;
  const label = progress.result ? `复盘 · ${score} / ${course.checks.length}` : progress.time ? "继续学习" : "开始学习";
  return `<a class="card" href="#${course.id}/${destination(course, progress)}">
    <div class="row"><span class="track ${course.level}">${course.level}</span>
      <small>${escapeText(course.tags.slice(0, 3).join(" · ").toUpperCase())}</small></div>
    <h3>${escapeText(course.title)}</h3>
    <p>${escapeText(course.goal)}</p>
    <div class="foot"><small>${count ? "已读 " + count + " / " : ""}${course.chapters.length} 章 · 1 个实验</small>
      <strong>${label} →</strong></div></a>`;
}

function catalog() {
  main.innerHTML = `<section class="hero">
    <div><h1>跟着一份报表，学数通</h1>
      <p>从电脑发出第一帧，到分支选路，再到异地机房的传输故障。</p>
      <a class="btn" href="#packet-path/1">从第一课开始 →</a></div>
    <div class="route" aria-label="跨级案例选课">
      <a class="node" href="#office-vlan/2"><b><i class="pc"></i></b>办公接入</a>
      <a class="node" href="#branch-routing/2"><b><i class="router" aria-hidden="true">⇄</i></b>分支路由</a>
      <a class="node" href="#dc-fabric/2"><b><i class="rack"></i></b>异地机房</a>
    </div>
  </section>
  <div class="bar">
    <div class="filters" aria-label="按主课等级筛选">
      ${["全部", "HCIA", "HCIP", "HCIE"].map(item =>
        `<button aria-pressed="${item === level}">${item}</button>`).join("")}
    </div>
    <input class="search" type="search" value="${escapeText(query)}" aria-label="搜索课程、短课、协议和题号" placeholder="搜知识点、协议或题号，例如 OSPF">
  </div><section id="results" aria-live="polite"></section>`;
  main.querySelector(".filters").onclick = event => {
    if (!event.target.matches("button")) return;
    level = event.target.textContent;
    for (const button of main.querySelectorAll(".filters button")) {
      button.setAttribute("aria-pressed", button.textContent === level);
    }
    search();
  };
  main.querySelector(".search").oninput = event => {
    query = event.target.value;
    search();
  };
  search();
}

function questionText(q) {
  return [q.source, q.title, ...q.sections, q.prompt, q.why, q.lesson].join(" ");
}

function search() {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = text => terms.every(term => text.toLowerCase().includes(term));
  const list = courses.filter(c => level === "全部" || c.level === level);
  const hits = [];
  for (const c of list) {
    if (!terms.length) {
      hits.push(renderCard(c));
      continue;
    }
    const heading = [c.title, c.level, ...c.tags, ...c.symptoms, c.goal].join(" ");
    if (matches(heading)) hits.push(renderCard(c));
    c.chapters.forEach((ch, i) => {
      const link = `#${c.id}/${i + 1}`;
      if (matches([c.level, ch.title, ch.text, ch.point.title, ch.point.prompt, ch.point.why].join(" "))) {
        hits.push(`<a class="hit" href="${link}"><strong>${rich(ch.title)}</strong><span>${c.level} · ${rich(c.title)} / 第 ${i + 1} 章</span></a>`);
      }
      ch.lessons.forEach((item, index) => {
        if (matches([item.title, item.text, item.path].join(" "))) {
          hits.push(`<a class="hit" href="${link}/${index}"><strong>${rich(item.title)}</strong><span>短课 · ${rich(ch.title)}</span></a>`);
        }
      });
    });
    for (const item of c.review) {
      if (matches(item.id + " " + item.prompt)) {
        hits.push(`<a class="hit" href="#${c.id}/lab"><strong>${item.id} · ${rich(item.prompt)}</strong><span>关联复习 · ${rich(c.title)}</span></a>`);
      }
    }
  }
  if (terms.length) {
    xqq.forEach((q, i) => {
      if ((level === "全部" || q.source.startsWith(level + " ")) && matches(questionText(q))) {
        hits.push(`<a class="hit" href="#review/xqq/${i}"><strong>${rich(q.prompt)}</strong><span>${rich(q.source)} · ${rich(q.title)}</span></a>`);
      }
    });
    interviews.forEach((topic, i) => {
      if (!list.some(c => c.topics.some(t => t.title === topic.title))) return;
      for (const item of topic.items) {
        if (matches([topic.title, item.prompt, item.why].join(" "))) {
          hits.push(`<a class="hit" href="#review/oral/${i}"><strong>${rich(item.prompt)}</strong><span>专题问答 · ${rich(topic.title)}</span></a>`);
        }
      }
    });
  }
  document.querySelector("#results").innerHTML = hits.length
    ? `<div class="${terms.length ? "tiles" : "grid"}">${hits.join("")}</div>`
    : '<p class="box">没有匹配结果。试试其他关键词，或将主课等级切换到「全部」。</p>';
}

function pointCard(course, index, retry = false) {
  const point = course.chapters[index].point;
  const selected = retry ? undefined : read(course).picks?.[point.prompt];
  const answered = typeof selected === "boolean";
  const correct = selected === point.answer;
  return `<section class="point" data-course="${course.id}" data-chapter="${index}">
    <div class="foot"><strong>${rich(point.title)}</strong>
      <a class="sub" href="#${course.id}/${index+1}">${course.level} · ${rich(course.chapters[index].title)} ↗</a></div>
    <p>${rich(point.prompt)}</p>
    <div class="row">${[true, false].map(value => `<button class="btn ${selected === value ? "" : "secondary"}"
      aria-pressed="${selected === value}" data-choice="${value}">${value ? "正确" : "错误"}</button>`).join("")}</div>
    <div role="status">${answered ? `<p><b class="${correct ? "good" : "bad"}">${correct ? "答对了" : "再想一想"}。</b>${rich(point.why)}</p>` : ""}</div>
  </section>`;
}

main.addEventListener("click", event => {
  const button = event.target.closest("[data-choice]");
  if (!button) return;
  const section = button.closest(".point");
  const course = courses.find(c => c.id === section.dataset.course);
  const index = Number(section.dataset.chapter);
  const progress = read(course);
  progress.picks ??= {};
  progress.picks[course.chapters[index].point.prompt] = button.dataset.choice === "true";
  save(course, progress);
  section.outerHTML = pointCard(course, index);
});

function reviewPage(mode, selectedTopic) {
  const tabs = [["points", "考点辨析"], ["wrong", "错题重练"], ["oral", "专题问答"], ["xqq", "校企桥章节"]];
  const current = tabs.some(([id]) => id === mode) ? mode : "points";
  main.innerHTML = `<h1>考点复习</h1><div class="bar"><div class="row">
    ${tabs.map(([id,name]) => `<a class="btn ${current === id ? "" : "secondary"}" href="#review/${id}">${name}</a>`).join("")}
    </div><input class="search" type="search" placeholder="搜索本组考点或解析" aria-label="搜索本组考点或解析"></div>
    <div class="box" id="review-items"></div>`;
  const input = main.querySelector(".search");
  function list() {
    const terms = input.value.toLowerCase().trim().split(/\s+/);
    const matches = text => terms.every(term => text.toLowerCase().includes(term));
    const rows = [];
    if (current === "xqq") {
      xqq.forEach((q, i) => {
        if (!matches(questionText(q))) return;
        rows.push(`<section id="topic-${i}"><h3>${rich(q.source)} · ${rich(q.title)}</h3>
          <p>${rich(q.sections.join("、"))}</p>
          <p>${q.tasks ? "作业标题 " + q.tasks + " 条" : "仅参考章节目录"} · 本地自编题</p>
          <details><summary>${rich(q.prompt)}</summary><p>${rich(q.why)}</p>
          <a href="#${q.target}">关联学习 · ${rich(q.lesson)} →</a></details></section>`);
      });
    } else if (current === "oral") {
      interviews.forEach((topic, i) => {
        const items = topic.items.filter(q => matches([topic.title, q.prompt, q.why].join(" ")));
        if (!items.length) return;
        rows.push(`<section id="topic-${i}"><h3>${original(topic)}</h3>${items.map(item =>
          `<details><summary>${rich(item.prompt)}</summary><p>${rich(item.why)}</p></details>`).join("")}</section>`);
      });
    } else {
      for (const course of courses) {
        const picks = read(course).picks || {};
        course.chapters.forEach((chapter, index) => {
          const point = chapter.point;
          const retry = current === "wrong";
          if (retry && (picks[point.prompt] === undefined || picks[point.prompt] === point.answer)) return;
          if (matches([course.level, chapter.title, point.title, point.prompt, point.why].join(" "))) {
            rows.push(pointCard(course,index,retry));
          }
        });
      }
    }
    main.querySelector("#review-items").innerHTML = rows.join("") ||
      (current === "wrong" && !input.value ? "暂无待重练的辨析题。" : "没有匹配结果。");
  }
  list();
  input.oninput = list;
  if (current === "oral" || current === "xqq") document.getElementById("topic-" + selectedTopic)?.scrollIntoView();
}

function mine() {
  const opened = courses.filter(c => read(c).time).sort((a, b) => read(b).time - read(a).time);
  main.innerHTML = `<h1>我的学习</h1>
    <p class="headline">已读 ${opened.reduce((sum,c) => sum + read(c).done.length, 0)} 章 · 已交卷 ${opened.filter(c => read(c).result).length} 门</p>
    ${opened.length ? `<div class="grid">${opened.map(renderCard).join("")}</div>`
      : '<a class="btn" href="#catalog">前往选课 →</a>'}
    <footer>学习记录保存在当前浏览器，实验笔记可以在考核页导出。</footer>`;
}

function troubleshooting() {
  main.innerHTML = `<h1>按现象排障</h1><p class="headline">先选最接近的现象，核对第一条证据，再进入对应课程。</p>
    <div class="box">${faults.map(f => `<details>
      <summary>${rich(f.symptom)}</summary><p>${rich(f.check)}</p>
      <div class="row"><a class="btn" href="#${f.target}">回到相关课程</a>${original(f, "查看排障原文")}</div>
    </details>`).join("")}</div>`;
}

function study(course, step, lesson) {
  const progress = read(course);
  const link = id => `#${course.id}/${id}`;
  const current = id => String(id) === step ? 'aria-current="page"' : "";
  const number = Number(step);
  const chapter = course.chapters[number - 1];
  if (!chapter && step !== "lab" && !(step === "result" && progress.result)) {
    location.replace(link(1));
    return;
  }
  if (chapter || step === "lab") {
    progress.last = step;
    save(course, progress);
  }
  main.innerHTML = `<a href="#catalog">← 课程中心</a>
    <div class="lesson"><aside>
      <strong class="track ${course.level}">${course.level}</strong><h3>${rich(course.title)}</h3>
      <div class="sub">已读 ${progress.done.length} / ${course.chapters.length} 章</div>
      ${course.chapters.map((ch,i) => `<a ${current(i+1)} href="${link(i+1)}">${progress.done.includes(i) ? "✓" : i+1}　${rich(ch.title)}</a>`).join("")}
      <a ${current("lab")} href="${link("lab")}">实验考核</a>
      ${progress.result ? `<a ${current("result")} href="${link("result")}">成绩与补学</a>` : ""}
      <div class="line"><span class="sub">交互实验室</span>
       ${course.topics.map(t => `<a href="${t.route}" target="_blank" rel="noopener">${rich(t.title)} ↗</a>`).join("")}</div>
    </aside><article></article></div>`;
  const article = main.querySelector("article");
  if (chapter) {
    article.innerHTML = `<div class="sub">${rich(course.title)} / 第 ${number} 章</div>
      <h1>${rich(chapter.title)}</h1>
      ${number === 1 ? `<div class="intro">${rich(course.intro)}</div>` : ""}
      ${paragraphs(chapter.text)}
      <h2>考点辨析</h2>
      ${pointCard(course, number - 1)}
      <div class="actions">
        ${number > 1 ? `<a href="${link(number-1)}">← 上一章</a>` : "<span></span>"}
        <button class="btn" id="complete">${progress.done.includes(number-1) ? "" : "标为已读，"}${number === course.chapters.length ? "进入实验" : "下一章"} →</button>
      </div>
      <h2>延伸短课 · ${chapter.lessons.length}</h2>
      ${chapter.lessons.map((item, i) => `<details ${String(i) === lesson ? "open" : ""}>
        <summary>${rich(item.title)}</summary><p>${rich(item.text)}</p>${original(item, "阅读原文与练习")}
      </details>`).join("")}`;
    article.querySelector("#complete").onclick = () => {
      if (!progress.done.includes(number-1)) progress.done.push(number-1);
      save(course, progress);
      location.hash = link(number === course.chapters.length ? "lab" : number+1);
    };
    article.querySelector("details[open]")?.scrollIntoView({block:"center"});
  } else if (step === "lab") {
    assessment(article, course, progress);
  } else {
    showResult(article, course, progress);
  }
}

function assessment(article, course, progress) {
  article.innerHTML = `<div class="sub">${rich(course.title)}</div><h1>实验考核</h1>
    <div class="intro">情境推演 · 根据课程中的模拟记录作答。每题 1 分，实操记录供自己复核。</div>
    ${paragraphs(course.case)}
    <details><summary>回看章节数据与案例条件</summary>
      ${course.chapters.map(ch => `<h3>${rich(ch.title)}</h3>${paragraphs(ch.text)}`).join("")}
    </details>
    <details><summary>实验与配套资料</summary>
      ${course.practice.map(ref => `<p>${original(ref)}</p>`).join("")}</details>
    <h2>实验记录</h2>
    <textarea rows="4" maxlength="8000" aria-label="实验记录" placeholder="可选。记下观测点、关键数据、判断和复验结果。">${escapeText(progress.notes)}</textarea>
    <button class="sub" id="export">导出实验记录 ↓</button>
    <form>${course.checks.map((item,i) => `<fieldset>
      <legend>${i+1}. ${rich(item.prompt)}</legend>
      ${item.choices.map((choice,j) => {
        const key = "ABC"[j];
        return `<label><input required type="radio" name="q${i}" value="${key}" ${progress.answers[i] === key ? "checked" : ""}> ${key}　${rich(choice)}</label>`;
      }).join("")}
    </fieldset>`).join("")}
    <button class="btn" type="submit">提交并查看解析 →</button></form>`;
  article.querySelector("textarea").oninput = event => {
    progress.notes = event.target.value;
    save(course, progress);
  };
  article.querySelector("#export").onclick = () => {
    const report = [course.title, course.case, "实验记录", progress.notes].join("\n\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([report], {type:"text/plain;charset=utf-8"}));
    a.download = course.id + "-实验记录.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const form = article.querySelector("form");
  form.onchange = event => {
    progress.answers[event.target.name.slice(1)] = event.target.value;
    save(course, progress);
  };
  form.onsubmit = event => {
    event.preventDefault();
    const formData = new FormData(form);
    const answers = course.checks.map((_,i) => formData.get("q"+i));
    const score = course.checks.filter((q,i) => answers[i] === q.answer).length;
    progress.result = { answers, score };
    progress.answers = {};
    save(course,progress);
    location.hash = course.id + "/result";
  };
}

function showResult(article, course, progress) {
  const { score, answers } = progress.result;
  article.innerHTML = `<div class="sub">${rich(course.title)} · 最近一次情境考核</div>
    <h1>答对 ${score} / ${course.checks.length} 题</h1>
    ${course.checks.map((q,i) => {
      const ok = answers[i] === q.answer;
      return `<section class="review">
        <strong class="${ok ? "good" : "bad"}">${ok ? "答对" : "待复习"} · ${rich(q.prompt)}</strong>
        <p>你的选择 ${escapeText(answers[i])}　正确选项 ${q.answer} · ${rich(q.choices["ABC".indexOf(q.answer)])}</p>
        <p>${rich(q.why)}</p><a href="#${course.id}/${i+1}">回看第 ${i+1} 章 · ${rich(course.chapters[i].title)} →</a>
      </section>`;
    }).join("")}
    ${course.review.length ? `<details><summary>配套 HCIA 模拟题 · ${course.review.length}</summary>
      ${course.review.map(q => `<p>${q.id} · ${rich(q.prompt)}</p>`).join("")}
      ${original({path:"HCIA/exams/01-模拟考试-试卷.md"}, "打开原试卷")}
    </details>` : ""}
    <div class="actions"><a class="btn secondary" href="#${course.id}/lab">重新练习</a><a class="btn" href="#mine">我的学习 →</a></div>`;
}

function render() {
  const [page,step,lesson] = location.hash.slice(1).split("/");
  const course = courses.find(c => c.id === page);
  const active = ["faults","mine","review"].includes(page) ? page : "catalog";
  for (const a of document.querySelectorAll("nav a")) {
    if (a.hash === "#" + active) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  }
  document.title = (course?.title || "数通课程中心") + " · NetLab";
  window.scrollTo(0,0);
  main.focus({preventScroll:true});
  if (course) study(course,step,lesson);
  else if (active === "review") reviewPage(step,lesson);
  else if (active === "mine") mine();
  else if (active === "faults") troubleshooting();
  else catalog();
}

window.addEventListener("hashchange",render);
render();
