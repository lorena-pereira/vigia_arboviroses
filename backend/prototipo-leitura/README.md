# Protótipo 6.5.2 — Leitura de .xlsx e .dbf (Node.js)

Base para a importação do SINAN na Sprint 7 (7.2.2).

## Como rodar
```bash
npm install
npm run gerar   # cria amostras fictícias em ./amostras (exemplo, vazio, invalido; .xlsx e .dbf)
npm start       # lê todas as amostras com cada biblioteca e imprime tabela-resumo
npm start caminho/arquivo.dbf   # (opcional) lê um arquivo específico
npm test        # testes: leitura normal, arquivo vazio, arquivo inválido
```
Requer Node 18+ (testado a sintaxe no Node 22).

## Bibliotecas comparadas
| Formato | Biblioteca | Observação |
|---|---|---|
| .xlsx | exceljs | datas viram `Date`; API mais verbosa |
| .xlsx | xlsx (SheetJS) | leve; `cellDates: true` necessário p/ datas; versão do npm (0.18.5) está desatualizada |
| .dbf | dbffile | aceita `encoding`; campos `D` viram `Date` |
| .dbf | shapefile (`openDbf`) | aceita `encoding`; leitura por stream |

## Critérios avaliados (rodar `npm start` e preencher)
| Critério | exceljs | SheetJS | dbffile | shapefile |
|---|---|---|---|---|
| Tipos (número/texto) | _preencher_ | _preencher_ | _preencher_ | _preencher_ |
| Acentos (João / JOÃO / joão) | _preencher_ | _preencher_ | _preencher_ | _preencher_ |
| Datas | _preencher_ | _preencher_ | _preencher_ | _preencher_ |
| Arquivo vazio | _preencher_ | _preencher_ | _preencher_ | _preencher_ |
| Arquivo inválido | _preencher_ | _preencher_ | _preencher_ | _preencher_ |

## Biblioteca escolhida
_Preencher após a execução:_ .xlsx → ____ ; .dbf → ____.
Atenção ao SINAN real: arquivos DBF costumam vir em CP850/Latin1; confirmar o encoding com um arquivo real antes da 7.2.2.

## Observações
- Dados 100% fictícios.
- A checagem de acentos compara em minúsculas e normalizada (NFC), aceitando maiúsculas/minúsculas.
- Arquivos vazios (0 bytes), sem linhas ou inválidos geram mensagem de erro clara, sem derrubar o script.
