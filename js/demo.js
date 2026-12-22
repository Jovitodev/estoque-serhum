// Banco de mentira para testar em localhost (?demo). Imita as regras de banco/instalar-estoque.sql.
const T = { est_itens: [], est_movimentos: [], inv_salas: [], inv_ar: [], inv_ar_manutencoes: [], est_equipamentos: [], est_servicos: [], est_fornecedores: [], est_anexos: [] };
try { const r = await fetch('dados-demo.json'); if (r.ok) Object.assign(T, await r.json()); } catch { /* começa vazio */ }
const quem = 'demo@localhost', copia = x => structuredClone(x), achar = (t, id) => T[t].find(x => x.id === id);
const erro = (message, code) => Object.assign(new Error(message), { code });

function sincronizar(t, s) {
  const ar = t === 'inv_ar_manutencoes', eq = achar(ar ? 'inv_ar' : 'est_equipamentos', ar ? s.ar_id : s.equipamento_id);
  if (!eq) return;
  if (ar) s.ar_codigo = eq.codigo; else { s.equipamento_codigo = eq.codigo; s.equipamento_tipo = eq.tipo; }
  if (s.situacao === 'realizado' && !(ar ? ['corretiva'] : ['corretiva', 'inspecao']).includes(s.tipo) && s.data > (eq.ultima_manutencao || '')) eq.ultima_manutencao = s.data;
}
const servico = t => t === 'inv_ar_manutencoes' || t === 'est_servicos';
export const db = {
  ler: async (t, k, desc) => copia(T[t]).sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (desc ? -1 : 1)).slice(0, 1000),
  criar: async (t, linhas) => copia([].concat(linhas).map(l => {
    const u = t === 'est_fornecedores' ? x => x.nome.toLowerCase() === l.nome.toLowerCase() : t === 'est_itens' ? x => x.categoria === l.categoria && x.nome.toLowerCase() === l.nome.toLowerCase() : x => l.codigo && x.codigo?.toLowerCase() === l.codigo.toLowerCase() && x.tipo === l.tipo;
    if (!servico(t) && T[t].some(u)) throw erro('duplicado', '23505');
    const n = { id: crypto.randomUUID(), ...(t === 'est_itens' ? { quantidade: 0 } : {}), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), created_by: quem, updated_by: quem, ...l };
    T[t].push(n); if (servico(t)) sincronizar(t, n); return n;
  })),
  mudar: async (t, id, c) => { const x = Object.assign(achar(t, id), c); if (servico(t)) sincronizar(t, x); return copia(x); },
  apagar: async (t, id) => {
    T[t] = T[t].filter(x => x.id !== id);
    for (const [f, k] of [['est_movimentos', 'item_id'], ['inv_ar_manutencoes', 'ar_id'], ['est_servicos', 'equipamento_id']]) T[f].forEach(x => { if (x[k] === id) x[k] = null; });
  },
  anexar: async (alvo, alvo_id, arq) => { T.est_anexos.push({ id: crypto.randomUUID(), alvo, alvo_id, nome: arq.name, caminho: URL.createObjectURL(arq), tamanho: arq.size, tipo: arq.type, created_by: quem, created_at: new Date().toISOString() }); },
  linkAnexo: async a => a.caminho,
  apagarAnexo: async a => { T.est_anexos = T.est_anexos.filter(x => x.id !== a.id); },
  movimentar: async (id, tipo, qtd, destino, motivo) => {
    const it = achar('est_itens', id), antes = it.quantidade, novo = tipo === 'entrada' ? antes + qtd : tipo === 'saida' ? antes - qtd : qtd;
    if (!(qtd > 0 || (qtd === 0 && tipo === 'ajuste'))) throw erro('Informe uma quantidade maior que zero.');
    if (novo < 0) throw erro(`Saldo insuficiente: há apenas ${antes} ${it.unidade} de ${it.nome}.`);
    T.est_movimentos.push({ id: T.est_movimentos.length + 1, item_id: id, item_nome: it.nome, categoria: it.categoria, unidade: it.unidade, tipo, quantidade: qtd, saldo_antes: antes, saldo_depois: novo, destino, motivo, created_by: quem, created_at: new Date().toISOString() });
    it.quantidade = novo; return copia(it);
  },
};
