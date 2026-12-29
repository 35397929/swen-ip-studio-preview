const motion = window.SwenMotion;
const categories = { hook: '开场', style: '风格', storyboard: '分镜', audio: '声音', publish: '发布' };
const platforms = ['视频号', '抖音', '小红书', '哔哩哔哩', 'YouTube', 'X'];
let listMode = false;
let category = 'hook',
  search = '',
  layout = '',
  lastView,
  lastStep,
  selectedShot = 0,
  safe = '',
  auditTimer,
  auditSeq = 0,
  composing = false,
  locked = false,
  epoch = 0;
const mini = (a, t) => btn(a, t, '', 'btn mini');
const actionLink = (a, t) => btn(a, t, '', 'link');
const tabs = (kind, list, value) =>
  `<div class="row wrap">${Object.entries(list)
    .map(([k, t]) => btn(kind + ':' + k, t, '', 'btn mini ' + (value === k ? 'primary' : '')))
    .join('')}</div>`;
const titleBar = (t, tools = '') =>
  `<div class="between wrap"><h1>${t}</h1><div class="row wrap">${tools}</div></div>`;
const values = (list) => Object.fromEntries(list.map((k) => [k, k]));
function fields(obj, dict) {
  return Object.entries(dict)
    .map(([k, label]) => {
      const v = esc(obj[k] ?? '');
      const type = [
        'followers',
        'avgViews',
        'completionRate',
        'interactionRate',
        'views',
        'likes',
        'shares',
        'followersGained',
      ].includes(k)
        ? 'number'
        : k === 'publishAt'
          ? 'datetime-local'
          : /passcode|apiKey/i.test(k)
            ? 'password'
            : 'text';
      return field(
        label,
        ['summary', 'content', 'promptSnippet', 'reviewNote'].includes(k)
          ? `<textarea rows="${k === 'content' ? 5 : 2}" name="${k}">${v}</textarea>`
          : `<input type="${type}" name="${k}" value="${v}" ${type === 'number' ? `min="0" step="${k.endsWith('Rate') ? '0.1' : '1'}" ${k.endsWith('Rate') ? 'max="100"' : ''} required` : ''}>`,
      );
    })
    .join('');
}
function rail(p) {
  const a = data.workspaceAuth;
  return `<aside><div class="brand row"><span class="brandmark">${icon('play')}</span><b>斯文<small>数字人 IP 工作台</small></b></div>
${btn('new', '新建项目', 'plus', 'btn primary')}
<nav data-flip-nav="sidebar">${Object.entries(views)
    .map(([k, v], i) =>
      btn(
        'view:' + k,
        v,
        ['home', 'folder', 'trend', 'stack', 'user', 'book', 'settings'][i],
        view === k ? 'active' : '',
      ),
    )
    .join('')}</nav>
<div class="recent"><p class="muted">最近编辑</p>${[...data.projects]
    .sort((a, b) => b.modified.localeCompare(a.modified))
    .slice(0, 4)
    .map((x) => btn('open:' + x.id, `<span class="clip">${esc(x.name)}</span>`, 'file', ''))
    .join('')}</div>
<div class="foot">${btn('help', '使用说明', 'book', 'link')}<button class="profile row" data-a="pass"><img src="./media/white.jpg" alt=""><div class="grow"><b class="clip">${esc(a.creatorName || '创作者')}</b><small class="clip">${esc(a.studioRole || '个人工作空间')}</small></div>${icon('lock', 15)}</button></div></aside><div class="mask" data-a="menu"></div>`;
}
const themeLabel = () => (motion.getTheme() === 'dark' ? '☾ 暗色' : '☀ 浅色');
function topbar(p) {
  return `<header class="between"><div class="row grow">${ico('menu', 'menu', '收展导航')}<b class="desktop">斯文 · 数字人 IP 工作台</b><select aria-label="切换项目" id="switch">${opt(Object.fromEntries(data.projects.map((x) => [x.id, x.name])), p.id)}</select>${ico('rename', 'pen', '修改项目名')}</div>
<div class="row wrap">${window.DemoAdapter ? '<small class="cloud-tag" title="仅存此浏览器，请勿输入敏感资料">☁ 云端交互体验版</small>' : ''}<small id="status">已自动保存</small>${btn('theme', themeLabel(), '', 'link')}${actionLink('motion', '动效 · ' + (motion.isMotionOn() ? '开' : '关'))}${ico('dock', 'settings', '引擎与连接')}${data.workspaceAuth.hasPasscode ? ico('lock', 'lock', '立即锁定') : ico('exit', 'lock', '返回创作门户')}</div></header>`;
}
function board() {
  const stage = (p) => (p.link ? 3 : p.film && !p.changed ? 2 : p.raw || p.voice || p.busy ? 1 : 0);
  const schedule = (p) => data.matrix.schedules[p.id] || '';
  return `<section class="stack">${titleBar(views.projects, mini('listMode', listMode ? '四阶段看板' : '项目列表') + btn('new', '新建项目', 'plus', 'btn primary'))}
${
  listMode
    ? data.projects.map(projectRow).join('')
    : `<div class="kanban-grid">${['选题草稿', '剪辑制作中', '成片待发', '已发布复盘']
        .map((name, i) => {
          const list = data.projects
            .filter((p) => stage(p) === i)
            .sort((a, b) => (schedule(a) || 'z').localeCompare(schedule(b) || 'z'));
          return `<section><div class="between"><b>${name}</b><small>${list.length}</small></div>${list.map((p) => `<article class="stack compact sw-card"><button data-a="open:${p.id}">${img({ example: p.film || p.raw || entry('templates', p.template).example }, 'boardpic')}</button><strong>${esc(p.name)}</strong><small>${esc(p.busy || p.platform)} · ${esc(schedule(p).replace('T', ' ') || '未排期')}</small><div class="row wrap">${actionLink('open:' + p.id, '打开')}${actionLink('metrics:' + p.id, '排期与复盘')}${ico('copy:' + p.id, 'copy', '复制项目')}${ico('delete:projects:' + p.id, 'close', '删除项目')}</div></article>`).join('') || '<small>暂无项目</small>'}</section>`;
        })
        .join('')}</div>`
}</section>`;
}
function trend(list, index) {
  const peak = Math.max(...list, 1),
    points = list.map((n, i) => [
      list.length === 1 ? 119 : 2 + (i * 236) / (list.length - 1),
      62 - (56 * n) / peak,
    ]);
  if (!points.length) return '';
  const d = points.reduce((path, [x, y], i) => {
    if (!i) return 'M' + x + ',' + y;
    const [px, py] = points[i - 1],
      mid = (px + x) / 2;
    return path + ' C' + mid + ',' + py + ' ' + mid + ',' + y + ' ' + x + ',' + y;
  }, '');
  const gid = 'area' + index;
  return `<svg class="chart" viewBox="-4 -2 250 72" role="img" aria-label="${esc(list.join('、'))}"><defs><linearGradient id="${gid}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".34"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/></linearGradient></defs><path d="${d} V65 H2 Z" fill="url(#${gid})"/><path pathLength="1" class="trend-line-anim" d="${d}" fill="none" stroke="currentColor" stroke-width="2"/>${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === list.length - 1 ? 3.6 : 2}" fill="currentColor"><title>${list[i]}</title></circle>`).join('')}</svg>`;
}
function matrixView() {
  const { accounts, summary: s, postMetrics } = data.matrix;
  const posts = data.projects
    .filter((p) => p.link && postMetrics[p.id])
    .sort((a, b) => postMetrics[b.id].views - postMetrics[a.id].views);
  return `<section class="stack">${titleBar(views.matrix, mini('github', '同步 GitHub') + btn('account', '添加账号', 'plus', 'btn primary'))}
<small>合计含标注为示例的账号 · 视频均值不计 GitHub · 七期走势按录入顺序</small>
<div class="stats-row">${[
    ['关注人数', s.totalFollowers],
    ['账号平均播放', s.matrixAvgViews],
    ['平均完播', s.avgCompletion + '%'],
    ['已发布总播放', s.publishedViews],
  ]
    .map(
      ([l, v], i) =>
        `<div><small>${l}</small><h2>${v.toLocaleString()}</h2><span>${['全平台', '视频账号', '完播率', '作品累计'][i]}</span></div>`,
    )
    .join('')}</div>
<div class="matrix-grid">${accounts
    .map((a, index) => {
      const gh = a.platform === 'GitHub';
      return `<article class="matrix-card stack compact sw-card"><div class="between"><b class="accent">${esc(a.platform)}</b><small>${esc(a.updated)}</small></div><h2>${esc(a.handle)}</h2><p>${esc(a.positioning)}</p>${trend(a.trend, index)}
<small>${gh ? '关注人数 · ' + a.trend.length + ' 次同步' : '播放量 · ' + a.trend.length + ' 期'}</small><b>${a.followers.toLocaleString()} 关注 · ${gh ? esc(a.publicId) : a.avgViews + ' 均播 · ' + a.completionRate + '% 完播'}</b><p class="help">${esc(a.note)}</p>
<div class="between">${gh ? mini('github:' + a.id, '更新公开数据') : mini('account:' + a.id, '编辑')}${actionLink('remove:' + a.id, '删除')}</div></article>`;
    })
    .join('')}</div>
<h2>已发布作品对比</h2>${
    posts
      .map((p) => {
        const m = postMetrics[p.id];
        return `<div class="stack compact line">${actionLink('metrics:' + p.id, esc(p.name))}<progress max="${postMetrics[posts[0].id].views || 1}" value="${m.views}"></progress><p>${m.views} 播放 · ${m.completionRate}% 完播 · ${m.likes} 赞 · ${m.shares} 转发 · 涨粉 ${m.followersGained}</p><small>${esc(m.reviewNote)}</small></div>`;
      })
      .join('') || '<p>在发布页记录作品链接和数据后，即可比较各期表现。</p>'
  }</section>`;
}
function cards() {
  return (
    data.knowledge
      .filter(
        (c) =>
          c.category === category &&
          [c.title, c.content, c.summary, c.tags, c.promptSnippet]
            .join(' ')
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      .map(
        (c) =>
          `<article class="sw-card stack kb-card"><div class="between"><small>${esc(c.metrics || c.tags.join(' · '))}</small>${actionLink('pin:' + c.id, c.pinned ? '取消置顶' : '置顶')}</div><h2>${esc(c.title)}</h2><p>${esc(c.summary)}</p><details><summary>阅读方法</summary><div class="prose">${esc(c.content)}</div></details><p class="note">${esc(c.promptSnippet)}</p><div class="row wrap">${mini('inject:' + c.id, '注入当前项目资料')}${c.builtin ? '' : actionLink('card:' + c.id, '编辑') + actionLink('drop:' + c.id, '删除')}</div></article>`,
      )
      .join('') || '<p>当前分类没有匹配内容。</p>'
  );
}
function kb() {
  return `<section class="stack">${titleBar(views.knowledge, btn('card', '新建知识卡', 'plus', 'btn primary'))}<div class="between wrap">${tabs('cat', categories, category)}<input id="search" type="search" placeholder="搜索当前分类" value="${esc(search)}"></div><div class="kb-grid">${cards()}</div></section>`;
}
function engines() {
  if (window.DemoAdapter)
    return `<section class="stack"><h2>演示导演</h2><div class="note">云端交互演示生成 · 在浏览器内按选题和资料起稿、拟标题与拆分镜头。可选用自己的模型密钥。数字人合成与视频渲染请使用桌面版。</div><div class="between"><b>${esc(window.DemoAdapter.model() || '浏览器规则生成')}</b>${mini('byok', '配置 HTTPS 模型')}</div><h2>本地素材</h2><p>项目存在当前浏览器，清理站点数据将移除记录和素材。同步 GitHub 时仅请求公开数据。</p>${mini('local', '导入口播')}</section>`;
  return `<section class="stack"><h2>文本与分镜引擎</h2><small>CLI 检测仅表示本机可找到命令。生成时会将输入交给所选服务。</small>${data.agents.engines.map((e) => `<div class="between line wrap engine-card"><b>${esc(e.name)}</b><div class="row"><small>${e.available ? (e.id === 'api' ? '已配置' : '已检测') : '未就绪'}</small>${e.id === 'api' ? mini('byok', '配置') : ''}${mini('agent:' + e.id, e.id === data.agents.activeAgent ? '使用中' : '选用')}</div></div>`).join('')}<h2>数字人连接</h2>${data.avatarDock.map((a) => `<div class="between line engine-card"><b>${esc({ heygen: 'HeyGen', silicon: 'Silicon' }[a.id] || a.name)}</b>${a.status === 'slot' ? mini('slot:' + a.id, (a.configured ? '已预留' : '预留') + ' · 待接适配器') : a.id === 'local' ? mini('local', '导入口播') : mini('settings', data.connection.cj ? '管理蝉镜' : '接入蝉镜')}</div>`).join('')}</section>`;
}
function stages(p, i) {
  if (p.imported && p.raw && i < 3) return '使用原片';
  if (i === 4 && p.changed) return '待更新';
  return [p.script, p.title, p.voice, p.raw, p.film, p.cover, p.link][i]
    ? '完成'
    : i === p.step
      ? '进行中'
      : '待处理';
}
function radar(p) {
  return `<section id="radar" class="note" aria-live="polite">正在检查开场与发布用语…</section>`;
}
function audit() {
  clearTimeout(auditTimer);
  const box = $('#radar'),
    seq = ++auditSeq;
  if (!box) return;
  auditTimer = setTimeout(async () => {
    const p = project(),
      script = $('[data-k=script]')?.value ?? p.script;
    try {
      const { audit: r } = await api({
        op: 'matrix_audit',
        script,
        title: script === p.script ? p.title : '',
        tags: script === p.script ? p.tags : [],
        speed: p.speed,
        platform: p.platform,
      });
      if (seq !== auditSeq || !box.isConnected) return;
      box.innerHTML = `<div class="row"><strong class="score" style="--score:${r.score}%"><span>${r.score}</span></strong><div><b>开场与发布检查 · ${esc(r.platform)}</b><p>${r.charCount} 字 · 预计 ${r.estimatedSeconds} 秒 · ${r.warnings.length} 类用语提醒</p></div></div>${r.warnings.map((w) => `<p class="accent">${esc(w.category + ' · ' + w.hits.join('、') + '。' + w.suggestion)}</p>`).join('')}<details><summary>查看建议 · 本机规则估算</summary>${r.checks.map((c) => `<p>${c.ok ? '✓' : '○'} ${esc(c.label)}</p>`).join('')}<p>${esc(r.platformAdvice)}</p></details>`;
    } catch {
      if (seq === auditSeq) box.textContent = '检查暂不可用';
    }
  }, 220);
}

function timeline(p) {
  const shots = p.shots;
  selectedShot = Math.min(selectedShot, shots.length - 1);
  const i = selectedShot,
    s = shots[i];
  return `<div class="stack compact cutter"><div class="between"><b>镜头轨道</b><output id="time">0:00.00 / ${shotTime(p.duration)}</output></div>
<div class="strip">${shots.map((x, j) => `<button type="button" class="shot-chip kind-${esc(x.kind)} ${i === j ? 'selected' : ''}" style="width:${(100 * ((shots[j + 1]?.at ?? p.duration) - x.at)) / p.duration}%" title="${esc(x.title)}" data-a="seek:${j}">${j + 1} · ${esc(x.title)}</button>`).join('')}<i id="head"></i></div>
<div id="inspect" class="stack compact"><b>${i + 1} / ${shots.length}　${esc(s.title)} · ${shotTime(s.at)}</b><div class="row wrap">${mini('shot:' + i, '时间与文字')}${mini('art:' + i, '配图')}${mini('shot_add:' + i, '插入')}${i ? mini('shot_move:' + i + ':-1', '左移') : ''}${i + 1 < shots.length ? mini('shot_move:' + i + ':1', '右移') : ''}${shots.length > 1 ? mini('shot_del:' + i, '删除') : ''}</div></div></div>`;
}
function playhead(v) {
  if (locked || !v.isConnected) return;
  const p = project();
  if (!$('#head') || !p.duration) return;
  $('#head').style.left = Math.min(100, (100 * v.currentTime) / p.duration) + '%';
  $('#time').textContent = shotTime(v.currentTime) + ' / ' + shotTime(p.duration);
}
function seek(t) {
  const v = $('#preview video');
  if (!v) return;
  v.pause();
  v.currentTime = t;
  playhead(v);
}
function guide() {
  const area = $('.tilt-stage'),
    frame = $('#safe');
  if (!area || !frame) return;
  const media = area.querySelector('video,img');
  const r = (media.videoWidth || media.naturalWidth) / (media.videoHeight || media.naturalHeight) || 1;
  const w = Math.min(media.clientWidth, media.clientHeight * r),
    h = w / r;
  const ratio = { portrait: 9 / 16, wide: 16 / 9, square: 1 }[safe];
  frame.hidden = !ratio;
  if (ratio)
    Object.assign(frame.style, {
      width: Math.min(w, h * ratio) + 'px',
      height: Math.min(h, w / ratio) + 'px',
    });
}
function mediaSetup(container) {
  container.querySelectorAll('audio,#preview video,dialog video').forEach((v) => {
    if (v.dataset.bound) return;
    v.dataset.bound = '1';
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 38;
    c.className = 'meter';
    (v.closest('.preview-area') || v).after(c);
    motion.attachSpectrum(v, c);
    if (v.matches('#preview video')) {
      const bar = document.createElement('div'),
        clock = document.createElement('output');
      bar.className = 'monitor-bar';
      c.after(bar);
      bar.append(c, clock);
      const tick = () => (clock.textContent = shotTime(v.currentTime));
      tick();
      v.addEventListener('timeupdate', tick);
      v.addEventListener('play', () => {
        const overlay = $('#preview .film');
        if (overlay) overlay.hidden = true;
        v.controls = true;
      });
      v.ontimeupdate = () => playhead(v);
      v.addEventListener('loadedmetadata', () => {
        if (!v.isConnected) return;
        if ($('#scrub')) {
          $('#scrub').max = v.duration;
          $('#scrub').disabled = false;
          v.currentTime = +$('#scrub').value;
        }
        guide();
      });
    }
  });
  const img = container.querySelector('.tilt-stage img');
  if (img) img.onload = guide;
  guide();
}
function setup() {
  mediaSetup(root);
  audit();
  $('#switch').onchange = (e) => guard(() => doAction('open:' + e.target.value));
  if ($('#search'))
    $('#search').oninput = (e) => {
      search = e.target.value;
      $('.kb-grid').innerHTML = cards();
      motion.decorate();
    };
  const probe = $('#frameSource');
  if (probe) {
    const scrub = $('#scrub');
    const ready = () => {
      if (!probe.isConnected || !Number.isFinite(probe.duration)) return;
      scrub.max = probe.duration;
      scrub.disabled = !!project().busy;
    };
    probe.onloadedmetadata = ready;
    if (probe.readyState) ready();
  }
  if ($('#scrub'))
    $('#scrub').oninput = (e) => {
      const at = +e.target.value;
      $('[data-k=at]').value = at;
      track('at', at);
      if ($('.tilt-stage img')) {
        updatePreview();
      }
      seek(at);
    };
  const p = project();
  if (lastView !== view)
    motion.routeChanged($('.library') || $('.page').firstElementChild?.closest('section') || $('.page'));
  else if (lastStep !== p.step && view === 'studio') {
    motion.decorate();
    motion.stepChanged($('.editbody'));
  } else motion.decorate();
  lastView = view;
  lastStep = p.step;
  for (const v of root.querySelectorAll('.art video')) {
    v.onmouseenter = () => {
      if (motion.isMotionOn()) v.play().catch(() => {});
    };
    v.onmouseleave = () => v.pause();
  }
}
function gate() {
  locked = true;
  root.inert = false;
  epoch++;
  auditSeq++;
  clearTimeout(timer);
  clearTimeout(watch);
  clearTimeout(auditTimer);
  patch = {};
  data = null;
  id = null;
  finish = null;
  priorValue = null;
  composing = false;
  search = '';
  lastView = null;
  motion.stopAll();
  document.body.append($('#toast'));
  $('#toast').hidden = true;
  $('#toast').textContent = '';
  document.querySelectorAll('audio,video').forEach((m) => {
    m.pause();
    m.removeAttribute('src');
    m.load();
  });
  modal.close();
  modal.replaceChildren();
  window.DemoAdapter?.disconnect();
  window.speechSynthesis?.cancel();
  history.replaceState(null, '', './');
  localStorage.removeItem('current');
  portal(null);
}
function portal(profile) {
  const secure = !profile;
  root.innerHTML = `<section class="foyer">
  <form id="unlock" class="stack">
    <div class="imprint"><i>斯</i> SWEN　/　IP STUDIO</div>
    <div><h1>斯文 · 数字人 IP 工作台</h1>
    <p>${secure ? '工作空间已锁定。输入口令以继续。' : '从第一句口播，到最后一帧。'}</p></div>
    ${
      secure
        ? '<label>工作空间口令<input name="passcode" type="password" autocomplete="current-password" required></label>'
        : `<div class="formrow"><label>创作者昵称<input name="creatorName" maxlength="48" placeholder="你的名字" value="${esc(profile.creatorName)}"></label><label>角色<input name="studioRole" maxlength="48" placeholder="创作者" value="${esc(profile.studioRole)}"></label></div>
    <details><summary>设置本机访问口令</summary><input aria-label="新口令" type="password" name="passcode" autocomplete="new-password" placeholder="可选，至少四位"></details>`
    }
    <button class="btn primary">${secure ? '解锁工作空间' : '✦ 进入创作工作台'}</button>
    <small>${window.DemoAdapter ? '☁ 云端交互体验版 · 数据仅存此浏览器，口令仅遮挡界面，不加密。' : '本机工作空间　/　项目保存在本机'}</small>
  </form>
  <div class="screening"><div class="between"><b>●　${secure ? 'STANDBY' : 'SHOWREEL'}</b><span>${secure ? 'STUDIO　/　01' : '00:00:06　 /　 MG'}</span></div>
  ${secure ? '<svg viewBox="0 0 320 150" aria-hidden="true"><rect width="320" height="150" fill="#203D35"/><circle cx="191" cy="90" r="75" fill="#e5ad77"/><path fill="#a7442b" d="M79 150Q87 124 139 116L159 110L182 121Q234 131 247 150Z"/><path fill="#f6d3a4" d="M131 115L133 80L167 35L193 52L196 67L206 80L197 82Q198 108 177 102L180 126Z"/><path fill="#172921" d="M142 96Q95 70 128 32Q155 4 201 41Q198 56 171 52L156 76L145 68Z"/></svg>' : '<video muted loop playsinline autoplay poster="' + mediaUrl('amber.mp4', true) + '" src="' + mediaUrl('amber.mp4') + '"></video>'}
  <div class="between"><span>01　文案</span><span>02　配音</span><span>03　分镜</span><span>04　发布</span></div></div></section>`;
  $('#unlock').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      button = form.querySelector('button');
    button.disabled = true;
    try {
      const values = Object.fromEntries(new FormData(form));
      if (
        secure ||
        values.passcode ||
        values.creatorName !== profile.creatorName ||
        values.studioRole !== profile.studioRole
      )
        await api({ op: 'auth_config', action: secure ? 'verify' : 'save', ...values });
      sessionStorage.setItem('swen-entered', '1');
      if (secure) return location.reload();
      await refresh();
      if (!locked) {
        lastView = null;
        paint();
      }
    } catch (err) {
      notify(err.message);
      button.disabled = false;
    }
  };
}
function libraryTools() {
  return (
    tabs('layout', { '': '全部', ...modes }, layout) +
    `<details class="note"><summary>拆解原型 · 6 种构图</summary><div class="row wrap">${[
      ['tech', '暗调科技'],
      ['museum', '博物馆暗金'],
      ['liquid', '竖屏玻璃'],
      ['desktop', '桌面编辑'],
      ['glow', '纸艺拼贴'],
      ['lesson', '日记手账'],
    ]
      .map(([l, t], i) => mini('layout:' + l, '0' + (i + 1) + ' ' + t))
      .join('')}</div><small>查看近似布局。纸艺和手账使用现有渲染器近似呈现。</small></details>`
  );
}
async function extraAction(op, key, k, p) {
  const a = data.matrix.accounts.find((x) => x.id === key) || {};
  const card = data.knowledge.find((x) => x.id === key) || {};
  switch (op) {
    case 'theme':
      motion.toggleTheme();
      $('[data-a=theme]').innerHTML = themeLabel();
      return;
    case 'motion':
      motion.toggleMotion();
      $('[data-a=motion]').textContent = '动效 · ' + (motion.isMotionOn() ? '开' : '关');
      motion.decorate();
      return;
    case 'pass': {
      const u = data.workspaceAuth;
      return form(
        '工作空间',
        fields(u, {
          creatorName: '创作者',
          studioRole: '角色',
          ...(u.hasPasscode ? { currentPasscode: '当前口令' } : {}),
          passcode: '可选新口令 · 至少四位',
        }) + (u.hasPasscode ? '<label><input type="checkbox" name="clear">移除口令</label>' : ''),
        '保存',
        async (f) => {
          await api({ op: 'auth_config', ...f });
          await refresh();
        },
      );
    }
    case 'exit':
      sessionStorage.removeItem('swen-entered');
      view = 'studio';
      clearTimeout(auditTimer);
      window.DemoAdapter?.disconnect();
      window.speechSynthesis?.cancel();
      return portal(data.workspaceAuth);
    case 'lock':
      await api({ op: 'auth_config', action: 'logout' }).catch((e) => {
        if (!locked) throw e;
      });
      if (!locked) gate();
      localStorage.setItem('swen-lock', String(Date.now()));
      return;
    case 'dock':
      show('引擎与连接', engines());
      modal.className = 'drawer';
      motion.decorate(modal);
      return;
    case 'agent':
      await refresh({ op: 'agent_config', activeAgent: key });
      modal.close();
      break;
    case 'local':
      modal.close();
      await edit({ step: 3 });
      view = 'studio';
      break;
    case 'slot':
      await refresh({
        op: 'agent_config',
        avatarDock: { [key]: !data.avatarDock.find((x) => x.id === key).configured },
      });
      modal.close();
      break;
    case 'byok': {
      const c = window.DemoAdapter?.config() || data.agents.apiConfig;
      return form(
        '兼容模型 API',
        field(
          '服务端点',
          `<select name="baseUrl">${opt(values(['https://api.deepseek.com/v1', 'https://api.openai.com/v1']), c.baseUrl)}</select>`,
        ) +
          fields(c, { model: '模型', apiKey: '密钥 · 同端点留空保留' }) +
          (window.DemoAdapter
            ? '<small>密钥仅在当前页面内存中使用，刷新或锁定即清除。生成时会向所选服务发送选题、资料和口播，可能计费。仅在可信页面使用。</small>'
            : '<small>凭据保存在本机设置文件中。</small>') +
          '<label><input type="checkbox" name="clear">清除配置</label>',
        '保存',
        (f) => refresh({ op: 'agent_config', apiConfig: f }),
      );
    }
    case 'listMode':
      listMode = !listMode;
      break;
    case 'layout':
      layout = key;
      break;
    case 'cat':
      category = key;
      break;
    case 'card':
      return form(
        '知识卡',
        field('分类', `<select name="category">${opt(categories, card.category || category)}</select>`) +
          fields(card, {
            title: '标题',
            summary: '摘要',
            content: '方法正文',
            promptSnippet: '注入资料的规则',
            tags: '标签 · 逗号分隔',
          }),
        '保存',
        async (f) => {
          await refresh({
            op: 'kb_save',
            cardId: key,
            card: {
              ...f,
              tags: f.tags
                .split(/[,，]/)
                .map((t) => t.trim())
                .filter(Boolean),
            },
          });
          category = f.category;
          search = '';
        },
      );
    case 'pin':
      await refresh({ op: 'kb_save', cardId: key, pinned: !card.pinned });
      break;
    case 'drop':
      if (!confirm('删除这张知识卡？')) return;
      await refresh({ op: 'kb_delete', cardId: key });
      break;
    case 'inject':
      await refresh({ op: 'kb_apply', cardId: key });
      notify('已注入当前项目的参考资料');
      return;
    case 'github':
      return form(
        '同步 GitHub 公开账号',
        fields(a, { publicId: '公开用户名' }) +
          '<small>只读取公开数据，完整统计最多 1000 个仓库。不会访问私有项目。</small>',
        '同步',
        (f) => refresh({ op: 'matrix_github_sync', accountId: key, ...f }),
      );
    case 'account':
      return form(
        '矩阵账号',
        field('平台', `<select name="platform">${opt(values(platforms), a.platform)}</select>`) +
          fields(
            { followers: 0, avgViews: 0, completionRate: 0, interactionRate: 0, ...a },
            {
              handle: '账号名称',
              positioning: '定位',
              followers: '关注人数',
              avgViews: '平均播放',
              completionRate: '完播率 %',
              interactionRate: '互动率 %',
              trend: '最近七期播放 · 逗号分隔',
              note: '笔记',
            },
          ),
        '保存',
        (f) => refresh({ op: 'matrix_account_save', accountId: key, ...f }),
      );
    case 'remove':
      if (!confirm('删除该矩阵账号？')) return;
      await refresh({ op: 'matrix_account_delete', accountId: key });
      break;
    case 'metrics':
      return form(
        '排期与复盘',
        fields(
          {
            publishAt: data.matrix.schedules[key],
            views: 0,
            likes: 0,
            shares: 0,
            completionRate: 0,
            followersGained: 0,
            ...data.matrix.postMetrics[key],
          },
          {
            publishAt: '计划发布 · 本机时间',
            views: '播放',
            completionRate: '完播率 %',
            likes: '点赞',
            shares: '转发',
            followersGained: '涨粉',
            reviewNote: '复盘笔记',
          },
        ),
        '保存记录',
        (f) => refresh({ op: 'matrix_post_metrics', id: key, ...f }),
      );
    case 'delete':
      if (
        !confirm(
          key === 'templates'
            ? '删除模板？使用它的项目将回退到默认模板并重置渲染结果。'
            : '删除该项目及排期复盘？',
        )
      )
        return;
      await refresh({ op: 'delete', group: key, id: k });
      break;
    case 'safe':
      safe = safe === key ? '' : key;
      guide();
      document
        .querySelectorAll('[data-a^="safe:"]')
        .forEach((b) => b.classList.toggle('primary', b.dataset.a === 'safe:' + safe));
      return;
    case 'seek':
      selectedShot = +key;
      $('.cutter').outerHTML = timeline(p);
      seek(p.shots[selectedShot].at);
      return;
    case 'shot_add':
    case 'shot_move':
    case 'shot_del':
      if (op === 'shot_del' && !confirm('删除这一镜？')) return;
      await refresh({ op, index: +key, revision: p.revision, delta: Number(k || 0) });
      selectedShot = +key + (op === 'shot_add' ? 1 : Number(k || 0));
      paint();
      seek(project().shots[selectedShot].at);
      motion.shotCommitted($('#inspect'));
      return;
    default:
      return;
  }
  paint();
}
window.addEventListener('resize', guide);
window.addEventListener('storage', (e) => {
  if (e.key === 'swen-lock' && e.newValue) {
    if (data?.workspaceAuth.hasPasscode) gate();
    else checkSession(true);
  }
});

// Recheck expiry without fetching project metadata or repainting a focused editor.
async function checkSession(force = false) {
  if (locked || !data || (force !== true && document.hidden)) return;
  try {
    await api(null, '/session');
  } catch {
    /* A locked response is handled by api(). */
  }
}
document.addEventListener('visibilitychange', checkSession);
window.addEventListener('pageshow', checkSession);
setInterval(checkSession, 30000);
