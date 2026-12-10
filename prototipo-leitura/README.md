
# Protótipo de Leitura XLSX e DBF — Vigia Arboviroses

## 1. Objetivo

Este protótipo faz parte da atividade 6.5.2 do projeto ACEX II.

Seu objetivo é testar bibliotecas Node.js para leitura de arquivos XLSX e DBF, considerando a futura importação de dados do SINAN na Sprint 7.

## 2. Tecnologias utilizadas

- Node.js
- ExcelJS: leitura de arquivos XLSX.
- SheetJS: alternativa para comparação de arquivos XLSX.
- dbffile: leitura de arquivos DBF.

## 3. Estrutura

```text
prototipo-leitura/
├── amostras/
├── src/
│   ├── ler.js
│   └── gerar-amostras.js
├── package.json
├── README.md
└── RESULTADO.md
```

## 4. Como executar

É necessário ter o Node.js instalado.

Abra o terminal dentro da pasta prototipo-leitura.

### Instalar dependências

```bash
npm install
```

### Gerar arquivos de exemplo

```bash
npm run gerar-amostras
```

O comando gera:

- notificacoes.xlsx
- notificacoes.dbf
- vazio.xlsx
- vazio.dbf
- invalido.xlsx
- invalido.dbf

### Executar o protótipo

```bash
npm start
```

## 5. Dados utilizados

As amostras são fictícias e inspiradas em campos da Ficha de Notificação Individual do SINAN.

São utilizados campos como:

- Número da notificação;
- Data da notificação;
- Nome do paciente;
- Data de nascimento;
- Sexo;
- Cartão SUS;
- Nome da mãe;
- UF;
- Município;
- Bairro;
- Presença de exantema.

Nenhum dado pessoal real deve ser utilizado nos testes.

## 6. Critérios de comparação

As bibliotecas são avaliadas considerando:

1. Capacidade de leitura;
2. Preservação de caracteres acentuados;
3. Reconhecimento de datas;
4. Tratamento de campos vazios;
5. Comportamento diante de arquivos inválidos;
6. Quantidade de registros recuperados;
7. Facilidade de integração com Node.js.

## 7. Importância para a Sprint 7

Os resultados deste protótipo servirão de referência para a escolha das bibliotecas utilizadas no processo de upload e importação dos arquivos do SINAN.

O protótipo não realiza importação de dados reais nem grava registros no banco de dados principal.
