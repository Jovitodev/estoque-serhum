import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

// http://localhost:5190/?demo abre sem login, com dados só na memória. Não existe no site publicado.
export const DEMO = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('demo');
export const sb = DEMO ? null : window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

export const S = { usuario: null, itens: [], movs: [], salas: [], equip: [], servs: [], forn: [], anexos: [], v2: true, carregadoEm: 0 };

const ok = ({ data, error }) => { if (error) throw error; return data; };
export const db = DEMO ? (await import('./demo.js')).db : {
  ler: async (t, ordem, desc = false) => ok(await sb.from(t).select('*').order(ordem, { ascending: !desc }).limit(1000)),
  criar: async (t, linhas) => ok(await sb.from(t).insert(linhas).select()),
  mudar: async (t, id, campos) => ok(await sb.from(t).update(campos).eq('id', id).select().single()),
  apagar: async (t, id) => ok(await sb.from(t).delete().eq('id', id)),
  // O arquivo vai para o espaço fechado "estoque"; se o registro falhar, o arquivo é retirado.
  anexar: async (alvo, alvoId, arq) => {
    const ext = (arq.name.match(/\.([a-z0-9]{1,5})$/i)?.[1] || 'bin').toLowerCase(), caminho = `${alvo}/${alvoId}/${crypto.randomUUID()}.${ext}`;
    ok(await sb.storage.from('estoque').upload(caminho, arq, { contentType: arq.type }));
    try { return ok(await sb.from('est_anexos').insert({ alvo, alvo_id: alvoId, nome: arq.name.slice(0, 120), caminho, tamanho: arq.size, tipo: arq.type }).select()); }
    catch (e) { await sb.storage.from('estoque').remove([caminho]); throw e; }
  },
  linkAnexo: async a => ok(await sb.storage.from('estoque').createSignedUrl(a.caminho, 120)).signedUrl,
  apagarAnexo: async a => { ok(await sb.storage.from('estoque').remove([a.caminho])); ok(await sb.from('est_anexos').delete().eq('id', a.id)); },
  movimentar: async (item, tipo, qtd, destino, motivo) => ok(await sb.rpc('est_movimentar', { p_item: item, p_tipo: tipo, p_quantidade: qtd, p_destino: destino, p_motivo: motivo })),
};

const natural = k => (a, b) => String(a[k]).localeCompare(String(b[k]), 'pt-BR', { numeric: true, sensitivity: 'base' });
// Tabelas de banco/anexos-fornecedores.sql: enquanto o arquivo não for rodado, o resto do sistema segue funcionando.
const opcional = async (t, ordem, desc) => { try { return await db.ler(t, ordem, desc); } catch (e) { if (!['PGRST205', '42P01'].includes(e.code)) throw e; S.v2 = false; return []; } };
export async function carregar() {
  S.v2 = true;
  const [itens, movs, salas, ar, arServ, eq, serv, forn, anexos] = await Promise.all([
    db.ler('est_itens', 'nome'), db.ler('est_movimentos', 'id', true), db.ler('inv_salas', 'nome'),
    db.ler('inv_ar', 'codigo'), db.ler('inv_ar_manutencoes', 'data', true),
    db.ler('est_equipamentos', 'codigo'), db.ler('est_servicos', 'data', true),
    opcional('est_fornecedores', 'nome'), opcional('est_anexos', 'created_at', true),
  ]);
  S.forn = forn.sort(natural('nome')); S.anexos = anexos;
  S.itens = itens.map(i => ({ ...i, quantidade: +i.quantidade, minimo: +i.minimo })).sort(natural('nome'));
  S.movs = movs;
  S.salas = salas.sort(natural('nome'));
  // Ar-condicionado vem das tabelas do Inventário; o resto, das tabelas do Estoque. "cat" diz qual é qual.
  S.equip = [...ar.map(a => ({ ...a, cat: 'ar' })), ...eq.map(e => ({ ...e, cat: e.tipo }))].sort(natural('codigo'));
  S.servs = [
    ...arServ.map(s => ({ ...s, cat: 'ar', eqId: s.ar_id, eqCod: s.ar_codigo })),
    ...serv.map(s => ({ ...s, cat: s.equipamento_tipo, eqId: s.equipamento_id, eqCod: s.equipamento_codigo })),
  ].sort((a, b) => String(b.data).localeCompare(String(a.data)));
  S.carregadoEm = Date.now();
}
export const sala = id => S.salas.find(s => s.id === id);
