-- Todo acesso ao banco, inclusive pelo psql, lê e compara datas no horário de Brasília (PRD A29).
-- Vale para as conexões abertas depois desta migração.
do $$
begin
  execute format('alter database %I set timezone to %L', current_database(), 'America/Sao_Paulo');
end
$$;
