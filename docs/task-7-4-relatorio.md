# Task 7.4 — Bloqueio de login persistente

Verificação: 30/11/2026.

- Card: https://trello.com/c/r1JAq5nW
- Base: `main` em `66b5109648a4fc29af03db51117b22549ebdb5fa`.
- Branch: `raiane/task-7-4-atualizada-30-11`.
- Situação: implementação e testes locais concluídos; publicação e checks/revisão do PR pendentes.

## Funcionamento

As falhas de autenticação e o prazo de bloqueio passam do Map em memória para a tabela `BloqueioLogin` no MySQL. Cada autenticação processada também é registrada em `TentativaLogin`, com login, referência ao usuário ativo quando encontrado, IP, sucesso/falha e horário. Senhas não são gravadas no histórico.

- Cinco falhas para o mesmo login bloqueiam o acesso por 15 minutos, inclusive com a senha correta.
- Reiniciar o servidor preserva tanto quatro falhas anteriores quanto um bloqueio já ativo.
- Um login correto antes do bloqueio zera o contador.
- Após o vencimento, o próximo erro começa uma nova contagem; a senha correta permite entrar.
- Tentar novamente durante o bloqueio registra a tentativa, sem prolongar o prazo.
- A rota `POST /login` aceita até 60 pedidos por IP em 15 minutos; o excesso recebe HTTP 429, JSON e cabeçalhos de limite/repetição. Outras rotas continuam disponíveis.

Uma transação com bloqueio de linha serializa pedidos do mesmo login e grava o estado junto do histórico. O prazo usa o relógio do MySQL. A comparação de login segue a collation do banco, assim como a tabela Usuario. Na configuração verificada, trocar maiúsculas/minúsculas não contorna o bloqueio.

Dados malformados, tipos inválidos e login maior que 50 caracteres são recusados antes da autenticação. Pedidos barrados pelo limite de IP não consultam o MySQL. O campo legado `TentativaLogin.email_tentado` recebe o login informado na tela.

## Adaptação à main atual

A migração é **005_bloqueio_login.sql**, preservando as migrations 001–004 que já estão no repositório. O script de preparação de banco e as proteções de teste atuais da equipe são reutilizados. Os testes novos usam contas próprias, para que os erros propositais não bloqueiem as contas usadas simultaneamente pelas suítes de permissões e notificações.

As demais operações de gestão de usuários foram preservadas. A consulta `buscarUsuarioAtivo` passa a aceitar a conexão da transação; evita requisitar outra conexão enquanto mantém uma linha bloqueada.

Este patch substitui o pacote da 7.4 preparado em 26/11. Não aplique os dois juntos. Não contém alterações da task 9.1.

## Verificação

Ambiente: Node.js 24.22.3 e MySQL Community 8.4.13, banco exclusivo com dados fictícios.

- **146 testes aprovados, 0 falhas, 0 ignorados**: 135 existentes e 11 acrescentados.
- Lint, formatação e `git diff --check`: aprovados.
- Testes HTTP de login, sessões, perfis, usuários e notificações preservados.
- Dois testes encerram o servidor e iniciam um novo processo Node: um confere quatro falhas preservadas; outro confere bloqueio ativo preservado.
- Doze pedidos simultâneos produzem quatro respostas 401 e oito respostas 429, mantendo o contador em cinco e os doze registros no histórico.
- Testes de vencimento, sucesso intermediário, conta inexistente/inativa, maiúsculas, dados malformados e rollback.
- Teste HTTP do limite por IP, inclusive cabeçalhos e disponibilidade de outra rota.
- Migração 005 e preparo do banco reaplicados sem erro.
- Patch aplicado em cópia limpa da base e suíte repetida com o mesmo resultado.

O vencimento é simulado alterando a data no banco de testes; não há espera real de 15 minutos. A reinicialização da aplicação é real, com processos distintos. A validação local usou MySQL nativo isolado; a execução via Docker/GitHub Actions depende da publicação do PR.

A auditoria das dependências de produção do backend apresentou zero alertas. A auditoria completa ainda aponta 18 alertas moderados nas ferramentas de desenvolvimento/Jest, já presentes no lockfile da base; nenhuma correção forçada fora do escopo foi aplicada.

## Como testar

Na raiz, com Docker Desktop em execução:

```powershell
docker compose -p vigia-task74-test -f docker-compose.test.yml run --rm --build test
```

O projeto Compose separado cria seu próprio MySQL temporário e usa somente contas fictícias. Ao terminar:

```powershell
docker compose -p vigia-task74-test -f docker-compose.test.yml down
```

O CI existente executa o mesmo arquivo de testes do Docker. Não rode a preparação de testes no banco compartilhado da equipe. Para executar fora do Docker, o helper exige `NODE_ENV=test`, `DB_NAME=vigia_arboviroses_test` e `DB_USER=vigia_test`, além de conexão ao banco exclusivo.

## Atualizar um banco de desenvolvimento existente

Com o `.env` normal da aplicação configurado na raiz:

```powershell
node backend/scripts/migrate-login-attempts.js
```

Execute antes de iniciar esta versão do servidor. O script só cria `BloqueioLogin`, com `CREATE TABLE IF NOT EXISTS`; pode ser repetido sem apagar dados. As tabelas `Usuario` e `TentativaLogin` da migration 001 precisam existir. Para um banco novo pelo Compose da aplicação, a pasta de migrations já é executada na primeira inicialização.

Não apague volumes para aplicar esta alteração e não use `test/setup-db.js` para atualizar um banco compartilhado.

## Limites e entrega

O bloqueio persistente é por login. O limite adicional por IP usa memória por processo e reinicia junto do servidor; uma implantação com vários servidores/proxy deve ajustar armazenamento compartilhado e identificação do IP conforme sua arquitetura. As sessões continuam com a implementação existente; sua persistência é escopo da 7.2.

Os quatro critérios técnicos do card foram atendidos nos testes locais. A conclusão da entrega compartilhada depende de publicar a branch, conferir os checks e cumprir a revisão/integração do grupo. Este relatório não declara que a mudança já está na main.
