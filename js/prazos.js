// Cálculo de prazos, igual para ar-condicionado, filtro, extintor e dedetização.
export const AVISO_DIAS = 30;
export const dataLocal = s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
export const diasAte = (d, ref = hoje()) => Math.round((d - ref) / 864e5);

// 31/08 + 6 meses = 28/02 (e não 03/03)
export function somarMeses(d, n) {
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  r.setDate(Math.min(d.getDate(), new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate()));
  return r;
}

export function prazo(eq, ref = hoje()) {
  if (eq.status === 'desativado') return { estado: 'inativo', dias: null, prox: null, pct: 0 };
  const ult = dataLocal(eq.ultima_manutencao);
  const teste = dataLocal(eq.teste_hidrostatico);
  let prox = ult && somarMeses(ult, eq.periodicidade_meses || 6), motivo = '';
  // O teste hidrostático do extintor manda quando vence antes, ou quando está perto e não há recarga registrada
  if (teste && (prox ? teste < prox : diasAte(teste, ref) <= AVISO_DIAS)) { prox = teste; motivo = 'Teste hidrostático'; }
  if (!prox) return { estado: 'sem', dias: null, prox: null, pct: 0 };
  const dias = diasAte(prox, ref);
  const pct = ult && prox > ult ? Math.min(100, Math.max(0, (ref - ult) / (prox - ult) * 100)) : 100;
  return { estado: dias < 0 ? 'vencida' : dias <= AVISO_DIAS ? 'proxima' : 'emdia', dias, prox, pct, motivo };
}
export const textoDias = n => n == null ? 'Nenhum registro' : n < -1 ? `Venceu há ${-n} dias` : n === -1 ? 'Venceu ontem' : n === 0 ? 'Vence hoje' : n === 1 ? 'Vence amanhã' : `Em ${n} dias`;
