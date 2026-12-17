(() => {
  'use strict';
  const root = document.getElementById('bbs');
  if (!root) return;
  const status = document.getElementById('bbs-status');
  const list = document.getElementById('bbs-list');
  const more = document.getElementById('bbs-more');
  const link = document.getElementById('bbs-write');
  const owner = 315639146;
  const base = 'https://api.github.com/repos/yuemichi/diary/issues/1';
  const web = 'https://github.com/yuemichi/diary/issues/1';
  const seen = new Set();
  let lastDay = '', nextPage = 0, issue;
  async function read(url) {
    const response = await fetch(url, {credentials:'omit', redirect:'error', referrerPolicy:'no-referrer', cache:'no-store', signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    return data;
  }
  function element(tag, cls, value) {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = value;
    return node;
  }
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('ja', {granularity:'grapheme'}) : null;
  function commentBody(raw) {
    // Preserve indentation on nonempty lines. Three line breaks give two blank lines.
    const text = raw.replace(/\r\n?|[\u2028\u2029]/g,'\n').split('\n')
      .map(line => line.trim() ? line : '').join('\n').replace(/\n{4,}/g,'\n\n\n')
      .replace(/^\n+|\n+$/g,'');
    let split = text.length;
    if (text.length > 500) {
      if (segmenter) {
        let count = 0;
        for (const part of segmenter.segment(text)) {
          if (count++ === 500) { split = part.index; break; }
        }
      } else {
        split = Array.from(text).slice(0,500).join('').length;
      }
    }
    const body = element('div','fragment-body',text.slice(0,split));
    if (split < text.length) {
      const rest = element('details','bbs-rest','');
      const toggle = element('summary','','');
      toggle.append(element('span','bbs-expand','… 続きを読む'),element('span','bbs-collapse','折りたたむ'));
      rest.append(toggle,element('span','bbs-tail',text.slice(split)));
      body.append(rest);
    }
    return body;
  }
  function append(row) {
    if (!row || !Number.isSafeInteger(row.id) || seen.has(row.id) || typeof row.body !== 'string') return;
    const ms = Date.parse(row.created_at);
    if (!Number.isFinite(ms)) return;
    seen.add(row.id);
    const day = new Date(ms + 9*3600000).toISOString().slice(0,10);
    if (lastDay !== day) {
      list.append(element('h2','year fragment-day',day));
      lastDay = day;
    }
    const mine = row.user?.id === owner;
    const login = row.user?.login || 'ghost';
    const author = mine ? (root.dataset.author.trim() || login) : login;
    const post = element('article','fragment-item','');
    const meta = element('div','bbs-meta','');
    const permalink = element('a','','');
    permalink.href = web + '#issuecomment-' + row.id;
    permalink.rel = 'noopener noreferrer';
    permalink.target = '_blank';
    permalink.title = 'GitHubでこのコメントを開く';
    permalink.append(element('bdi',mine ? 'bbs-owner' : 'bbs-name',author));
    meta.append(permalink);
    post.append(meta,commentBody(row.body));
    list.append(post);
  }
  async function load() {
    more.disabled = true;
    status.textContent = '読み込み中…';
    try {
      if (!issue) {
        const board = await read(base);
        if (board?.number !== 1 || board.pull_request || board.user?.id !== owner ||
            !Number.isSafeInteger(board.comments) || board.comments < 0) {
          status.textContent = '掲示板の登録情報を確認できないため、表示を停止しました。';
          more.hidden = true;
          return;
        }
        issue = board;
        link.href = web;
        link.textContent = issue.locked ? 'GitHubで見る ↗' : 'GitHubで書き込む ↗';
        link.hidden = false;
        nextPage = Math.ceil(issue.comments / 50);
      }
      // GitHub returns oldest first. Start with the tail, then read earlier pages on demand.
      const start = seen.size;
      while (nextPage > 0 && seen.size - start < 20) {
        const rows = await read(base+'/comments?per_page=50&page='+nextPage);
        if (!Array.isArray(rows)) throw new Error('format');
        rows.reverse().forEach(append);
        nextPage--;
      }
      status.textContent = (issue.locked ? '現在、書き込みを休止しています。' : '') +
        (seen.size ? '' : 'まだ書き込みはありません。');
      more.hidden = !nextPage;
      more.textContent = '以前の書き込みを読む ↓';
    } catch (error) {
      status.textContent = ['403','429'].includes(error.message) ? '現在、取得が制限されています。しばらくしてからお試しください。' : '書き込みを取得できませんでした。';
      more.hidden = false;
      more.textContent = '再試行';
    } finally { more.disabled = false; }
  }
  more.addEventListener('click',load);
  load();
})();