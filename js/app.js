import { S, sb, DEMO, carregar } from './dados.js';
import { CENTRAL_URL } from './config.js';
import { $, $$, esc, num, ic, icones, aoEnviar, aviso, msgErro, autor, fechar, acoes, tela } from './ui.js';
import { CATS, aComprar, telaEstoque, telaCompras, telaMovimentos } from './estoque.js';
import { TIPOS, pendentes, telaManutencao } from './manutencao.js';
import { telaInicio } from './inicio.js';
import { telaFornecedores } from './fornecedores.js';

/* ---------- Tema ---------- */
const tema = t => { document.documentElement.dataset.tema = t; $('meta[name=theme-color]').content = t === 'escuro' ? '#10211f' : '#0b2b29'; };
let salvo; try { salvo = localStorage.getItem('estoque-tema'); } catch { /* sem armazenamento */ }
tema(salvo || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'));
acoes.tema = () => { const t = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'; tema(t); try { localStorage.setItem('estoque-tema', t); } catch { /* idem */ } };

/* ---------- Navegação ---------- */
const ROTAS = { inicio: telaInicio, estoque: telaEstoque, compras: telaCompras, movimentos: telaMovimentos, manutencao: telaManutencao, fornecedores: telaFornecedores };
const link = (href, icone, nome, id = '') => `<a href="#/${href}">${ic(icone)}<span>${nome}</span>${id ? `<em id="${id}"></em>` : ''}</a>`;
$('#menu nav').innerHTML = `${link('inicio', 'layout-dashboard', 'Início')}
  <small>Estoque</small>${link('estoque', 'boxes', 'Todos os itens')}${['limpeza', 'expediente', 'cozinha'].map(k => link(`estoque/${k}`, CATS[k].icone, CATS[k].nome)).join('')}${link('compras', 'shopping-cart', 'Lista de compras', 'nCompras')}${link('movimentos', 'arrow-left-right', 'Movimentações')}
  <small>Manutenção</small>${link('manutencao', 'calendar-days', 'Agenda')}${Object.entries(TIPOS).map(([k, T]) => link(`manutencao/${k}`, T.icone, T.varios, 'n-' + k)).join('')}${link('fornecedores', 'handshake', 'Fornecedores')}
  <small>Serhum</small><a href="${CENTRAL_URL}">${ic('layout-grid')}<span>Todos os aplicativos</span></a>`;

let pronto = false;
const rota = () => { const [r, sub] = location.hash.replace(/^#\//, '').split('/'); return ROTAS[r] ? [r, sub] : ['inicio']; };
tela.desenhar = () => {
  if (!pronto) return;
  const [r, sub] = rota(), aqui = `#/${r}${sub ? '/' + sub : ''}`;
  $$('#menu nav a').forEach(a => a.classList.toggle('on', a.hash === aqui));
  const naBarra = { compras: 'estoque', movimentos: 'estoque', fornecedores: 'manutencao' }[r] || r;
  $$('#barra a').forEach(a => a.classList.toggle('on', a.hash === '#/' + naBarra));
  $('#barra').style.setProperty('--pos', { inicio: 0, estoque: 1, manutencao: 3 }[naBarra]);
  const n = (id, q) => { $('#' + id).textContent = q || ''; };
  n('nCompras', aComprar().length); n('topoCompras', aComprar().length); Object.keys(TIPOS).forEach(k => n('n-' + k, pendentes(k).length));
  ROTAS[r]($('#tela'), sub); icones();
  $('#topoTitulo').textContent = r === 'inicio' ? 'Início' : $('#tela h1')?.textContent || '';
  const aba = $('#tela .abas .on'); if (aba) aba.parentElement.scrollLeft = aba.offsetLeft - (aba.parentElement.clientWidth - aba.offsetWidth) / 2;
  if (tela.destaque) { $(`[data-card="${tela.destaque}"]`)?.classList.add('mudou'); tela.destaque = null; }
};

/* ---------- Animação de entrada ---------- */
const ORDEM = ['inicio', 'estoque', 'compras', 'movimentos', 'manutencao', 'fornecedores'];
let anterior = 0, fimEntrada;
// Só ao trocar de tela: atualizar dados ou filtrar não repete a animação
function animarEntrada() {
  const t = $('#tela'), [r, sub] = rota(), pos = ORDEM.indexOf(r) * 10 + (sub ? 1 + Math.max(Object.keys(CATS).indexOf(sub), Object.keys(TIPOS).indexOf(sub)) : 0);
  t.classList.remove('entra'); void t.offsetWidth;
  t.style.setProperty('--de', pos === anterior ? '0px' : pos > anterior ? '28px' : '-28px'); anterior = pos;
  t.classList.add('entra'); clearTimeout(fimEntrada); fimEntrada = setTimeout(() => t.classList.remove('entra'), 1100);
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $$('[data-conta]', t).forEach(b => {
    const n = +b.dataset.conta, t0 = performance.now(); if (!n) return;
    const passo = agora => { const p = Math.min(1, (agora - t0) / 700); b.textContent = num(Math.round(n * (1 - (1 - p) ** 3))); if (p < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo); setTimeout(() => { b.textContent = num(n); }, 900);
  });
}
addEventListener('scroll', () => $('#app').classList.toggle('rolou', scrollY > 48), { passive: true });
tela.atualizar = async () => {
  try { await carregar(); $('#semrede').hidden = true; }
  catch (e) { if (!S.carregadoEm) throw e; $('#semrede').hidden = false; }
  tela.desenhar();
};
addEventListener('hashchange', () => {
  acoes.fecharMenu(); fechar(); tela.desenhar(); scrollTo(0, 0); animarEntrada();
});
acoes.menu = () => $('#app').classList.add('menu-aberto');
acoes.fecharMenu = () => $('#app').classList.remove('menu-aberto');
let menuX = 0; // deslizar o menu para a esquerda fecha
$('#menu').addEventListener('touchstart', e => { menuX = e.touches[0].clientX; }, { passive: true });
$('#menu').addEventListener('touchend', e => { if (menuX - e.changedTouches[0].clientX > 60) acoes.fecharMenu(); });
document.addEventListener('click', e => {
  if (e.target === $('#janela')) return fechar(); // clique fora
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) acoes[b.dataset.a]?.(b.dataset);
});
// Voltou para o aplicativo: busca o que outras pessoas mudaram (sem atrapalhar quem está digitando)
const revisitar = () => { if (pronto && !document.hidden && !$('#janela').open && document.activeElement?.tagName !== 'INPUT' && Date.now() - S.carregadoEm > 30000) tela.atualizar(); };
document.addEventListener('visibilitychange', revisitar);
addEventListener('online', () => pronto && tela.atualizar());
addEventListener('offline', () => { $('#semrede').hidden = false; });
setInterval(revisitar, 60000);

/* ---------- Entrada ---------- */
const mostrar = id => ['carregando', 'login', 'bloqueio', 'app'].forEach(x => { $('#' + x).hidden = x !== id; });
function bloquear(icone, titulo, texto, botoes = '') {
  $('#bloqueio').innerHTML = `<div class="caixa"><span class="ico ambar">${ic(icone)}</span><h1>${esc(titulo)}</h1><p>${esc(texto)}</p><div class="acoes cheias">${botoes}<button class="btn" data-a="sair">Sair</button></div></div>`;
  mostrar('bloqueio'); icones();
}
const tentar = `<button class="btn forte" data-a="entrar">Tentar de novo</button>`;
acoes.entrar = async () => {
  mostrar('carregando');
  try {
    if (!DEMO) {
      let r = await sb.rpc('inv_meu_acesso');
      if (['PGRST202', '42883'].includes(r.error?.code)) { // banco ainda sem os acessos por aplicativo: vale a regra antiga
        r = await sb.rpc('inv_is_admin'); r = { error: r.error, data: r.data ? { sistemas: ['estoque'] } : null };
      }
      if (r.error) throw r.error;
      if (!r.data?.sistemas?.includes('estoque')) return bloquear('shield-x', 'Estoque não liberado', `A conta ${S.usuario} não tem o Estoque liberado. Peça ao administrador.`, `<a class="btn forte" href="${CENTRAL_URL}">Ver meus aplicativos</a>`);
    }
    await carregar();
  } catch (e) {
    if (['PGRST205', 'PGRST202', '42P01'].includes(e?.code)) return bloquear('database', 'Falta instalar o banco', 'As tabelas do estoque ainda não existem. Rode o arquivo banco/instalar-estoque.sql no SQL Editor do projeto inventario-serhum e tente de novo.', tentar);
    return bloquear('wifi-off', 'Não foi possível carregar', msgErro(e).replace(' Nada foi salvo.', ''), tentar);
  }
  $('#eu').textContent = autor(S.usuario); pronto = true;
  mostrar('app'); tela.desenhar(); animarEntrada();
};
acoes.sair = async () => { if (DEMO) return location.assign('./'); await sb.auth.signOut({ scope: 'local' }); };
acoes.verSenha = () => { const i = $('#login [name=senha]'); i.type = i.type === 'password' ? 'text' : 'password'; };
$('#esqueci').href = CENTRAL_URL;
aoEnviar($('#login form'), async ({ email, senha }) => {
  const { error } = await sb.auth.signInWithPassword({ email: email.toLowerCase(), password: $('#login [name=senha]').value });
  if (error) aviso('erro', 'Não foi possível entrar', /Invalid login/i.test(error.message) ? 'E-mail ou senha incorretos.' : msgErro(error).replace(' Nada foi salvo.', ''));
});
icones();
if (DEMO) { $('#demo').hidden = false; S.usuario = 'demo@localhost'; acoes.entrar(); }
else sb.auth.onAuthStateChange((ev, sessao) => {
  const email = sessao?.user?.email;
  if (!email) { S.usuario = null; pronto = false; S.carregadoEm = 0; fechar(); return mostrar('login'); }
  if (email === S.usuario) return;
  S.usuario = email; setTimeout(acoes.entrar, 0); // fora do callback, senão o supabase-js trava
});

/* ---------- Instalar ---------- */
let convite;
const btnInst = $('#instalar'), iphone = /iphone|ipad|ipod/i.test(navigator.userAgent), instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; btnInst.hidden = false; });
addEventListener('appinstalled', () => { btnInst.hidden = true; });
if (iphone && !instalado) btnInst.hidden = false;
acoes.instalar = async () => {
  if (!convite) return aviso('info', 'Para instalar no iPhone', 'No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".');
  convite.prompt(); await convite.userChoice; convite = null; btnInst.hidden = true;
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service worker:', e.message));
