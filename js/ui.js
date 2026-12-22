import { dataLocal } from './prazos.js';
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const num = v => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
export const dinheiro = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const fmtData = s => s ? (s instanceof Date ? s : dataLocal(s)).toLocaleDateString('pt-BR') : '—';
export const fmtHora = s => new Date(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
export const ic = n => `<i data-lucide="${n}"></i>`;
export const icones = () => window.lucide.createIcons();
export const autor = e => String(e || '').split('@')[0] || '—';
export const opcoes = (pares, sel) => pares.map(([v, l]) => `<option value="${esc(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('');

export function aviso(tipo, titulo, msg = '') {
  const el = document.createElement('div');
  el.className = `aviso ${tipo}`;
  el.innerHTML = `${ic({ ok: 'circle-check', erro: 'circle-x', info: 'info' }[tipo])}<div><b>${esc(titulo)}</b>${msg ? `<small>${esc(msg)}</small>` : ''}</div>`;
  const p = $('#avisos'); p.append(el); icones();
  if (p.showPopover) { if (p.matches(':popover-open')) p.hidePopover(); p.showPopover(); } // reabre para ficar acima da janela
  setTimeout(() => { el.classList.add('sai'); setTimeout(() => el.remove(), 300); }, tipo === 'erro' ? 6500 : 3500);
}
export function msgErro(e) {
  const m = e?.message || String(e);
  if (e?.code === '23505') return 'Já existe um cadastro com esse nome ou código.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem conexão com a internet. Nada foi salvo.';
  if (e?.code === '42501') return 'Sua conta não tem permissão para isso.';
  return m;
}

/* ---------- Janela (modal no computador, painel de baixo no celular) ---------- */
const dlg = () => $('#janela');
export function abrir(html, cls = '') {
  const d = dlg();
  clearTimeout(saindo); d.style.removeProperty('--dy');
  d.className = cls; d.innerHTML = html;
  if (!d.open) d.showModal();
  icones();
  return d;
}
const semAnimacao = matchMedia('(prefers-reduced-motion: reduce)');
let saindo;
export function fechar() {
  const d = dlg();
  if (!d.open || d.classList.contains('sai')) return;
  if (semAnimacao.matches) return d.close();
  d.classList.add('sai');
  saindo = setTimeout(() => { d.classList.remove('sai'); d.close(); }, 200);
}
dlg().addEventListener('cancel', e => { e.preventDefault(); fechar(); });

// No celular, puxar o painel para baixo pelo topo fecha
{
  let y0 = null, dy = 0, t0 = 0;
  const d = dlg(), fim = () => {
    if (y0 === null) return;
    y0 = null; d.classList.remove('puxando');
    if (dy > 110 || (dy > 30 && dy / (Date.now() - t0) > 0.5)) return fechar();
    d.style.removeProperty('--dy');
  };
  d.addEventListener('touchstart', e => {
    if (e.touches.length > 1 || !e.target.closest('.j-topo') || e.target.closest('button') || !matchMedia('(max-width: 900px), (max-height: 500px)').matches) return;
    y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); d.classList.add('puxando');
  }, { passive: true });
  d.addEventListener('touchmove', e => { if (y0 !== null) { dy = Math.max(0, e.touches[0].clientY - y0); d.style.setProperty('--dy', dy + 'px'); } }, { passive: true });
  d.addEventListener('touchend', fim); d.addEventListener('touchcancel', fim);
}
// Teclado do iPhone: ele cobre a página sem avisar o CSS, então o painel sobe por aqui
if (window.visualViewport) {
  const vv = window.visualViewport, ajustar = () => {
    const coberto = vv.scale > 1.01 ? 0 : Math.max(0, innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--teclado', (coberto > 80 ? coberto : 0) + 'px');
  };
  vv.addEventListener('resize', ajustar); vv.addEventListener('scroll', ajustar);
}
export function cabeca(icone, titulo, sub = '', cor = 'verde') {
  return `<header class="j-topo"><span class="ico ${cor}">${ic(icone)}</span><div><h2>${esc(titulo)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button type="button" class="so-ico" data-a="fechar" aria-label="Fechar">${ic('x')}</button></header>`;
}
export function confirmar({ titulo, texto, ok = 'Excluir', icone = 'trash-2' }) {
  return new Promise(res => {
    const d = abrir(`${cabeca(icone, titulo, '', 'vermelho')}<div class="j-corpo"><p>${esc(texto)}</p></div><footer class="j-pe"><button class="btn" data-a="fechar">Cancelar</button><button class="btn perigo" id="sim">${esc(ok)}</button></footer>`, 'pequena');
    let sim = false;
    $('#sim', d).onclick = () => { sim = true; fechar(); };
    d.addEventListener('close', () => res(sim), { once: true });
  });
}
// Lê o formulário, trava o botão enquanto salva e mostra o erro se houver
export function aoEnviar(form, fn) {
  form.onsubmit = async e => {
    e.preventDefault();
    const btn = $('[type=submit]', form); if (btn.disabled) return;
    btn.disabled = true;
    try { await fn(Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim() || null]))); }
    catch (err) { aviso('erro', 'Não foi possível salvar', msgErro(err)); }
    finally { btn.disabled = false; }
  };
}
export const vazio = (icone, titulo, texto = '', acoes = '') => `<div class="vazio"><span class="ico">${ic(icone)}</span><b>${esc(titulo)}</b>${texto ? `<p>${esc(texto)}</p>` : ''}${acoes ? `<div class="acoes">${acoes}</div>` : ''}</div>`;

// Cada botão tem data-a="nome"; as telas registram aqui o que cada um faz. app.js preenche "tela".
export const acoes = { fechar };
// "destaque" é o id do cartão que acabou de mudar: ele pisca na próxima vez que a tela for desenhada.
export const tela = { desenhar() {}, async atualizar() {}, destaque: null };
