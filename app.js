const $ = (q) => document.querySelector(q),
  root = $('#root'),
  modal = $('#modal');
const steps = ['文案生成', '标题标签', '声音合成', '视频生成', 'MG 与字幕', '视频封面', '发布'];
const views = {
  studio: '创作剪辑台',
  projects: '项目与排期',
  matrix: '自媒体矩阵',
  templates: 'MG 模板库',
  avatars: '数字人形象',
  knowledge: '创作知识库',
  engines: '引擎与连接',
};
const modes = {
  glow: '流光数字卡',
  glass: '暖色玻璃卡',
  plain: '全屏口播',
  lesson: '白底步骤卡',
  tech: '暗调科技口播',
  museum: '博物馆暗金',
  liquid: '竖屏液态玻璃',
  desktop: '桌面演示',
};
const channels = {
  视频号: 'https://channels.weixin.qq.com/platform/post/create',
  小红书: 'https://creator.xiaohongshu.com/publish/publish',
  抖音: 'https://creator.douyin.com/creator-micro/content/upload',
  哔哩哔哩: 'https://member.bilibili.com/platform/upload/video/frame',
};
const tasks = {
  draft: '生成文案',
  titles: '生成标题和标签',
  voice: '合成我的声音',
  preview: '本机试读',
  video: '生成口播视频',
  render: '渲染成片',
  cover: '生成封面',
  pack: '生成发布包',
};
let data,
  id,
  view = Object.hasOwn(views, new URLSearchParams(location.search).get('view'))
    ? new URLSearchParams(location.search).get('view')
    : 'studio',
  patch = {},
  timer,
  queue = Promise.resolve(),
  busy = false,
  toastTimer,
  finish,
  watch;
const engineLabel = () =>
  esc(
    window.DemoAdapter?.model() ||
      data.agents?.engines.find((x) => x.id === data.agents.activeAgent)?.name ||
      'Codex',
  );
const project = () => data.projects.find((p) => p.id === id);
const entry = (g, key) => data[g].find((x) => x.id === key);
const style = () => entry('templates', project().template);
const actor = () => entry('avatars', project().avatar);
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const btn = (a, t, k = '', c = 'btn') =>
  `<button type="button" class="${c}" data-a="${esc(a)}">${k ? icon(k, 17) : ''}${t}</button>`;
const ico = (a, k, title) =>
  `<button type="button" class="subtle" title="${title}" aria-label="${title}" data-a="${esc(a)}">${icon(k, 17)}</button>`;
const opt = (options, value) =>
  Object.entries(options)
    .map(
      ([k, t]) =>
        `<option value="${esc(k)}" ${String(k) === String(value) ? 'selected' : ''}>${esc(t)}</option>`,
    )
    .join('');
const select = (key, options, value = project()[key]) =>
  `<select name="${key}" data-k="${key}">${opt(options, value)}</select>`;
const field = (label, body) => `<label class="field"><span>${label}</span>${body}</label>`;
const input = (k, placeholder = '', type = 'text', attrs = '') =>
  `<input data-k="${k}" type="${type}" value="${esc(project()[k])}" placeholder="${esc(placeholder)}" ${attrs}>`;
const area = (k, n, placeholder = '') =>
  `<textarea data-k="${k}" rows="${n}" placeholder="${esc(placeholder)}">${esc(project()[k])}</textarea>`;
const mediaUrl = (key, thumb = false) =>
  window.DemoAdapter ? window.DemoAdapter.url(key, thumb) : (thumb ? './thumb/' : './media/') + key;
const dl = (key, title, name) =>
  key
    ? `<a class="btn mini" download="${name}.${key.split('.').pop()}" href="${mediaUrl(key)}">${icon('down', 15)}${title}</a>`
    : '';
const run = (task, k = 'ai', main = false, t = tasks[task]) =>
  window.DemoAdapter && ['trial', 'direct', 'render', 'pack'].includes(task)
    ? task === 'trial'
      ? ''
      : '<small>渲染与打包请使用桌面版</small>'
    : btn('run:' + task, t, k, 'btn' + (main ? ' primary' : ''));
const audio = (key) => (key ? `<audio preload="none" controls src="${mediaUrl(key)}"></audio>` : '');
const img = (obj, c = '') =>
  obj.example || obj.pic
    ? `<img class="${c}" src="${mediaUrl(obj.example || obj.pic, !!obj.example)}" alt="${esc(obj.name)}">`
    : `<div class="${c}" style="background:${obj.color || '#dfddd7'}"></div>`;
const details = (t) =>
  `<p class="muted"><i class="dot" style="background:${t.color}"></i>${esc(t.ratio)} · ${t.pace} 秒切换 · 字幕 ${t.captionY}%</p>`;
const caption = (p) => p.title + '\n' + p.tags.map((t) => '#' + t).join(' ');
function notify(text) {
  const el = $('#toast');
  if (modal.open) modal.append(el);
  else document.body.append(el);
  el.hidden = false;
  el.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3600);
}
async function api(b, path = '/api', file) {
  const version = epoch;
  if (document.documentElement.dataset.preview && !window.DemoAdapter)
    throw Error('演示模块未加载，请检查静态资源');
  const resp = await fetch(
    window.DemoAdapter ? '.' + path : path,
    b
      ? {
          method: 'POST',
          headers: {
            'Content-Type': file ? 'application/octet-stream' : 'application/json',
            'X-Studio': '1',
          },
          body: file || JSON.stringify({ id, ...b }),
        }
      : {},
  );
  const body = await resp.json();
  if (version !== epoch) throw Error('工作空间已切换');
  if (body.workspaceAuth?.locked) {
    if (!locked) gate();
    throw Error('请先解锁工作空间');
  }
  if (!resp.ok) throw Error(body.error || '本机服务不可用，请重新打开工作台');
  return body;
}
async function refresh(b, path, file) {
  const next = await api(b, path, file);
  if (locked) return;
  data = next;
  if (data.focus) id = data.focus;
  if (!project()) id = data.projects[0].id;
  localStorage.current = id;
}
function status(text) {
  const s = $('#status');
  if (s) s.textContent = text;
}
async function flush() {
  clearTimeout(timer);
  queue = queue
    .catch(() => {})
    .then(async () => {
      if (!Object.keys(patch).length) return;
      const entries = patch;
      patch = {};
      try {
        await refresh({ op: 'edit', patch: entries });
      } catch (err) {
        if (!locked) patch = { ...entries, ...patch };
        status('未保存');
        throw err;
      }
      if (!Object.keys(patch).length) {
        status('已自动保存');
        updatePreview();
        document
          .querySelectorAll('.steps button small')
          .forEach((el, i) => (el.textContent = stages(project(), i)));
        if (entries.script !== undefined) audit();
        const p = project();
        if ((p.step === 5 && !p.cover) || (p.step === 6 && !p.pack))
          root.querySelectorAll('.editor a[download]').forEach((el) => {
            if (p.step === 5 || el.download.endsWith('.zip')) el.remove();
          });
      }
    });
  return queue;
}
function track(k, v) {
  patch[k] = v;
  clearTimeout(timer);
  status('正在保存…');
  timer = setTimeout(() => flush().catch((err) => notify(err.message)), 540);
}
window.addEventListener('beforeunload', (e) => {
  if (Object.keys(patch).length || $('#status')?.textContent === '正在保存…') {
    e.preventDefault();
    e.returnValue = '';
  }
});
function choice(group) {
  const a = group === 'avatars',
    o = a ? actor() : style();
  return btn(
    'choose:' + group,
    `${img(o, 'person')}<div class="grow"><small>${a ? '数字人形象' : '视频模板'}</small><strong class="clip">${esc(o.name)}</strong>${a ? `<small>　${esc(o.note)}</small>` : ''}</div>${icon('right', 16)}`,
    '',
    'choice',
  );
}
// A job is complete only after the file has been saved. Provider progress can
// reach 100% earlier, while the original is still being downloaded.
function progressPanel(p) {
  const text = p.busy || '';
  const isVideo = p.resume === 'video' || (p.step === 3 && p.resume !== 'voice');
  const pct = text.match(/(\d+(?:\.\d+)?)\s*%/);
  const value = pct && Number(pct[1]) > 0 ? Math.min(100, Number(pct[1])) : null;
  const downloading = /下载视频/.test(text);
  const phase = downloading
    ? '正在下载并保存口播视频'
    : text.startsWith('蝉镜处理中')
      ? value === null
        ? '等待蝉镜返回合成进度'
        : '蝉镜正在合成视频'
      : text.replace(/\s*\d+(?:\.\d+)?\s*%$/, '');
  const hint = isVideo
    ? '完成后可在这里播放和下载。请保持本机服务运行。'
    : p.step === 4
      ? '正在本机制作，完成后可播放和下载成片。'
      : '';
  return `<div class="between"><b class="row">${icon('clock', 16)}${esc(phase)}</b><b class="accent">${value === null ? '处理中' : value + '%'}</b></div>
    <progress aria-label="任务进度" max="100" ${value === null ? '' : 'value="' + value + '"'}></progress>
    ${hint ? '<p class="help">' + hint + '</p>' : ''}`;
}
function jobPanel(p) {
  return p.busy
    ? `<div class="job-panel stack compact" id="processing" role="status" aria-live="polite">${progressPanel(p)}</div>`
    : '';
}
function mediaName(p, film = false) {
  const name = (p.name || '视频').replace(/[\\/:*?"<>|]/g, '_').slice(0, 50);
  return esc(name + (film ? '_MG成片' : '_口播原片'));
}
function resultPanel(p, film = false) {
  const src = film ? p.film : p.raw;
  if (!src) return '';
  const old = Boolean(
    (film && p.changed) || p.busy || p.resume || (p.error && p.error !== '请先生成或导入口播视频'),
  );
  const kind = film ? '成片' : '口播';
  const title = old
    ? '已保存的' + kind
    : film
      ? 'MG 成片已完成'
      : p.imported
        ? '口播视频已导入'
        : '口播视频已生成';
  return `<section class="result-panel stack compact" aria-label="${kind}视频产物">
    <div class="between"><h3 class="row"><span class="result-check">${icon('check', 15)}</span>${title}</h3>${old ? '' : '<strong class="accent">100%</strong>'}</div>
    ${old ? '' : '<progress aria-label="已完成" value="100" max="100"></progress>'}
    <div class="media-facts muted" data-facts="${src}">已保存在本机</div>
    <div class="row wrap">${btn('watch:' + src, '播放' + kind, 'play', 'btn primary')}
    ${dl(src, film ? '下载成片' : '下载视频', mediaName(p, film))}${film ? dl(p.srt, '字幕', '字幕') : ''}</div>
  </section>`;
}
function videoRatio(w, h) {
  const gcd = (x, y) => (y ? gcd(y, x % y) : x);
  const d = gcd(w, h);
  return w / d + ':' + h / d;
}
function showMetadata(video) {
  const key = window.DemoAdapter?.key(video.src) || video.getAttribute('src').split('/').pop();
  const width = video.videoWidth,
    height = video.videoHeight,
    seconds = video.duration;
  if (!width || !height || !Number.isFinite(seconds)) return;
  const ratio = videoRatio(width, height);
  const badge = $('#preview [data-ratio]');
  if (badge && badge.dataset.ratio === key)
    badge.innerHTML = icon(width < height ? 'phone' : 'video', 13) + ' ' + ratio;
  const info = document.querySelector('.media-facts[data-facts="' + key + '"]');
  if (!info) return;
  const duration =
    seconds < 60
      ? Number(seconds.toFixed(1)) + ' 秒'
      : Math.floor(seconds / 60) + ' 分 ' + Number((seconds % 60).toFixed(1)) + ' 秒';
  info.textContent = [
    duration,
    width + ' × ' + height,
    ratio + ' ' + (width < height ? '竖屏' : width === height ? '方形' : '横屏'),
    key.split('.').pop().toUpperCase(),
  ].join('  ·  ');
}
root.addEventListener(
  'loadedmetadata',
  (e) => {
    if (e.target.matches('#preview video')) showMetadata(e.target);
  },
  true,
);
root.addEventListener(
  'error',
  (e) => {
    if (!e.target.matches('#preview video')) return;
    const info = $('.media-facts');
    if (info) info.textContent = '预览加载失败，请尝试下载文件或检查本机服务。';
  },
  true,
);

function projectRow(p) {
  const stage = p.busy
    ? esc(p.busy)
    : p.resume
      ? '待续查'
      : p.error
        ? '需查看提示'
        : p.link
          ? '已记录发布'
          : p.changed
            ? '上一版 · 待更新'
            : p.film
              ? '成片已完成'
              : p.raw
                ? '口播已完成'
                : steps[p.step];
  const links = [
    [p.raw, '口播'],
    [p.film, '成片'],
  ]
    .map(([key, label]) =>
      key
        ? `<div class="row">${btn('watch:' + key, '播放' + label, 'play', 'btn mini')}${dl(key, '下载' + label, mediaName(p, label === '成片'))}</div>`
        : '',
    )
    .join('');
  return `<div class="between projectrow sw-card" data-project="${p.id}">
    <button class="row grow" data-a="open:${p.id}">${img({ example: p.film || p.raw || entry('templates', p.template).example })}
      <div class="grow"><h3 class="clip">${esc(p.name)}</h3><small><span class="project-stage">${stage}</span> · ${p.modified}</small></div></button>
    ${links ? '<div class="row wrap project-videos">' + links + '</div>' : ''}
    ${ico('copy:' + p.id, 'copy', '复制项目')}${ico('open:' + p.id, 'right', '继续创作')}</div>`;
}

function preview() {
  const p = project(),
    t = style(),
    example = t.sample || t.example,
    cover = p.step >= 5 && !Object.hasOwn(patch, 'at') && p.cover,
    src = (([3, 5].includes(p.step) || (p.step === 4 && p.shots)) && p.raw) || p.film || p.raw || example;
  const type = cover
    ? '封面预览'
    : src && src === p.raw
      ? '口播原片'
      : src && src === p.film && p.changed
        ? '上一版 · 未含本次调整'
        : src && src === p.film && src !== 'amber.mp4'
          ? '本期成片'
          : t.custom && !t.sample
            ? '参考样片'
            : '模板样片';
  const badge = cover ? icon(p.ratio === '9:16' ? 'phone' : 'video', 13) + ' ' + p.ratio : '读取画幅…';
  return `<div class="between preview-head"><h3>${type}</h3><div class="row"><span class="ratio" data-ratio="${cover ? '' : src}">${badge}</span>${src || cover ? ico('watch:' + (cover || src), 'large', '放大预览') : ''}</div></div>
 <div class="preview-area ${p.step === 5 ? 'tilt-stage' : ''}">${p.step === 5 ? '<i hidden id="safe"></i>' : ''}${cover ? `<img alt="封面预览" src="${mediaUrl(cover)}">` : src ? `<video playsinline preload="metadata" poster="${mediaUrl(src, true)}" src="${mediaUrl(src)}"></video><button type="button" class="film" data-a="play" aria-label="播放预览"><span>${icon('play', 16)} 播放预览</span></button>` : '渲染后可预览'}</div>
 ${!cover && data.templates.some((t) => !t.custom && t.example === src) ? '<small>06 s　/　演示合成配乐</small>' : ''}
 <div class="stack choices">${choice('avatars')}${choice('templates')}</div>`;
}
function updatePreview() {
  if (!$('#preview')) return;
  const html = preview();
  if ($('#preview').dataset.rev !== html) {
    $('#preview').innerHTML = html;
    $('#preview').dataset.rev = html;
    mediaSetup($('#preview'));
  }
}
function stats(text) {
  const n = text.replace(/\s/g, '').length;
  return `<span>${n} 字</span><span class="row">${icon('clock', 14)}约 ${Math.round((n / 5 / project().speed) * 10) / 10} 秒</span>`;
}
function scriptStep(p) {
  return `<div class="between formtitle"><h2>文案生成</h2><span class="row muted" title="使用当前文本引擎"> ${icon('ai', 16)} ${engineLabel()} 写作</span></div>
 ${field('视频选题', input('topic', '写下选题，或粘贴你想讲的观点'))}
 <div class="between tools">${btn('material', p.material ? '已添加参考资料' : '添加参考资料', 'plus', 'link')}<div class="row">${select('seconds', Object.fromEntries([...new Set([30, 60, 90, 120, 180, p.seconds])].map((n) => [n, '约 ' + n + ' 秒'])))} ${run('draft', 'ai', false, p.script ? '重新起稿' : '生成文案')}</div></div>
 <div class="stack grow compact"><div class="between"><b class="lbl">口播文案</b>${btn('copytext', '复制文案', 'copy', 'link')}</div>
 <div class="sheet"><div class="paper"><textarea aria-label="口播文案" data-k="script" class="script" placeholder="在这里写口播稿，或用上方选题生成草稿。">${esc(p.script)}</textarea></div><div class="stats row" id="stats">${stats(p.script)}</div></div></div>${radar(p)}`;
}
function titleStep(p) {
  return `<div class="between"><h2>标题标签</h2>${run('titles', 'ai', false, '生成标题和标签')}</div>
 ${field('视频标题', input('title', '输入标题，或从下方挑选'))}
 ${p.titles.map((t, i) => btn('title:' + i, `<small>0${i + 1}</small>${esc(t)}`, '', 'option ' + (t === p.title ? 'active' : ''))).join('')}
 ${field('话题标签', `<input data-k="tags" value="${esc(p.tags.map((t) => '#' + t).join(' '))}" placeholder="#人工智能 #工作流">`)}
 <p class="help">${engineLabel()} 根据口播稿生成 3 个标题和 4 个标签。标签可用空格分隔。</p>`;
}
function cloudButton(kind) {
  if (window.DemoAdapter) return btn('copytext', '复制文案', 'copy');
  const p = project();
  if (p.resume) {
    if (!data.connection.cj) return btn('settings', '恢复蝉镜连接', 'settings', 'btn primary');
    if (p.needsJob) return btn('resume', '补录蝉镜任务编号', 'refresh', 'btn');
    return run(p.resume, 'refresh', true, p.resume === 'voice' ? '续查声音合成' : '续查视频生成');
  }
  return (
    (kind === 'video' && p.raw
      ? btn('run:video', '重新生成口播', 'refresh', 'link')
      : run(kind, kind === 'voice' ? 'mic' : 'video', true)) +
    (!data.connection.cj ? btn('copytext', '复制文案', 'copy') : '')
  );
}

async function prepareGeneration(kind) {
  const p = project();
  if (!p.script.trim() || Array.from(p.script).length >= 4000) {
    await edit({ step: 0 });
    paint();
    $('.script')?.focus();
    return notify('请先填写 1 至 3999 字的口播文案。');
  }
  if (!data.connection.cj) return configure();
  if (!actor().linked) {
    const button = root.querySelector('[data-a="run:' + kind + '"]');
    if (button) {
      button.disabled = true;
      button.textContent = '正在同步形象和音色…';
    }
    try {
      await refresh({ op: 'sync' });
    } catch (e) {
      return show(
        '暂时无法核对形象',
        `<div class="stack footer"><p>${esc(e.message)}</p>
        <p class="help">尚未提交合成任务。可关闭窗口后重新生成，或检查蝉镜连接。</p>
        ${btn('settings', '检查蝉镜连接', 'settings', 'btn primary')}</div>`,
      );
    } finally {
      paint();
    }
    if (
      project().busy ||
      project().resume ||
      project().avatar !== p.avatar ||
      project().script !== p.script
    ) {
      return notify('项目已更新，请核对后再继续。');
    }
    if (!actor().linked) {
      return show(
        '未找到匹配的音色',
        `<div class="stack footer"><p>同步后，蝉镜账号里仍未找到与「${esc(actor().name)}」匹配的可用形象和音色。尚未提交合成。</p>
       ${btn('view:avatars', '查看数字人库', 'user', 'btn primary')}
       ${btn('settings', '检查蝉镜连接', 'settings', 'link')}</div>`,
      );
    }
  }
  return paid(kind);
}

function voiceStep(p) {
  const a = actor();
  return `<h2>声音合成</h2>${choice('avatars')}
 <div class="stack compact"><b>${esc(a.voiceName)} · 音色样本</b>${audio(a.sample) || '<small>未获得音色样本，请核对绑定</small>'}</div>
 <div class="between">${field('朗读速度', select('speed', { 0.8: '0.8 ×', 0.9: '0.9 ×', 1: '1.0 ×', 1.1: '1.1 ×', 1.2: '1.2 ×', 1.5: '1.5 ×' }))}${run('preview', 'play')}</div>
 ${p.preview ? '<small>本机试读 · 系统音色，仅供检查停顿</small>' + audio(p.preview) : ''}
 <div class="stack compact line"><div class="between"><b>${p.voice === 'swen.m4a' ? '演示合成配乐' : '本期口播音频'}</b>${dl(p.voice, '下载', '口播')}</div>${audio(p.voice) || '<small>还没有合成音频</small>'}</div>
 <div class="row wrap">${cloudButton('voice')}</div><p class="help">试读使用浏览器语音，受系统语音包支持情况影响。</p>`;
}
function videoStep(p) {
  const a = actor();
  const hint = window.DemoAdapter
    ? '可导入口播视频，或直接用形象照片制作封面。'
    : p.resume
      ? '已有蝉镜任务，请续查进度，避免重复提交。'
      : !data.connection.cj
        ? '可在蝉镜网页制作后导入，或接入蝉镜直接合成。'
        : !a.linked
          ? '点击生成后会自动同步形象和音色，核对后再提交。'
          : p.hasVoiceUrl
            ? '将使用本期已合成的音频驱动形象。'
            : '将用「' + esc(a.voiceName) + '」音色朗读本期文案，无需单独合成声音。';
  const upload = btn(
    'import:raw',
    p.raw ? '导入其他视频' : `导入本机视频<small>MP4、MOV 或 WebM，最大 1 GB</small>`,
    'up',
    p.raw ? 'link' : 'upload',
  );
  return `<div class="between"><h2>视频生成</h2><span class="muted">${Array.from(p.script).length} 字口播稿</span></div>
    ${jobPanel(p)}${resultPanel(p)}
    ${choice('avatars')}
    ${!p.busy && (p.resume || !p.raw) ? '<p class="help">' + hint + '</p>' : ''}
    ${p.raw && !p.busy && !p.resume ? `<p class="help">第 5 步可添加 MG 动画和字幕。成片画幅设置为 ${p.ratio}，可在渲染前调整。</p>` : ''}
    ${p.busy ? '' : `<div class="row wrap ${p.raw ? 'line' : ''}">${cloudButton('video')}${p.resume ? '' : btn('step:0', p.script ? '查看文案' : '填写文案', 'file', 'link')}${p.raw && !p.resume ? upload : ''}</div>`}
    ${p.raw || p.busy || p.resume ? '' : `<div class="line stack compact"><b>已有口播视频</b>${upload}</div><p class="help">视频仅保存在此浏览器，可用于分镜定位和封面取帧。</p>`}`;
}
function check(k, label) {
  return `<label class="row"><input data-k="${k}" type="checkbox" ${project()[k] ? 'checked' : ''}>${label}</label>`;
}
const shotTypes = {
  hero: '人物大字',
  compare: '双项对照',
  steps: '步骤演示',
  metric: '关键数字',
  document: '文档圈重点',
  quote: '重点金句',
  image: '实拍配图',
};
const shotTime = (t) => Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0');
function directorPanel(p) {
  if (!data.director) return '';
  if (!p.raw && !window.DemoAdapter) return btn('step:3', '先生成或导入口播视频', 'video', 'btn primary');
  const shots = p.shots || [];
  const action = run('plan', 'ai', !shots.length, shots.length ? '重新分镜' : '生成智能分镜');
  const rows = shots
    .map(
      (s, i) => `<div class="shot-row">
    <div class="shot-no">${String(i + 1).padStart(2, '0')}</div>
    <div class="shot-copy"><strong>${esc(s.title)}</strong>
    <small>${shotTime(s.at)} – ${shotTime(shots[i + 1]?.at ?? p.duration)}　${p.masterReady && s.original ? '精制镜头' : shotTypes[s.kind]}</small></div>
    ${s.image && s.kind === 'image' ? `<img alt="镜头配图" src="${mediaUrl(s.image)}">` : ''}
    ${btn('shot:' + i, '编辑', '', 'link')}${btn('art:' + i, '配图', '', 'link')}</div>`,
    )
    .join('');
  return `<section class="director stack compact" aria-label="智能分镜">
    <div class="between"><h3>智能分镜${shots.length ? ' · ' + shots.length + ' 镜' : ''}</h3>${p.busy ? '' : action}</div>
    ${
      shots.length
        ? `<div class="row wrap">${run('trial', 'play', false, '试看前 6 秒')}${run('direct', 'video', true, '按分镜渲染成片')}</div>
    ${p.trial ? `<div class="row wrap">${btn('watch:' + p.trial, '播放试看', 'play', 'link')}${dl(p.trial, '下载试看', '分镜试看')}</div>` : ''}
    ${p.changed ? '<p class="accent">分镜已更新。当前可下载的是上一版，渲染后会更新成片。</p>' : ''}
    ${timeline(p)}<div class="shot-list">${rows}</div>
    ${p.savedMG ? `<div class="row wrap">${dl(p.savedMG, '保留的精制原版', '琥珀精制原版')}<small>改动过的镜头将按新布局生成。</small></div>` : ''}`
        : ''
    }
    ${!shots.length && !p.busy && p.raw === 'plain.mp4' && p.timing === 'original' ? run('demo_plan', 'play', false, '用样片试剪 · 本机载入三镜') : ''}
    <p class="help">智能分镜用 ${engineLabel()} 根据口播时间轴安排镜头。演示规则仅在此浏览器运行。配图保存在本机。分镜模式按语义切换，使用模板的主色与画幅。</p>
    </section>`;
}
function editShot(p, i) {
  const s = p.shots[i];
  form(
    '镜头 ' + (i + 1) + ' · ' + shotTime(s.at),
    field(
      '起点（秒）',
      `<input name="at" type="number" step="any" min="0" required value="${s.at}" ${i ? '' : 'readonly'}>`,
    ) +
      field('画面类型', `<select name="kind">${opt(shotTypes, s.kind)}</select>`) +
      field('画面标题', `<input type="text" name="title" required maxlength="22" value="${esc(s.title)}">`) +
      field('要点，每行一条', `<textarea name="lines" rows="4">${esc(s.lines.join('\n'))}</textarea>`) +
      '<p class="help" id="shotHelp"></p>' +
      (s.original ? '<p class="help">保存改动后，该镜将改用所选布局。可下载保留的精制原版。</p>' : ''),
    '保存分镜',
    async (values) => {
      await refresh({
        op: 'shot',
        revision: p.revision,
        index: i,
        ...values,
        at: +values.at,
        lines: values.lines
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
      });
    },
  );
  const choose = modal.querySelector('[name=kind]');
  if (!s.image) choose.querySelector('[value=image]').disabled = true;
  const hints = {
    hero: '一句短提示',
    compare: '两行对比内容',
    steps: '两至四行步骤',
    metric: '第一行填数字和单位，第二行填含义',
    document: '一至四行要点',
    quote: '一句短评',
    image: '可选一行图片说明',
  };
  choose.onchange = () =>
    ($('#shotHelp').textContent = hints[choose.value] + '。每行最多 28 字。更换图片请从镜头列表点「配图」。');
  choose.onchange();
}
function uploadShot(p, i) {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'image/jpeg,image/png,image/webp';
  picker.onchange = () =>
    guard(async () => {
      const file = picker.files[0];
      if (!file) return;
      if (file.size > 12 * 1024 * 1024) throw Error('图片请控制在 12 MB 以内');
      const query = new URLSearchParams({ id: p.id, index: i, revision: p.revision });
      await refresh({}, '/art?' + query, file);
      selectedShot = i;
      paint();
      motion.shotCommitted($('#inspect'));
      notify('已替换这一镜，可编辑图片说明');
    });
  picker.click();
}
function mgStep(p) {
  if (!data.director && location.port === '18628')
    return `<h2>MG 与字幕</h2><p class="help">分镜、试看与本期精制成片已移到新版工作台。你可以继续使用当前蝉镜连接。</p><a class="btn primary" href="http://127.0.0.1:18632/?project=${encodeURIComponent(p.id)}">打开新版工作台</a>`;
  const t = style();
  return `<div class="between"><h2>MG 与字幕</h2>${btn('style:' + t.id, '另存为新模板', 'copy', 'link')}</div>${jobPanel(p)}${resultPanel(p, true)}${directorPanel(p)}${choice('templates')}
 <div class="formrow">${field('成片画幅', select('ratio', { '9:16': '9:16 竖屏', '16:9': '16:9 横屏' }))}${field('字幕时间', select('timing', { ...(p.raw === 'plain.mp4' ? { original: '原片时间轴' } : {}), ...(p.hasTimeline ? { cloud: '蝉镜时间轴' } : {}), asr: '语音识别需桌面版', script: '按文案估算' }))}</div>
 <div class="row wrap">${check('subs', '显示字幕并导出 SRT')}${t.layout === 'museum' ? check('narrate', '保留口播原声') : ''}</div>
 <div class="note stack compact"><b>${modes[t.layout]}</b>${details(t)}<p class="help">${t.layout === 'museum' ? '默认静音，纯动态图形。' : '按口播节奏显示当前文案。'}可通过另存模板调整配色、节奏和字幕位置。</p></div>
 <div class="row wrap">${!p.busy && !p.shots && p.raw ? run('render', 'play', false, '仅按原模板渲染') : ''}</div>`;
}
function coverStep(p) {
  return `<h2>视频封面</h2>${field('封面文字', area('coverTitle', 3, p.title || p.name))}<p class="help">按回车指定分行，最多三行。留空时使用视频标题，强调色沿用模板。</p>
 ${p.cover && p.raw ? `<video hidden id="frameSource" preload="metadata" src="${mediaUrl(esc(p.raw))}"></video>` : ''}
 ${p.raw ? '<input disabled aria-label="取帧" id="scrub" type="range" min="0" max="86400" step=".01" value="' + Number(p.at) + '">' : ''}
 <div class="row wrap">安全区 ${tabs('safe', { portrait: '9:16', wide: '16:9', square: '1:1' }, safe)}</div>
 ${field('从口播第几秒取画面', input('at', '', 'number', 'min="0" step="0.1"'))}
 <div class="row wrap">${p.raw || window.DemoAdapter ? run('cover', 'photo', true) : btn('step:3', '先生成或导入口播视频', 'video', 'btn primary')}${dl(p.cover, '下载封面', '封面')}</div>`;
}
function postStep(p) {
  return `<div class="between"><h2>发布</h2>${select('platform', Object.fromEntries(Object.keys(channels).map((k) => [k, k])))}</div>
 ${radar(p)}<div class="note">${esc(caption(p))}</div>
 <div class="row wrap">${btn('caption', '复制标题和标签', 'copy')}${dl(p.film, '成片', '成片')}${dl(p.cover, '封面', '封面')}</div>
 <div class="stack compact">${[
   [1, '标题', p.title],
   [4, '成片', p.film],
   [5, '封面', p.cover],
 ]
   .filter((x) => !x[2])
   .map((x) => btn('step:' + x[0], '补充' + x[1], 'prev', 'link'))
   .join('')}</div>
 <p>ZIP 清单　${['film', 'cover', 'title', 'script', 'srt'].map((x, i) => (p[x] ? '✓ ' : '○ ') + ['成片', '封面', '标题与标签', '口播稿', '字幕（可选）'][i]).join('　')}</p>
 ${mini('metrics:' + p.id, '排期与复盘 · ' + (esc(data.matrix.schedules[p.id]) || '记录数据'))}
 <div class="row wrap">${p.pack ? dl(p.pack, '下载发布包', '发布包') : run('pack', 'down')}<a class="btn primary" href="${channels[p.platform]}" target="_blank" rel="noopener noreferrer">前往${esc(p.platform)}发布 ${icon('arrow', 15)}</a></div>
 <p class="help">下载视频和封面，在平台创作中心上传并确认发布。工作台不会自动发送。</p><div class="line stack compact"><b>发布记录</b>${p.link ? `<div class="clip">${esc(p.link)}</div>` : ''}${btn('link', p.link ? '修改作品链接' : '记录已发布作品链接', 'pen')}</div>`;
}
function studio(p) {
  const n = p.step;
  const error = n === 3 && p.error === '请先生成或导入口播视频' ? '' : p.error;
  return `<div class="between mast"><h1>创作剪辑台</h1><div class="row">${actionLink('pass', esc(data.workspaceAuth.creatorName || '工作空间设置'))}${mini('copy:' + p.id, '复制后修改')}</div></div><nav class="steps" data-flip-nav="steps">${steps.map((s, i) => btn('step:' + i, `<b>${i + 1}</b><span>${s}<small>${stages(p, i)}</small></span>`, '', i === n ? 'active' : '')).join('<i></i>')}</nav>
 ${error ? `<div class="err">${esc(error)}</div>` : ''}${[3, 4].includes(n) ? '' : jobPanel(p)}
 <div class="columns"><article class="sw-card editor"><section class="editbody">${[scriptStep, titleStep, voiceStep, videoStep, mgStep, coverStep, postStep][n](p)}</section>
 <div class="between footer">${n ? btn('step:' + (n - 1), '上一步', 'prev', 'link') : '<span class="help desktop">第 1 步，共 7 步</span>'}${n < 6 ? btn('step:' + (n + 1), '下一步 · ' + steps[n + 1] + icon('next', 16), '', 'btn primary') : btn('view:projects', '查看全部项目', 'folder', 'btn')}</div>
 </article><section class="preview stack sw-card" id="preview"></section></div>`;
}
function library(p) {
  const group = view,
    templates = group === 'templates',
    people = group === 'avatars';
  const tools = templates
    ? (window.DemoAdapter ? '' : btn('scan', '刷新入库', 'refresh')) +
      btn('import:template', '导入参考视频', 'up', 'btn primary')
    : people
      ? window.DemoAdapter
        ? ''
        : btn('sync', data.connection.cj ? '同步蝉镜形象' : '蝉镜数字人', 'user', 'btn primary')
      : btn('new', '新建项目', 'plus', 'btn primary');
  const caption = templates
    ? '参考视频会生成独立模板。可继续调整参数，另存为新的风格。'
    : people
      ? '可修改昵称，或选择形象用于无原片的封面。'
      : '每个项目单独保存文案、制作参数和导出文件。';
  return `<div class="library stack"><div class="between wrap"><div><div class="row"><h1>${views[group]}</h1><small>${data[group].length} 项</small></div><p class="help">${caption}</p></div><div class="row wrap">${tools}</div></div>
 ${templates ? libraryTools() : ''}<div class="${templates ? 'gallery' : people ? 'gallery avatargrid' : 'stack compact'}">${data[
   group
 ]
   .filter((x) => !templates || !layout || layout === x.layout)
   .map((o) => {
     const k = o.id;

     const used = k === (templates ? p.template : p.avatar);
     return `<div class="stack sw-card asset">
 ${templates ? `<button type="button" class="art" data-a="${o.example ? 'watch:' + o.example : 'style:' + k}">${o.example ? `<video muted loop playsinline preload="none" poster="${mediaUrl(o.example, true)}" src="${mediaUrl(o.example)}"></video>` : img(o)}${o.example ? `<span class="play">${icon('play')}</span>` : ''}</button>` : img(o, 'face')}
 <div><div class="between"><h3 class="clip">${esc(o.name)}</h3>${ico('rename:' + group + ':' + k, 'pen', '修改名称')}</div>
 ${templates ? details(o) : `<p class="muted">${esc(o.note)} · ${esc(o.voiceName)} · ${o.linked ? '已绑定' : '待核对'}</p>`}</div>
 ${templates && o.custom ? (window.DemoAdapter ? actionLink('adjust:' + k, '编辑自建模板') : '') + actionLink('delete:templates:' + k, '删除自建模板') : ''}
 ${people ? audio(o.sample) || (!o.linked && o.id.startsWith('swen') ? '<small>演示合成配乐 · 非绑定音色</small>' + audio('swen.m4a') : '') : o.custom && !window.DemoAdapter ? btn('sample:' + k, o.sample ? '查看套用效果' : '生成 6 秒预览', 'play', 'btn mini') : ''}
 <div class="between line">${templates ? btn('style:' + k, '调整并另存', 'copy', 'link') : btn('rename:' + group + ':' + k, '改昵称', 'pen', 'link')}
 ${btn('use:' + group + ':' + k, used ? '当前使用' : '应用到项目', used ? 'check' : '', 'btn mini ' + (used ? '' : 'primary'))}</div></div>`;
   })
   .join('')}</div></div>`;
}
function paint() {
  if (locked) return;
  const p = project();
  if (view !== new URLSearchParams(location.search).get('view'))
    history.replaceState(null, '', view === 'studio' ? './' : './?view=' + view);
  root.innerHTML =
    rail(p) +
    `<main>${topbar(p)}<div class="page">${{ studio, projects: board, matrix: matrixView, templates: library, avatars: library, knowledge: kb, engines }[view](p)}</div></main>`;
  updatePreview();
  if (p.busy && view === 'studio') {
    root
      .querySelectorAll(
        '.editor button:not([data-a^="watch:"]),.editor input,.editor textarea,.editor select,.preview .choice,.steps button,.project[data-a=rename]',
      )
      .forEach((el) => (el.disabled = true));
  }
  setup();
  const active = $('.steps .active');
  if (active)
    active.parentElement.scrollLeft = Math.max(0, active.offsetLeft - active.parentElement.clientWidth / 2);
  clearTimeout(watch);
  schedulePoll();
}
function schedulePoll(delay = 1200) {
  if (locked) return;
  clearTimeout(watch);
  if ((view === 'studio' && project()?.busy) || (view === 'projects' && data.projects.some((x) => x.busy))) {
    watch = setTimeout(poll, delay);
  }
}
async function poll() {
  if (
    busy ||
    composing ||
    modal.open ||
    document.activeElement.matches('input,textarea,select,[contenteditable]') ||
    Object.keys(patch).length
  )
    return schedulePoll();
  const before = data,
    selected = id,
    page = view;
  let retry = 1200;
  try {
    const fresh = await api();
    if (
      busy ||
      composing ||
      document.activeElement.matches('input,textarea,select,[contenteditable]') ||
      modal.open ||
      Object.keys(patch).length ||
      before !== data ||
      selected !== id ||
      page !== view
    )
      return;
    if (view === 'projects') {
      if (root.contains(document.activeElement)) return;
      data = fresh;
      if (before.projects.some((x) => x.busy && !data.projects.find((y) => y.id === x.id)?.busy)) paint();
      return;
    }
    if (view !== 'studio') return;
    data = fresh;
    const p = project();
    if (!p.busy) {
      const prev = before.projects.find((o) => o.id === p.id);
      paint();
      motion.jobFinished($('#status'));
      if (!p.error)
        notify(
          p.trial && prev.trial !== p.trial
            ? '试看已完成，点「播放试看」查看'
            : p.raw && prev.raw !== p.raw
              ? '口播视频已生成，可播放或下载'
              : p.film && prev.film !== p.film
                ? '成片已完成，可播放或下载'
                : '处理完成',
        );
    } else {
      const panel = $('#processing');
      if (panel && panel.dataset.phase !== p.busy) {
        panel.innerHTML = progressPanel(p);
        panel.dataset.phase = p.busy;
      }
    }
  } catch {
    retry = 2600;
    const panel = $('#processing');
    if (panel && data === before) {
      panel.textContent = '暂时无法获取进度，正在重新连接。请勿重复提交。';
      delete panel.dataset.phase;
    }
  } finally {
    schedulePoll(retry);
  }
}
function show(title, html, wide = false) {
  document.body.append($('#toast'));
  $('#toast').hidden = true;
  modal.className = wide ? 'wide' : '';
  modal.innerHTML = `<div class="between"><h2>${esc(title)}</h2>${ico('close', 'close', '关闭')}</div>${html}`;
  if (!modal.open) modal.showModal();
  mediaSetup(modal);
}
modal.onclose = () => {
  document.body.append($('#toast'));
  modal.innerHTML = '';
  finish = null;
};
function form(title, content, submit, cb) {
  show(
    title,
    `<form class="stack" autocomplete="off">${content}<div class="row" style="justify-content:flex-end">${btn('close', '取消')}<button class="btn primary">${submit}</button></div></form>`,
  );
  finish = cb;
  modal.querySelector('input[type=text]')?.select();
}
const nameBox = (name = '') =>
  field(
    '名称',
    `<input type="text" name="name" maxlength="80" required value="${esc(name)}" placeholder="输入名称">`,
  );
function configure() {
  const connected = data.connection.cj;
  show(
    '蝉镜数字人',
    `<div class="stack footer">
    <p>文案、标题和标签使用 ${engineLabel()}。</p>
    <p class="help">要用自己的形象和声音，可在蝉镜网页制作，再到「视频生成」导入口播。</p>
    <a class="btn primary" href="https://www.chanjing.cc/" target="_blank" rel="noopener noreferrer">打开蝉镜网页 ${icon('arrow', 16)}</a>
    ${connected ? btn('sync', '同步蝉镜形象', 'refresh') : ''}
    <div class="line between">${btn('connect', connected ? '更换蝉镜账号' : '可选 · 直接在工作台合成', 'settings', 'link')}${connected ? btn('clear', '断开蝉镜', '', 'link') : ''}</div>
    </div>`,
  );
}
function connectChanjing() {
  form(
    '接入蝉镜',
    `<p class="help">仅用于同步形象、本人音色和数字人合成。凭据仅在本次服务运行期间有效。</p>
    ${field('蝉镜 App ID', '<input name="id" required autocomplete="off">')}
    ${field('蝉镜 Secret Key', '<input type="password" autocomplete="new-password" name="secret" required>')}`,
    '连接蝉镜',
    async (f) => {
      if (!f.id.trim() || !f.secret.trim()) throw Error('请填写蝉镜的两项凭据');
      await refresh({ op: 'configure', ...f });
      notify('已保存蝉镜连接，请到数字人库同步核对');
    },
  );
}
function duplicate(t, replace = false) {
  const selectors = `<div class="formrow">${field('布局', select('layout', modes, t.layout))}${field('默认画幅', select('ratio', { '9:16': '9:16 竖屏', '16:9': '16:9 横屏' }, t.ratio))}</div>`;
  form(
    replace ? '编辑自建模板' : '另存为新模板',
    nameBox(replace ? t.name : t.name + ' · 副本') +
      selectors +
      `<div class="formrow">${field('强调色', `<input type="color" name="color" value="${t.color}">`)}${field('切换间隔（秒）', `<input type="number" name="pace" min="2" max="12" required value="${t.pace}">`)}</div>${field('字幕距顶部（58% 至 92%）', `<input type="number" name="captionY" min="58" max="92" required value="${t.captionY}">`)}<small>保留源样片供对照。新参数将在项目渲染时生效。</small>`,
    '保存到模板库',
    async (f) => {
      await refresh({ op: 'style', id: t.id, replace, ...f });
      view = 'templates';
      notify(replace ? '自建模板已更新' : '新模板已入库，原模板仍保留');
    },
  );
}
function choose(group) {
  const a = group === 'avatars';
  show(
    a ? '选择形象' : '选择视频模板',
    `<div class="chooser">${data[group].map((o) => `<button class="tile ${a ? 'avatar' : ''} ${o.id === (a ? actor() : style()).id ? 'active' : ''}" data-a="use:${group}:${o.id}">${img(o)}<div><b>${esc(o.name)}</b>${a ? `<p class="help">${esc(o.note)} · ${esc(o.voiceName)}</p>` : details(o)}</div></button>`).join('')}</div><div class="footer row">${btn('view:' + group, '管理' + views[group], 'stack', 'link')}</div>`,
    !a,
  );
}
async function edit(values) {
  await refresh({ op: 'edit', patch: values });
}
function upload(kind) {
  const isRef = kind === 'template';
  form(
    isRef ? '导入为新模板' : '导入口播视频',
    `<input name="file" type="file" accept=".mp4,.mov,.webm" required>${isRef ? nameBox() + '<p class="help">从样片取色并识别画幅，可在另存时调整参数。</p>' : '<p class="help">将替换当前口播和对应的成片、封面。要保留两版，请先复制项目。</p>'}`,
    isRef ? '分析并保存' : '确认导入',
    async (f) => {
      const q = new URLSearchParams({
        id,
        name: f.name || '',
        type: kind,
        ext: f.file.name.split('.').pop(),
      });
      notify(isRef ? '正在分析视频画面…' : '正在保存视频…');
      await refresh({}, '/upload?' + q, f.file);
      if (isRef) view = 'templates';
      notify(isRef ? '新模板已自动保存' : '已导入原片与原声');
    },
  );
  if (isRef)
    modal.querySelector('[name=file]').onchange = (e) => {
      modal.querySelector('[name=name]').value =
        e.target.files[0]?.name.replace(/\.[^.]+$/, '').slice(0, 80) || '';
    };
}
function paid(kind) {
  const p = project(),
    a = actor();
  if (!p.script.trim()) return notify('请先填写口播文案');
  form(
    kind === 'video' ? '确认生成口播视频' : '确认合成声音',
    `<div class="row">${img(a, 'person')}<div><b>${esc(a.name)} · ${esc(a.note)}</b><p>音色　${esc(a.voiceName)}</p></div></div>${kind === 'video' && p.hasVoiceUrl ? '<small>本期合成音频</small>' + audio(p.voice) : a.sample ? '<small>音色试听</small>' + audio(a.sample) : ''}<div class="note">${esc(p.script.slice(0, 120))}${p.script.length > 120 ? '…' : ''}</div><p>${tasks[kind]}将提交到蝉镜，可能消耗账号额度。共 ${p.script.length} 字，语速 ${p.speed} 倍。</p>`,
    '确认提交',
    async () => {
      const latest = await api();
      const next = latest.projects.find((item) => item.id === p.id);
      const profile = latest.avatars.find((item) => item.id === p.avatar);
      if (
        !next ||
        next.busy ||
        next.resume ||
        !latest.connection.cj ||
        !profile?.linked ||
        ['script', 'speed', 'avatar', 'voice', 'raw', 'hasVoiceUrl'].some((k) => next[k] !== p[k]) ||
        ['sample', 'pic', 'voiceName'].some((k) => profile[k] !== a[k])
      ) {
        modal.close();
        await refresh();
        paint();
        notify('项目或蝉镜连接已变化，请重新核对。');
        return;
      }
      await refresh({ op: 'run', task: kind, confirmed: true });
    },
  );
}
function help() {
  if (window.DemoAdapter)
    return show(
      '云端交互体验版',
      '<p class="note">选题起稿、分镜、审稿均使用浏览器规则。可导入视频、编辑镜头、生成并下载封面。样片用于对照，数字人合成、动画渲染与打包需桌面版。数据保存在当前浏览器，清理站点数据将移除项目。请勿录入敏感资料。</p>',
    );
  show(
    '工作台使用说明',
    `<div class="stack footer"><b>从选题或成片开始</b><p>新建项目并填写选题。点击生成时，${engineLabel()} 会处理选题、参考资料或口播稿。已有口播可直接进「视频生成」导入，跳过声音合成。</p><b>复用模板和形象</b><p>在模板库导入参考片，或将 MP4、MOV 和工作台模板 JSON 放入 ip-studio/templates 后刷新入库。调整参数可另存一份。视频模板只作用于正片，封面单独生成。</p><b>保留已有版本</b><p>改文案、形象或语速会重置关联的合成结果。改模板、字幕或画幅要重新渲染。建议先复制项目。项目保存在 ip-studio/data。</p><b>连接与发布</b><p>可在蝉镜网页制作后导入。如已接入蝉镜，请到数字人库同步形象。云合成会单独确认。发布页导出素材包，最终在平台确认发布。</p></div>`,
  );
}
async function doAction(action) {
  const [op, key, k] = action.split(':'),
    p = project();
  if (window.DemoAdapter && ['settings', 'connect', 'sync', 'sample'].includes(op))
    return notify('云端仅提供样片和本地导入。连接数字人、渲染请使用桌面版。');
  if (op === 'view') {
    modal.close();
    if (key === 'templates') await refresh({ op: 'discover' });
    else await refresh();
    view = key;
  } else if (op === 'menu') {
    if (innerWidth > 1040) document.body.classList.toggle('collapsed');
    else $('aside').classList.toggle('shown');
    motion.decorate();
    return;
  } else if (op === 'open') {
    await refresh();
    if (!entry('projects', key)) throw Error('该项目已被移除，请刷新');
    id = key;
    localStorage.current = id;
    view = 'studio';
  } else if (op === 'step') await edit({ step: +key });
  else if (op === 'new' || op === 'copy') {
    const source = key ? entry('projects', key) : p;
    return form(
      key ? '复制项目' : '新建项目',
      nameBox(key ? source.name + ' · 副本' : '') +
        `<small>${key ? '复制现有素材和文案，后续修改独立保存。' : '沿用当前模板和数字人，项目名称将作为初始选题。'}</small>`,
      '创建项目',
      async (f) => {
        await refresh({ op: 'new', id: source.id, copy: !!key, ...f });
        view = 'studio';
      },
    );
  } else if (op === 'rename')
    return form('修改名称', nameBox(key ? entry(key, k).name : p.name), '保存', (f) =>
      key ? refresh({ op: 'rename', id: k, group: key, ...f }) : edit(f),
    );
  else if (op === 'material')
    return form(
      '添加参考资料',
      field(
        '事实、观点或案例',
        `<textarea rows="9" name="material" placeholder="粘贴原文或整理好的资料">${esc(p.material)}</textarea>`,
      ),
      '保存资料',
      edit,
    );
  else if (op === 'link')
    return form(
      '记录发布链接',
      field(esc(p.platform), `<input type="url" name="link" value="${esc(p.link)}" placeholder="https://…">`),
      '保存记录',
      edit,
    );
  else if (op === 'choose') return choose(key);
  else if (op === 'resume')
    return form(
      '续查提交状态未知的任务',
      field('请先在蝉镜后台核对，再填写已有任务编号', '<input name="job" required>'),
      '保存编号',
      (f) => refresh({ op: 'resume', ...f }),
    );
  else if (op === 'sample') {
    notify('正在本机渲染 6 秒样片…');
    await refresh({ op: 'sample', id: key });
    paint();
    return doAction('watch:' + data.clip);
  } else if (op === 'style') return duplicate(entry('templates', key));
  else if (op === 'adjust' && window.DemoAdapter) return duplicate(entry('templates', key), true);
  else if (op === 'settings') return configure();
  else if (op === 'connect') return connectChanjing();
  else if (op === 'help') return help();
  else if (op === 'watch') {
    root.querySelector('video')?.pause();
    const source = data.projects.find((o) => o.raw === key || o.film === key);
    const label =
      key === p.trial
        ? '6秒分镜试看'
        : source?.changed && key === source.film
          ? '上一版 · 未含本次调整'
          : source
            ? key === source.raw
              ? '口播原片'
              : 'MG 成片'
            : '预览';
    return show(
      label,
      key.endsWith('jpg')
        ? `<img class="cover" src="${mediaUrl(key)}">`
        : `<video controls playsinline autoplay src="${mediaUrl(key)}"></video>${source ? `<div class="between footer"><strong class="clip">${esc(source.name)}</strong>${dl(key, '下载视频', mediaName(source, key === source.film))}</div>` : ''}`,
      true,
    );
  } else if (op === 'import') return upload(key);
  else if (op === 'title') await edit({ title: p.titles[key] });
  else if (op === 'caption' || op === 'copytext') {
    await navigator.clipboard.writeText(op === 'caption' ? caption(p) : p.script);
    return notify('已复制');
  } else if (op === 'use') {
    const a = key === 'avatars',
      t = entry(key, k);
    if (k !== (a ? p.avatar : p.template)) {
      if (
        (p.film || (a && p.raw)) &&
        !confirm(
          a
            ? '切换形象后需重新生成口播和成片。要保留旧版，可先复制项目。继续切换？'
            : '更换模板后需要重新渲染成片和封面。继续切换？',
        )
      )
        return;
      await edit(a ? { avatar: k } : { template: k, ratio: t.ratio });
    }
    modal.close();
    view = 'studio';
  } else if (op === 'scan') {
    await refresh({ op: 'discover' });
    notify('模板库已更新');
  } else if (op === 'clear') {
    await refresh({ op: 'configure', clear: true });
    modal.close();
    notify('已断开蝉镜连接');
  } else if (op === 'sync') {
    if (!data.connection.cj) return configure();
    modal.close();
    notify('正在同步蝉镜定制形象…');
    await refresh({ op: 'sync' });
    notify('同步完成，共 ' + data.count + ' 个可用形象');
  } else if (op === 'shot') {
    selectedShot = +key;
    return editShot(p, +key);
  } else if (op === 'art') return uploadShot(p, +key);
  else if (op === 'run') {
    if (key === 'plan' && p.shots && !confirm('重新分镜将替换镜头安排和手动配图。现有视频保留。继续？'))
      return;
    if (window.DemoAdapter && ['voice', 'video'].includes(key))
      return notify('请使用系统试读或导入口播视频，数字人合成需桌面版。');
    if ((key === 'voice' || key === 'video') && !p.resume) return prepareGeneration(key);
    if (key === 'draft' && p.script && !confirm('重新起稿将替换文案并清空关联结果。建议先复制项目。继续？'))
      return;
    if (
      key === 'titles' &&
      p.film &&
      !confirm('生成后默认使用第一条标题，更换标题需重新渲染成片和封面。继续？')
    )
      return;
    await refresh({ op: 'run', task: key });
  } else return extraAction(op, key, k, p);
  paint();
}
async function guard(fn) {
  if (busy || locked || composing) return;
  busy = true;
  root.inert = true;
  try {
    await flush();
    if (!locked) await fn();
  } catch (e) {
    notify(e.message);
  } finally {
    busy = false;
    root.inert = false;
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  if (el.dataset.a === 'play') {
    const player = el.previousElementSibling;
    player.controls = true;
    el.hidden = true;
    player.play().catch(() => notify('浏览器无法播放此格式，可先导出为 MP4。'));
    return;
  }
  if (el.dataset.a === 'close') {
    if (!busy) modal.close();
    return;
  }
  guard(() => doAction(el.dataset.a));
});
modal.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  guard(async () => {
    const submit = e.target.querySelector('.primary');
    submit.disabled = true;
    try {
      const shot = !!$('#shotHelp');
      await finish(f);
      if (locked) return;
      modal.close();
      paint();
      if (shot) {
        seek(project().shots[selectedShot].at);
        motion.shotCommitted($('#inspect'));
      }
    } finally {
      submit.disabled = false;
    }
  });
});
modal.addEventListener('cancel', (e) => {
  if (busy) e.preventDefault();
});
function confirmReset(el) {
  const k = el.dataset.k;
  if (!k || !data || !['script', 'title'].includes(k) || Object.hasOwn(patch, k) || el.dataset.accepted)
    return true;
  const p = project();
  if (k === 'script' ? !(p.title || p.film || p.voice || (p.raw && !p.imported)) : !p.film) return true;
  if (
    !confirm(
      k === 'script'
        ? '修改文案会重置标题和关联结果。可先复制后修改。继续编辑？'
        : '更换标题后需重新渲染成片和封面。继续编辑？',
    )
  )
    return false;
  el.dataset.accepted = '1';
  return true;
}
let priorValue;
root.addEventListener('compositionstart', (e) => {
  composing = true;
  priorValue = e.target.value;
  clearTimeout(timer);
});
root.addEventListener('compositionend', (e) => {
  composing = false;
  if (locked) return;
  if (e.target.value !== priorValue && !confirmReset(e.target)) {
    e.target.value = priorValue;
  } else e.target.dispatchEvent(new Event('input', { bubbles: true }));
  clearTimeout(timer);
  priorValue = null;
  if (Object.keys(patch).length) timer = setTimeout(() => flush().catch((err) => notify(err.message)), 540);
});
root.addEventListener('beforeinput', (e) => {
  if (!composing && !e.isComposing && !confirmReset(e.target)) e.preventDefault();
});
root.addEventListener('input', (e) => {
  const el = e.target,
    k = el.dataset.k;
  if (!k || composing || e.isComposing) return;
  let v = el.value;
  if (el.type === 'checkbox') v = el.checked;
  if (['seconds', 'speed', 'at'].includes(k)) v = +v;
  if (k === 'tags') v = v.split(/[\s#,，、]+/).filter(Boolean);
  if (k === 'script') $('#stats').innerHTML = stats(v);
  if (
    k === 'speed' &&
    (project().raw || project().voice) &&
    !confirm('修改语速需重新合成声音和口播视频，继续？')
  ) {
    el.value = project().speed;
    return;
  }
  if (el.matches('select,[type=checkbox]'))
    guard(async () => {
      await edit({ [k]: v });
      paint();
    });
  else {
    track(k, v);
    if (k === 'script') audit();
    if (k === 'at') {
      seek(v);
      if ($('#scrub')) $('#scrub').value = v;
    }
  }
});
id = new URLSearchParams(location.search).get('project') || localStorage.current;
api(null, '/session')
  .then(() => refresh({ op: 'discover' }))
  .then(() => {
    if (
      !data.workspaceAuth.hasPasscode &&
      !sessionStorage.getItem('swen-entered') &&
      new URLSearchParams(location.search).get('enter') !== '1'
    )
      return portal(data.workspaceAuth);
    sessionStorage.setItem('swen-entered', '1');
    paint();
  })
  .catch((e) => {
    if ($('#unlock')) return;
    root.textContent =
      (window.DemoAdapter ? '体验版启动失败，请检查浏览器存储权限。' : '工作台启动失败，请检查本机服务。') +
      e.message;
  });
