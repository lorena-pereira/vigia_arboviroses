# Protótipo 6.5.2 — leitura de XLSX e DBF

Este protótipo compara bibliotecas de leitura dos formatos XLSX e DBF antes da implementação da importação na Sprint 7 (atividade 7.2.2).

Todos os dados gerados são fictícios.

## Requisitos

- Node.js 18 ou superior.
- npm.
- Acesso à internet na primeira instalação.

## Execução

Execute os comandos dentro da pasta `prototipo-leitura`:

npm install
npm run gerar-amostras
npm start
npm test

## Amostras

O comando `npm run gerar-amostras` cria a pasta `amostras/` com:

- exemplo.xlsx e exemplo.dbf
- sem-registros.xlsx e sem-registros.dbf
- vazio.xlsx e vazio.dbf
- invalido.xlsx e invalido.dbf

As amostras contemplam:
- Dados textuais e numéricos.
- Nomes com acentuação.
- Datas.
- Campos vazios.
- Arquivos válidos sem registros.
- Arquivos vazios e inválidos.

## Bibliotecas comparadas

| Formato | Biblioteca | Objetivo |
|---|---|---|
| XLSX | ExcelJS | Verificar tipos e datas |
| XLSX | SheetJS | Comparar tipos e datas |
| DBF | dbffile | Verificar leitura e encoding |
| DBF | shapefile | Comparar leitura DBF |

## Encoding DBF

O protótipo configura `windows-1252` (CP1252) para os leitores DBF.

O gerador utiliza o language driver byte `0x03` e grava os caracteres de teste em codificação compatível com os caracteres utilizados nas amostras.

A codificação de arquivos reais do SINAN deverá ser confirmada com uma amostra oficial.

## Resultados

Os resultados e a justificativa da escolha das bibliotecas estão documentados em [RESULTADO.md](./RESULTADO.md).

Não considere uma biblioteca aprovada antes da execução dos testes.

## Estrutura

prototipo-leitura/
├── README.md
├── RESULTADO.md
├── package.json
├── src/
│   ├── gerar-amostras.js
│   ├── ler.js
│   └── ler.test.js
└── amostras/
