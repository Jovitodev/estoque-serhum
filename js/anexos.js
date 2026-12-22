// Documentos anexados a um equipamento ou fornecedor (certificados, contratos).
// O arquivo fica no Storage do Supabase, em espaço fechado; o link para abrir vale por 2 minutos.
import { S, db } from './dados.js';
import { $, esc, ic, aviso, msgErro, confirmar, fmtData, autor, acoes, tela } from './ui.js';

export const ACEITOS = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
const MAXIMO = 10 * 1024 * 1024;
// Devolve o motivo da recusa, ou nada se o arquivo pode ser enviado
export const recusa = a => !ACEITOS.includes(a.type) ? ['Formato não aceito', `${a.name}: envie PDF ou imagem.`] : a.size > MAXIMO ? ['Arquivo grande demais', `${a.name} passa de 10 MB.`] : null;
export const FALTA_BANCO = ['Falta atualizar o banco', 'Rode o arquivo anexos-fornecedores.sql no Supabase para usar esta função.'];
export const anexosDe = id => S.anexos.filter(a => a.alvo_id === id);
export async function apagarAnexosDe(id) { for (const a of anexosDe(id)) await db.apagarAnexo(a); }
const peso = n => n == null ? '' : n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1).replace('.', ',')} MB`;

// "volta" é a ação que reabre a ficha depois de anexar ou excluir
export function blocoAnexos(alvo, id, volta, titulo = 'Documentos') {
  if (!S.v2) return `<h3>${titulo}</h3><p class="fraco">Falta atualizar o banco para anexar documentos.</p>`;
  const l = anexosDe(id);
  return `<h3>${titulo} <button type="button" class="liga" data-a="anexar" data-alvo="${alvo}" data-id="${id}" data-volta="${volta}">${ic('paperclip')}Anexar</button></h3>
    ${l.length ? `<ul class="linhas anexos">${l.map(a => `<li><span class="ico cinza">${ic(a.tipo === 'application/pdf' ? 'file-text' : 'image')}</span><div><b>${esc(a.nome)}</b><small>${esc([peso(a.tamanho), fmtData(new Date(a.created_at)), autor(a.created_by)].filter(Boolean).join(' · '))}</small></div>
      <button class="btn" data-a="abrirAnexo" data-id="${a.id}">Abrir</button><button class="so-ico" data-a="apagarAnexo" data-id="${a.id}" data-volta="${volta}" aria-label="Excluir documento">${ic('trash-2')}</button></li>`).join('')}</ul>`
      : '<p class="fraco">Nenhum documento anexado. Aceita PDF e imagem, até 10 MB.</p>'}`;
}

acoes.anexar = ({ alvo, id, volta }) => {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: ACEITOS.join(','), multiple: true, hidden: true });
  i.onchange = async () => {
    const arqs = [...i.files]; i.remove(); let ok = 0;
    for (const a of arqs) {
      const r = recusa(a); if (r) { aviso('info', ...r); continue; }
      try { await db.anexar(alvo, id, a); ok++; } catch (e) { aviso('erro', 'Não foi possível anexar', msgErro(e)); }
    }
    if (!ok) return;
    await tela.atualizar(); acoes[volta]({ id });
    aviso('ok', ok === 1 ? 'Documento anexado' : `${ok} documentos anexados`);
  };
  $('#janela').append(i); i.click(); // dentro da janela: fora dela o navegador ignora o clique
};
acoes.abrirAnexo = async ({ id }) => {
  const a = S.anexos.find(x => x.id === id); if (!a) return;
  const w = window.open('', '_blank'); // aberta já no clique, senão o iPhone bloqueia
  try { const url = await db.linkAnexo(a); if (w) { w.opener = null; w.location = url; } else location.href = url; }
  catch (e) { w?.close(); aviso('erro', 'Não foi possível abrir', msgErro(e)); }
};
acoes.apagarAnexo = async ({ id, volta }) => {
  const a = S.anexos.find(x => x.id === id); if (!a) return;
  if (await confirmar({ titulo: 'Excluir este documento?', texto: `${a.nome} será apagado de vez.` })) {
    try { await db.apagarAnexo(a); aviso('ok', 'Documento excluído'); await tela.atualizar(); } catch (e) { aviso('erro', 'Não foi possível excluir', msgErro(e)); }
  }
  acoes[volta]({ id: a.alvo_id });
};
