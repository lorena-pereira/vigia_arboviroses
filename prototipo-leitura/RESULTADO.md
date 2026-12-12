# Resultado dos testes — Protótipo 6.5.2

## Ambiente

- Projeto: vigia-arboviroses.
- Node.js: registrar versão utilizada.
- Execução: pasta prototipo-leitura.
- Dados: exclusivamente fictícios.
- Encoding DBF configurado: windows-1252 (CP1252).

## Matriz de verificação

| Critério | ExcelJS | SheetJS | dbffile | shapefile |
|---|---|---|---|---|
| Tipos de dados | Pendente de execução | Pendente de execução | Pendente de execução | Pendente de execução |
| Acentuação | Pendente de execução | Pendente de execução | Pendente de execução | Pendente de execução |
| Datas | Pendente de execução | Pendente de execução | Pendente de execução | Pendente de execução |
| Campos vazios | Pendente de execução | Pendente de execução | Pendente de execução | Pendente de execução |
| Arquivo sem registros | Pendente de execução | Pendente de execução | Pendente de execução | Pendente de execução |
| Arquivo vazio | Pendente de execução | Pendente de execução | Pendente de execução | Pendente de execução |
| Arquivo inválido | Pendente de execução | Pendente de execução | Pendente de execução | Pendente de execução |

## Encoding DBF

O gerador configura o language driver byte 0x03 e utiliza
windows-1252 (CP1252) na leitura dos arquivos DBF.

A codificação dos arquivos reais do SINAN deverá ser
confirmada com uma amostra oficial representativa.

## Escolha das bibliotecas

A escolha definitiva ainda depende da execução dos testes.

Após a execução, registrar:

- XLSX: biblioteca escolhida e justificativa.
- DBF: biblioteca escolhida e justificativa.
- Tipos e datas efetivamente retornados.
- Resultado da leitura dos acentos.
- Tratamento dos campos vazios.
- Comportamento com arquivos inválidos.

## Comandos

Executar dentro de prototipo-leitura:

npm install
npm run gerar-amostras
npm start
npm test
