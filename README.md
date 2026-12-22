# Estoque Serhum

PWA de estoque interno (limpeza, expediente, cozinha, peças) e de prazos de manutenção
(ar-condicionado, filtros, extintores e dedetização).

## Colocar no ar
1. **Banco:** no projeto Supabase `inventario-serhum`, abra SQL Editor, cole `banco/instalar-estoque.sql` e clique em Run. Só cria tabelas `est_*`.
2. **Site:** publique a pasta em um endereço HTTPS (ex.: GitHub Pages). Sem HTTPS o celular não instala o aplicativo.
   **Não envie `dados-demo.json`**: ele tem nomes e salas reais e só serve para teste local (pode apagar).

## Testar no computador
    node servir.mjs

- http://localhost:5190 usa o banco de verdade
- http://localhost:5190/?demo não pede login e não salva nada

Testes dos prazos: `node --test "testes/*.mjs"`

## Bom saber
- O login é o do Inventário. **Quem acessa o Estoque também acessa o Inventário**, porque a permissão é a mesma (`inv_is_admin`).
- Ar-condicionados e salas são as mesmas tabelas do Inventário: mudou em um, mudou no outro.
- A quantidade só muda por entrada, saída ou contagem, e cada uma fica no histórico com autor e data.
- `dados-demo.json` tem dados reais e não vai para o Git.
