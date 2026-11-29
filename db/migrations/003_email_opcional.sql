-- E-mail deixa de ser obrigatório (continua único quando informado)
ALTER TABLE inscricoes ALTER COLUMN email DROP NOT NULL;
