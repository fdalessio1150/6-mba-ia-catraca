-- "Meus ingressos" busca os ingressos de uma conta e os ordena do mais recente ao mais antigo, sem varrer a tabela.
create index tickets_account_id_created_at_idx on tickets (account_id, created_at);
