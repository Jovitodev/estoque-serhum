import { S, db, sala } from './dados.js';
import { $, $$, esc, norm, num, dinheiro, ic, icones, abrir, fechar, cabeca, confirmar, aoEnviar, aviso, msgErro, opcoes, plural, fmtData, vazio, acoes, tela } from './ui.js';
import { prazo, textoDias, iso, hoje, dataLocal, diasAte } from './prazos.js';
import { blocoAnexos, anexosDe, apagarAnexosDe, FALTA_BANCO, ACEITOS, recusa } from './anexos.js';

const STATUS = { funcionando: ['Funcionando', 'verde'], manutencao: ['Em manutenção', 'ambar'], defeito: ['Com defeito', 'vermelho'], desativado: ['Desativado', 'cinza'] };
export const PRAZO = { emdia: ['Em dia', 'verde', 'shield-check'], proxima: ['Vence em breve', 'ambar', 'clock-alert'], vencida: ['Vencida', 'vermelho', 'siren'], sem: ['Sem registro', 'cinza', 'circle-help'], inativo: ['Desativado', 'cinza', 'power-off'] };
const SERV = { preventiva: 'Preventiva', limpeza: 'Limpeza', troca_refil: 'Troca de refil', recarga: 'Recarga', aplicacao: 'Dedetização', inspecao: 'Inspeção', corretiva: 'Corretiva', instalacao: 'Instalação' };
// "servs": o primeiro é o padrão. Inspeção e corretiva não reiniciam o prazo.
export const TIPOS = {
  ar: { nome: 'Ar-condicionado', varios: 'Ar-condicionados', um: 'aparelho', uns: 'aparelhos', icone: 'air-vent', cor: 'azul', prefixo: 'AC', meses: 6, servs: ['preventiva', 'limpeza', 'corretiva', 'instalacao'], tab: 'inv_ar', tabServ: 'inv_ar_manutencoes', fk: 'ar_id' },
  filtro: { nome: 'Filtro', varios: 'Filtros de água', um: 'filtro', uns: 'filtros', icone: 'droplets', cor: 'verde', prefixo: 'FIL', meses: 6, servs: ['troca_refil', 'limpeza', 'inspecao', 'corretiva', 'instalacao'] },
  extintor: { nome: 'Extintor', varios: 'Extintores', um: 'extintor', uns: 'extintores', icone: 'fire-extinguisher', cor: 'vermelho', prefixo: 'EXT', meses: 12, servs: ['recarga', 'inspecao', 'corretiva', 'instalacao'] },
  dedetizacao: { nome: 'Dedetização', varios: 'Dedetização', um: 'área', uns: 'áreas', icone: 'bug-off', cor: 'roxo', prefixo: 'ÁREA', meses: 6, servs: ['aplicacao', 'inspecao'], fem: true },
  caixa: { nome: "Caixa d'água", varios: "Caixa d'água", um: 'caixa', uns: 'caixas', icone: 'waves', cor: 'azul', prefixo: 'CX', meses: 6, servs: ['limpeza', 'inspecao', 'corretiva'], fem: true },
};
for (const k in TIPOS) TIPOS[k] = { tab: 'est_equipamentos', tabServ: 'est_servicos', fk: 'equipamento_id', ...TIPOS[k] };
// Dedetização e caixa d'água: um registro só, para a empresa toda (sem cartão por área ou caixa)
const toda = t => t === 'dedetizacao' || t === 'caixa';
const eqp = id => S.equip.find(e => e.id === id);
const doTipo = t => S.equip.filter(e => e.cat === t);
export const pendentes = t => S.equip.filter(e => (!t || e.cat === t) && ['vencida', 'proxima'].includes(prazo(e).estado));
const btu = n => n ? num(n) + ' BTU' : '';
const detalhes = e => (e.cat === 'ar' ? [btu(e.btu), e.marca, e.modelo, e.tipo] : [e.capacidade, e.marca, e.modelo]).filter(Boolean);
const local = e => sala(e.sala_id)?.nome || e.local || 'Sem sala';
// Locais que não são uma sala (ficam na coluna "local")
const LOCAIS = ['Toda a empresa', "Caixa d'água"];

// Junta o que vence no mesmo dia: "14 aparelhos em 09/01" em vez de 14 linhas iguais
export function agenda() {
  const g = new Map(), por = (chave, x) => { const a = g.get(chave); if (a) { a.ids.push(x.ids[0]); a.servs?.push(x.servs[0]); } else g.set(chave, x); };
  for (const e of S.equip) { const p = prazo(e); if (p.prox) por(`${e.cat}|${iso(p.prox)}|${p.motivo}`, { cat: e.cat, data: p.prox, dias: p.dias, estado: p.estado, rotulo: p.motivo, ids: [e.id] }); }
  for (const s of S.servs) if (s.situacao === 'previsto') { const d = dataLocal(s.data), dias = diasAte(d); por(`${s.cat}|${s.data}|ag|${s.tipo}`, { cat: s.cat, data: d, dias, estado: dias < 0 ? 'vencida' : dias <= 30 ? 'proxima' : 'emdia', rotulo: `${SERV[s.tipo]} agendada`, ids: [s.eqId], servs: [s.id] }); }
  return [...g.values()].sort((a, b) => a.data - b.data);
}
export const comDefeito = () => S.equip.filter(e => e.status === 'defeito');
export const linhaDefeito = e => `<li><button data-a="verEquip" data-id="${e.id}"><span class="ico vermelho">${ic(TIPOS[e.cat].icone)}</span><div><b>${esc(e.codigo)} · ${esc(local(e))}</b><small>${TIPOS[e.cat].nome}</small></div><span class="selo vermelho">Com defeito</span></button></li>`;
export function linhaAgenda(a) {
  const t = TIPOS[a.cat], [, cor] = PRAZO[a.estado], unico = a.ids.length === 1 && eqp(a.ids[0]);
  return `<li><a href="#/manutencao/${a.cat}"><span class="data ${cor}"><b>${a.data.getDate()}</b>${a.data.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span><div><b>${unico ? `${esc(unico.codigo)} · ${esc(local(unico))}` : `${t.varios}: ${plural(a.ids.length, t.um, t.uns)}`}</b><small>${esc([a.rotulo || 'Próximo vencimento', fmtData(a.data)].join(' · '))}</small></div><span class="selo ${cor}">${textoDias(a.dias)}</span></a></li>`;
}

/* ================= Telas ================= */
const F = { q: '', prazo: '', aba: 'lista' };
let ultimoTipo = '';
export function telaManutencao(v, t) {
  if (!TIPOS[t]) return visaoGeral(v);
  if (t !== ultimoTipo) { Object.assign(F, { q: '', prazo: '', aba: 'lista' }); ultimoTipo = t; }
  const T = TIPOS[t], L = doTipo(t), servs = S.servs.filter(s => s.cat === t), P = L.map(e => prazo(e));
  const n = k => P.filter(p => p.estado === k).length, prox = agenda().find(a => a.cat === t);
  v.innerHTML = `
    <div class="titulo"><div><h1>${T.varios}</h1><p>${toda(t) && L.length ? 'Feita na empresa toda, no mesmo dia' : L.length ? plural(L.length, T.um, T.uns) + (t === 'ar' ? ` · ${num(L.filter(e => e.status !== 'desativado').reduce((s, e) => s + (e.btu || 0), 0))} BTU · mesmos dados do Inventário` : '') : toda(t) ? 'Feita na empresa toda, no mesmo dia' : `Nenhum${T.fem ? 'a' : ''} ${T.um} cadastrad${T.fem ? 'a' : 'o'} ainda`}</p></div>
      <div class="acoes">${toda(t) ? `<button class="btn forte" data-a="servico" data-t="${t}">${ic('calendar-check')}Registrar serviço</button>` : `${L.length ? `<button class="btn" data-a="servico" data-t="${t}">${ic('calendar-check')}Registrar serviço</button>` : ''}<button class="btn forte" data-a="equip" data-t="${t}">${ic('plus')}Nov${T.fem ? 'a' : 'o'} ${T.um}</button>`}</div></div>
    ${abasTipos(t)}
    ${prox ? `<div class="faixa ${PRAZO[prox.estado][1]}">${ic(PRAZO[prox.estado][2])}<div><b>${prox.dias < 0 ? 'Atrasado desde' : 'Próximo serviço:'} ${fmtData(prox.data)}</b><span>${textoDias(prox.dias)}${toda(t) ? '' : ' · ' + plural(prox.ids.length, T.um, T.uns)}${prox.rotulo ? ' · ' + esc(prox.rotulo) : ''}</span></div>${prox.servs ? `<button class="btn" data-a="concluir" data-ids="${prox.servs.join()}">${ic('check')}Marcar como feito</button>` : prox.ids[0] ? `<button class="btn" data-a="servico" data-t="${t}" data-ids="${prox.ids.filter(Boolean).join()}">Registrar</button>` : ''}</div>` : ''}
    ${L.length || servs.length ? `<div class="filtros"><div class="fichas"><button data-aba="lista" class="${F.aba === 'lista' ? 'on' : ''}">${toda(t) ? 'Prazo' : T.uns[0].toUpperCase() + T.uns.slice(1) + ' ' + L.length}</button><button data-aba="hist" class="${F.aba === 'hist' ? 'on' : ''}">Histórico ${servs.length}</button></div>
      ${F.aba === 'lista' ? `<label class="busca">${ic('search')}<input type="search" id="q" placeholder="Buscar código, sala ou marca" value="${esc(F.q)}" aria-label="Buscar"></label><select id="pz" aria-label="Filtrar por prazo">${opcoes([['', 'Todos os prazos'], ...['vencida', 'proxima', 'emdia', 'sem'].map(k => [k, `${PRAZO[k][0]} (${n(k)})`])], F.prazo)}</select>` : ''}</div>` : ''}
    <div id="lista"></div>`;
  const lista = () => {
    const q = norm(F.q), r = L.filter(e => (!F.prazo || prazo(e).estado === F.prazo) && (!q || norm([e.codigo, local(e), ...detalhes(e)].join(' ')).includes(q)));
    $('#lista', v).innerHTML = F.aba === 'hist' ? historico(servs)
      : !L.length && toda(t) ? vazio(T.icone, 'Registre a primeira ' + (t === 'caixa' ? 'limpeza' : 'dedetização'), 'Vale para a empresa toda. O sistema calcula a próxima e avisa quando vencer.', `<button class="btn forte" data-a="servico" data-t="${t}">${ic('calendar-check')}Registrar serviço</button>`)
      : !L.length ? vazio(T.icone, `Cadastre ${T.fem ? 'as' : 'os'} ${T.uns}`, 'Informe a data do último serviço e o sistema calcula o próximo.', `<button class="btn forte" data-a="equip" data-t="${t}">${ic('plus')}Cadastrar</button>`)
      : !r.length ? vazio('search-x', 'Nada com esse filtro') : `<div class="grade">${r.map(cartao).join('')}</div>`;
    icones();
  };
  $$('[data-aba]', v).forEach(b => b.onclick = () => { F.aba = b.dataset.aba; tela.desenhar(); });
  if ($('#q', v)) { $('#q', v).oninput = e => { F.q = e.target.value; lista(); }; $('#pz', v).onchange = e => { F.prazo = e.target.value; lista(); }; }
  lista();
}
const abasTipos = t => `<div class="abas"><a href="#/manutencao" class="${t ? '' : 'on'}">${ic('calendar-days')}Agenda</a>${Object.entries(TIPOS).map(([k, x]) => `<a href="#/manutencao/${k}" class="${t === k ? 'on' : ''}">${ic(x.icone)}${x.varios}</a>`).join('')}</div>`;
function visaoGeral(v) {
  const a = [...comDefeito().map(linhaDefeito), ...agenda().map(linhaAgenda)];
  v.innerHTML = `<div class="titulo"><div><h1>Manutenção</h1><p>Tudo o que tem prazo, em ordem de vencimento</p></div></div>${abasTipos('')}
    <div class="resumos">${Object.entries(TIPOS).map(([k, T]) => { const L = doTipo(k), p = pendentes(k).length; return `<a class="cartao resumo" href="#/manutencao/${k}"><span class="ico ${T.cor}">${ic(T.icone)}</span><div><b>${T.varios}</b><small>${L.length ? plural(L.length, T.um, T.uns) : 'Nada cadastrado'}</small></div>${p ? `<span class="selo ambar">${p} a fazer</span>` : L.length ? '<span class="selo verde">Em dia</span>' : ''}</a>`; }).join('')}</div>
    <h3 class="dia">Agenda</h3>${a.length ? `<ul class="linhas cartao">${a.join('')}</ul>` : vazio('calendar-days', 'Nenhum prazo cadastrado')}`;
}
function cartao(e) {
  const T = TIPOS[e.cat], p = prazo(e), [rot, cor, icone] = PRAZO[p.estado], [st, stCor] = STATUS[e.status];
  return `<article class="cartao item" data-card="${e.id}"><button class="item-topo" data-a="verEquip" data-id="${e.id}"><span class="ico ${T.cor}">${ic(T.icone)}</span><span class="nome"><b>${esc(e.codigo)}</b><small>${esc(local(e))}</small></span>${e.status === 'funcionando' ? '' : `<span class="selo ${stCor}">${st}</span>`}</button>
    ${detalhes(e).length ? `<p class="etiquetas">${detalhes(e).map(x => `<span>${esc(x)}</span>`).join('')}</p>` : ''}
    <div class="prazo"><span class="selo ${cor}">${ic(icone)}${rot}</span><small>${p.dias == null ? '' : textoDias(p.dias)}</small></div>
    <div class="barra"><i class="${cor}" style="width:${p.pct}%"></i></div>
    <div class="datas"><small>Último <b>${fmtData(e.ultima_manutencao)}</b></small><small>${p.motivo || 'Próximo'} <b>${fmtData(p.prox)}</b></small></div>
    <div class="item-pe"><button class="btn" data-a="servico" data-t="${e.cat}" data-ids="${e.id}">${ic('calendar-check')}Registrar serviço</button></div></article>`;
}
const linhaServ = (s, comCodigo) => {
  const e = eqp(s.eqId), prev = s.situacao === 'previsto';
  return `<li><span class="ico ${prev ? 'azul' : 'verde'}">${ic(prev ? 'calendar-clock' : 'check')}</span><div><b>${comCodigo ? `${esc(s.eqCod || 'Geral')}${e ? ' · ' + esc(local(e)) : ''}` : SERV[s.tipo] || esc(s.tipo)}</b><small>${esc([comCodigo && SERV[s.tipo], s.empresa, s.responsavel, s.descricao, s.custo != null && dinheiro(s.custo)].filter(Boolean).join(' · '))}</small></div><div class="dir"><b>${fmtData(s.data)}</b>${prev ? '<small>Agendada</small>' : ''}</div>
    ${prev ? `<button class="btn" data-a="concluir" data-ids="${s.id}">${ic('check')}Feito</button>` : ''}<button class="so-ico" data-a="apagarServ" data-id="${s.id}" aria-label="Excluir registro">${ic('trash-2')}</button></li>`;
};
const historico = l => l.length ? `<ul class="linhas cartao">${l.map(s => linhaServ(s, true)).join('')}</ul>` : vazio('history', 'Nenhum serviço registrado');

/* ================= Equipamento ================= */
acoes.verEquip = ({ id }) => {
  const e = eqp(id); if (!e) return;
  const T = TIPOS[e.cat], p = prazo(e), [rot, cor, icone] = PRAZO[p.estado], h = S.servs.filter(s => s.eqId === id), s = sala(e.sala_id);
  const fato = (l, x) => x ? `<div><small>${l}</small><b>${esc(x)}</b></div>` : '';
  abrir(`${cabeca(T.icone, e.codigo, `${T.nome} · ${local(e)}`, T.cor)}<div class="j-corpo">
    <div class="faixa ${cor}">${ic(icone)}<div><b>${rot}</b><span>${textoDias(p.dias)}${p.prox ? ` · ${p.motivo || 'próximo'} em ${fmtData(p.prox)}` : ''}</span></div></div>
    <div class="fatos">${fato('Situação', STATUS[e.status][0])}${fato('Líder da sala', s?.lider)}${fato('Capacidade', e.cat === 'ar' ? btu(e.btu) : e.capacidade)}${fato('Marca', e.marca)}${fato('Modelo', e.modelo)}${fato('Tipo', e.cat === 'ar' && e.tipo)}${fato('Último serviço', fmtData(e.ultima_manutencao))}${fato('A cada', plural(e.periodicidade_meses, 'mês', 'meses'))}${e.teste_hidrostatico ? fato('Teste hidrostático', fmtData(e.teste_hidrostatico)) : ''}</div>
    ${e.observacoes ? `<p class="obs">${esc(e.observacoes)}</p>` : ''}
    <h3>Histórico</h3>${h.length ? `<ul class="linhas">${h.map(x => linhaServ(x)).join('')}</ul>` : '<p class="fraco">Nenhum serviço registrado.</p>'}
    ${blocoAnexos('equipamento', id, 'verEquip', 'Certificados e documentos')}
  </div><footer class="j-pe"><button class="btn perigo-leve" data-a="apagarEquip" data-id="${id}">${ic('trash-2')}Excluir</button><button class="btn" data-a="equip" data-t="${e.cat}" data-id="${id}">${ic('pencil')}Editar</button><button class="btn forte" data-a="servico" data-t="${e.cat}" data-ids="${id}">${ic('calendar-check')}Registrar</button></footer>`);
};
acoes.equip = ({ t, id }) => {
  const T = TIPOS[t], ar = t === 'ar', ded = t === 'dedetizacao' || t === 'caixa';
  if (t === 'caixa' && !S.v2) return aviso('info', ...FALTA_BANCO);
  const max = Math.max(0, ...doTipo(t).map(e => +(e.codigo.match(/\d+/)?.[0] || 0)));
  const e = id ? eqp(id) : { codigo: `${T.prefixo} ${String(max + 1).padStart(2, '0')}`, status: 'funcionando', periodicidade_meses: T.meses, tipo: 'Split', local: t === 'caixa' ? LOCAIS[1] : null };
  const locais = ar || !S.v2 ? [] : [...new Set([...LOCAIS, e.local].filter(Boolean))].map(x => ['@' + x, x]);
  const marcas = [...new Set([...doTipo(t).map(x => x.marca), ...(ar ? ['GREE', 'LG', 'SAMSUNG', 'MIDEA', 'SPRINGER', 'DAIKIN', 'CONSUL', 'FUJITSU'] : [])].filter(Boolean))];
  const st = Object.entries(STATUS).filter(([k]) => !ded || ['funcionando', 'desativado'].includes(k)).map(([k, x]) => [k, ded ? { funcionando: 'Ativa', desativado: 'Desativada' }[k] : x[0]]);
  const d = abrir(`<form>${cabeca(T.icone, id ? `Editar ${e.codigo}` : `Nov${T.fem ? 'a' : 'o'} ${t === 'dedetizacao' ? 'área' : T.nome.toLowerCase()}`, ar ? 'Também muda no Inventário' : '', T.cor)}<div class="j-corpo campos">
    <label>${t === 'dedetizacao' ? 'Nome da área' : 'Código'}<input name="codigo" required maxlength="40" value="${esc(e.codigo)}"></label>
    <label>${ar ? 'Sala' : 'Local'}<select name="sala_id">${opcoes([['', ded ? 'Várias ou nenhuma' : 'Sem sala'], ...locais, ...S.salas.map(s => [s.id, s.nome])], e.sala_id || (e.local && locais.length ? '@' + e.local : ''))}</select></label>
    <label>Situação<select name="status">${opcoes(st, e.status)}</select></label>
    ${ar ? `<label>Capacidade (BTU)<input name="btu" type="number" min="0" step="1" inputmode="numeric" value="${e.btu ?? ''}"></label><label>Tipo<select name="tipo">${opcoes([...new Set(['Split', 'Split Inverter', 'Janela', 'Piso-teto', 'Cassete', 'Portátil', e.tipo].filter(Boolean))].map(x => [x, x]), e.tipo)}</select></label>` : ''}
    ${t === 'extintor' ? `<label>Carga<input name="modelo" maxlength="40" list="cargas" value="${esc(e.modelo)}" placeholder="Ex.: Pó ABC"><datalist id="cargas"><option value="Pó ABC"><option value="Pó BC"><option value="CO2"><option value="Água"></datalist></label><label>Capacidade<input name="capacidade" maxlength="20" value="${esc(e.capacidade)}" placeholder="Ex.: 6 kg"></label>` : ''}
    ${t === 'caixa' ? `<label>Capacidade<input name="capacidade" maxlength="20" value="${esc(e.capacidade)}" placeholder="Ex.: 1.000 L"></label>` : ''}
    ${ded ? '' : `<label>Marca<input name="marca" maxlength="40" list="marcas" value="${esc(e.marca)}"><datalist id="marcas">${marcas.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>`}
    ${ar || t === 'filtro' ? `<label>Modelo<input name="modelo" maxlength="40" value="${esc(e.modelo)}"></label>` : ''}
    <label>${{ ar: 'Última manutenção', filtro: 'Última troca do refil', extintor: 'Última recarga', dedetizacao: 'Última dedetização', caixa: 'Última limpeza' }[t]}<input name="ultima_manutencao" type="date" value="${e.ultima_manutencao || ''}"></label>
    <label>Repetir a cada (meses)<input name="periodicidade_meses" type="number" required min="1" max="${ar ? 36 : 60}" inputmode="numeric" value="${e.periodicidade_meses}"></label>
    ${t === 'extintor' ? `<label>Vencimento do teste hidrostático<input name="teste_hidrostatico" type="date" value="${e.teste_hidrostatico || ''}"></label>` : ''}
    <label class="larga">Observações<textarea name="observacoes" rows="2">${esc(e.observacoes)}</textarea></label>
  </div><footer class="j-pe"><button type="button" class="btn" data-a="fechar">Cancelar</button><button type="submit" class="btn forte">${ic('check')}Salvar</button></footer></form>`);
  aoEnviar($('form', d), async f => {
    f.periodicidade_meses = +f.periodicidade_meses;
    if (ar) { f.btu = f.btu ? +f.btu : null; f.codigo = f.codigo.toUpperCase(); f.marca = f.marca?.toUpperCase() ?? null; } // padrão do Inventário
    else f.tipo = t;
    if (locais.length) { f.local = f.sala_id?.startsWith('@') ? f.sala_id.slice(1) : null; if (f.local) f.sala_id = null; }
    id ? await db.mudar(T.tab, id, f) : await db.criar(T.tab, [f]);
    fechar(); aviso('ok', 'Cadastro salvo', f.codigo); await tela.atualizar();
  });
};
acoes.apagarEquip = async ({ id }) => {
  const e = eqp(id);
  if (!await confirmar({ titulo: `Excluir ${e.codigo}?`, texto: `${e.cat === 'ar' ? 'Ele também sai do Inventário. ' : ''}O histórico de serviços é mantido${anexosDe(id).length ? ', mas os documentos anexados são apagados' : ''}. Se só parou de ser usado, prefira editar e marcar como Desativado.` })) return;
  try { await apagarAnexosDe(id); await db.apagar(TIPOS[e.cat].tab, id); aviso('ok', 'Excluído', e.codigo); await tela.atualizar(); } catch (x) { aviso('erro', 'Não foi possível excluir', msgErro(x)); }
};

/* ================= Serviço ================= */
acoes.servico = ({ t, ids = '' }) => {
  const T = TIPOS[t], sel = new Set(ids.split(',')), L = doTipo(t).filter(e => e.status !== 'desativado' || sel.has(e.id));
  const geral = toda(t), comArq = S.v2 && (geral || t === 'caixa'); // dedetização: empresa toda, sem escolher área
  if (!L.length && !geral) return aviso('info', `Cadastre ${T.uns} primeiro`);
  const d = abrir(`<form>${cabeca('calendar-check', 'Registrar serviço', geral ? T.nome + ' · toda a empresa' : T.varios, T.cor)}<div class="j-corpo campos">
    <label>Serviço<select name="tipo">${opcoes(T.servs.map(k => [k, SERV[k]]))}</select></label>
    <label>Data<input name="data" type="date" required value="${iso(hoje())}"></label>
    <label>Já foi feito?<select name="situacao">${opcoes([['realizado', 'Sim, realizado'], ['previsto', 'Não, só agendar']])}</select></label>
    <label>Empresa<input name="empresa" maxlength="80" list="empresas"><datalist id="empresas">${[...new Set([...S.forn.map(x => x.nome), ...S.servs.map(s => s.empresa)].filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
    <label>Técnico ou responsável<input name="responsavel" maxlength="80"></label>
    ${t === 'ar' ? '' : '<label>Custo de cada (R$)<input name="custo" type="number" min="0" step="0.01" inputmode="decimal"></label>'}
    <label class="larga">Descrição<input name="descricao" maxlength="200" placeholder="${t === 'caixa' ? 'Ex.: limpeza e desinfecção' : t === 'dedetizacao' ? 'Ex.: baratas e formigas, produto usado' : 'Opcional'}"></label>
    ${comArq ? `<label class="larga">Certificado (PDF ou imagem, até 10 MB)<input type="file" id="arq" accept="${ACEITOS.join(',')}" multiple></label>` : ''}
    <p class="larga fraco" id="dica"></p>
    ${geral ? '' : `<fieldset class="larga"><legend>${T.uns[0].toUpperCase() + T.uns.slice(1)} <button type="button" class="liga" id="todos">Marcar todos</button></legend><div class="marcar">${L.map(e => { const p = PRAZO[prazo(e).estado]; return `<label><input type="checkbox" name="eq" value="${e.id}" ${sel.has(e.id) ? 'checked' : ''}><span><b>${esc(e.codigo)}</b> ${esc(local(e))}</span><span class="selo ${p[1]}">${p[0]}</span></label>`; }).join('')}</div></fieldset>`}
  </div><footer class="j-pe"><button type="button" class="btn" data-a="fechar">Cancelar</button><button type="submit" class="btn forte">${ic('check')}Registrar</button></footer></form>`);
  const f = $('form', d), marc = $$('[name=eq]', d);
  const dica = () => $('#dica', d).textContent = f.elements.situacao.value === 'previsto' ? 'Fica na agenda até você marcar como feito.' : ['corretiva', 'inspecao'].includes(f.elements.tipo.value) ? 'Entra no histórico, mas não muda o próximo vencimento.' : 'O próximo vencimento é recalculado a partir desta data.';
  f.elements.tipo.onchange = f.elements.situacao.onchange = dica; dica();
  if (!geral) $('#todos', d).onclick = () => { const v = !marc.every(c => c.checked); marc.forEach(c => c.checked = v); };
  aoEnviar(f, async ({ eq, ...v }) => {
    let l = geral ? L.map(e => e.id) : marc.filter(c => c.checked).map(c => c.value);
    if (!l.length && !geral) return aviso('info', 'Marque pelo menos um');
    const arqs = comArq ? [...$('#arq', d).files] : [], ruim = arqs.map(recusa).find(Boolean);
    if (ruim) return aviso('info', ...ruim);
    if (v.situacao === 'realizado' && v.data > iso(hoje())) return aviso('info', 'Essa data ainda não chegou', 'Para o futuro, escolha "Não, só agendar".');
    if ('custo' in v) v.custo = v.custo == null ? null : +v.custo;
    // primeira dedetização: cria sozinho o cadastro "Empresa", que guarda o prazo e os certificados
    if (!l.length) l = (await db.criar(T.tab, [{ tipo: t, codigo: t === 'caixa' ? "Caixas d'água" : 'Empresa', status: 'funcionando', periodicidade_meses: T.meses, ...(S.v2 ? { local: LOCAIS[0] } : {}) }])).map(e => e.id);
    await db.criar(T.tabServ, l.map(x => ({ ...v, [T.fk]: x })));
    let falhou = 0;
    for (const a of arqs) for (const x of l) { try { await db.anexar('equipamento', x, a); } catch { falhou++; } }
    if (falhou) aviso('erro', 'O serviço foi registrado, mas o certificado não foi enviado', 'Abra o cartão e anexe de novo em Certificados e documentos.');
    tela.destaque = l[0];
    fechar(); aviso('ok', v.situacao === 'previsto' ? 'Serviço agendado' : 'Serviço registrado', `${geral ? 'Toda a empresa' : plural(l.length, T.um, T.uns)} em ${fmtData(v.data)}${arqs.length && !falhou ? ' · certificado anexado' : ''}`); await tela.atualizar();
  });
};
acoes.concluir = async ({ ids }) => {
  const h = iso(hoje());
  try {
    for (const s of S.servs.filter(x => ids.split(',').includes(x.id))) await db.mudar(TIPOS[s.cat].tabServ, s.id, { situacao: 'realizado', data: s.data > h ? h : s.data });
    fechar(); aviso('ok', 'Serviço concluído'); await tela.atualizar(); } catch (e) { aviso('erro', 'Não foi possível concluir', msgErro(e)); }
};
acoes.apagarServ = async ({ id }) => {
  const s = S.servs.find(x => x.id === id);
  if (!await confirmar({ titulo: 'Excluir este registro?', texto: `${SERV[s.tipo]} de ${fmtData(s.data)}${s.eqCod ? ` (${s.eqCod})` : ''} sai do histórico. A data do último serviço no cadastro não muda.` })) return;
  try { await db.apagar(TIPOS[s.cat].tabServ, id); aviso('ok', 'Registro excluído'); await tela.atualizar(); } catch (e) { aviso('erro', 'Não foi possível excluir', msgErro(e)); }
};
