/* Arquivo — interface web de Achados & Perdidos Inteligente.
 * Sem build step. O backend fornece os dados reais e a MetaMask conecta ao contrato na Sepolia.
 */
'use strict';

const $ = (s, root = document) => root.querySelector(s);
const app = $('#app');
const overlay = $('#overlay');
const toasts = $('#toasts');
const API = '/api';
const SEPOLIA_ID = 11155111n;
const SEPOLIA_HEX = '0xaa36a7';

const storeGet = key => { try { return localStorage.getItem(key); } catch { return null; } };
const storeSet = (key, val) => { try { localStorage.setItem(key, val); return true; } catch { return false; } };

const state = {
  user: null,
  view: 'dashboard',
  auth: 'login',
  objects: [],
  people: [],
  compartments: [],
  returns: [],
  notices: [],
  stats: null,
  audit: [],
  users: [],
  query: '',
  filter: 'Todos',
  category: 'Todas',
  page: 1,
  selectedId: null,
  wallet: '',
  walletChainId: null,
  contractAddress: '',
  chainStatus: null,
  custodyTxs: [],
  custodyNote: '',
  busy: false,
  walletListenersBound: false,
  theme: storeGet('arquivoTheme') === 'dark' ? 'dark' : 'light',
};

const icons = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  object: '<path d="m20 12-8 8-9-9V4h7z"/><circle cx="7.5" cy="8" r="1"/>',
  people: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  return: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/>',
  box: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 10h18"/>',
  shield: '<path d="m12 22 7-4V6l-7-4-7 4v12z"/><path d="m9 12 2 2 4-4"/>',
  chart: '<path d="M5 21V12M12 21V3M19 21v-9"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l-2 2a1.7 1.7 0 0 0-1.9-.3l-1.1.4-.7 2.1h-3l-.7-2.1-1.1-.4a1.7 1.7 0 0 0-1.9.3l-2-2a1.7 1.7 0 0 0 .3-1.9L5.1 14 3 13.3v-2.6l2.1-.7.5-1.1a1.7 1.7 0 0 0-.3-1.9l2-2a1.7 1.7 0 0 0 1.9.3l1.1-.4.7-2.1h3l.7 2.1 1.1.4a1.7 1.7 0 0 0 1.9-.3l2 2a1.7 1.7 0 0 0-.3 1.9l.4 1.1 2.1.7v2.6l-2.1.7z"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  edit: '<path d="m16 4 4 4-12 12H4v-4zM14 6l4 4"/>',
  trash: '<path d="M4 7h16M10 3h4M7 7l1 14h8l1-14M10 11v6M14 11v6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  link: '<path d="M10 13a5 5 0 0 0 8 1l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-8-1l-3 3a5 5 0 0 0 7 7l2-2"/>',
  wallet: '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M4 10h17M17 15h2M7 6V4h12"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
  alert: '<path d="m12 2 10 19H2zM12 9v5m0 4v.1"/>',
  file: '<path d="M6 2h9l5 5v15H6zM15 2v6h5M9 13h8M9 17h8"/>',
  copy: '<rect x="7" y="7" width="14" height="14" rx="2"/><path d="M17 7V3H3v14h4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  logout: '<path d="M10 17l5-5-5-5M15 12H3M12 3h8v18h-8"/>',
  refresh: '<path d="M20 7V3l-4 4M4 17v4l4-4M4 9a8 8 0 0 1 14-5l2 3M20 15a8 8 0 0 1-14 5l-2-3"/>',
  filter: '<path d="M3 5h18L14 13v7l-4-2v-5z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',
  key: '<circle cx="8" cy="15" r="5"/><path d="m12 11 9-9m-4 4 3 3"/>',
  headphones: '<path d="M3 14v-3a9 9 0 0 1 18 0v3M4 14h4v7H6a2 2 0 0 1-2-2zM16 14h4v5a2 2 0 0 1-2 2h-2z"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  bag: '<rect x="4" y="8" width="16" height="13" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  umbrella: '<path d="M2 12a10 10 0 0 1 20 0H2M12 12v7a3 3 0 0 0 6 0"/>',
  book: '<path d="M12 6C9 4 6 4 3 5v15c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v15"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  userplus: '<path d="M19 8v6m-3-3h6M4 21v-2a6 6 0 0 1 12 0v2M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
};

const ic = (n, extra = '') => `<svg ${extra} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n] || icons.box}</svg>`;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (v, n = 32) => String(v ?? '').length > n ? String(v).slice(0, n - 3) + '...' : String(v ?? '');
const shortHex = v => (v && v.length > 16) ? `${v.slice(0, 8)}...${v.slice(-6)}` : (v || '—');
const nameOf = o => esc(o?.nome || '—');
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(a => a[0]).join('').toUpperCase();
const statusText = s => s;
const tag = s => `<span class="tag ${s === 'Devolvido' ? 'gray' : s === 'Inativo' ? 'red' : s === 'Em análise' ? 'gold' : ''}">${esc(statusText(s))}</span>`;
const code = id => `ARQ-${String(id).padStart(5, '0')}`;
const ETAPAS = { 0: 'Não registrado', 1: 'Registrado', 2: 'Atualizado', 3: 'Devolvido' };

const shortDate = d => {
  if (!d) return '—';
  const x = new Date((String(d).length === 10 ? d + 'T12:00:00' : d + 'Z').replace('ZZ', 'Z'));
  return isNaN(x.getTime()) ? esc(d) : x.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
};

const unixDate = ts => {
  const n = Number(ts);
  if (!n) return '—';
  return new Date(n * 1000).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
};

const pickIcon = s => /fone|headset|ouvido/i.test(s) ? 'headphones'
  : /celular|iphone|telefone/i.test(s) ? 'phone'
  : /chave/i.test(s) ? 'key'
  : /mochila|bolsa|carteira/i.test(s) ? 'bag'
  : /livro|caderno/i.test(s) ? 'book'
  : /guarda.chuva/i.test(s) ? 'umbrella'
  : 'object';

const pic = s => `<span class="item-pic">${ic(pickIcon(s))}</span>`;
const pick = (items, id) => items.find(x => String(x.id) === String(id));
const opt = (value, label, selected) => `<option value="${esc(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`;

function toast(message, isError = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.innerHTML = ic(isError ? 'alert' : 'check') + `<span>${esc(message)}</span>`;
  toasts.append(el);
  setTimeout(() => el.remove(), 5500);
}

async function api(url, { method = 'GET', data } = {}) {
  const r = await fetch(API + url, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(data ? { 'Content-Type': 'application/json' } : {}),
      'X-Requested-With': 'ArquivoWeb',
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  let payload = null;
  try { payload = await r.json(); } catch {}
  if (!r.ok) {
    const d = payload?.detail || 'Não foi possível concluir a operação.';
    const msg = typeof d === 'string'
      ? d
      : Array.isArray(d)
        ? d.map(x => x.msg || 'Campo inválido').join('; ')
        : d.mensagem || 'Operação inválida';
    const e = new Error(msg);
    e.status = r.status;
    e.code = d?.codigo;
    throw e;
  }
  return payload;
}

async function loadCustodyHistory(objectId) {
  if (!objectId) {
    state.custodyTxs = [];
    return;
  }
  try {
    state.custodyTxs = await api(`/objetos/${objectId}/custodia`);
  } catch {
    state.custodyTxs = [];
  }
}

async function loadData() {
  const routes = [
    ['objects', '/objetos'],
    ['people', '/pessoas'],
    ['compartments', '/compartimentos'],
    ['returns', '/devolucoes'],
    ['notices', '/avisos'],
    ['stats', '/painel'],
    ['audit', '/auditoria'],
    ['chainConfig', '/config/blockchain'],
  ];
  const result = await Promise.all(routes.map(async ([k, u]) => [k, await api(u)]));
  for (const [k, v] of result) {
    if (k === 'chainConfig') {
      state.contractAddress = v?.contrato_endereco || storeGet('arquivoContract') || '';
      if (v?.contrato_endereco) storeSet('arquivoContract', v.contrato_endereco);
    } else {
      state[k] = v;
    }
  }
  if (state.user?.perfil === 'Administrador') {
    try { state.users = await api('/usuarios'); } catch {}
  }
  if (!state.selectedId || !pick(state.objects, state.selectedId)) {
    state.selectedId = state.objects[0]?.id ?? null;
  }
  if (state.view === 'custody' && state.selectedId) {
    await loadCustodyHistory(state.selectedId);
  }
}

function setupWalletListeners() {
  if (state.walletListenersBound || !window.ethereum?.on) return;
  state.walletListenersBound = true;
  window.ethereum.on('accountsChanged', accounts => {
    state.wallet = accounts?.[0] || '';
    if (state.user) render();
  });
  window.ethereum.on('chainChanged', chainIdHex => {
    try { state.walletChainId = BigInt(chainIdHex); } catch { state.walletChainId = null; }
    state.chainStatus = null;
    if (state.user) render();
  });
}

function applyTheme(theme) {
  state.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = state.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state.theme === 'dark' ? '#09090b' : '#f8f7f3');
  storeSet('arquivoTheme', state.theme);
}

async function init() {
  applyTheme(state.theme);
  setupWalletListeners();
  try {
    state.user = (await api('/auth/eu')).usuario;
    await loadData();
    render();
  } catch (e) {
    if (e.status !== 401) console.warn(e);
    state.user = null;
    renderAuth();
  }
}

const nav = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['objects', 'Objetos', 'object'],
  ['people', 'Pessoas', 'people'],
  ['returns', 'Devoluções', 'return'],
  ['compartments', 'Armazenamento', 'box'],
  ['custody', 'Custódia', 'shield'],
  ['reports', 'Relatórios', 'chart'],
  ['notices', 'Mural', 'file'],
  ['settings', 'Configurações', 'settings'],
];

function layout(content) {
  const visibleNav = state.user?.perfil === 'Administrador'
    ? [...nav, ['admin', 'Administração', 'database']]
    : nav;
  const items = visibleNav.map(([view, text, ico]) =>
    `<button type="button" class="nav-item ${state.view === view ? 'active' : ''}" data-nav="${view}">${ic(ico)}<span>${text}</span></button>`
  ).join('');
  app.innerHTML = `<div class="app-shell">
    <aside class="sidebar" id="sidebar">
      <a class="brand" href="#dashboard" data-nav="dashboard">
        <span class="brand-symbol"></span>
        <span><strong>Arquivo<span>.</span></strong><small>Achados & Perdidos <br>Inteligente</small></span>
      </a>
      <nav class="side-menu" aria-label="Navegação principal">${items}</nav>
      <div class="side-end">
        <div class="side-hint"><strong>${ic('shield')} Sistema de custódia</strong>Registros organizados, com evidências verificáveis na rede Ethereum.</div>
        <button class="side-user" data-nav="settings">
          <span class="avatar">${esc(initials(state.user.nome))}</span>
          <div><strong>${esc(state.user.nome)}</strong><small>${esc(state.user.perfil)}</small></div>
        </button>
      </div>
    </aside>
    <div class="main-wrap">
      <header class="topbar">
        <button class="icon-button mobile-toggle" id="toggleMenu" aria-label="Abrir menu">${ic('menu')}</button>
        <span class="eyebrow">ESPAÇO DE TRABALHO / ${esc(visibleNav.find(n => n[0] === state.view)?.[1] || '')}</span>
        <label class="topbar-search">${ic('search')}<input id="globalSearch" type="search" placeholder="Buscar objetos, pessoas ou códigos..." value="${esc(state.query)}" aria-label="Busca global"></label>
        <button class="icon-button" data-act="toggle-theme" aria-label="${state.theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}" title="${state.theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}">${ic(state.theme === 'dark' ? 'sun' : 'moon')}</button>
        <button class="icon-button" data-nav="notices" aria-label="Abrir mural" title="Abrir mural">${ic('bell')}</button>
        <span class="top-user">
          <span class="avatar">${esc(initials(state.user.nome))}</span>
          <span><strong>${esc(state.user.nome)}</strong><small>${esc(state.user.perfil)}</small></span>
        </span>
      </header>
      <main class="page" id="page">${content}</main>
    </div>
  </div>`;
  $('#toggleMenu')?.addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  $('#globalSearch')?.addEventListener('input', ev => {
    state.query = ev.target.value;
    state.page = 1;
    if (!['objects', 'people', 'returns'].includes(state.view)) state.view = 'objects';
    render({ focusSearch: true });
  });
}

function head(title, sub, buttons = '') {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${sub}</p></div>${buttons ? `<div class="page-actions">${buttons}</div>` : ''}</div>`;
}

function empty(text = 'Nenhum registro encontrado', desc = 'Tente ajustar sua busca ou crie um novo registro.') {
  return `<div class="empty">${ic('box')}<h3>${text}</h3><div>${desc}</div></div>`;
}

function metric(label, value, icon, note = '', style = '') {
  return `<div class="metric-card ${style}"><div class="metric-label">${ic(icon)} ${label}</div><div class="metric-num">${value}</div><div class="metric-description">${note}</div></div>`;
}

function render(f = {}) {
  if (!state.user) return renderAuth();
  let html = '';
  switch (state.view) {
    case 'dashboard': html = dashboard(); break;
    case 'objects': html = objects(); break;
    case 'people': html = people(); break;
    case 'returns': html = returns(); break;
    case 'compartments': html = compartments(); break;
    case 'custody': html = custody(); break;
    case 'reports': html = reports(); break;
    case 'notices': html = notices(); break;
    case 'settings': html = settings(); break;
    case 'admin':
      if (state.user.perfil === 'Administrador') {
        html = adminPanel();
      } else {
        state.view = 'dashboard';
        html = dashboard();
      }
      break;
    default: state.view = 'dashboard'; html = dashboard();
  }
  layout(html);
  closeCustomPopovers();
  enhanceSelects(app);
  enhanceDates(app);
  if (f.focusSearch) {
    const inp = $('#globalSearch');
    inp?.focus();
    inp?.setSelectionRange(inp.value.length, inp.value.length);
  }
}

function objectRow(o, compact = false) {
  return `<tr>
    <td><span class="code-chip">${code(o.id)}</span></td>
    <td><div class="item-name">${pic(o.nome)}<div><span class="row-strong">${nameOf(o)}</span><span class="row-second">${esc(short(o.descricao || o.cor || '', 42))}</span></div></div></td>
    <td>${esc(o.categoria)}</td>
    <td>${tag(o.status)}</td>
    <td>${esc(o.compartimento_nome || pick(state.compartments, o.compartimento_id)?.nome || '—')}</td>
    <td>${shortDate(o.data_encontrado)}</td>
    ${compact ? '' : `<td><div class="inline-actions">
      <button title="Ver detalhes" class="btn tiny" data-act="details" data-id="${o.id}">${ic('search')}</button>
      <button title="Editar" class="btn tiny" data-act="form-object" data-id="${o.id}">${ic('edit')}</button>
      <button title="Custódia" class="btn tiny" data-act="custody" data-id="${o.id}">${ic('shield')}</button>
      ${state.user.perfil === 'Administrador' ? `<button title="Excluir" class="btn tiny danger" data-act="delete" data-type="objetos" data-id="${o.id}">${ic('trash')}</button>` : ''}
    </div></td>`}
  </tr>`;
}

function table(headings, rows, emptyMsg = 'Nenhum registro para exibir') {
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headings.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${headings.length}">${empty(emptyMsg)}</td></tr>`}</tbody></table></div>`;
}

function dashboard() {
  const s = state.stats || {};
  const cats = s.categorias || [];
  const max = Math.max(1, ...cats.map(c => c.total));
  const recent = state.objects.slice(0, 5).map(o => objectRow(o, true)).join('');
  const catsHtml = cats.slice(0, 5).map(c =>
    `<div class="progress-row"><strong title="${esc(c.nome)}">${esc(short(c.nome, 17))}</strong><div class="bar-track"><div class="bar-fill" style="width:${Math.round(c.total / max * 100)}%"></div></div><span>${c.total}</span></div>`
  ).join('') || empty('Sem categorias');
  const pct = s.total_objetos ? Math.round((s.disponiveis || 0) / s.total_objetos * 100) : 0;
  const activities = (s.atividades || []).slice(0, 4).map(a =>
    `<div class="timeline-mini"><div><strong>${esc(a.acao)} · ${esc(a.entidade)}</strong><small>${esc(a.usuario_nome || 'Sistema')} · ${shortDate(a.criado_em)}</small></div></div>`
  ).join('') || empty('Sem movimentações');

  return head('Painel de Controle', 'Visão geral dos achados, devoluções e da custódia dos objetos.', `<button class="btn primary" data-act="form-object">${ic('plus')} Novo registro</button>`)
    + `<div class="metric-grid">
      ${metric('Objetos encontrados', s.total_objetos ?? 0, 'object', 'Total de objetos cadastrados', 'strong')}
      ${metric('Devoluções', s.devolvidos ?? 0, 'return', 'Objetos devolvidos')}
      ${metric('Ancorados na Ethereum', s.ancorados ?? state.objects.filter(x => x.tx_hash).length, 'shield', 'Com prova na blockchain')}
      ${metric('Em custódia', s.disponiveis ?? 0, 'clock', 'Aguardando devolução', 'warm')}
    </div>`
    + `<section class="section-panel"><div class="section-top"><div><h2>Registros recentes</h2><p>Últimos objetos cadastrados no sistema.</p></div><button class="text-link" data-nav="objects">Ver todos os registros →</button></div>${table(['Código', 'Objeto', 'Categoria', 'Status', 'Compartimento', 'Data'], recent)}</section>`
    + `<section class="section-panel"><div class="section-top"><div><h2>Visão rápida</h2><p>Indicadores e movimentações do sistema.</p></div></div><div class="charts-grid">
      <div class="panel-inner"><h3>Objetos por categoria</h3><p>Distribuição dos registros encontrados.</p>${catsHtml}</div>
      <div class="panel-inner"><h3>Status dos registros</h3><p>Quantidade de objetos por situação.</p><div class="donut-wrap"><div class="donut" style="--pct:${pct}%"><div class="donut-hole"><div><strong>${s.total_objetos || 0}</strong><small>registros</small></div></div></div><div class="mini-list"><div><span>Em custódia</span><strong>${s.disponiveis || 0}</strong></div><div><span>Devolvidos</span><strong>${s.devolvidos || 0}</strong></div><div><span>MetaMask</span><strong>${state.wallet ? 'Conectada' : 'Opcional'}</strong></div></div></div></div>
      <div class="panel-inner"><h3>Movimentações recentes</h3><p>Últimas atividades registradas.</p>${activities}</div>
    </div></section>`;
}

function objects() {
  const q = state.query.toLowerCase().trim();
  const filtered = state.objects.filter(o =>
    ([o.nome, o.categoria, o.cor, o.descricao, o.local_encontrado, code(o.id)].join(' ').toLowerCase().includes(q))
    && (state.filter === 'Todos' || o.status === state.filter)
    && (state.category === 'Todas' || o.categoria === state.category)
  );
  const per = 9;
  const pages = Math.max(1, Math.ceil(filtered.length / per));
  if (state.page > pages) state.page = pages;
  const start = (state.page - 1) * per;
  const cats = [...new Set(state.objects.map(o => o.categoria))].sort();

  return head('Objetos', 'Gestão e consulta de objetos encontrados, com controle de custódia e localização.', `<button class="btn primary" data-act="form-object">${ic('plus')} Novo objeto</button>`)
    + `<div class="metric-grid">
      ${metric('Total de objetos', state.objects.length, 'object', 'Registrados no sistema', 'strong')}
      ${metric('Em custódia', state.objects.filter(x => x.status === 'Disponível').length, 'box', 'Disponíveis para devolução')}
      ${metric('Devolvidos', state.objects.filter(x => x.status === 'Devolvido').length, 'check', 'Histórico concluído')}
      ${metric('Com blockchain', state.objects.filter(x => x.tx_hash).length, 'shield', 'Com comprovante de transação', 'warm')}
    </div>`
    + `<div class="toolbar">
      <label class="field-search">${ic('search')}<input id="objectSearch" aria-label="Buscar objetos" placeholder="Buscar objetos ou códigos..." value="${esc(state.query)}"></label>
      <select id="filterStatus" aria-label="Filtrar por status">${[['Todos', 'Todos os status'], ['Disponível', 'Em custódia'], ['Devolvido', 'Devolvido']].map(([v, l]) => opt(v, l, state.filter)).join('')}</select>
      <select id="filterCategory" aria-label="Filtrar categoria">${opt('Todas', 'Todas as categorias', state.category)}${cats.map(c => opt(c, c, state.category)).join('')}</select>
      <button class="btn" data-act="clear-filters">${ic('filter')} Limpar filtros</button>
    </div>`
    + `<div class="note">${ic('alert')} Compartimentos inativos ou com capacidade máxima não recebem novos objetos. <button class="text-link" data-nav="compartments">Ver armazenamento →</button></div>`
    + `<section class="section-panel">${table(['Código', 'Objeto', 'Categoria', 'Status', 'Compartimento', 'Encontrado em', 'Ações'], filtered.slice(start, start + per).map(o => objectRow(o)).join(''))}
      <div class="pagination"><span>Mostrando ${filtered.length ? start + 1 : 0}–${Math.min(start + per, filtered.length)} de ${filtered.length} objetos</span><span class="inline-actions"><button class="btn tiny" data-act="page" data-page="${Math.max(1, state.page - 1)}">Anterior</button><strong>Página ${state.page} / ${pages}</strong><button class="btn tiny" data-act="page" data-page="${Math.min(pages, state.page + 1)}">Próxima</button></span></div>
    </section>`;
}

function people() {
  const q = state.query.toLowerCase().trim();
  const rows = state.people
    .filter(p => [p.nome, p.documento, p.email, p.telefone].join(' ').toLowerCase().includes(q))
    .map(p => `<tr>
      <td><div class="item-name"><span class="avatar">${esc(initials(p.nome))}</span><div><strong>${esc(p.nome)}</strong><small class="row-second">${esc(p.tipo)}</small></div></div></td>
      <td>${esc(p.documento)}</td>
      <td>${esc(p.email || '—')}</td>
      <td>${esc(p.telefone || '—')}</td>
      <td>${tag(p.status)}</td>
      <td><div class="inline-actions">
        <button class="btn tiny" data-act="form-person" data-id="${p.id}">${ic('edit')} Editar</button>
        ${state.user.perfil === 'Administrador' ? `<button class="btn tiny danger" data-act="delete" data-type="pessoas" data-id="${p.id}">${ic('trash')}</button>` : ''}
      </div></td>
    </tr>`).join('');
  return head('Pessoas', 'Cadastre e gerencie pessoas responsáveis por retiradas e devoluções.', `<button class="btn primary" data-act="form-person">${ic('userplus')} Nova pessoa</button>`)
    + `<section class="section-panel"><div class="section-top"><div><h2>Pessoas cadastradas</h2><p>${state.people.length} registros no sistema.</p></div></div>${table(['Pessoa', 'Documento', 'E-mail', 'Telefone', 'Situação', 'Ações'], rows)}</section>`;
}

function returns() {
  const q = state.query.toLowerCase().trim();
  const rows = state.returns
    .filter(r => [r.pessoa_nome, r.objeto_nome, r.categoria].join(' ').toLowerCase().includes(q))
    .map(r => `<tr>
      <td><span class="code-chip">DEV-${String(r.id).padStart(4, '0')}</span></td>
      <td><strong>${esc(r.objeto_nome)}</strong><small class="row-second">${esc(r.categoria)}</small></td>
      <td>${esc(r.pessoa_nome)}</td>
      <td>${shortDate(r.data_devolucao)}</td>
      <td>${r.confirmacao_adicional ? '<span class="tag gold">Confirmação adicional</span>' : '<span class="tag gray">Padrão</span>'}</td>
      <td><div class="inline-actions">
        <button class="btn tiny" data-act="custody" data-id="${r.objeto_id}" title="Registrar devolução na blockchain">${ic('shield')}</button>
        <button class="btn tiny" data-act="form-return" data-id="${r.id}">${ic('edit')} Editar</button>
        ${state.user.perfil === 'Administrador' ? `<button class="btn tiny danger" data-act="delete" data-type="devolucoes" data-id="${r.id}">${ic('trash')}</button>` : ''}
      </div></td>
    </tr>`).join('');

  return head('Devoluções', 'Acompanhe a entrega de objetos com validações e histórico.', `<button class="btn primary" data-act="form-return">${ic('plus')} Nova devolução</button>`)
    + `<div class="metric-grid">
      ${metric('Total de devoluções', state.returns.length, 'return', 'Registros concluídos', 'strong')}
      ${metric('Confirmações especiais', state.returns.filter(x => x.confirmacao_adicional).length, 'alert', 'Regra dos últimos 15 dias')}
      ${metric('Pessoas ativas', state.people.filter(x => x.status === 'Ativo').length, 'people', 'Elegíveis para retirada')}
      ${metric('Objetos disponíveis', state.objects.filter(x => x.status === 'Disponível').length, 'object', 'Prontos para devolução')}
    </div>`
    + `<div class="note">${ic('shield')} Se uma pessoa recebeu um objeto da mesma categoria nos últimos 15 dias, o sistema exige confirmação adicional. Após devolver, você pode atualizar a etapa na tela de Custódia.</div>`
    + `<section class="section-panel">${table(['Código', 'Objeto', 'Pessoa', 'Data', 'Validação', 'Ações'], rows)}</section>`;
}

function compartments() {
  const rows = state.compartments.map(c => {
    const pct = Math.min(100, c.ocupacao / c.capacidade_maxima * 100);
    return `<tr>
      <td><strong>${nameOf(c)}</strong><small class="row-second">${esc(c.observacao || '')}</small></td>
      <td>${esc(c.tipo)}</td>
      <td>${tag(c.status)}</td>
      <td><div class="occ-meter"><span>${c.ocupacao}/${c.capacidade_maxima}</span><div class="bar-track occ-track"><div class="bar-fill" style="width:${pct}%;background:${pct >= 100 ? '#c89b4f' : ''}"></div></div></div></td>
      <td><div class="inline-actions">
        <button class="btn tiny" data-act="form-comp" data-id="${c.id}">${ic('edit')} Editar</button>
        ${state.user.perfil === 'Administrador' ? `<button class="btn tiny danger" data-act="delete" data-type="compartimentos" data-id="${c.id}">${ic('trash')}</button>` : ''}
      </div></td>
    </tr>`;
  }).join('');

  return head('Armazenamento', 'Controle o espaço disponível e organize a localização física dos objetos.', `<button class="btn primary" data-act="form-comp">${ic('plus')} Novo compartimento</button>`)
    + `<div class="metric-grid">
      ${metric('Compartimentos', state.compartments.length, 'box', 'Total cadastrados', 'strong')}
      ${metric('Ativos', state.compartments.filter(x => x.status === 'Ativo').length, 'check', 'Prontos para novos objetos')}
      ${metric('Inativos', state.compartments.filter(x => x.status !== 'Ativo').length, 'alert', 'Sem novos registros')}
      ${metric('Lotados', state.compartments.filter(x => x.ocupacao >= x.capacidade_maxima).length, 'box', 'Ocupação no limite', 'warm')}
    </div>`
    + `<section class="section-panel">${table(['Compartimento', 'Tipo', 'Situação', 'Ocupação', 'Ações'], rows)}</section>`;
}

function reports() {
  return head('Relatórios', 'Exporte informações do sistema em CSV ou gere versões prontas para salvar/imprimir em PDF.')
    + `<div class="details-grid">
      <section class="section-panel">
        <div class="section-top"><div><h2>Objetos encontrados</h2><p>Inventário completo com categoria, descrição, situação, compartimento e comprovantes blockchain.</p></div>${ic('object')}</div>
        <div class="inline-actions">
          <a class="btn primary" href="/api/relatorios/objetos/imprimir" target="_blank" rel="noopener noreferrer">${ic('file')} Exportar / Imprimir PDF</a>
          <a class="btn" href="/api/relatorios/objetos.csv" download="relatorio_objetos.csv">${ic('download')} Baixar CSV</a>
        </div>
      </section>
      <section class="section-panel">
        <div class="section-top"><div><h2>Devoluções realizadas</h2><p>Histórico de devoluções, pessoas responsáveis e confirmações adicionais (regra dos 15 dias).</p></div>${ic('return')}</div>
        <div class="inline-actions">
          <a class="btn primary" href="/api/relatorios/devolucoes/imprimir" target="_blank" rel="noopener noreferrer">${ic('file')} Exportar / Imprimir PDF</a>
          <a class="btn" href="/api/relatorios/devolucoes.csv" download="relatorio_devolucoes.csv">${ic('download')} Baixar CSV</a>
        </div>
      </section>
    </div>`
    + `<section class="section-panel"><div class="section-top"><div><h2>Indicadores</h2><p>Visão resumida gerada a partir dos dados atuais.</p></div></div>
      <div class="metric-grid" style="margin:0">
        ${metric('Objetos', state.objects.length, 'object')}
        ${metric('Devoluções', state.returns.length, 'return')}
        ${metric('Pessoas', state.people.length, 'people')}
        ${metric('Ancorados na Sepolia', state.objects.filter(x => x.tx_hash).length, 'shield')}
      </div>
    </section>`;
}

function notices() {
  const rows = state.notices.map(n =>
    `<div class="notice-item"><div class="notice-head"><strong class="notice-title">${esc(n.titulo)}</strong><span class="inline-actions"><small class="subtle">${shortDate(n.criado_em)}</small>${state.user.perfil === 'Administrador' ? `<button class="btn tiny danger" data-act="delete" data-type="avisos" data-id="${n.id}" aria-label="Excluir aviso" title="Excluir aviso">${ic('trash')}</button>` : ''}</span></div><p class="notice-body">${esc(n.mensagem)}</p></div>`
  ).join('');
  return head('Mural de avisos', 'Comunicados internos associados ao sistema de achados e perdidos.', `<button class="btn primary" data-act="form-notice">${ic('plus')} Publicar aviso</button>`)
    + `<section class="section-panel"><div class="section-top"><div><h2>Comunicados</h2><p>Mensagens armazenadas no banco de dados do portal web.</p></div></div>${rows || empty('Nenhum comunicado')}</section>`;
}

function settings() {
  const isAdmin = state.user.perfil === 'Administrador';
  const rows = state.users.map(u =>
    `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td><span class="tag">${esc(u.perfil)}</span></td><td>${shortDate(u.criado_em)}</td></tr>`
  ).join('');
  const addr = state.contractAddress || '';

  return head('Configurações', 'Gerencie sua conta, o endereço do smart contract na Sepolia e os operadores autorizados.')
    + `<div class="details-grid">
      <section class="section-panel">
        <div class="section-top"><div><h2>Minha conta</h2><p>Informações de acesso ao portal.</p></div></div>
        ${[['Nome', state.user.nome], ['E-mail', state.user.email], ['Perfil', state.user.perfil]].map(([a, b]) => `<div class="kv-row"><span>${a}</span><strong>${esc(b)}</strong></div>`).join('')}
        <div class="inline-actions" style="margin-top:23px">
          <button class="btn" type="button" data-act="toggle-theme">${ic(state.theme === 'dark' ? 'sun' : 'moon')} ${state.theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}</button>
          <button class="btn danger" data-act="logout">${ic('logout')} Sair da conta</button>
        </div>
      </section>
      <section class="section-panel">
        <div class="section-top"><div><h2>Blockchain / Ethereum</h2><p>Endereço do contrato CadeiaCustodia implantado na rede Sepolia.</p></div></div>
        <form data-form="contract">
          <div class="form-field">
            <label for="addressContract">Endereço do smart contract</label>
            <input id="addressContract" name="address" placeholder="0x..." value="${esc(addr)}" ${isAdmin ? '' : 'readonly'} required>
            <small>${isAdmin ? 'Salvo no banco de dados do servidor para todos os usuários do portal.' : 'Somente administradores podem alterar o endereço do contrato.'}</small>
          </div>
          <div class="inline-actions" style="margin-top:20px">
            ${isAdmin ? `<button type="submit" class="btn primary">${ic('check')} Salvar endereço</button>` : ''}
            <button type="button" class="btn" data-act="connect">${ic('wallet')} ${state.wallet ? shortHex(state.wallet) : 'Conectar MetaMask'}</button>
            ${addr ? `<a class="btn" href="https://sepolia.etherscan.io/address/${encodeURIComponent(addr)}" target="_blank" rel="noopener noreferrer">${ic('link')} Ver contrato</a>` : ''}
          </div>
        </form>
      </section>
    </div>`
    + `<section class="section-panel">
      <div class="section-top"><div><h2>Operadores autorizados no contrato</h2><p>O administrador que implantou o contrato pode autorizar outra carteira MetaMask (ex.: integrante da dupla) para registrar e atualizar custódias.</p></div></div>
      <form data-form="operator" class="toolbar" style="margin:0">
        <input class="operator-input" name="operador" placeholder="Endereço da carteira MetaMask (0x...)" required>
        <select name="acao" class="operator-select">
          <option value="autorizar">Autorizar operador</option>
          <option value="revogar">Revogar operador</option>
          <option value="verificar">Consultar permissão</option>
        </select>
        <button type="submit" class="btn primary" ${state.busy ? 'disabled' : ''}>${ic('shield')} Executar na Sepolia</button>
      </form>
    </section>`
    + (isAdmin ? `<section class="section-panel"><div class="section-top"><div><h2>Usuários cadastrados</h2><p>O primeiro usuário registrado recebe acesso de administrador. Os demais são operadores.</p></div></div>${table(['Nome', 'E-mail', 'Perfil', 'Cadastro'], rows)}</section>` : '');
}

function adminPanel() {
  const totalObjetos = state.objects.length;
  const totalDevolucoes = state.returns.length;
  const totalPessoas = state.people.length;
  const totalCompartimentos = state.compartments.length;
  const ancorados = state.objects.filter(x => x.tx_hash).length;
  const userRows = state.users.map(u =>
    `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td><span class="tag">${esc(u.perfil)}</span></td><td>${shortDate(u.criado_em)}</td></tr>`
  ).join('');

  return head('Administração', 'Gerenciamento de dados do ambiente, cenários de teste e contas de acesso.')
    + `<div class="metric-grid">
      ${metric('Objetos no banco', totalObjetos, 'object', ancorados ? `${ancorados} ancorado(s) na Sepolia` : 'Total de objetos cadastrados', 'strong')}
      ${metric('Devoluções', totalDevolucoes, 'return', 'Entregas registradas no banco')}
      ${metric('Pessoas', totalPessoas, 'people', 'Titulares e solicitantes')}
      ${metric('Compartimentos', totalCompartimentos, 'box', 'Locais de armazenamento', 'warm')}
    </div>`
    + `<section class="section-panel">
      <div class="section-top">
        <div>
          <h2>Gerenciamento do Banco de Dados</h2>
          <p>Ferramentas exclusivas de administração para simular volume de dados, carregar cenários de validação ou limpar o ambiente.</p>
        </div>
      </div>
      <div class="admin-cards-grid">
        <div class="admin-card">
          <div>
            <div class="admin-card-head">
              <span class="admin-card-icon">${ic('database')}</span>
              <span class="code-chip">Atual: ${totalObjetos} objeto(s)</span>
            </div>
            <h3>Popular em lote (+20 acumulativo)</h3>
            <p>Cada clique soma <strong>+20 objetos realistas</strong> (${totalObjetos} → ${totalObjetos + 20} → ${totalObjetos + 40}...) distribuídos nas 8 categorias, criando ou expandindo compartimentos e devoluções automaticamente para testar paginação, busca e gráficos.</p>
          </div>
          <button type="button" class="btn primary full" data-act="admin-seed-batch" ${state.busy ? 'disabled' : ''}>${ic('plus')} ${state.busy ? 'Processando...' : 'Popular +20 dados'}</button>
        </div>
        <div class="admin-card">
          <div>
            <div class="admin-card-head">
              <span class="admin-card-icon">${ic('shield')}</span>
              <span class="tag gold">Validação</span>
            </div>
            <h3>Cenário de Regras de Negócio</h3>
            <p>Recarrega o conjunto padrão de testes: <strong>10 objetos</strong>, <strong>Caixa Cheia (1/1)</strong>, <strong>Armário Desativado</strong>, <strong>Pessoa Inativa</strong> e devolução recente de Eletrônico para validar a regra dos 15 dias.</p>
          </div>
          <button type="button" class="btn soft full" data-act="admin-seed-rules" ${state.busy ? 'disabled' : ''}>${ic('refresh')} ${state.busy ? 'Processando...' : 'Carregar cenário de regras'}</button>
        </div>
        <div class="admin-card danger-card">
          <div>
            <div class="admin-card-head">
              <span class="admin-card-icon danger">${ic('trash')}</span>
              <span class="tag red">${ancorados ? `${ancorados} na blockchain` : 'Ação destrutiva'}</span>
            </div>
            <h3>Zerar banco de dados</h3>
            <p>Apaga todos os objetos, devoluções, pessoas, compartimentos, avisos, auditoria e histórico local — <strong>mantendo sua conta de login e o endereço do contrato Sepolia salvos</strong>.</p>
          </div>
          <button type="button" class="btn danger full" data-act="admin-reset-db" ${state.busy ? 'disabled' : ''}>${ic('trash')} ${state.busy ? 'Processando...' : 'Zerar banco de dados'}</button>
        </div>
      </div>
    </section>`
    + `<section class="section-panel">
      <div class="section-top">
        <div>
          <h2>Usuários cadastrados</h2>
          <p>Contas registradas no portal (${state.users.length} no total).</p>
        </div>
      </div>
      ${table(['Nome', 'E-mail', 'Perfil', 'Cadastro'], userRows)}
    </section>`;
}

function custody() {
  if (!state.selectedId) state.selectedId = state.objects[0]?.id;
  const obj = pick(state.objects, state.selectedId);
  const selector = `<select id="custodyObject" class="custody-select">${state.objects.map(o => opt(o.id, `${code(o.id)} — ${o.nome} (${statusText(o.status)})`, state.selectedId)).join('')}</select>`;
  const existsOnChain = state.chainStatus?.checked ? state.chainStatus.exists : !!obj?.tx_hash;
  const writeLabel = state.busy
    ? 'Aguardando Sepolia...'
    : (existsOnChain
      ? (obj?.status === 'Devolvido' ? 'Registrar devolução on-chain' : 'Atualizar custódia on-chain')
      : 'Registrar na blockchain');

  const actions = `<button class="btn" data-act="connect" ${state.busy ? 'disabled' : ''}>${ic('wallet')} ${state.wallet ? shortHex(state.wallet) : 'Conectar MetaMask'}</button>
    <button class="btn primary" data-act="chain-write" ${state.busy || !obj ? 'disabled' : ''}>${ic('shield')} ${writeLabel}</button>`;

  if (!obj) {
    return head('Cadeia de Custódia', 'Rastreabilidade e integridade de objetos.', actions) + empty('Nenhum objeto registrado');
  }

  const cs = state.chainStatus;
  const localHash = window.ethers ? digest(obj) : '';
  const addr = state.contractAddress || '';

  // Bloco de resultado da verificação on-chain
  let integrityBanner = '';
  if (cs?.checked) {
    if (!cs.exists) {
      integrityBanner = `<div class="integrity-box warn"><strong>${ic('alert')} Ainda não registrado neste contrato</strong><p>O objeto ${code(obj.id)} não possui registro no contrato configurado. Clique em <b>Registrar na blockchain</b> para gravar o primeiro marco da cadeia de custódia.</p></div>`;
    } else if (cs.integro) {
      integrityBanner = `<div class="integrity-box ok"><strong>${ic('check')} Integridade confirmada (CONFERE)</strong><p>Os dados atuais do banco local produzem exatamente o mesmo hash <code>keccak256</code> gravado na blockchain Ethereum.</p><small>Etapa on-chain: <b>${esc(ETAPAS[cs.etapa] || cs.etapa)}</b> · Registrado em ${unixDate(cs.criadoEm)} · Última atualização: ${unixDate(cs.atualizadoEm)} · ${cs.totalEventos} marco(s)</small></div>`;
    } else {
      integrityBanner = `<div class="integrity-box danger"><strong>${ic('alert')} DIVERGÊNCIA DETECTADA (Possível alteração local!)</strong><p>Os dados atuais deste objeto diferem do último hash gravado na blockchain. Se a alteração foi legítima (ex.: edição ou devolução), clique em <b>${writeLabel}</b> para registrar a nova etapa; caso contrário, há indício de adulteração local.</p><small>Hash no contrato: <code>${esc(shortHex(cs.resumoOnChain))}</code> · Hash local atual: <code>${esc(shortHex(cs.resumoLocal))}</code></small></div>`;
    }
  }

  // Linha do tempo on-chain (lida do contrato)
  const onChainSteps = (cs?.historico || []).map((m, idx) =>
    `<div class="custody-step">
      <div class="custody-bullet">${ic('shield')}</div>
      <div class="custody-body">
        <h3>Marco #${idx + 1} · ${esc(ETAPAS[Number(m.etapa)] || 'Evento')} (On-chain)</h3>
        <p>${esc(m.observacao || 'Evento confirmado no contrato inteligente.')}</p>
        <small>Carteira: <code>${esc(shortHex(m.responsavel))}</code> · ${unixDate(m.data)}</small>
        <small>Resumo (keccak256): <code>${esc(shortHex(m.resumo))}</code></small>
      </div>
    </div>`
  ).join('');

  // Histórico de comprovantes locais salvos no SQLite
  const txSteps = state.custodyTxs.map(t =>
    `<div class="custody-step">
      <div class="custody-bullet">${ic('link')}</div>
      <div class="custody-body">
        <h3>Transação Sepolia · ${esc(t.etapa)}</h3>
        <p>${esc(t.observacao || 'Comprovante salvo após confirmação na rede Sepolia.')}</p>
        <small>${t.bloco ? `Bloco #${t.bloco} · ` : ''}${esc(t.usuario_nome || 'Operador')} · ${shortDate(t.criado_em)}</small>
        <small><a class="text-link" href="https://sepolia.etherscan.io/tx/${encodeURIComponent(t.tx_hash)}" target="_blank" rel="noopener noreferrer">Tx ${esc(shortHex(t.tx_hash))} no Etherscan →</a></small>
      </div>
    </div>`
  ).join('');

  // Auditoria local do objeto
  const events = state.audit.filter(a => a.entidade === 'objeto' && a.entidade_id === obj.id).slice().reverse();
  const auditSteps = events.map(ev =>
    `<div class="custody-step">
      <div class="custody-bullet">${ic('check')}</div>
      <div class="custody-body">
        <h3>${esc(ev.acao)} — ${esc(obj.nome)}</h3>
        <p>Evento registrado na auditoria local do servidor.</p>
        <small>${esc(ev.usuario_nome || 'Sistema')} · ${shortDate(ev.criado_em)}</small>
      </div>
    </div>`
  ).join('');

  return head('Cadeia de Custódia', 'Rastreabilidade, verificação de integridade e histórico imutável na rede Ethereum (Sepolia).', actions)
    + `<div class="toolbar">
      <label class="subtle">Objeto:</label>
      ${selector}
      <button class="btn" data-act="chain-read" ${state.busy ? 'disabled' : ''}>${ic('refresh')} Consultar contrato &amp; verificar integridade</button>
    </div>`
    + integrityBanner
    + `<section class="section-panel"><div class="detail-hero">
      ${pic(obj.nome)}
      <div class="detail-info">
        <span class="code-chip">${code(obj.id)}</span>
        <h2>${nameOf(obj)}</h2>
        <p class="subtle detail-desc">${esc(obj.cor)} · ${esc(obj.local_encontrado)} · ${esc(short(obj.descricao || 'Sem descrição', 110))}</p>
      </div>
      <div class="detail-meta">
        <div><small>Categoria</small><strong>${esc(obj.categoria)}</strong></div>
        <div><small>Status atual</small><strong>${tag(obj.status)}</strong></div>
        <div><small>Compartimento</small><strong>${esc(obj.compartimento_nome)}</strong></div>
      </div>
    </div></section>`
    + `<div class="custody-grid">
      <div class="custody-main">
        <section class="section-panel">
          <div class="section-top"><div><h2>Marcos na Blockchain (On-chain)</h2><p>Lidos diretamente da função <code>obterHistorico(${obj.id})</code> do contrato.</p></div></div>
          <div class="custody-list">${onChainSteps || empty('Clique em "Consultar contrato"', 'A consulta busca os marcos imutáveis gravados na rede Sepolia.')}</div>
        </section>
        <section class="section-panel">
          <div class="section-top"><div><h2>Comprovantes e Auditoria Local</h2><p>Transações enviadas e histórico de ações no banco do servidor.</p></div></div>
          <div class="custody-list">${txSteps}${auditSteps || (!txSteps ? empty('Sem eventos locais', 'As movimentações futuras aparecerão aqui.') : '')}</div>
        </section>
      </div>
      <div class="custody-aside">
        <section class="section-panel">
          <div class="section-top"><div><h2>Ação na Ethereum (Sepolia)</h2><p>Gravação e leitura via MetaMask</p></div></div>
          <div class="form-field" style="margin-bottom:14px">
            <label for="custodyNote">Observação operacional da etapa (sem dados pessoais)</label>
            <input id="custodyNote" maxlength="160" placeholder="Ex.: Conferido na secretaria / Devolvido ao titular" value="${esc(state.custodyNote)}">
            <small>Armazenada no histórico on-chain (máx. 160 caracteres). Nunca informe CPF, nome ou telefone.</small>
          </div>
          ${[
            ['Rede', state.walletChainId ? (state.walletChainId === SEPOLIA_ID ? 'Sepolia (11155111)' : `Outra rede (${state.walletChainId})`) : 'Sepolia (11155111)'],
            ['Carteira conectada', state.wallet ? shortHex(state.wallet) : 'Não conectada'],
            ['Smart Contract', addr ? shortHex(addr) : 'Não configurado'],
            ['Hash local atual (keccak256)', localHash ? shortHex(localHash) : '—'],
            ['Última transação', obj.tx_hash ? shortHex(obj.tx_hash) : 'Ainda não registrada'],
          ].map(([k, v]) => `<div class="kv-row"><span>${k}</span><strong>${esc(v)}</strong></div>`).join('')}
          <button class="btn primary full" data-act="chain-write" style="margin-top:16px" ${state.busy ? 'disabled' : ''}>${ic('shield')} ${writeLabel}</button>
          <button class="btn full" data-act="chain-read" style="margin-top:10px" ${state.busy ? 'disabled' : ''}>${ic('search')} Ler contrato e conferir integridade</button>
          ${obj.tx_hash ? `<a class="btn full" style="margin-top:10px" href="https://sepolia.etherscan.io/tx/${encodeURIComponent(obj.tx_hash)}" target="_blank" rel="noopener noreferrer">${ic('link')} Ver última transação no Etherscan</a>` : ''}
          ${addr ? `<a class="btn full" style="margin-top:10px" href="https://sepolia.etherscan.io/address/${encodeURIComponent(addr)}" target="_blank" rel="noopener noreferrer">${ic('link')} Ver contrato no Etherscan</a>` : ''}
        </section>
        <section class="section-panel">
          <h2 class="panel-title">Como evita disputas?</h2>
          <p class="subtle custody-explain">O sistema calcula um hash criptográfico (<code>keccak256</code>) contendo nome, categoria, cor, local, data, <b>descrição</b>, compartimento, status e data de devolução — sem expor dados pessoais. Qualquer alteração posterior no banco local faz o hash divergir do valor imutável gravado na Ethereum.</p>
        </section>
      </div>
    </div>`;
}

function renderAuth() {
  const isRegister = state.auth === 'register';
  app.innerHTML = `<div class="auth-shell">
    <section class="auth-brand-side">
      <div class="brand"><span class="brand-symbol"></span><span><strong>Arquivo<span>.</span></strong><small>Achados & Perdidos <br>Inteligente</small></span></div>
      <div class="auth-message">
        <h1>Gestão de achados e perdidos com segurança, rastreabilidade e cuidado.</h1>
        <p>Organize, identifique e devolva objetos com transparência de ponta a ponta.</p>
        <div class="auth-feature"><span>${ic('shield')}</span><div><strong>Segurança</strong><p>Controle de acesso e registro de atividades.</p></div></div>
        <div class="auth-feature"><span>${ic('map')}</span><div><strong>Rastreabilidade</strong><p>Acompanhe o objeto desde o registro até sua devolução.</p></div></div>
        <div class="auth-feature"><span>${ic('box')}</span><div><strong>Cadeia de custódia</strong><p>Comprovantes verificáveis na rede Ethereum (Sepolia).</p></div></div>
      </div>
      <div class="auth-deco"></div>
    </section>
    <section class="auth-form-side">
      <button class="icon-button auth-theme-toggle" type="button" data-act="toggle-theme" aria-label="${state.theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}" title="${state.theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}">${ic(state.theme === 'dark' ? 'sun' : 'moon')}</button>
      <div class="auth-card">
        <div class="auth-tabs">
          <button class="auth-tab ${!isRegister ? 'selected' : ''}" data-act="auth-login">Entrar</button>
          <button class="auth-tab ${isRegister ? 'selected' : ''}" data-act="auth-register">Criar conta</button>
        </div>
        <h2>${isRegister ? 'Crie sua conta' : 'Acesse o Arquivo'}</h2>
        <p class="subtitle">${isRegister ? 'Cadastre-se para começar a utilizar o sistema.' : 'Entre com seu e-mail e senha para continuar.'}</p>
        <form data-form="auth" class="auth-fields">
          ${isRegister ? `<div class="form-field"><label for="authName">Nome completo</label><input id="authName" name="nome" placeholder="Seu nome" autocomplete="name" required minlength="3"></div>` : ''}
          <div class="form-field"><label for="authEmail">E-mail</label><input id="authEmail" type="email" name="email" placeholder="Seu e-mail institucional ou profissional" autocomplete="email" required></div>
          <div class="form-field"><label for="authPass">Senha</label><input id="authPass" type="password" name="senha" autocomplete="${isRegister ? 'new-password' : 'current-password'}" placeholder="Mínimo de 8 caracteres" required minlength="8"></div>
          ${isRegister ? `<div class="form-field"><label for="authConfirm">Confirmar senha</label><input id="authConfirm" type="password" name="confirmar" autocomplete="new-password" placeholder="Digite a senha novamente" required minlength="8"></div>` : ''}
          <label class="check-line"><input type="checkbox" name="lembrar"> Manter conectado</label>
          <button class="auth-submit" type="submit">${isRegister ? 'Criar conta' : 'Entrar'}</button>
        </form>
        <div class="auth-divider">REGISTRO NA BLOCKCHAIN</div>
        <button class="btn full" data-act="auth-wallet">${ic('wallet')} MetaMask (após entrar no sistema)</button>
        <div class="auth-note">A MetaMask é utilizada somente para registrar e consultar transações blockchain. O acesso à conta é feito com e-mail e senha.</div>
        <div class="auth-footer">${ic('shield')} Acesso seguro para administradores e operadores.</div>
      </div>
    </section>
  </div>`;
}

function modal(title, sub, body, type = '', id = '') {
  const sb = window.innerWidth - document.documentElement.clientWidth;
  document.documentElement.classList.add('modal-open');
  if (sb > 0) document.body.style.paddingRight = `${sb}px`;
  overlay.innerHTML = `<div class="modal-layer"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
    <div class="modal-head"><div><h2 id="modalTitle">${title}</h2><p>${sub}</p></div><button class="icon-button" data-act="close-modal" aria-label="Fechar">${ic('close')}</button></div>
    ${type ? `<form data-form="${type}" data-id="${esc(id)}">${body}<div class="modal-footer"><button class="btn" type="button" data-act="close-modal">Cancelar</button><button class="btn primary" type="submit">${ic('check')} Salvar alterações</button></div></form>` : body}
  </div></div>`;
  overlay.querySelector('.modal-layer').addEventListener('click', e => {
    if (e.target.classList.contains('modal-layer')) closeModal();
  });
  closeCustomPopovers();
  enhanceSelects(overlay);
  enhanceDates(overlay);
  setTimeout(() => $('.modal input:not([type=hidden]):not(.native-select-hidden),.modal .cselect-trigger')?.focus(), 40);
}

function closeModal() {
  closeCustomPopovers();
  overlay.innerHTML = '';
  if (!activeConfirm) {
    document.documentElement.classList.remove('modal-open');
    document.body.style.paddingRight = '';
  }
}

let activeConfirm = null;

function confirmDialog({
  title,
  message,
  note = '',
  warning = '',
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
}) {
  if (activeConfirm) activeConfirm.close(false);
  closeCustomPopovers();

  return new Promise(resolve => {
    const prevFocus = document.activeElement;
    const lockedBySelf = !document.documentElement.classList.contains('modal-open');
    if (lockedBySelf) {
      const sb = window.innerWidth - document.documentElement.clientWidth;
      document.documentElement.classList.add('modal-open');
      if (sb > 0) document.body.style.paddingRight = `${sb}px`;
    }

    const safeTone = ['danger', 'warn', 'primary'].includes(tone) ? tone : 'danger';
    const kickerText = safeTone === 'danger'
      ? 'Ação irreversível'
      : safeTone === 'warn'
        ? 'Confirmação'
        : 'Confirmar ação';
    const confirmBtnClass = safeTone === 'danger'
      ? 'btn confirm-btn confirm-danger'
      : 'btn confirm-btn confirm-primary';

    const layer = document.createElement('div');
    layer.className = 'confirm-layer';
    layer.innerHTML = `<div class="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" aria-describedby="confirmMessage">
      <div class="confirm-body">
        <div class="confirm-kicker ${safeTone}">${kickerText}</div>
        <h2 id="confirmTitle" class="confirm-title">${esc(title)}</h2>
        <p id="confirmMessage" class="confirm-message">${esc(message)}</p>
        ${warning ? `<div class="confirm-warning">${esc(warning)}</div>` : ''}
        ${note ? `<div class="confirm-note">${esc(note)}</div>` : ''}
      </div>
      <div class="confirm-footer">
        <button type="button" class="btn confirm-btn" data-confirm="cancel">${esc(cancelLabel)}</button>
        <button type="button" class="${confirmBtnClass}" data-confirm="ok">${esc(confirmLabel)}</button>
      </div>
    </div>`;

    document.body.appendChild(layer);

    const cancelBtn = layer.querySelector('[data-confirm="cancel"]');
    const okBtn = layer.querySelector('[data-confirm="ok"]');
    let settled = false;

    const finish = result => {
      if (settled) return;
      settled = true;
      if (activeConfirm?.layer === layer) activeConfirm = null;
      layer.classList.remove('open');

      const cleanup = () => {
        layer.remove();
        if (!overlay.querySelector('.modal-layer')) {
          document.documentElement.classList.remove('modal-open');
          document.body.style.paddingRight = '';
        }
        if (prevFocus && typeof prevFocus.focus === 'function' && prevFocus.isConnected) {
          prevFocus.focus();
        }
        resolve(Boolean(result));
      };

      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      if (reduced) cleanup();
      else setTimeout(cleanup, 140);
    };

    layer.addEventListener('click', ev => {
      if (ev.target === layer) { finish(false); return; }
      const btn = ev.target.closest('[data-confirm]');
      if (!btn) return;
      ev.stopPropagation();
      finish(btn.dataset.confirm === 'ok');
    });

    activeConfirm = {
      layer,
      close: finish,
      focusables: [cancelBtn, okBtn].filter(Boolean),
    };

    requestAnimationFrame(() => {
      if (!settled) layer.classList.add('open');
    });

    // Foco inicial no botão seguro (Cancelar) em ações destrutivas/aviso
    const initialTarget = safeTone === 'primary' ? okBtn : cancelBtn;
    setTimeout(() => { if (!settled) initialTarget?.focus(); }, 20);
  });
}

function field(key, label, value = '', kind = 'text', required = true, wide = false, help = '') {
  return `<div class="form-field ${wide ? 'wide' : ''}"><label for="f-${key}">${label}</label>${kind === 'textarea' ? `<textarea id="f-${key}" name="${key}" ${required ? 'required' : ''}>${esc(value)}</textarea>` : `<input id="f-${key}" type="${kind}" name="${key}" value="${esc(value)}" ${required ? 'required' : ''}>`}${help ? `<small>${help}</small>` : ''}</div>`;
}

function selField(key, label, values, current, wide = false) {
  return `<div class="form-field ${wide ? 'wide' : ''}"><label for="f-${key}">${label}</label><select id="f-${key}" name="${key}" required>${values.map(([id, name]) => opt(id, name, current)).join('')}</select></div>`;
}

function openForm(type, id) {
  if (type === 'object') {
    const o = pick(state.objects, id) || {};
    const valid = state.compartments.filter(c => (c.status === 'Ativo' && c.ocupacao < c.capacidade_maxima) || c.id === o.compartimento_id);
    const categories = ['Documento', 'Eletrônico', 'Chaves', 'Acessório', 'Material Escolar', 'Roupa', 'Bolsa / Mochila', 'Outros'];
    if (o.categoria && !categories.includes(o.categoria)) categories.unshift(o.categoria);
    const body = `<div class="form-grid">
      ${field('nome', 'Nome do objeto', o.nome)}
      ${selField('categoria', 'Categoria', categories.map(x => [x, x]), o.categoria || 'Outros')}
      ${field('cor', 'Cor predominante', o.cor)}
      ${field('local_encontrado', 'Local onde foi encontrado', o.local_encontrado)}
      ${field('data_encontrado', 'Data encontrada', o.data_encontrado || new Date().toISOString().slice(0, 10), 'date')}
      ${selField('compartimento_id', 'Compartimento', valid.map(c => [c.id, `${c.nome} (${c.ocupacao}/${c.capacidade_maxima})`]), o.compartimento_id)}
      ${field('descricao', 'Descrição', o.descricao, 'textarea', false, true)}
    </div><p class="subtle form-hint">Compartimentos inativos e lotados não aparecem para novos registros.</p>`;
    return modal(id ? 'Editar objeto' : 'Novo objeto', 'Informe os dados do objeto encontrado.', body, 'object', id);
  }
  if (type === 'person') {
    const p = pick(state.people, id) || {};
    return modal(id ? 'Editar pessoa' : 'Nova pessoa', 'Cadastro de pessoa e situação de acesso.', `<div class="form-grid">
      ${field('nome', 'Nome completo', p.nome)}
      ${field('documento', 'Documento', p.documento)}
      ${field('telefone', 'Telefone', p.telefone, 'text', false)}
      ${field('email', 'E-mail', p.email, 'email', false)}
      ${selField('tipo', 'Tipo', ['Aluno', 'Aluna', 'Funcionário', 'Professor', 'Visitante', 'Outro'].map(x => [x, x]), p.tipo || 'Visitante')}
      ${selField('status', 'Situação', [['Ativo', 'Ativo'], ['Inativo', 'Inativo']], p.status || 'Ativo')}
    </div>`, 'person', id);
  }
  if (type === 'comp') {
    const c = pick(state.compartments, id) || {};
    const compTypes = ['Geral', 'Eletrônicos', 'Segurança', 'Documentos', 'Material Escolar', 'Outros'];
    if (c.tipo && !compTypes.includes(c.tipo)) compTypes.unshift(c.tipo);
    return modal(id ? 'Editar compartimento' : 'Novo compartimento', 'Controle de capacidade e disponibilidade.', `<div class="form-grid">
      ${field('nome', 'Identificação', c.nome)}
      ${selField('tipo', 'Tipo', compTypes.map(x => [x, x]), c.tipo || 'Geral')}
      ${field('capacidade_maxima', 'Capacidade máxima', c.capacidade_maxima || 10, 'number')}
      ${selField('status', 'Situação', [['Ativo', 'Ativo'], ['Inativo', 'Inativo']], c.status || 'Ativo')}
      ${field('observacao', 'Observações', c.observacao || '', 'textarea', false, true)}
    </div>`, 'comp', id);
  }
  if (type === 'return') {
    const d = pick(state.returns, id) || {};
    const validPeople = state.people.filter(p => p.status === 'Ativo' || p.id === d.pessoa_id);
    const validObjs = state.objects.filter(o => o.status === 'Disponível' || o.id === d.objeto_id);
    return modal(id ? 'Editar devolução' : 'Registrar devolução', 'A operação verifica se a pessoa já recebeu item da mesma categoria nos últimos 15 dias.', `<div class="form-grid">
      ${selField('pessoa_id', 'Pessoa responsável', validPeople.map(p => [p.id, p.nome]), d.pessoa_id)}
      ${selField('objeto_id', 'Objeto disponível', validObjs.map(o => [o.id, `${code(o.id)} — ${o.nome}`]), d.objeto_id)}
      ${field('data_devolucao', 'Data da devolução', d.data_devolucao || new Date().toISOString().slice(0, 10), 'date')}
      ${field('observacao', 'Observações', d.observacao, 'textarea', false, true)}
    </div>`, 'return', id);
  }
  if (type === 'notice') {
    return modal('Novo comunicado', 'Publique uma mensagem no mural interno.', `<div class="form-grid">${field('titulo', 'Título do aviso', '', 'text', true, true)}${field('mensagem', 'Mensagem', '', 'textarea', true, true)}</div>`, 'notice', id);
  }
}

function details(id) {
  const o = pick(state.objects, id);
  if (!o) return;
  modal(`Objeto ${code(o.id)}`, 'Informações detalhadas do item encontrado.', `
    <div class="detail-hero">${pic(o.nome)}<div><h2>${nameOf(o)}</h2>${tag(o.status)}</div></div>
    <div style="margin-top:20px">
      ${[
        ['Categoria', o.categoria],
        ['Cor', o.cor],
        ['Local encontrado', o.local_encontrado],
        ['Data encontrado', shortDate(o.data_encontrado)],
        ['Compartimento', o.compartimento_nome],
        ['Descrição', o.descricao || '—'],
        ['Data da devolução', o.devolucao_data ? shortDate(o.devolucao_data) : '—'],
        ['Última transação blockchain', o.tx_hash || 'Ainda não registrada'],
      ].map(([a, b]) => `<div class="kv-row"><span>${a}</span><strong>${esc(b)}</strong></div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn" data-act="close-modal">Fechar</button>
      <button class="btn primary" data-act="custody" data-id="${o.id}">${ic('shield')} Ver custódia</button>
    </div>`);
}

async function submitForm(form) {
  const type = form.dataset.form;
  const id = form.dataset.id;
  const data = Object.fromEntries(new FormData(form).entries());

  if (type === 'auth') {
    if (state.auth === 'register' && data.senha !== data.confirmar) {
      toast('As senhas não coincidem.', true);
      return;
    }
    data.lembrar = data.lembrar === 'on';
    delete data.confirmar;
    try {
      const res = await api('/auth/' + (state.auth === 'register' ? 'registrar' : 'entrar'), { method: 'POST', data });
      state.user = res.usuario;
      await loadData();
      state.view = 'dashboard';
      state.query = '';
      render();
      toast('Bem-vindo(a) ao Arquivo!');
    } catch (e) {
      toast(e.message, true);
    }
    return;
  }

  if (type === 'contract') {
    const addr = (data.address || '').trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) {
      toast('Informe um endereço Ethereum válido com 42 caracteres (0x...).', true);
      return;
    }
    try {
      await api('/config/blockchain', { method: 'PUT', data: { contrato_endereco: addr } });
      state.contractAddress = addr;
      state.chainStatus = null;
      storeSet('arquivoContract', addr);
      toast('Endereço do contrato salvo no servidor!');
      render();
    } catch (e) {
      toast(e.message, true);
    }
    return;
  }

  if (type === 'operator') {
    await manageOperator((data.operador || '').trim(), data.acao);
    return;
  }

  const map = {
    object: ['objetos', 'objects'],
    person: ['pessoas', 'people'],
    comp: ['compartimentos', 'compartments'],
    return: ['devolucoes', 'returns'],
    notice: ['avisos', 'notices'],
  };
  const [route, view] = map[type] || [];
  if (!route) return;
  if (type === 'object') data.compartimento_id = Number(data.compartimento_id);
  if (type === 'return') { data.pessoa_id = Number(data.pessoa_id); data.objeto_id = Number(data.objeto_id); }
  if (type === 'comp') data.capacidade_maxima = Number(data.capacidade_maxima);

  const save = () => api('/' + route + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', data });
  try {
    await save();
  } catch (e) {
    if (e.status === 409 && e.code === 'DUPLICIDADE') {
      const ok = await confirmDialog({
        title: 'Possível objeto duplicado',
        message: 'Já existe um objeto semelhante cadastrado com nome, categoria ou características próximas.',
        note: 'Confirme apenas se você tiver certeza de que se trata de um item distinto.',
        confirmLabel: 'Cadastrar mesmo assim',
        cancelLabel: 'Voltar e revisar',
        tone: 'warn',
      });
      if (!ok) return;
      data.confirmar_duplicidade = true;
      try { await save(); } catch (x) { toast(x.message, true); return; }
    } else if (e.status === 409 && e.code === 'CONFIRMACAO_15_DIAS') {
      const ok = await confirmDialog({
        title: 'Confirmação adicional (15 dias)',
        message: 'Esta pessoa já recebeu um objeto da mesma categoria nos últimos 15 dias.',
        note: 'Ao prosseguir, a devolução será registrada com selo de confirmação adicional para auditoria.',
        confirmLabel: 'Confirmar devolução',
        cancelLabel: 'Cancelar',
        tone: 'warn',
      });
      if (!ok) return;
      data.confirmacao_adicional = true;
      try { await save(); } catch (x) { toast(x.message, true); return; }
    } else {
      toast(e.message, true);
      return;
    }
  }
  closeModal();
  state.view = view;
  state.chainStatus = null;
  try {
    await loadData();
    render();
    toast(id ? 'Registro atualizado com sucesso.' : 'Registro cadastrado com sucesso.');
  } catch (e) {
    toast(e.message, true);
  }
}

async function erase(type, id) {
  const labels = {
    objetos: 'este objeto',
    pessoas: 'esta pessoa',
    compartimentos: 'este compartimento',
    devolucoes: 'esta devolução',
    avisos: 'este aviso',
  };
  const alvo = labels[type] || `este registro de ${type}`;
  const note = type === 'devolucoes'
    ? 'O objeto vinculado voltará automaticamente para o status Em custódia.'
    : 'Essa ação é permanente e não pode ser desfeita.';
  const ok = await confirmDialog({
    title: 'Excluir registro?',
    message: `Deseja realmente excluir ${alvo} do sistema?`,
    note,
    confirmLabel: 'Excluir',
    cancelLabel: 'Cancelar',
    tone: 'danger',
  });
  if (!ok) return;
  try {
    await api('/' + type + '/' + id, { method: 'DELETE' });
    await loadData();
    render();
    toast('Registro excluído.');
  } catch (e) {
    toast(e.message, true);
  }
}

// =========================================================================
// Integração Blockchain Ethereum (Sepolia) + MetaMask + Smart Contract
// =========================================================================

const ABI = [
  'function administrador() view returns (address)',
  'function totalObjetosRegistrados() view returns (uint256)',
  'function ehOperador(address conta) view returns (bool)',
  'function autorizarOperador(address operador, bool autorizado)',
  'function existeObjeto(uint256 objetoId) view returns (bool)',
  'function registrarObjeto(uint256 objetoId, bytes32 resumo, string observacao)',
  'function atualizarCustodia(uint256 objetoId, bytes32 novoResumo, uint8 novaEtapa, string observacao)',
  'function consultarObjeto(uint256 objetoId) view returns (bytes32 resumo, address responsavelInicial, address ultimoResponsavel, uint256 criadoEm, uint256 atualizadoEm, uint8 etapa, uint256 totalEventos)',
  'function obterHistorico(uint256 objetoId) view returns (tuple(bytes32 resumo, address responsavel, uint256 data, uint8 etapa, string observacao)[])',
  'function verificarIntegridade(uint256 objetoId, bytes32 resumoAtual) view returns (bool registrado, bool integro, bytes32 resumoRegistrado, uint8 etapa)',
];

function digest(obj) {
  const snapshot = {
    v: 2,
    id: Number(obj.id),
    nome: String(obj.nome || '').trim(),
    categoria: String(obj.categoria || '').trim(),
    cor: String(obj.cor || '').trim(),
    local_encontrado: String(obj.local_encontrado || '').trim(),
    data_encontrado: String(obj.data_encontrado || '').trim(),
    descricao: String(obj.descricao || '').trim(),
    status: String(obj.status || '').trim(),
    compartimento_id: Number(obj.compartimento_id),
    devolucao_data: String(obj.devolucao_data || '').trim(),
  };
  return ethers.keccak256(ethers.toUtf8Bytes(JSON.stringify(snapshot)));
}

async function ensureSepolia(provider) {
  const network = await provider.getNetwork();
  state.walletChainId = network.chainId;
  if (network.chainId === SEPOLIA_ID) return true;
  try {
    await provider.send('wallet_switchEthereumChain', [{ chainId: SEPOLIA_HEX }]);
    state.walletChainId = SEPOLIA_ID;
    return true;
  } catch {
    toast('Selecione a rede de testes Sepolia na MetaMask para continuar.', true);
    render();
    return false;
  }
}

async function connect() {
  if (!window.ethereum) {
    toast('MetaMask não detectada. Instale a extensão no navegador para conectar à Sepolia.', true);
    return false;
  }
  if (!window.ethers) {
    toast('Biblioteca ethers.js não carregou. Verifique sua conexão com a internet.', true);
    return false;
  }
  try {
    setupWalletListeners();
    const provider = new ethers.BrowserProvider(window.ethereum);
    await provider.send('eth_requestAccounts', []);
    const signer = await provider.getSigner();
    state.wallet = await signer.getAddress();
    const onSepolia = await ensureSepolia(provider);
    if (!onSepolia) return false;
    render();
    toast('Carteira conectada à rede Sepolia.');
    return true;
  } catch (e) {
    toast(e.shortMessage || e.message || 'Não foi possível conectar à MetaMask.', true);
    return false;
  }
}

function contractConfig() {
  const address = (state.contractAddress || storeGet('arquivoContract') || '').trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    toast('Configure o endereço do contrato em Configurações antes de interagir com a blockchain.', true);
    state.view = 'settings';
    render();
    return null;
  }
  if (!window.ethers || !window.ethereum) {
    toast('Esta ação exige a extensão MetaMask e acesso à biblioteca ethers.js.', true);
    return null;
  }
  return address;
}

async function readObjectChain(contract, obj) {
  const localHash = digest(obj);
  const exists = await contract.existeObjeto(obj.id);
  if (!exists) {
    state.chainStatus = {
      checked: true,
      exists: false,
      integro: false,
      resumoLocal: localHash,
      historico: [],
    };
    return state.chainStatus;
  }
  const [record, historicoRaw] = await Promise.all([
    contract.consultarObjeto(obj.id),
    contract.obterHistorico(obj.id),
  ]);
  const resumoOnChain = String(record[0]);
  const historico = Array.from(historicoRaw).map(m => ({
    resumo: String(m.resumo ?? m[0]),
    responsavel: String(m.responsavel ?? m[1]),
    data: Number(m.data ?? m[2]),
    etapa: Number(m.etapa ?? m[3]),
    observacao: String(m.observacao ?? m[4] ?? ''),
  }));
  state.chainStatus = {
    checked: true,
    exists: true,
    integro: resumoOnChain.toLowerCase() === localHash.toLowerCase(),
    resumoOnChain,
    resumoLocal: localHash,
    responsavelInicial: String(record[1]),
    ultimoResponsavel: String(record[2]),
    criadoEm: Number(record[3]),
    atualizadoEm: Number(record[4]),
    etapa: Number(record[5]),
    totalEventos: Number(record[6]),
    historico,
  };
  return state.chainStatus;
}

async function onChain(write) {
  if (state.busy) return;
  const addr = contractConfig();
  if (!addr) return;
  const obj = pick(state.objects, state.selectedId);
  if (!obj) {
    toast('Selecione um objeto.', true);
    return;
  }

  state.busy = true;
  render();
  try {
    if (write && !state.wallet) {
      const ok = await connect();
      if (!ok) return;
    }
    const provider = new ethers.BrowserProvider(window.ethereum);
    if (!await ensureSepolia(provider)) return;

    const runner = write ? await provider.getSigner() : provider;
    const contract = new ethers.Contract(addr, ABI, runner);

    if (write) {
      const walletAddr = await runner.getAddress();
      state.wallet = walletAddr;
      const autorizado = await contract.ehOperador(walletAddr);
      if (!autorizado) {
        toast('Esta carteira MetaMask não está autorizada como operadora no contrato. Peça ao administrador para autorizá-la em Configurações.', true);
        return;
      }

      const localHash = digest(obj);
      const jaExiste = await contract.existeObjeto(obj.id);
      const nota = (state.custodyNote || '').trim().slice(0, 160);
      let tx;
      let etapaNome;

      if (!jaExiste) {
        etapaNome = 'Registrado';
        tx = await contract.registrarObjeto(obj.id, localHash, nota || 'Registro inicial de custodia');
      } else {
        const novaEtapa = obj.status === 'Devolvido' ? 3 : 2;
        etapaNome = ETAPAS[novaEtapa];
        const notaPadrao = novaEtapa === 3 ? 'Devolucao confirmada em custodia' : 'Atualizacao de custodia';
        tx = await contract.atualizarCustodia(obj.id, localHash, novaEtapa, nota || notaPadrao);
      }

      toast('Transação enviada na Sepolia. Aguardando confirmação de bloco...');
      const receipt = await tx.wait();
      if (!receipt || receipt.status !== 1) throw new Error('A transação foi revertida na rede.');

      await api(`/objetos/${obj.id}/comprovante`, {
        method: 'POST',
        data: {
          tx_hash: tx.hash,
          etapa: etapaNome,
          resumo_hash: localHash,
          carteira: walletAddr,
          contrato_endereco: addr,
          bloco: Number(receipt.blockNumber),
          observacao: nota,
        },
      });
      state.custodyNote = '';
      await loadData();
      await loadCustodyHistory(obj.id);
      await readObjectChain(contract, pick(state.objects, obj.id) || obj);
      toast(`Custódia (${etapaNome}) confirmada no bloco #${receipt.blockNumber}!`);
    } else {
      await loadCustodyHistory(obj.id);
      const status = await readObjectChain(contract, obj);
      if (!status.exists) {
        toast('Objeto consultado: ainda não registrado neste contrato.');
      } else if (status.integro) {
        toast('Leitura concluída: integridade CONFIRMADA na Sepolia!');
      } else {
        toast('ATENÇÃO: os dados locais divergem do hash gravado na blockchain!', true);
      }
    }
  } catch (e) {
    const text = e.shortMessage || e.reason || e.message || 'Falha na comunicação com a blockchain.';
    toast(text.length > 240 ? text.slice(0, 240) : text, true);
  } finally {
    state.busy = false;
    render();
  }
}

async function manageOperator(operadorAddr, acao) {
  if (!/^0x[a-fA-F0-9]{40}$/.test(operadorAddr)) {
    toast('Informe um endereço de carteira Ethereum válido (0x...).', true);
    return;
  }
  const addr = contractConfig();
  if (!addr) return;
  if (state.busy) return;

  state.busy = true;
  render();
  try {
    if (acao !== 'verificar' && !state.wallet) {
      if (!await connect()) return;
    }
    const provider = new ethers.BrowserProvider(window.ethereum);
    if (!await ensureSepolia(provider)) return;
    const runner = acao === 'verificar' ? provider : await provider.getSigner();
    const contract = new ethers.Contract(addr, ABI, runner);

    if (acao === 'verificar') {
      const ok = await contract.ehOperador(operadorAddr);
      toast(ok ? `A carteira ${shortHex(operadorAddr)} ESTÁ autorizada como operadora.` : `A carteira ${shortHex(operadorAddr)} NÃO está autorizada.`);
    } else {
      const tx = await contract.autorizarOperador(operadorAddr, acao === 'autorizar');
      toast('Transação de permissão enviada. Aguardando confirmação na Sepolia...');
      await tx.wait();
      toast(acao === 'autorizar' ? 'Operador autorizado no contrato!' : 'Permissão de operador revogada no contrato!');
    }
  } catch (e) {
    const text = e.shortMessage || e.reason || e.message || 'Falha ao consultar/atualizar operador.';
    toast(text.length > 240 ? text.slice(0, 240) : text, true);
  } finally {
    state.busy = false;
    render();
  }
}

// =========================================================================
// Eventos globais
// =========================================================================

document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (f) {
    e.preventDefault();
    submitForm(f);
  }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-nav],[data-act]');
  if (!b) return;
  if (b.matches('a[data-nav]')) e.preventDefault();

  if (b.dataset.nav) {
    state.view = b.dataset.nav;
    state.query = '';
    state.page = 1;
    if (state.view === 'custody' && state.selectedId) {
      await loadCustodyHistory(state.selectedId);
    }
    render();
    window.scrollTo(0, 0);
    $('#sidebar')?.classList.remove('open');
    return;
  }

  const act = b.dataset.act;
  const id = b.dataset.id;
  switch (act) {
    case 'auth-login': state.auth = 'login'; renderAuth(); break;
    case 'auth-register': state.auth = 'register'; renderAuth(); break;
    case 'auth-wallet': toast('Entre na sua conta; a conexão MetaMask é realizada na tela de Custódia.'); break;
    case 'form-object': openForm('object', id); break;
    case 'form-person': openForm('person', id); break;
    case 'form-comp': openForm('comp', id); break;
    case 'form-return': openForm('return', id); break;
    case 'form-notice': openForm('notice', id); break;
    case 'details': details(id); break;
    case 'close-modal': closeModal(); break;
    case 'delete': erase(b.dataset.type, id); break;
    case 'custody':
      state.selectedId = Number(id);
      state.view = 'custody';
      state.chainStatus = null;
      state.custodyNote = '';
      closeModal();
      await loadCustodyHistory(state.selectedId);
      render();
      break;
    case 'page': state.page = Number(b.dataset.page); render(); break;
    case 'clear-filters': state.filter = 'Todos'; state.category = 'Todas'; state.query = ''; state.page = 1; render(); break;
    case 'logout':
      try {
        await api('/auth/sair', { method: 'POST' });
        state.user = null;
        state.wallet = '';
        state.query = '';
        state.chainStatus = null;
        state.auth = 'login';
        renderAuth();
      } catch (x) {
        toast(x.message, true);
      }
      break;
    case 'connect': await connect(); break;
    case 'chain-read': await onChain(false); break;
    case 'chain-write': await onChain(true); break;
    case 'toggle-theme':
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      render();
      break;
    case 'admin-seed-batch':
      if (state.busy || state.user?.perfil !== 'Administrador') break;
      state.busy = true;
      render();
      try {
        const res = await api('/admin/banco/popular-lote', { method: 'POST', data: { quantidade: 20 } });
        state.chainStatus = null;
        state.page = 1;
        await loadData();
        toast(`+${res.adicionados ?? 20} registros adicionados! Total atual: ${res.total_objetos ?? state.objects.length} objetos.`);
      } catch (err) {
        toast(err.message, true);
      } finally {
        state.busy = false;
        render();
      }
      break;
    case 'admin-seed-rules': {
      if (state.busy || state.user?.perfil !== 'Administrador') break;
      const ok = await confirmDialog({
        title: 'Carregar cenário de regras?',
        message: 'Os dados atuais (objetos, devoluções, pessoas, compartimentos, avisos e auditoria) serão substituídos pelo conjunto de demonstração das regras de negócio.',
        note: 'Sua conta de login e o endereço do contrato Sepolia serão mantidos.',
        confirmLabel: 'Carregar cenário',
        cancelLabel: 'Cancelar',
        tone: 'warn',
      });
      if (!ok) break;
      state.busy = true;
      render();
      try {
        const res = await api('/admin/banco/popular-regras', { method: 'POST' });
        state.chainStatus = null;
        state.custodyTxs = [];
        state.selectedId = null;
        state.page = 1;
        await loadData();
        toast(`Cenário de regras carregado! Total atual: ${res.total_objetos ?? state.objects.length} objetos.`);
      } catch (err) {
        toast(err.message, true);
      } finally {
        state.busy = false;
        render();
      }
      break;
    }
    case 'admin-reset-db': {
      if (state.busy || state.user?.perfil !== 'Administrador') break;
      const ancorados = state.objects.filter(x => x.tx_hash).length;
      const warning = ancorados > 0
        ? `Existem ${ancorados} objeto(s) com comprovante (tx_hash) ancorado na Sepolia. As transações seguem na blockchain, mas o vínculo local será removido.`
        : '';
      const ok = await confirmDialog({
        title: 'Zerar banco de dados?',
        message: 'Todos os objetos, devoluções, pessoas, compartimentos, avisos, auditoria e histórico local serão apagados permanentemente.',
        warning,
        note: 'Sua conta de login e o endereço do contrato Sepolia permanecem preservados.',
        confirmLabel: 'Zerar banco',
        cancelLabel: 'Cancelar',
        tone: 'danger',
      });
      if (!ok) break;
      state.busy = true;
      render();
      try {
        await api('/admin/banco/zerar', { method: 'POST' });
        state.chainStatus = null;
        state.custodyTxs = [];
        state.selectedId = null;
        state.page = 1;
        await loadData();
        toast('Banco de dados zerado com sucesso! Conta de login e endereço do contrato mantidos.');
      } catch (err) {
        toast(err.message, true);
      } finally {
        state.busy = false;
        render();
      }
      break;
    }
  }
});

document.addEventListener('change', async e => {
  if (e.target.id === 'filterStatus') { state.filter = e.target.value; state.page = 1; render(); }
  if (e.target.id === 'filterCategory') { state.category = e.target.value; state.page = 1; render(); }
  if (e.target.id === 'custodyObject') {
    state.selectedId = Number(e.target.value);
    state.chainStatus = null;
    state.custodyNote = '';
    await loadCustodyHistory(state.selectedId);
    render();
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'objectSearch') {
    const start = e.target.selectionStart ?? e.target.value.length;
    state.query = e.target.value;
    state.page = 1;
    render();
    const el = $('#objectSearch');
    if (el) { el.focus(); el.setSelectionRange(start, start); }
  }
  if (e.target.id === 'custodyNote') {
    state.custodyNote = e.target.value;
  }
});

// =========================================================================
// Custom Select (substitui o dropdown nativo do navegador com portal flutuante)
// =========================================================================

let activeSelect = null;
let activeDatePicker = null;

function closeCustomPopovers(restoreFocus = false) {
  closeCustomSelect(restoreFocus);
  closeCustomDate(restoreFocus);
}

function closeCustomSelect(restoreFocus = false) {
  if (!activeSelect) return;
  const { menu, trigger } = activeSelect;
  activeSelect = null;
  trigger?.setAttribute('aria-expanded', 'false');
  trigger?.closest('.cselect')?.classList.remove('open');
  if (menu) menu.remove();
  if (restoreFocus && trigger?.isConnected) trigger.focus();
}

function openCustomSelect(select, trigger) {
  if (activeSelect?.select === select) {
    closeCustomSelect();
    return;
  }
  closeCustomPopovers();

  const options = Array.from(select.options);
  if (!options.length) return;

  const menu = document.createElement('div');
  menu.className = 'cselect-menu';
  menu.setAttribute('role', 'listbox');

  let activeIdx = Math.max(0, options.findIndex(o => o.value === select.value));

  const renderOptions = () => {
    menu.innerHTML = options.map((o, idx) => {
      const selected = o.value === select.value;
      return `<button type="button" class="cselect-option${selected ? ' selected' : ''}${idx === activeIdx ? ' active' : ''}" role="option" aria-selected="${selected}" data-idx="${idx}" data-val="${esc(o.value)}">
        <span class="cselect-option-label">${esc(o.textContent)}</span>
        <span class="cselect-check">${selected ? ic('check') : ''}</span>
      </button>`;
    }).join('');
  };
  renderOptions();
  document.body.appendChild(menu);

  // Posicionamento inteligente (abre para baixo ou para cima sem cortar dentro de modais)
  const rect = trigger.getBoundingClientRect();
  const margin = 10;
  const gap = 6;
  const maxMenuH = Math.min(340, Math.max(240, Math.round(window.innerHeight * 0.34)));
  const desiredWidth = Math.max(rect.width, 160);
  const clampedLeft = Math.min(Math.max(margin, rect.left), window.innerWidth - desiredWidth - margin);

  menu.style.minWidth = `${rect.width}px`;
  menu.style.maxWidth = `${Math.min(Math.max(rect.width, 460), window.innerWidth - margin * 2)}px`;
  menu.style.left = `${clampedLeft}px`;

  const naturalH = Math.min(menu.scrollHeight || 180, maxMenuH);
  const spaceBelow = window.innerHeight - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const openUp = spaceBelow < naturalH && spaceAbove > spaceBelow;

  if (openUp) {
    menu.classList.add('up');
    menu.style.maxHeight = `${Math.min(maxMenuH, Math.max(120, spaceAbove - gap))}px`;
    menu.style.bottom = `${window.innerHeight - rect.top + gap}px`;
    menu.style.top = 'auto';
  } else {
    menu.style.maxHeight = `${Math.min(maxMenuH, Math.max(120, spaceBelow - gap))}px`;
    menu.style.top = `${rect.bottom + gap}px`;
    menu.style.bottom = 'auto';
  }

  trigger.setAttribute('aria-expanded', 'true');
  trigger.closest('.cselect')?.classList.add('open');

  const commit = idx => {
    const chosen = options[idx];
    if (!chosen) return;
    const changed = select.value !== chosen.value;
    select.value = chosen.value;
    const labelEl = trigger.querySelector('.cselect-label');
    if (labelEl) labelEl.textContent = chosen.textContent;
    closeCustomSelect(true);
    if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  menu.addEventListener('click', ev => {
    const item = ev.target.closest('.cselect-option');
    if (!item) return;
    ev.stopPropagation();
    commit(Number(item.dataset.idx));
  });

  menu.addEventListener('mousemove', ev => {
    const item = ev.target.closest('.cselect-option');
    if (!item) return;
    const idx = Number(item.dataset.idx);
    if (idx !== activeIdx) {
      activeIdx = idx;
      menu.querySelectorAll('.cselect-option').forEach((el, i) => el.classList.toggle('active', i === activeIdx));
    }
  });

  const move = delta => {
    activeIdx = (activeIdx + delta + options.length) % options.length;
    const items = menu.querySelectorAll('.cselect-option');
    items.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
    items[activeIdx]?.scrollIntoView({ block: 'nearest' });
  };

  activeSelect = { select, trigger, menu, move, commit: () => commit(activeIdx) };
  requestAnimationFrame(() => {
    if (activeSelect?.menu === menu) {
      menu.classList.add('open');
      menu.querySelector('.cselect-option.selected')?.scrollIntoView({ block: 'nearest' });
    }
  });
}

function enhanceSelects(root = document) {
  root.querySelectorAll('select:not([data-enhanced])').forEach(select => {
    select.dataset.enhanced = '1';
    const wrap = document.createElement('div');
    wrap.className = 'cselect';
    if (select.classList.contains('custody-select')) wrap.classList.add('cselect-custody');
    if (select.classList.contains('operator-select')) wrap.classList.add('cselect-operator');
    if (select.closest('.toolbar')) wrap.classList.add('cselect-toolbar');
    if (select.style.maxWidth) {
      wrap.style.maxWidth = select.style.maxWidth;
      select.style.maxWidth = '';
    }

    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add('native-select-hidden');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const selectedText = select.options[select.selectedIndex]?.textContent || 'Selecionar...';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cselect-trigger';
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (select.getAttribute('aria-label')) trigger.setAttribute('aria-label', select.getAttribute('aria-label'));
    trigger.innerHTML = `<span class="cselect-label">${esc(selectedText)}</span><span class="cselect-caret">${ic('chevron')}</span>`;
    wrap.appendChild(trigger);

    trigger.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      openCustomSelect(select, trigger);
    });

    trigger.addEventListener('keydown', ev => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(ev.key)) {
        ev.preventDefault();
        if (activeSelect?.select !== select) {
          openCustomSelect(select, trigger);
        } else if (ev.key === 'ArrowDown') {
          activeSelect.move(1);
        } else if (ev.key === 'ArrowUp') {
          activeSelect.move(-1);
        } else if (ev.key === 'Enter' || ev.key === ' ') {
          activeSelect.commit();
        }
      }
    });

    // Clicar na <label for="id"> redireciona foco para o botão estilizado
    select.addEventListener('focus', () => trigger.focus());
  });
}

// =========================================================================
// Custom Date Picker (substitui o calendário nativo do navegador)
// =========================================================================

const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const WEEKDAYS_PT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

const pad2 = n => String(n).padStart(2, '0');
const toIsoDate = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;

function parseIsoDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
  const dt = new Date(y, mo, d);
  return (dt.getFullYear() === y && dt.getMonth() === mo && dt.getDate() === d) ? dt : null;
}

function formatBrDate(iso) {
  const dt = parseIsoDate(iso);
  if (!dt) return 'Selecionar data';
  return `${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}/${dt.getFullYear()}`;
}

function closeCustomDate(restoreFocus = false) {
  if (!activeDatePicker) return;
  const { pop, trigger } = activeDatePicker;
  activeDatePicker = null;
  trigger?.setAttribute('aria-expanded', 'false');
  trigger?.closest('.cdate')?.classList.remove('open');
  if (pop) pop.remove();
  if (restoreFocus && trigger?.isConnected) trigger.focus();
}

function openCustomDate(input, trigger) {
  if (activeDatePicker?.input === input) {
    closeCustomDate();
    return;
  }
  closeCustomPopovers();

  const today = new Date();
  const todayIso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());
  const current = parseIsoDate(input.value) || today;
  let viewYear = current.getFullYear();
  let viewMonth = current.getMonth();

  const pop = document.createElement('div');
  pop.className = 'cdate-popover';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Selecionar data');

  const selectIso = iso => {
    const changed = input.value !== iso;
    input.value = iso;
    const labelEl = trigger.querySelector('.cselect-label');
    if (labelEl) labelEl.textContent = formatBrDate(iso);
    closeCustomDate(true);
    if (changed) input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const renderCalendar = () => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const selectedIso = input.value;

    const cells = [];
    for (let i = firstWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dt = new Date(viewYear, viewMonth - 1, d);
      cells.push({ day: d, iso: toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate()), outside: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toIsoDate(viewYear, viewMonth, d), outside: false });
    }
    const rem = 42 - cells.length;
    for (let d = 1; d <= rem; d++) {
      const dt = new Date(viewYear, viewMonth + 1, d);
      cells.push({ day: d, iso: toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate()), outside: true });
    }

    pop.innerHTML = `
      <div class="cdate-head">
        <button type="button" class="cdate-nav" data-dir="-1" aria-label="Mês anterior">${ic('chevron', 'style="transform:rotate(90deg)"')}</button>
        <strong class="cdate-title">${MONTHS_PT[viewMonth]} ${viewYear}</strong>
        <button type="button" class="cdate-nav" data-dir="1" aria-label="Próximo mês">${ic('chevron', 'style="transform:rotate(-90deg)"')}</button>
      </div>
      <div class="cdate-weekdays">${WEEKDAYS_PT.map(w => `<span>${w}</span>`).join('')}</div>
      <div class="cdate-grid">
        ${cells.map(c => `<button type="button" class="cdate-day${c.outside ? ' outside' : ''}${c.iso === todayIso ? ' today' : ''}${c.iso === selectedIso ? ' selected' : ''}" data-iso="${c.iso}">${c.day}</button>`).join('')}
      </div>
      <div class="cdate-foot">
        <button type="button" class="cdate-foot-btn" data-today="1">Hoje</button>
        <button type="button" class="cdate-foot-btn subtle-btn" data-close="1">Fechar</button>
      </div>
    `;
  };

  renderCalendar();
  document.body.appendChild(pop);

  const rect = trigger.getBoundingClientRect();
  const margin = 10;
  const gap = 6;
  const popW = pop.offsetWidth || 286;
  const popH = pop.offsetHeight || 320;
  const clampedLeft = Math.min(Math.max(margin, rect.left), window.innerWidth - popW - margin);
  pop.style.left = `${clampedLeft}px`;

  const spaceBelow = window.innerHeight - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  if (spaceBelow < popH && spaceAbove > spaceBelow) {
    pop.classList.add('up');
    pop.style.bottom = `${window.innerHeight - rect.top + gap}px`;
    pop.style.top = 'auto';
  } else {
    pop.style.top = `${rect.bottom + gap}px`;
    pop.style.bottom = 'auto';
  }

  pop.addEventListener('click', ev => {
    ev.stopPropagation();
    const navBtn = ev.target.closest('.cdate-nav');
    if (navBtn) {
      viewMonth += Number(navBtn.dataset.dir);
      if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
      if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
      renderCalendar();
      return;
    }
    const dayBtn = ev.target.closest('.cdate-day');
    if (dayBtn) {
      selectIso(dayBtn.dataset.iso);
      return;
    }
    if (ev.target.closest('[data-today]')) {
      selectIso(todayIso);
      return;
    }
    if (ev.target.closest('[data-close]')) {
      closeCustomDate(true);
    }
  });

  trigger.setAttribute('aria-expanded', 'true');
  trigger.closest('.cdate')?.classList.add('open');
  activeDatePicker = { input, trigger, pop };
  requestAnimationFrame(() => {
    if (activeDatePicker?.pop === pop) pop.classList.add('open');
  });
}

function enhanceDates(root = document) {
  root.querySelectorAll('input[type="date"]:not([data-enhanced])').forEach(input => {
    input.dataset.enhanced = '1';
    const wrap = document.createElement('div');
    wrap.className = 'cselect cdate';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    input.classList.add('native-select-hidden');
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cselect-trigger cdate-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = `<span class="cselect-label">${esc(formatBrDate(input.value))}</span><span class="cselect-caret cdate-icon">${ic('calendar')}</span>`;
    wrap.appendChild(trigger);

    trigger.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      openCustomDate(input, trigger);
    });

    trigger.addEventListener('keydown', ev => {
      if (['ArrowDown', 'Enter', ' '].includes(ev.key)) {
        ev.preventDefault();
        openCustomDate(input, trigger);
      }
    });

    input.addEventListener('focus', () => trigger.focus());
  });
}

document.addEventListener('pointerdown', e => {
  if (activeSelect && !activeSelect.menu.contains(e.target) && !activeSelect.trigger.contains(e.target)) {
    closeCustomSelect();
  }
  if (activeDatePicker && !activeDatePicker.pop.contains(e.target) && !activeDatePicker.trigger.contains(e.target)) {
    closeCustomDate();
  }
});

window.addEventListener('resize', () => closeCustomPopovers());
window.addEventListener('scroll', e => {
  if (activeSelect && !activeSelect.menu.contains(e.target)) closeCustomSelect();
  if (activeDatePicker && !activeDatePicker.pop.contains(e.target)) closeCustomDate();
}, true);

document.addEventListener('keydown', e => {
  if (activeConfirm) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      activeConfirm.close(false);
      return;
    }
    if (e.key === 'Tab' && activeConfirm.focusables.length) {
      const list = activeConfirm.focusables;
      const idx = list.indexOf(document.activeElement);
      e.preventDefault();
      const next = e.shiftKey
        ? list[(idx <= 0 ? list.length : idx) - 1]
        : list[(idx + 1) % list.length];
      next?.focus();
    }
    return;
  }
  if (activeDatePicker) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeCustomDate(true);
    }
    return;
  }
  if (activeSelect) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeCustomSelect(true);
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); activeSelect.move(1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); activeSelect.move(-1); return; }
    if (e.key === 'Enter') { e.preventDefault(); activeSelect.commit(); return; }
    if (e.key === 'Tab') { closeCustomSelect(); }
    return;
  }
  if (e.key === 'Escape') closeModal();
});

init();
