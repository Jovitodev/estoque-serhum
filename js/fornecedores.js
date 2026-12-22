// Fornecedores: contrato anexado, avaliação do serviço e e-mail de retorno.
import { S, db } from './dados.js';
import { $, $$, esc, norm, ic, icones, abrir, fechar, cabeca, confirmar, aoEnviar, aviso, msgErro, plural, fmtData, vazio, acoes, tela } from './ui.js';
import { iso, hoje } from './prazos.js';
import { blocoAnexos, anexosDe, apagarAnexosDe, FALTA_BANCO } from './anexos.js';

const AVAL = { bom: ['Bom', 'verde', 'thumbs-up'], regular: ['Regular', 'ambar', 'meh'], ruim: ['Ruim', 'vermelho', 'thumbs-down'] };
const SEM = ['Sem avaliação', 'cinza', 'circle-help'];
const forn = id => S.forn.find(f => f.id === id);
const selo = f => { const [r, cor, i] = AVAL[f.avaliacao] || SEM; return `<span class="selo ${cor}">${ic(i)}${r}</span>`; };
let busca = '';

export function telaFornecedores(v) {
  const L = S.forn, n = k => L.filter(f => f.avaliacao === k).length;
  v.innerHTML = `<div class="titulo"><div><h1>Fornecedores</h1><p>${L.length ? `${plural(L.length, 'fornecedor', 'fornecedores')} · ${n('bom')} bom · ${n('regular')} regular · ${n('ruim')} ruim` : 'Contratos e avaliação de quem presta serviço'}</p></div>
    <div class="acoes"><button class="btn forte" data-a="forn">${ic('plus')}Novo fornecedor</button></div></div>
    ${L.length > 5 ? `<div class="filtros"><label class="busca">${ic('search')}<input type="search" id="q" placeholder="Buscar nome ou serviço" value="${esc(busca)}" aria-label="Buscar"></label></div>` : ''}<div id="lista"></div>`;
  const lista = () => {
    const q = norm(busca), r = L.filter(f => !q || norm([f.nome, f.servico, f.contato].join(' ')).includes(q));
    $('#lista', v).innerHTML = !S.v2 ? vazio('database', ...FALTA_BANCO)
      : !L.length ? vazio('handshake', 'Cadastre os fornecedores', 'Anexe o contrato, avalie o serviço e envie um retorno por e-mail.', `<button class="btn forte" data-a="forn">${ic('plus')}Cadastrar</button>`)
      : !r.length ? vazio('search-x', 'Nada com esse nome') : `<div class="grade">${r.map(cartao).join('')}</div>`;
    icones();
  };
  if ($('#q', v)) $('#q', v).oninput = e => { busca = e.target.value; lista(); };
  lista();
}
function cartao(f) {
  const docs = anexosDe(f.id).length;
  return `<article class="cartao item" data-card="${f.id}"><button class="item-topo" data-a="verForn" data-id="${f.id}"><span class="ico cinza">${ic('building-2')}</span><span class="nome"><b>${esc(f.nome)}</b><small>${esc(f.servico || 'Serviço não informado')}</small></span></button>
    <div class="prazo">${selo(f)}<small>${f.avaliado_em ? 'em ' + fmtData(f.avaliado_em) : ''}</small></div>
    <p class="etiquetas"><span>${docs ? plural(docs, 'documento', 'documentos') : 'Sem contrato anexado'}</span></p>
    <div class="item-pe"><button class="btn" data-a="avaliar" data-id="${f.id}">${ic('thumbs-up')}Avaliar</button><button class="btn" data-a="emailForn" data-id="${f.id}">${ic('mail')}E-mail</button></div></article>`;
}

acoes.verForn = ({ id }) => {
  const f = forn(id); if (!f) return;
  const [rot, cor, icone] = AVAL[f.avaliacao] || SEM, fato = (l, x) => x ? `<div><small>${l}</small><b>${esc(x)}</b></div>` : '';
  abrir(`${cabeca('building-2', f.nome, f.servico || '', 'cinza')}<div class="j-corpo">
    <div class="faixa ${cor}">${ic(icone)}<div><b>${rot}</b><span>${f.avaliado_em ? `Avaliado em ${fmtData(f.avaliado_em)}` : 'Ainda não avaliado'}${f.avaliacao_obs ? ' · ' + esc(f.avaliacao_obs) : ''}</span></div><button class="btn" data-a="emailForn" data-id="${id}">${ic('mail')}E-mail</button></div>
    ${f.contato || f.email || f.telefone ? `<div class="fatos">${fato('Contato', f.contato)}${fato('E-mail', f.email)}${fato('Telefone', f.telefone)}</div>` : ''}
    ${f.observacoes ? `<p class="obs">${esc(f.observacoes)}</p>` : ''}
    ${blocoAnexos('fornecedor', id, 'verForn', 'Contrato e documentos')}
  </div><footer class="j-pe"><button class="btn perigo-leve" data-a="apagarForn" data-id="${id}">${ic('trash-2')}Excluir</button><button class="btn" data-a="forn" data-id="${id}">${ic('pencil')}Editar</button><button class="btn forte" data-a="avaliar" data-id="${id}">${ic('thumbs-up')}Avaliar</button></footer>`);
};
acoes.forn = ({ id } = {}) => {
  if (!S.v2) return aviso('info', ...FALTA_BANCO);
  const f = id ? forn(id) : {};
  const d = abrir(`<form>${cabeca('building-2', id ? `Editar ${f.nome}` : 'Novo fornecedor', '', 'cinza')}<div class="j-corpo campos">
    <label class="larga">Nome da empresa<input name="nome" required maxlength="80" value="${esc(f.nome)}"></label>
    <label class="larga">Serviço que presta<input name="servico" maxlength="80" list="servicos" value="${esc(f.servico)}" placeholder="Ex.: Dedetização"><datalist id="servicos">${['Dedetização', "Limpeza da caixa d'água", 'Ar-condicionado', 'Extintores', 'Filtros de água', 'Limpeza', 'Internet', 'Material de escritório'].map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
    <label>Pessoa de contato<input name="contato" maxlength="80" value="${esc(f.contato)}"></label>
    <label>Telefone<input name="telefone" type="tel" maxlength="30" value="${esc(f.telefone)}"></label>
    <label class="larga">E-mail<input name="email" type="email" maxlength="120" value="${esc(f.email)}" placeholder="Usado para enviar a avaliação"></label>
    <label class="larga">Observações<textarea name="observacoes" rows="2" maxlength="1000">${esc(f.observacoes)}</textarea></label>
    ${id ? '' : '<p class="larga fraco">Depois de salvar, abra o fornecedor para anexar o contrato.</p>'}
  </div><footer class="j-pe"><button type="button" class="btn" data-a="fechar">Cancelar</button><button type="submit" class="btn forte">${ic('check')}Salvar</button></footer></form>`);
  aoEnviar($('form', d), async v => {
    const [r] = [].concat(id ? await db.mudar('est_fornecedores', id, v) : await db.criar('est_fornecedores', [v]));
    tela.destaque = r.id; aviso('ok', 'Fornecedor salvo', v.nome); await tela.atualizar(); acoes.verForn({ id: r.id });
  });
};
acoes.avaliar = ({ id }) => {
  const f = forn(id); if (!f) return;
  const d = abrir(`<form>${cabeca('thumbs-up', 'Avaliar serviço', f.nome, 'verde')}<div class="j-corpo campos">
    <fieldset class="larga"><legend>Como foi o serviço?</legend><div class="notas">${Object.entries(AVAL).map(([k, [r, cor, i]]) => `<label class="${cor}"><input type="radio" name="avaliacao" value="${k}" required ${f.avaliacao === k ? 'checked' : ''}>${ic(i)}${r}</label>`).join('')}</div></fieldset>
    <label class="larga">Comentário<textarea name="avaliacao_obs" rows="3" maxlength="500" placeholder="Opcional. Entra no e-mail para o fornecedor.">${esc(f.avaliacao_obs)}</textarea></label>
    <label>Data da avaliação<input name="avaliado_em" type="date" required max="${iso(hoje())}" value="${iso(hoje())}"></label>
  </div><footer class="j-pe"><button type="button" class="btn" data-a="fechar">Cancelar</button><button type="submit" class="btn forte">${ic('check')}Salvar avaliação</button></footer></form>`);
  aoEnviar($('form', d), async v => {
    await db.mudar('est_fornecedores', id, v);
    tela.destaque = id; aviso('ok', 'Avaliação salva', f.nome); await tela.atualizar(); acoes.verForn({ id });
  });
};

// O e-mail sai do programa de e-mail de quem está usando: o sistema só monta o texto.
const TEXTO = {
  bom: s => `Passando para registrar que estamos satisfeitos com ${s} prestado à Serhum. Obrigado pelo bom atendimento.`,
  regular: s => `Avaliamos ${s} prestado à Serhum. Ele atendeu em parte ao que esperávamos e há pontos que gostaríamos de ver melhorados.`,
  ruim: s => `Avaliamos ${s} prestado à Serhum e não ficamos satisfeitos com o resultado. Gostaríamos de conversar para corrigir os pontos abaixo.`,
};
acoes.emailForn = ({ id }) => {
  const f = forn(id); if (!f) return;
  if (!f.avaliacao) return aviso('info', 'Avalie o serviço primeiro', 'O e-mail é montado a partir da avaliação.');
  if (!f.email) return aviso('info', 'Cadastre o e-mail do fornecedor', 'Abra o fornecedor e toque em Editar.');
  const corpo = [`Olá${f.contato ? ', ' + f.contato : ''}.`, TEXTO[f.avaliacao](f.servico ? `o serviço de ${f.servico.toLowerCase()}` : 'o serviço'), f.avaliacao_obs, 'Ficamos à disposição.', 'Atenciosamente,\nSerhum'].filter(Boolean).join('\n\n');
  const d = abrir(`<form>${cabeca('mail', 'E-mail de avaliação', `Para ${f.email}`, 'azul')}<div class="j-corpo campos">
    <label class="larga">Assunto<input name="assunto" required maxlength="120" value="Avaliação do serviço prestado à Serhum"></label>
    <label class="larga">Mensagem<textarea name="corpo" rows="10" required maxlength="1500">${esc(corpo)}</textarea></label>
    <p class="larga fraco">Revise o texto. Ao continuar, abre o seu programa de e-mail com a mensagem pronta; o envio é feito por você, da sua conta.</p>
  </div><footer class="j-pe"><button type="button" class="btn" id="copiar">${ic('copy')}Copiar texto</button><button type="submit" class="btn forte">${ic('send')}Abrir no meu e-mail</button></footer></form>`);
  $('#copiar', d).onclick = async () => { try { await navigator.clipboard.writeText($('[name=corpo]', d).value); aviso('ok', 'Texto copiado'); } catch { aviso('info', 'Não foi possível copiar', 'Selecione o texto e copie manualmente.'); } };
  aoEnviar($('form', d), async v => { location.href = `mailto:${encodeURIComponent(f.email).replace('%40', '@')}?subject=${encodeURIComponent(v.assunto)}&body=${encodeURIComponent(v.corpo)}`; fechar(); });
};
acoes.apagarForn = async ({ id }) => {
  const f = forn(id), docs = anexosDe(id).length;
  if (!await confirmar({ titulo: `Excluir ${f.nome}?`, texto: `A avaliação${docs ? ` e ${plural(docs, 'documento anexado', 'documentos anexados')}` : ''} também ${docs ? 'são apagados' : 'é apagada'}. Não dá para desfazer.` })) return acoes.verForn({ id });
  try { await apagarAnexosDe(id); await db.apagar('est_fornecedores', id); aviso('ok', 'Fornecedor excluído', f.nome); await tela.atualizar(); } catch (e) { aviso('erro', 'Não foi possível excluir', msgErro(e)); }
};
