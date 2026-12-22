import { S, db } from './dados.js';
import { $, $$, esc, norm, num, ic, icones, abrir, fechar, cabeca, confirmar, aoEnviar, aviso, msgErro, opcoes, plural, fmtData, fmtHora, autor, vazio, acoes, tela } from './ui.js';
import { dataLocal, diasAte, iso, hoje, AVISO_DIAS, textoDias } from './prazos.js';

export const CATS = {
  limpeza:    { nome: 'Limpeza', icone: 'spray-can', cor: 'azul' },
  expediente: { nome: 'Expediente', icone: 'pen-line', cor: 'roxo' },
  cozinha:    { nome: 'Cozinha', icone: 'coffee', cor: 'ambar' },
  manutencao: { nome: 'Peças e reparos', icone: 'wrench', cor: 'cinza' },
  outros:     { nome: 'Outros', icone: 'package', cor: 'verde' },
};
const UNIDADES = ['un', 'pct', 'cx', 'kg', 'g', 'L', 'ml', 'resma', 'rolo', 'fardo', 'galão', 'par'];
const COMUNS = {
  limpeza: [['Detergente', 'un'], ['Desinfetante', 'L'], ['Água sanitária', 'L'], ['Sabão em pó', 'kg'], ['Álcool 70%', 'L'], ['Limpador multiuso', 'un'], ['Papel higiênico', 'rolo'], ['Papel toalha', 'pct'], ['Sabonete líquido', 'L'], ['Saco de lixo', 'pct'], ['Esponja', 'un'], ['Pano de chão', 'un'], ['Luva de borracha', 'par']],
  expediente: [['Papel A4', 'resma'], ['Caneta azul', 'un'], ['Caneta preta', 'un'], ['Lápis', 'un'], ['Marca-texto', 'un'], ['Pincel para quadro branco', 'un'], ['Bloco adesivo', 'un'], ['Clipes', 'cx'], ['Grampos', 'cx'], ['Fita adesiva', 'rolo'], ['Envelope', 'un'], ['Pasta', 'un'], ['Toner de impressora', 'un']],
  cozinha: [['Café', 'pct'], ['Açúcar', 'kg'], ['Adoçante', 'un'], ['Chá', 'cx'], ['Leite', 'L'], ['Filtro de café', 'cx'], ['Copo descartável', 'pct'], ['Guardanapo', 'pct'], ['Mexedor', 'pct'], ['Água mineral', 'galão'], ['Biscoito', 'pct']],
  manutencao: [['Lâmpada LED', 'un'], ['Pilha AA', 'un'], ['Pilha AAA', 'un'], ['Refil de filtro', 'un'], ['Extensão elétrica', 'un']],
  outros: [],
};
export const nivel = i => i.quantidade <= 0 ? 'zerado' : i.quantidade <= i.minimo ? 'baixo' : 'ok';
const NIVEL = { zerado: ['Acabou', 'vermelho', 'circle-x'], baixo: ['Baixo', 'ambar', 'triangle-alert'], ok: ['Ok', 'verde', 'circle-check'] };
export const selo = i => { const [t, c, x] = NIVEL[nivel(i)]; return `<span class="selo ${c}">${ic(x)}${t}</span>`; };
export const aComprar = () => S.itens.filter(i => nivel(i) !== 'ok');
export const diasValidade = i => i.validade && i.quantidade > 0 ? diasAte(dataLocal(i.validade)) : null;
export const vencendo = () => S.itens.filter(i => { const d = diasValidade(i); return d != null && d <= AVISO_DIAS; });
const sugestao = i => Math.max(1, Math.ceil(i.minimo * 2 - i.quantidade)); // repõe até o dobro do mínimo
const item = id => S.itens.find(i => i.id === id);

/* ================= Lista ================= */
const F = { q: '', nivel: '' };
export function telaEstoque(v, cat) {
  cat = CATS[cat] ? cat : '';
  const base = S.itens.filter(i => !cat || i.categoria === cat);
  v.innerHTML = `
    <div class="titulo"><div><h1>${cat ? CATS[cat].nome : 'Estoque'}</h1><p>${base.length ? plural(base.length, 'item cadastrado', 'itens cadastrados') : 'Nenhum item cadastrado ainda'}</p></div>
      <div class="acoes"><button class="btn" data-a="comuns" data-cat="${cat || 'limpeza'}">${ic('list-plus')}Cadastro rápido</button><button class="btn forte" data-a="item" data-cat="${cat}">${ic('plus')}Novo item</button></div></div>
    <div class="abas">${[['', 'Todos', 'boxes'], ...Object.entries(CATS).map(([k, c]) => [k, c.nome, c.icone])].map(([k, n, i]) => `<a href="#/estoque${k ? '/' + k : ''}" class="${k === cat ? 'on' : ''}">${ic(i)}${n}</a>`).join('')}</div>
    ${base.length ? `<div class="filtros"><label class="busca">${ic('search')}<input type="search" id="q" placeholder="Buscar item ou local" value="${esc(F.q)}" aria-label="Buscar"></label>
      <div class="fichas">${[['', 'Todos'], ['zerado', 'Acabou'], ['baixo', 'Baixo'], ['ok', 'Ok']].map(([k, l]) => `<button data-n="${k}" class="${F.nivel === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>` : ''}
    <div id="lista"></div>`;
  const lista = () => {
    const q = norm(F.q), r = base.filter(i => (!F.nivel || nivel(i) === F.nivel) && (!q || norm(`${i.nome} ${i.local || ''}`).includes(q)));
    $('#lista', v).innerHTML = !base.length ? vazio(cat ? CATS[cat].icone : 'boxes', 'Comece pelo cadastro rápido', 'Marque os itens que a empresa usa, informe quanto tem na prateleira e pronto.', `<button class="btn forte" data-a="comuns" data-cat="${cat || 'limpeza'}">${ic('list-plus')}Cadastro rápido</button>`)
      : !r.length ? vazio('search-x', 'Nenhum item com esse filtro') : `<div class="grade">${r.map(cartao).join('')}</div>`;
    icones();
  };
  if (base.length) {
    $('#q', v).oninput = e => { F.q = e.target.value; lista(); };
    $$('[data-n]', v).forEach(b => b.onclick = () => { F.nivel = b.dataset.n; $$('[data-n]', v).forEach(x => x.classList.toggle('on', x === b)); lista(); });
  }
  lista();
}
function cartao(i) {
  const c = CATS[i.categoria], n = nivel(i), d = diasValidade(i);
  const pct = i.minimo ? Math.min(100, i.quantidade / (i.minimo * 2) * 100) : i.quantidade ? 100 : 0;
  return `<article class="cartao item produto" data-card="${i.id}">
    <button class="item-topo" data-a="verItem" data-id="${i.id}"><span class="ico ${c.cor}">${ic(c.icone)}</span><span class="nome"><b>${esc(i.nome)}</b><small>${esc(i.local || c.nome)}</small></span>${selo(i)}</button>
    <div class="saldo"><b>${num(i.quantidade)}</b><span>${esc(i.unidade)}</span><small>mínimo ${num(i.minimo)}</small></div>
    <div class="barra"><i class="${NIVEL[n][1]}" style="width:${pct}%"></i></div>
    ${d != null && d <= AVISO_DIAS ? `<p class="nota ${d < 0 ? 'vermelho' : 'ambar'}">${ic('calendar-x')}Validade: ${textoDias(d).toLowerCase()}</p>` : ''}
    <div class="item-pe"><button class="btn" data-a="mov" data-t="saida" data-id="${i.id}" ${i.quantidade <= 0 ? 'disabled' : ''} aria-label="Saída de ${esc(i.nome)}">${ic('minus')}<span>Saída</span></button><button class="btn" data-a="mov" data-t="entrada" data-id="${i.id}" aria-label="Entrada de ${esc(i.nome)}">${ic('plus')}<span>Entrada</span></button></div>
  </article>`;
}

/* ================= Item ================= */
acoes.verItem = ({ id }) => {
  const i = item(id); if (!i) return;
  const c = CATS[i.categoria], movs = S.movs.filter(m => m.item_id === id).slice(0, 15);
  abrir(`${cabeca(c.icone, i.nome, c.nome, c.cor)}<div class="j-corpo">
    <div class="destaque"><div><b>${num(i.quantidade)}</b> ${esc(i.unidade)}</div>${selo(i)}</div>
    <div class="fatos"><div><small>Mínimo</small><b>${num(i.minimo)} ${esc(i.unidade)}</b></div><div><small>Local</small><b>${esc(i.local || '—')}</b></div><div><small>Validade</small><b>${fmtData(i.validade)}</b></div></div>
    ${i.observacoes ? `<p class="obs">${esc(i.observacoes)}</p>` : ''}
    <div class="acoes cheias"><button class="btn" data-a="mov" data-t="saida" data-id="${id}">${ic('minus')}Saída</button><button class="btn" data-a="mov" data-t="entrada" data-id="${id}">${ic('plus')}Entrada</button><button class="btn" data-a="mov" data-t="ajuste" data-id="${id}">${ic('clipboard-check')}Contagem</button></div>
    <h3>Últimas movimentações</h3>${movs.length ? `<ul class="linhas">${movs.map(linhaMov).join('')}</ul>` : '<p class="fraco">Nenhuma ainda.</p>'}
  </div><footer class="j-pe"><button class="btn perigo-leve" data-a="apagarItem" data-id="${id}">${ic('trash-2')}Excluir</button><button class="btn forte" data-a="item" data-id="${id}">${ic('pencil')}Editar</button></footer>`);
};
acoes.item = ({ id, cat }) => {
  const i = id ? item(id) : { categoria: cat || 'limpeza', unidade: 'un', minimo: '' };
  const d = abrir(`<form>${cabeca(id ? 'pencil' : 'package-plus', id ? 'Editar item' : 'Novo item')}<div class="j-corpo campos">
    <label class="larga">Nome<input name="nome" required maxlength="80" value="${esc(i.nome)}" placeholder="Ex.: Papel A4"></label>
    <label>Categoria<select name="categoria">${opcoes(Object.entries(CATS).map(([k, c]) => [k, c.nome]), i.categoria)}</select></label>
    <label>Unidade<input name="unidade" list="unidades" required maxlength="12" value="${esc(i.unidade)}"><datalist id="unidades">${UNIDADES.map(u => `<option value="${u}">`).join('')}</datalist></label>
    ${id ? '' : '<label>Quantidade atual<input name="inicial" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0"></label>'}
    <label>Avisar quando chegar em<input name="minimo" type="number" min="0" step="0.01" inputmode="decimal" value="${i.minimo}" placeholder="0"></label>
    <label>Local<input name="local" maxlength="60" value="${esc(i.local)}" placeholder="Ex.: Armário da copa"></label>
    <label>Validade<input name="validade" type="date" value="${i.validade || ''}"></label>
    <label class="larga">Observações<textarea name="observacoes" rows="2">${esc(i.observacoes)}</textarea></label>
    ${id ? '<p class="larga fraco">Para corrigir a quantidade, use Contagem: assim fica no histórico.</p>' : ''}
  </div><footer class="j-pe"><button type="button" class="btn" data-a="fechar">Cancelar</button><button type="submit" class="btn forte">${ic('check')}Salvar</button></footer></form>`);
  aoEnviar($('form', d), async ({ inicial, ...f }) => {
    f.minimo = +(f.minimo || 0);
    if (id) await db.mudar('est_itens', id, f);
    else {
      const [novo] = await db.criar('est_itens', [f]);
      if (+inicial > 0) await entradaInicial(novo, +inicial);
    }
    fechar(); aviso('ok', id ? 'Item atualizado' : 'Item cadastrado', f.nome); await tela.atualizar();
  });
};
// O item já foi criado: se só a quantidade falhar, avisa sem perder o cadastro
async function entradaInicial(i, qtd) {
  try { await db.movimentar(i.id, 'entrada', qtd, null, 'Estoque inicial'); }
  catch (e) { aviso('erro', `${i.nome}: cadastrado com quantidade 0`, msgErro(e)); }
}
acoes.apagarItem = async ({ id }) => {
  const i = item(id);
  if (!await confirmar({ titulo: `Excluir ${i.nome}?`, texto: 'O item sai do estoque. As movimentações dele continuam no histórico.' })) return;
  try { await db.apagar('est_itens', id); aviso('ok', 'Item excluído', i.nome); await tela.atualizar(); } catch (e) { aviso('erro', 'Não foi possível excluir', msgErro(e)); }
};

/* ================= Cadastro rápido ================= */
acoes.comuns = ({ cat }) => {
  const existe = new Set(S.itens.filter(i => i.categoria === cat).map(i => norm(i.nome)));
  const lista = COMUNS[cat].filter(([n]) => !existe.has(norm(n)));
  const d = abrir(`<form>${cabeca('list-plus', 'Cadastro rápido', 'Marque o que a empresa usa. Dá para mudar tudo depois.')}<div class="j-corpo">
    <div class="fichas">${Object.entries(CATS).filter(([k]) => COMUNS[k].length).map(([k, c]) => `<button type="button" data-a="comuns" data-cat="${k}" class="${k === cat ? 'on' : ''}">${c.nome}</button>`).join('')}</div>
    ${lista.length ? `<div class="rapido"><div class="rapido-cab"><span>Item</span><span>Tem agora</span><span>Mínimo</span></div>${lista.map(([n, u], k) => `<div class="rapido-l"><label><input type="checkbox" name="m${k}"><span>${n} <small>${u}</small></span></label><input name="q${k}" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0" aria-label="Quantidade de ${n}"><input name="n${k}" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0" aria-label="Mínimo de ${n}"></div>`).join('')}</div>` : '<p class="fraco">Todos os itens sugeridos desta categoria já estão cadastrados.</p>'}
  </div><footer class="j-pe"><button type="button" class="btn" data-a="fechar">Cancelar</button><button type="submit" class="btn forte" ${lista.length ? '' : 'disabled'}>${ic('check')}Cadastrar marcados</button></footer></form>`);
  $$('.rapido-l input[type=number]', d).forEach(x => x.oninput = () => { if (x.value) $('input[type=checkbox]', x.parentElement).checked = true; });
  aoEnviar($('form', d), async f => {
    const sel = lista.map(([nome, unidade], k) => ({ nome, unidade, k })).filter(x => f['m' + x.k]);
    if (!sel.length) return aviso('info', 'Marque pelo menos um item');
    const criados = await db.criar('est_itens', sel.map(x => ({ nome: x.nome, unidade: x.unidade, categoria: cat, minimo: +(f['n' + x.k] || 0) })));
    for (const i of criados) { const q = +(f['q' + sel.find(x => x.nome === i.nome).k] || 0); if (q > 0) await entradaInicial(i, q); }
    fechar(); aviso('ok', plural(criados.length, 'item cadastrado', 'itens cadastrados')); await tela.atualizar();
  });
};

/* ================= Entrada, saída e contagem ================= */
const TIPO = { entrada: ['Entrada', 'package-plus', 'verde'], saida: ['Saída', 'package-minus', 'ambar'], ajuste: ['Contagem', 'clipboard-check', 'azul'] };
acoes.mov = ({ id, t = 'saida', qtd }) => {
  if (!S.itens.length) { aviso('info', 'Cadastre um item primeiro'); return acoes.comuns({ cat: 'limpeza' }); }
  const [nome, icone, cor] = TIPO[t], fixo = id && item(id);
  const d = abrir(`<form>${cabeca(icone, nome, fixo ? fixo.nome : { entrada: 'O que chegou?', saida: 'O que está saindo?', ajuste: 'O que foi contado?' }[t], cor)}<div class="j-corpo campos">
    ${fixo ? `<input type="hidden" name="id" value="${id}">` : `<label class="larga">Item<select name="id" required><option value="">Escolha o item</option>${Object.entries(CATS).map(([k, c]) => { const l = S.itens.filter(i => i.categoria === k); return l.length ? `<optgroup label="${c.nome}">${opcoes(l.map(i => [i.id, `${i.nome} (${num(i.quantidade)} ${i.unidade})`]))}</optgroup>` : ''; }).join('')}</select></label>`}
    <div class="larga passo"><button type="button" data-p="-1" aria-label="Diminuir">${ic('minus')}</button><label><span id="rot">${t === 'ajuste' ? 'Total contado na prateleira' : 'Quantidade'}</span><input name="qtd" type="number" required min="${t === 'ajuste' ? 0 : 0.01}" step="0.01" inputmode="decimal" value="${qtd ?? (t === 'ajuste' ? fixo?.quantidade ?? '' : 1)}"></label><button type="button" data-p="1" aria-label="Aumentar">${ic('plus')}</button></div>
    <p class="larga previa" id="previa"></p>
    ${t === 'saida' ? `<label class="larga">Para quem ou qual sala<input name="destino" maxlength="80" list="destinos" placeholder="Opcional"><datalist id="destinos">${[...new Set([...S.salas.map(s => s.nome), ...S.movs.map(m => m.destino).filter(Boolean)])].map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>` : ''}
    <label class="larga">Observação<input name="motivo" maxlength="120" placeholder="${t === 'entrada' ? 'Ex.: nota fiscal, fornecedor' : 'Opcional'}"></label>
  </div><footer class="j-pe"><button type="button" class="btn" data-a="fechar">Cancelar</button><button type="submit" class="btn forte">${ic('check')}Confirmar</button></footer></form>`, 'pequena');
  const f = $('form', d), q = f.elements.qtd;
  const previa = () => {
    const i = item(f.elements.id.value); if (!i) return $('#previa', d).textContent = '';
    const n = t === 'entrada' ? i.quantidade + +q.value : t === 'saida' ? i.quantidade - +q.value : +q.value;
    $('#previa', d).classList.toggle('vermelho', n < 0);
    $('#previa', d).textContent = n < 0 ? `Só há ${num(i.quantidade)} ${i.unidade} no estoque.` : `De ${num(i.quantidade)} para ${num(n)} ${i.unidade}`;
  };
  $$('[data-p]', d).forEach(b => b.onclick = () => { q.value = Math.max(+q.min, Math.round((+q.value + +b.dataset.p) * 100) / 100); previa(); });
  q.oninput = previa; if (!fixo) f.elements.id.onchange = previa; previa();
  aoEnviar(f, async v => {
    const i = await db.movimentar(v.id, t, +v.qtd, v.destino || null, v.motivo);
    tela.destaque = i.id; fechar(); aviso('ok', `${nome} registrada`, `${i.nome}: agora ${num(i.quantidade)} ${i.unidade}`); await tela.atualizar();
  });
};
export function linhaMov(m) {
  const [nome, icone, cor] = TIPO[m.tipo], s = m.tipo === 'entrada' ? '+' : m.tipo === 'saida' ? '−' : '=';
  return `<li><span class="ico ${cor}">${ic(icone)}</span><div><b>${esc(m.item_nome)}</b><small>${esc([nome, m.destino, m.motivo].filter(Boolean).join(' · '))}</small></div><div class="dir"><b>${s}${num(m.quantidade)} ${esc(m.unidade)}</b><small>${fmtData(new Date(m.created_at))} ${fmtHora(m.created_at)} · ${esc(autor(m.created_by))}</small></div></li>`;
}

/* ================= Movimentações ================= */
const FM = { q: '', tipo: '' };
export function telaMovimentos(v) {
  v.innerHTML = `<div class="titulo"><div><h1>Movimentações</h1><p>Tudo o que entrou, saiu ou foi contado${S.movs.length === 1000 ? ' (últimas 1.000)' : ''}</p></div>
    <div class="acoes"><button class="btn" data-a="mov" data-t="saida">${ic('package-minus')}Saída</button><button class="btn forte" data-a="mov" data-t="entrada">${ic('package-plus')}Entrada</button></div></div>
    <div class="filtros"><label class="busca">${ic('search')}<input type="search" id="q" placeholder="Buscar item, sala ou pessoa" value="${esc(FM.q)}" aria-label="Buscar"></label><div class="fichas">${[['', 'Todas'], ['entrada', 'Entradas'], ['saida', 'Saídas'], ['ajuste', 'Contagens']].map(([k, l]) => `<button data-n="${k}" class="${FM.tipo === k ? 'on' : ''}">${l}</button>`).join('')}</div></div><div id="lista"></div>`;
  const lista = () => {
    const q = norm(FM.q), r = S.movs.filter(m => (!FM.tipo || m.tipo === FM.tipo) && (!q || norm([m.item_nome, m.destino, m.motivo, m.created_by].join(' ')).includes(q)));
    const dias = new Map(), h = iso(hoje());
    for (const m of r) { const d = iso(new Date(m.created_at)); dias.has(d) ? dias.get(d).push(m) : dias.set(d, [m]); }
    $('#lista', v).innerHTML = r.length ? [...dias].map(([d, l]) => `<h3 class="dia">${d === h ? 'Hoje' : fmtData(d)}</h3><ul class="linhas cartao">${l.map(linhaMov).join('')}</ul>`).join('')
      : vazio('arrow-left-right', S.movs.length ? 'Nada encontrado' : 'Nenhuma movimentação ainda', S.movs.length ? '' : 'Cada entrada e saída vai aparecer aqui, com data e quem registrou.');
    icones();
  };
  $('#q', v).oninput = e => { FM.q = e.target.value; lista(); };
  $$('[data-n]', v).forEach(b => b.onclick = () => { FM.tipo = b.dataset.n; $$('[data-n]', v).forEach(x => x.classList.toggle('on', x === b)); lista(); });
  lista();
}

/* ================= Lista de compras ================= */
const porCat = l => Object.entries(CATS).map(([k, c]) => [c, l.filter(i => i.categoria === k)]).filter(([, x]) => x.length);
export function telaCompras(v) {
  const l = aComprar();
  v.innerHTML = `<div class="titulo"><div><h1>Lista de compras</h1><p>${l.length ? 'O que acabou ou chegou no mínimo. A sugestão repõe até o dobro do mínimo.' : 'Montada sozinha a partir do estoque'}</p></div>
    ${l.length ? `<div class="acoes"><button class="btn forte" data-a="copiarLista">${ic('share-2')}Compartilhar lista</button></div>` : ''}</div>
    ${l.length ? porCat(l).map(([c, x]) => `<h3 class="dia">${c.nome}</h3><ul class="linhas cartao">${x.map(i => `<li><span class="ico ${c.cor}">${ic(c.icone)}</span><div><b>${esc(i.nome)}</b><small>Tem ${num(i.quantidade)} · mínimo ${num(i.minimo)} ${esc(i.unidade)}</small></div><div class="dir"><b>Comprar ${num(sugestao(i))} ${esc(i.unidade)}</b></div><button class="btn" data-a="mov" data-t="entrada" data-id="${i.id}" data-qtd="${sugestao(i)}">${ic('check')}Chegou</button></li>`).join('')}</ul>`).join('')
      : vazio('shopping-cart', S.itens.length ? 'Nada para comprar' : 'Nenhum item cadastrado', S.itens.length ? 'Todos os itens estão acima do mínimo.' : 'Cadastre os itens com um mínimo e a lista aparece aqui.')}`;
}
acoes.copiarLista = async () => {
  const texto = `Lista de compras (${fmtData(hoje())})\n` + porCat(aComprar()).map(([c, l]) => `\n${c.nome}\n${l.map(i => `- ${i.nome}: ${num(sugestao(i))} ${i.unidade}`).join('\n')}\n`).join('');
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text: texto });
    await navigator.clipboard.writeText(texto); aviso('ok', 'Lista copiada', 'Cole no WhatsApp ou no e-mail.');
  } catch (e) { if (e.name !== 'AbortError') aviso('erro', 'Não foi possível compartilhar', msgErro(e)); }
};
