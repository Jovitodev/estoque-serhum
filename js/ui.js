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
  d.className = cls; d.innerHTML = html;
  if (!d.open) d.showModal();
  icones();
  return d;
}
export const fechar = () => { if (dlg().open) dlg().close(); };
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
export const tela = { desenhar() {}, async atualizar() {} };
