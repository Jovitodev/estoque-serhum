// node --test "testes/*.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { prazo, somarMeses, iso, dataLocal } from '../js/prazos.js';
const ref = dataLocal('2026-12-22'), p = e => prazo({ status: 'funcionando', periodicidade_meses: 6, ...e }, ref);

test('fim de mês não pula para o mês seguinte', () => {
  assert.equal(iso(somarMeses(dataLocal('2026-08-31'), 6)), '2027-02-28');
  assert.equal(iso(somarMeses(dataLocal('2026-07-09'), 6)), '2027-01-09');
});
test('estados', () => {
  assert.deepEqual([p({ ultima_manutencao: '2026-07-09' }).estado, p({ ultima_manutencao: '2026-07-09' }).dias], ['proxima', 18]);
  assert.equal(p({ ultima_manutencao: '2026-12-01' }).estado, 'emdia');
  assert.equal(p({ ultima_manutencao: '2026-06-21' }).estado, 'vencida');
  assert.equal(p({ ultima_manutencao: '2026-06-22' }).dias, 0);
  assert.equal(p({}).estado, 'sem');
  assert.equal(p({ status: 'desativado', ultima_manutencao: '2020-01-01' }).estado, 'inativo');
});
test('teste hidrostático manda quando vence antes', () => {
  assert.equal(p({ ultima_manutencao: '2026-12-01', teste_hidrostatico: '2026-12-10' }).estado, 'vencida');
  assert.equal(p({ ultima_manutencao: '2026-12-01', teste_hidrostatico: '2030-01-01' }).motivo, '');
  assert.equal(p({ teste_hidrostatico: '2030-01-01' }).estado, 'sem');
});
