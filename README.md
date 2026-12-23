# Vigia Arboviroses

## Sobre o projeto

O Vigia Arboviroses é um sistema web desenvolvido para auxiliar
no monitoramento epidemiológico de arboviroses, permitindo o
gerenciamento de pacientes, usuários e notificações
epidemiológicas.

O projeto foi desenvolvido no contexto da disciplina de ACEX II,
do curso de Bacharelado em Sistemas de Informação do Instituto
Federal da Bahia (IFBA).

## Tecnologias utilizadas

- HTML, CSS e JavaScript
- Node.js 24
- Express.js 5
- MySQL 8.4
- Docker e Docker Compose
- Adminer
- Git e GitHub

## 1. Pré-requisitos

Antes de executar o sistema, certifique-se de possuir as seguintes
ferramentas instaladas:

- Git;
- Docker;
- Docker Compose V2.

Verifique se as ferramentas estão disponíveis executando:

```bash
git --version
docker --version
docker compose version
```

Não é necessário instalar o Node.js ou o MySQL diretamente no
computador, pois essas dependências serão disponibilizadas
pelos containers Docker.

## 2. Instalação

Clone o repositório:

```bash
git clone https://github.com/lorena-pereira/vigia_arboviroses.git
```

Acesse a pasta do projeto:

```bash
cd vigia_arboviroses
```

## 3. Configuração do ambiente

O projeto utiliza variáveis de ambiente para configurar a
conexão com o banco de dados, as portas dos serviços e a
segurança das sessões.

Crie um arquivo `.env` na raiz do projeto utilizando o arquivo
`.env.example` como modelo.

No Linux, macOS ou Git Bash:

```bash
cp .env.example .env
```

No Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Abra o arquivo `.env` em um editor de texto e configure as
seguintes variáveis:

```env
APP_PORT=3000
ADMINER_PORT=8080
DB_FORWARD_PORT=3307

DB_NAME=vigia_arboviroses
DB_USER=vigia_app
DB_PASSWORD=SUBSTITUA_POR_SENHA_LOCAL_FORTE
DB_ROOT_PASSWORD=SUBSTITUA_POR_OUTRA_SENHA_LOCAL_FORTE

SESSION_SECRET=SUBSTITUA_POR_SEQUENCIA_ALEATORIA_DE_32_OU_MAIS_CARACTERES

NOMINATIM_URL=
```

### Descrição das variáveis

| Variável | Descrição |
| --- | --- |
| `APP_PORT` | Porta de acesso à aplicação web. |
| `ADMINER_PORT` | Porta de acesso ao Adminer. |
| `DB_FORWARD_PORT` | Porta externa do MySQL. |
| `DB_NAME` | Nome do banco de dados. |
| `DB_USER` | Usuário utilizado pela aplicação. |
| `DB_PASSWORD` | Senha do usuário do banco de dados. |
| `DB_ROOT_PASSWORD` | Senha do administrador do MySQL. |
| `SESSION_SECRET` | Chave secreta utilizada nas sessões. |
| `NOMINATIM_URL` | URL do serviço de geocodificação, quando utilizado. |

Substitua as senhas de exemplo por senhas seguras e configure
uma chave de sessão aleatória com pelo menos 32 caracteres.

O arquivo `.env` contém informações sensíveis e não deve ser
enviado ao repositório.

## 4. Executando o sistema

Certifique-se de que o Docker esteja em execução.

Na raiz do projeto, execute:

```bash
docker compose up -d --build
```

Esse comando realizará automaticamente:

- A construção da imagem da aplicação;
- A instalação das dependências do back-end;
- A inicialização do MySQL;
- A criação da estrutura inicial do banco de dados em um volume novo;
- A inicialização do servidor da aplicação;
- A inicialização do Adminer.

A primeira execução poderá levar alguns minutos, pois será
necessário baixar as imagens e instalar as dependências.

Para verificar o estado dos containers, execute:

```bash
docker compose ps
```

## 5. Criando os usuários de demonstração

Após a inicialização dos containers, execute:

```bash
docker compose exec app npm run db:seed
```

Esse comando realiza o cadastramento dos usuários de
demonstração no banco de dados, permitindo testar os diferentes
perfis de acesso.

| Perfil | Login |
| --- | --- |
| Administrador | `admin` |
| Gestor | `111111` |
| Técnico de Vigilância | `1202255` |
| Endemias | `2202308` |

A senha inicial padrão das novas contas de demonstração é:

```text
Vigia123!
```

Essas credenciais devem ser utilizadas exclusivamente no
ambiente local de demonstração. Caso os usuários já existam,
suas senhas e seus perfis serão preservados.

## 6. Acessando o sistema

Com os containers em execução, abra o navegador e acesse:

```text
http://localhost:3000
```

Será exibida a tela de login, na qual poderão ser utilizadas
as credenciais de demonstração.

Caso a variável `APP_PORT` tenha sido alterada, utilize a porta
configurada no arquivo `.env`.

### Acesso ao banco de dados

Para visualizar e administrar o banco de dados pelo Adminer,
acesse:

```text
http://localhost:8080
```

Utilize as seguintes configurações:

| Campo | Valor |
| --- | --- |
| Sistema | MySQL |
| Servidor | `db` |
| Usuário | Valor de `DB_USER` |
| Senha | Valor de `DB_PASSWORD` |
| Banco de dados | Valor de `DB_NAME` |

## 7. Comandos úteis

Visualizar os logs da aplicação:

```bash
docker compose logs -f app
```

Visualizar os logs do banco de dados:

```bash
docker compose logs -f db
```

Reiniciar os serviços:

```bash
docker compose restart
```

Encerrar a execução do sistema:

```bash
docker compose down
```

Os dados do MySQL são mantidos em um volume Docker, permitindo
que sejam preservados após o encerramento dos containers.

Para executar novamente o sistema, utilize:

```bash
docker compose up -d
```

## 8. Solução de problemas

### A aplicação não está acessível

Verifique se os containers estão em execução:

```bash
docker compose ps
```

Caso algum serviço apresente problemas, consulte os logs:

```bash
docker compose logs
```

### Porta já está sendo utilizada

Altere a porta correspondente no arquivo `.env` e execute
novamente:

```bash
docker compose up -d
```

### Não é possível realizar o login

Verifique se o MySQL está em execução e se os usuários de
demonstração foram cadastrados por meio do comando:

```bash
docker compose exec app npm run db:seed
```

### Banco de dados de uma versão anterior

Caso esteja utilizando um banco de dados já inicializado em
uma versão anterior do projeto, aplique as migrações pendentes
disponíveis em `backend/database/migrations/`, respeitando sua
ordem numérica. Realize um backup antes de alterar um banco
existente.

## 9. Estrutura do projeto

```text
vigia_arboviroses/
├── backend/
│   ├── database/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── repositories/
│   │   ├── routes/
│   │   └── services/
│   ├── test/
│   └── server.js
├── frontend/
│   ├── css/
│   ├── html/
│   └── javascript/
├── config/
├── docs/
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── docker-compose.test.yml
└── README.md
```

O back-end é organizado em camadas, separando as
responsabilidades de roteamento, processamento das requisições,
regras de negócio e persistência dos dados.

O front-end é responsável pela interface e pela comunicação
com a API do sistema.
