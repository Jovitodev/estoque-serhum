import { S } from './dados.js';
import { esc, num, ic, plural, vazio, acoes, abrir, cabeca } from './ui.js';
import { textoDias } from './prazos.js';
import { CATS, nivel, selo, aComprar, vencendo, diasValidade, linhaMov } from './estoque.js';
import { agenda, linhaAgenda, comDefeito, linhaDefeito, pendentes, TIPOS } from './manutencao.js';

export function telaInicio(v) {
  const comprar = aComprar(), pend = pendentes(), val = vencendo(), ag = agenda(), def = comDefeito(), serv = [...def.map(linhaDefeito), ...ag.map(linhaAgenda)], h = new Date().getHours();
  const atras = pend.filter(e => ag.some(a => a.estado === 'vencida' && a.ids.includes(e.id))).length;
  const frases = [comprar.length && plural(comprar.length, 'item para comprar', 'itens para comprar'), pend.length && plural(pend.length, 'manutenção perto do prazo ou vencida', 'manutenções perto do prazo ou vencidas'), def.length && plural(def.length, 'equipamento com defeito', 'equipamentos com defeito')].filter(Boolean);
  const kpi = (n, rot, icone, cor, href, sub) => `<a class="cartao kpi" href="${href}"><span class="ico ${cor}">${ic(icone)}</span><b data-conta="${n}">${num(n)}</b><span>${rot}</span><small>${sub}</small></a>`;
  const urg = [...comprar.map(i => ({ i, o: nivel(i) === 'zerado' ? 0 : 1, s: selo(i), t: `Tem ${num(i.quantidade)} ${i.unidade} · mínimo ${num(i.minimo)}` })),
    ...val.map(i => ({ i, o: diasValidade(i) < 0 ? 0 : 1, s: `<span class="selo ${diasValidade(i) < 0 ? 'vermelho' : 'ambar'}">${ic('calendar-x')}Validade</span>`, t: textoDias(diasValidade(i)) }))].sort((a, b) => a.o - b.o);
  v.innerHTML = `
    <section class="heroi"><div><p>${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}!</h1><p>${frases.length ? new Intl.ListFormat('pt-BR').format(frases) + '.' : S.itens.length ? 'Tudo em ordem por aqui.' : 'Cadastre os primeiros itens para começar.'}</p></div>
      <div class="acoes"><button class="btn" data-a="mov" data-t="saida">${ic('package-minus')}Registrar saída</button><button class="btn" data-a="mov" data-t="entrada">${ic('package-plus')}Registrar entrada</button></div></section>
    <div class="kpis">
      ${kpi(S.itens.length, 'Itens no estoque', 'boxes', 'verde', '#/estoque', plural(S.itens.filter(i => nivel(i) === 'ok').length, 'com saldo bom', 'com saldo bom'))}
      ${kpi(comprar.length, 'Para comprar', 'shopping-cart', comprar.length ? 'ambar' : 'cinza', '#/compras', plural(comprar.filter(i => nivel(i) === 'zerado').length, 'acabou', 'acabaram'))}
      ${kpi(pend.length, 'Manutenções a fazer', 'calendar-clock', atras ? 'vermelho' : pend.length ? 'ambar' : 'cinza', '#/manutencao', atras ? plural(atras, 'vencida', 'vencidas') : 'nos próximos 30 dias')}
      ${kpi(val.length, 'Validade próxima', 'calendar-x', val.length ? 'ambar' : 'cinza', '#/estoque', 'nos próximos 30 dias')}
    </div>
    <div class="duas">
      <section class="cartao bloco"><h2>Próximos serviços <a href="#/manutencao">Ver agenda</a></h2>${serv.length ? `<ul class="linhas">${serv.slice(0, 5).join('')}</ul>` : vazio('calendar-days', 'Nenhum prazo cadastrado')}</section>
      <section class="cartao bloco"><h2>Estoque pedindo atenção ${comprar.length ? '<a href="#/compras">Lista de compras</a>' : ''}</h2>${urg.length ? `<ul class="linhas">${urg.slice(0, 5).map(({ i, s, t }) => `<li><button data-a="verItem" data-id="${i.id}"><span class="ico ${CATS[i.categoria].cor}">${ic(CATS[i.categoria].icone)}</span><div><b>${esc(i.nome)}</b><small>${esc(t)}</small></div>${s}</button></li>`).join('')}</ul>` : S.itens.length ? vazio('circle-check', 'Nada acabando') : vazio('boxes', 'Estoque vazio', 'Use a lista pronta de itens comuns e informe só as quantidades.', `<button class="btn forte" data-a="comuns" data-cat="limpeza">${ic('list-plus')}Cadastro rápido</button>`)}</section>
      <section class="cartao bloco"><h2>Saídas por categoria <small>últimos 30 dias</small></h2>${grafico()}</section>
      <section class="cartao bloco"><h2>Últimas movimentações ${S.movs.length ? '<a href="#/movimentos">Ver todas</a>' : ''}</h2>${S.movs.length ? `<ul class="linhas">${S.movs.slice(0, 5).map(linhaMov).join('')}</ul>` : vazio('arrow-left-right', 'Nenhuma ainda')}</section>
    </div>`;
}
// Conta registros de saída, não quantidades: somar resma com litro não diria nada
function grafico() {
  const desde = Date.now() - 30 * 864e5, L = S.movs.filter(m => m.tipo === 'saida' && new Date(m.created_at) >= desde);
  if (!L.length) return vazio('chart-bar', 'Nenhuma saída no período');
  const n = Object.keys(CATS).map(k => [CATS[k].nome, L.filter(m => m.categoria === k).length]).sort((a, b) => b[1] - a[1]), max = n[0][1];
  return `<div class="grafico">${n.map(([nome, q]) => `<div title="${nome}: ${plural(q, 'saída', 'saídas')}"><span>${nome}</span><div><i style="width:${q / max * 100}%"></i></div><b>${q}</b></div>`).join('')}</div>`;
}
acoes.novo = () => abrir(`${cabeca('plus', 'O que você quer registrar?')}<div class="j-corpo menu-novo">
  ${[['mov', 'saida', 'package-minus', 'ambar', 'Saída do estoque'], ['mov', 'entrada', 'package-plus', 'verde', 'Entrada no estoque'], ['item', '', 'package', 'azul', 'Novo item']].map(([a, t, i, c, n]) => `<button data-a="${a}" data-t="${t}"><span class="ico ${c}">${ic(i)}</span>${n}</button>`).join('')}
  ${Object.entries(TIPOS).map(([k, T]) => `<button data-a="servico" data-t="${k}"><span class="ico ${T.cor}">${ic(T.icone)}</span>Serviço: ${T.varios.toLowerCase()}</button>`).join('')}</div>`, 'pequena');
