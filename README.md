# Vigia Arboviroses

Sistema web para monitoramento epidemiológico de arboviroses.

## Backend

O backend utiliza Node.js (ES Modules), Express 5 e MySQL 8.4. A persistência é organizada em camadas:

`routes → controllers → services → repositories → MySQL`

### Configuração e execução com Docker

1. Copie `.env.example` para `.env` na raiz do repositório.
2. Altere as senhas e o segredo de sessão para valores locais seguros.
3. Suba os serviços:

```bash
docker compose up -d --build
```

O MySQL executa automaticamente a migração inicial ao criar o volume pela primeira vez.

### Instalar dependências localmente

```bash
cd backend
npm install
```

Configure `backend/.env` para desenvolvimento local, com `DB_HOST=127.0.0.1` e `DB_PORT=3307` se o MySQL estiver sendo acessado pela porta publicada no Compose. Para o backend executando dentro do Compose, use `DB_HOST=db` e `DB_PORT=3306`.

### Contas de demonstração

Com o MySQL local iniciado e as migrações aplicadas, execute na raiz do repositório:

```bash
docker compose exec app npm run db:seed
```

Para um backend executado fora do Docker, configure o banco no `.env` da raiz e rode `NODE_ENV=development npm --prefix backend run db:seed`.

| Perfil | Login |
| --- | --- |
| Administrador | `admin` |
| Gestor | `111111` |
| Técnico de Vigilância | `1202255` |
| Endemias | `2202308` |

A senha inicial das novas contas é `Vigia123!`. Para definir outra senha, passe `DEMO_PASSWORD` ao processo do seed. O MySQL guarda o hash bcrypt. A carga preserva os usuários que já têm esses logins, inclusive suas senhas e perfis. Use essas contas no ambiente local de demonstração.

### Geocodificação de endereços (7.3.1)

Configure `NOMINATIM_URL` no `.env` com a URL completa de pesquisa da instância Nominatim destinada ao projeto, incluindo `/search`. Em bancos já inicializados, aplique `backend/database/migrations/006_cache_geocodificacao.sql`. Para endereços residenciais de pacientes, use uma instância autorizada a processar esses dados. O serviço público proíbe o envio de dados pessoais e restringe processamento em lote. [Política do Nominatim](https://operations.osmfoundation.org/policies/nominatim/)

O backend expõe a função `geocodificarEndereco` em `src/services/geocodificacao.js`. Ela recebe `logradouro`, `numero`, `bairro_nome`, `municipio` e `uf` no formato do cadastro de pacientes. Use o município para contextualizar a pesquisa. O retorno tem os campos `situacao`, `latitude` e `longitude`.

| Situação | Significado |
| --- | --- |
| `LOCALIZADO` | A via corresponde e, quando informado, o número também. |
| `APROXIMADO` | O endereço ficou sem correspondência e o Nominatim devolveu o ponto representativo do bairro no município. |
| `NAO_LOCALIZADO` | Nenhum dos dois foi localizado ou faltaram dados para pesquisar. As coordenadas são nulas. |

As consultas ao provedor são identificadas e espaçadas em pelo menos um segundo. O cache MySQL guarda coordenadas e buscas sem resultado usando uma chave derivada da consulta. Falhas do provedor geram erro e permitem uma nova tentativa. As subtasks 7.3.2 e 7.3.3 podem consumir esse retorno para gravar a situação no endereço e acionar o serviço após a importação. Para dados do OpenStreetMap, exiba a atribuição [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) ao apresentar as coordenadas.

### Testes

```bash
docker compose -f docker-compose.test.yml run --rm --build test
docker compose -f docker-compose.test.yml down
```

Execute os comandos na raiz do repositório com o Docker em execução. O Compose aguarda o MySQL 8.4, aplica o schema e cria contas fictícias antes de rodar a suíte. O banco roda sem portas publicadas e seus dados são descartados ao encerrar o ambiente de testes. O GitHub Actions executa a suíte com o mesmo Compose.

Para verificar rapidamente as regras de validação de notificações, execute o comando abaixo na raiz do repositório. Ele exige apenas o Node.js.

```bash
node --test backend/test/dados-notificacao.test.js
```

### API de notificações

O Técnico de Vigilância usa o cookie de sessão retornado por `POST /login` para acessar `/api/notificacoes`.

- `POST /api/notificacoes` grava a notificação e retorna HTTP 201 com o objeto em `notificacao`. Informe um número SINAN único e IDs de paciente, agravo e unidade existentes no MySQL.
- `GET /api/notificacoes` retorna o array `notificacoes`, com os registros mais recentes por ID primeiro. Use `pagina` e `limite` para navegar. Os padrões são página 1 e 50 registros, com limite máximo de 100.

```json
{
    "numero_sinan": "000123",
    "paciente_id": 1,
    "agravo_id": 1,
    "unidade_id": 1,
    "data_notificacao": "2025-01-02",
    "data_1_sintoma": "2024-12-31"
}
```

O MySQL calcula a semana e o ano epidemiológico a partir de `data_1_sintoma`. Quando essa data está ausente, os campos epidemiológicos retornam `null`.

Use em `paciente_id` o ID devolvido em `paciente.id` por `POST /api/pacientes`.

Em um banco já inicializado, aplique os arquivos pendentes de `backend/database/migrations` em ordem numérica antes de subir a API, incluindo `007_prontuario_notificacao.sql`. Um volume novo do MySQL recebe as migrações automaticamente pelo Compose.

O Técnico de Vigilância acessa a ficha pelo menu **Notificações**. Para criar um caso, informe o ID de um paciente já cadastrado no MySQL. Para reabrir, use o ID da ficha ou o endereço `/notificacao.html?id=123`. O campo opcional `prontuario` guarda as anotações do técnico sobre o caso.

### API de notificações

As rotas abaixo exigem sessão de **Técnico de Vigilância**. A resposta de criação, consulta individual e edição contém `{ success, notificacao }` com os dados completos do caso.

| Método e rota | Operação |
| --- | --- |
| `GET /api/notificacoes` | Listar resumos com `pagina` e `limite`. |
| `GET /api/notificacoes/referencias` | Obter os IDs e nomes de agravos e unidades para o formulário. |
| `GET /api/notificacoes/:id` | Abrir o caso com seus exames. |
| `POST /api/notificacoes` | Criar caso. Campos obrigatórios: `numero_sinan`, `paciente_id`, `agravo_id`, `unidade_id` e `data_notificacao`. |
| `PATCH /api/notificacoes/:id` | Alterar os campos enviados. Omissões preservam os valores atuais. |

Campos opcionais incluem `data_1_sintoma`, `data_investigacao`, `data_encerramento`, `uf`, `municipio`, `endereco_id`, `unidade_acompanhamento_id`, `hospitalizado`, `gestante`, `escolaridade`, `evolucao_caso`, `classificacao_final`, `criterio_confirmacao`, `sinais_alarme`, `sinais_gravidade` e `exames`. As datas usam `AAAA-MM-DD`. Os campos de sinais aceitam listas de textos para dengue.

Para confirmar um caso, envie a classificação do agravo (`DENGUE`, `DENGUE_COM_SINAIS_DE_ALARME`, `DENGUE_GRAVE`, `CHIKUNGUNYA` ou `ZIKA`) e o critério `LABORATORIAL` ou `CLINICO_EPIDEMIOLOGICO`. Para descartar, envie `classificacao_final: "DESCARTADO"` e `criterio_confirmacao: null`. Casos ainda sem classificação retornam `status: null` conforme a decisão da Sprint 7 de retirar “provável”. O servidor calcula `status` e os campos epidemiológicos.

O campo `exames`, quando enviado, representa a lista completa desejada. Envie `id` e `tipo_exame` para manter ou editar um exame existente, ou apenas `tipo_exame` e os campos opcionais para adicionar um novo. Omitir `exames` preserva a lista, e enviar `[]` a limpa. Cada exame pode conter `data_solicitacao`, `data_coleta`, `data_resultado`, `resultado`, `numero_requisicao_gal`, `situacao_exame` e `observacao`. A atualização do caso e dos exames ocorre em uma única transação.

Na listagem, combine filtros em `GET /api/notificacoes`. A resposta inclui
`total` de casos com os filtros aplicados, mesmo quando a página não tem resultados.
Para limpar os filtros, faça uma nova requisição sem esses parâmetros e volte à página 1.

| Parâmetros | Aplicação |
| --- | --- |
| `bairro_id` | Bairro do endereço da notificação, com o bairro do paciente como alternativa quando o primeiro não está cadastrado. |
| `unidade_id`, `agravo_id` | Unidade notificadora e agravo, por ID. |
| `data_inicio`, `data_fim` | Período inclusivo pela data da notificação, no formato `AAAA-MM-DD`. |
| `idade_min`, `idade_max` | Idade em anos completos na data da notificação, entre 0 e 150. Casos sem data de nascimento ficam fora ao usar esse filtro. |
| `semana_epidemiologica`, `ano_epidemiologico` | Semana (1 a 53) e ano epidemiológico calculados pela data dos primeiros sintomas. |
| `status` | `CONFIRMADO`, `DESCARTADO` ou `SEM_CLASSIFICACAO` (casos cujo status é `null`). |
A tela envia apenas os campos alterados. Ao editar, usa o `ETag` do caso no cabeçalho `If-Match`. Se alguém já alterou a ficha, a API responde com HTTP 412 e o formulário mantém os dados digitados. Ao integrar a reimportação (7.1.3), uma atualização sem novos dados manuais deve omitir `prontuario` e `exames` para preservar os complementos existentes.

## Arquitetura do backend

- `src/routes`: definição de endpoints.
- `src/controllers`: tratamento HTTP e respostas.
- `src/services`: regras de negócio e validações.
- `src/repositories`: consultas SQL.
- `src/config/db.js`: pool compartilhado `mysql2/promise`.
- `database/migrations`: estrutura inicial das tabelas.

## Usuários e pacientes

As contas e os novos cadastros de pacientes usam o MySQL. O cadastro grava na tabela `Paciente` e devolve HTTP 201 com o ID em `paciente.id`.

As rotas `/api/pacientes` exigem sessão autenticada com perfil `tecnico_vigilancia`, conforme a diretriz de acesso restrito aos dados identificáveis de pacientes descrita na matriz de permissões. Os campos da tabela inicial são nome, CPF, CNS, telefone e data de nascimento; confirme o modelo de dados oficial antes de ampliar a migração.

## Rotas atuais

- `POST /login`: autenticação.
- `GET /api/session`: validação da sessão.
- `POST /logout`: encerramento da sessão.
- `POST /api/pacientes`: cadastro restrito ao perfil Técnico de Vigilância.

## Segurança

- Senhas de usuários armazenadas como hash scrypt, nunca em texto puro.
- Credenciais reais ficam no `.env`, que não deve ser versionado.
- A aplicação não registra dados pessoais de pacientes em logs.
- O acesso aos dados identificáveis de pacientes é restrito ao perfil técnico autorizado.

## Cadastro de pacientes (interface)

A tela de cadastro envia os dados para `POST /api/pacientes`. Nome, data de nascimento e sexo são obrigatórios. CPF e CNS são opcionais e passam por validação quando informados. Dados inválidos retornam HTTP 400 e documentos duplicados retornam HTTP 409. Quando informados, endereço e telefone são gravados na mesma transação do paciente.

A página é acessada pelo menu **Pacientes → Cadastrar Paciente**. O endpoint continua protegido pelo perfil Técnico de Vigilância.

## Documentação do projeto

A documentação do Vigia Arboviroses está organizada na pasta `docs/`, separada por finalidade.

### Infraestrutura

- [Guia de configuração Docker](docs/infraestrutura/README_DOCKER.md)

### Tarefas de desenvolvimento

- [Task 3 — Integração MySQL](docs/tarefas/TASK_3_INTEGRACAO_MYSQL.md)
- [Tasks 4 e 5 — Camadas do sistema](docs/tarefas/TASKS_4_E_5_CAMADAS.md)
- [Task 6 — Validação de pacientes](docs/tarefas/TASK_6_VALIDACAO_PACIENTES.md)

### Relatórios de entregas

- [Relatório geral de entregas](docs/entregas/RELATORIO_GERAL_ENTREGAS.md)
- [Resultado da Task 6.9.3](docs/entregas/RESULTADO_TASK_6_9_3.md)

### Organização

- `backend/`: API, autenticação, regras de negócio e testes.
- `frontend/`: páginas, estilos e scripts da interface.
- `config/`: arquivos de configuração.
- `docs/`: documentação técnica, tarefas e relatórios.
- `.github/workflows/`: automações do GitHub Actions.

A listagem usa `GET /api/pacientes` com `pagina` (padrão 1), `limite`
(padrão 50, máximo 100) e `busca` por nome, CPF ou CNS. Os filtros
`cpf` e `cns` fazem busca exata. A resposta informa `tem_proxima_pagina`.
Use `GET /api/pacientes/:id` para consultar o cadastro e
`PUT /api/pacientes/:id` para editar com as mesmas validações de criação.
Omissões de telefone e endereço preservam os valores atuais.
