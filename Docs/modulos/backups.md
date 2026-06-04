# Modulo: Backup e Restauracao

## Visao Geral

O modulo protege o banco local SQLite do Patrimonio360 por meio de backups manuais e automaticos. PostgreSQL fica documentado como evolucao futura; esta etapa opera sobre o banco atual configurado por `DATABASE_URL=file:...`.

## Acesso

- Rota: `/app/backups`
- API: `/api/backups`
- Permissao: somente `ADMIN`

## Funcionalidades

- Gerar backup manual pelo botao `Gerar Backup Agora`.
- Executar backup automatico diario enquanto a API estiver ativa.
- Armazenar arquivos em `apps/api/backups`, diretorio protegido e ignorado pelo Git.
- Listar historico com data, tipo, tamanho, status e usuario responsavel.
- Baixar, restaurar ou excluir backups.
- Ajustar horario e retencao automatica.

## Retencao

A retencao padrao preserva os ultimos `5` backups automaticos por orgao. Backups manuais nao entram na limpeza automatica e so sao removidos por acao administrativa.

## Restauracao

A restauracao exige confirmacao textual `RESTAURAR` e cria um backup `PRE_RESTORE` antes de substituir o banco atual. Como a restauracao troca o arquivo SQLite inteiro, recomenda-se reiniciar API e frontend apos concluir.

## Auditoria

Eventos registrados:

- `BACKUP_CREATE`
- `BACKUP_AUTOMATIC_CREATE`
- `BACKUP_RESTORE`
- `BACKUP_DELETE`
- `BACKUP_RETENTION_PURGE`
