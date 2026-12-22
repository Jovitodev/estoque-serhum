import { S, sb, DEMO, carregar } from './dados.js';
import { INVENTARIO_URL } from './config.js';
import { $, $$, esc, ic, icones, aoEnviar, aviso, msgErro, autor, fechar, acoes, tela } from './ui.js';
import { CATS, aComprar, telaEstoque, telaCompras, telaMovimentos } from './estoque.js';
import { TIPOS, pendentes, telaManutencao } from './manutencao.js';
import { telaInicio } from './inicio.js';

/* ---------- Tema ---------- */
const tema = t => { document.documentElement.dataset.tema = t; $('meta[name=theme-color]').content = t === 'escuro' ? '#0a1716' : '#0b2b29'; };
let salvo; try { salvo = localStorage.getItem('estoque-tema'); } catch { /* sem armazenamento */ }
tema(salvo || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'));
acoes.tema = () => { const t = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'; tema(t); try { localStorage.setItem('estoque-tema', t); } catch { /* idem */ } };

/* ---------- Navegação ---------- */
const ROTAS = { inicio: telaInicio, estoque: telaEstoque, compras: telaCompras, movimentos: telaMovimentos, manutencao: telaManutencao };
const link = (href, icone, nome, id = '') => `<a href="#/${href}">${ic(icone)}<span>${nome}</span>${id ? `<em id="${id}"></em>` : ''}</a>`;
$('#menu nav').innerHTML = `${link('inicio', 'layout-dashboard', 'Início')}
  <small>Estoque</small>${link('estoque', 'boxes', 'Todos os itens')}${['limpeza', 'expediente', 'cozinha'].map(k => link(`estoque/${k}`, CATS[k].icone, CATS[k].nome)).join('')}${link('compras', 'shopping-cart', 'Lista de compras', 'nCompras')}${link('movimentos', 'arrow-left-right', 'Movimentações')}
  <small>Manutenção</small>${link('manutencao', 'calendar-days', 'Agenda')}${Object.entries(TIPOS).map(([k, T]) => link(`manutencao/${k}`, T.icone, T.varios, 'n-' + k)).join('')}`;

let pronto = false;
const rota = () => { const [r, sub] = location.hash.replace(/^#\//, '').split('/'); return ROTAS[r] ? [r, sub] : ['inicio']; };
tela.desenhar = () => {
  if (!pronto) return;
  const [r, sub] = rota(), aqui = `#/${r}${sub ? '/' + sub : ''}`;
  $$('#menu nav a').forEach(a => a.classList.toggle('on', a.hash === aqui));
  $$('#barra a').forEach(a => a.classList.toggle('on', a.hash === '#/' + r));
  const n = (id, q) => { $('#' + id).textContent = q || ''; };
  n('nCompras', aComprar().length); Object.keys(TIPOS).forEach(k => n('n-' + k, pendentes(k).length));
  ROTAS[r]($('#tela'), sub); icones();
};
tela.atualizar = async () => {
  try { await carregar(); $('#semrede').hidden = true; }
  catch (e) { if (!S.carregadoEm) throw e; $('#semrede').hidden = false; }
  tela.desenhar();
};
addEventListener('hashchange', () => {
  acoes.fecharMenu(); fechar(); tela.desenhar(); scrollTo(0, 0);
  const t = $('#tela'); t.classList.remove('entra'); void t.offsetWidth; t.classList.add('entra');
});
acoes.menu = () => $('#app').classList.add('menu-aberto');
acoes.fecharMenu = () => $('#app').classList.remove('menu-aberto');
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
      const { data, error } = await sb.rpc('inv_is_admin');
      if (error) throw error;
      if (!data) return bloquear('shield-x', 'Acesso não liberado', `A conta ${S.usuario} não está entre os administradores do Inventário. Peça a liberação lá, na tela Administradores.`);
    }
    await carregar();
  } catch (e) {
    if (['PGRST205', 'PGRST202', '42P01'].includes(e?.code)) return bloquear('database', 'Falta instalar o banco', 'As tabelas do estoque ainda não existem. Rode o arquivo banco/instalar-estoque.sql no SQL Editor do projeto inventario-serhum e tente de novo.', tentar);
    return bloquear('wifi-off', 'Não foi possível carregar', msgErro(e).replace(' Nada foi salvo.', ''), tentar);
  }
  $('#eu').textContent = autor(S.usuario); pronto = true;
  mostrar('app'); tela.desenhar();
};
acoes.sair = async () => { if (DEMO) return location.assign('./'); await sb.auth.signOut({ scope: 'local' }); };
acoes.verSenha = () => { const i = $('#login [name=senha]'); i.type = i.type === 'password' ? 'text' : 'password'; };
$('#esqueci').href = INVENTARIO_URL;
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
