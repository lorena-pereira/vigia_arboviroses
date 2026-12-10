
# RESULTADO — TASK 6.5.2
## Protótipo de leitura XLSX e DBF

Projeto: Vigia Arboviroses  
Disciplina: ACEX II  
Atividade: 6.5.2 — Protótipo de leitura

## 1. Objetivo

Desenvolver um protótipo capaz de ler arquivos XLSX e DBF utilizando Node.js, comparar bibliotecas disponíveis e identificar as alternativas mais adequadas para a futura importação de dados do SINAN.

## 2. Bibliotecas avaliadas

### XLSX — ExcelJS

Biblioteca utilizada para leitura das planilhas.

Pontos avaliados:
- Leitura de planilhas;
- Reconhecimento de datas;
- Preservação de acentos;
- Recuperação de linhas;
- Tratamento de planilhas vazias e inválidas.

### XLSX — SheetJS

Biblioteca utilizada como alternativa de comparação.

Pontos avaliados:
- Leitura de planilhas;
- Conversão de linhas para objetos JavaScript;
- Reconhecimento de datas;
- Preservação de acentos;
- Facilidade de processamento dos registros.

### DBF — dbffile

Biblioteca utilizada para leitura dos arquivos DBF.

Pontos avaliados:
- Identificação dos campos;
- Leitura dos registros;
- Recuperação de datas;
- Preservação de caracteres especiais;
- Tratamento de arquivos inválidos e vazios.

## 3. Amostras utilizadas

Foram preparados registros fictícios inspirados na Ficha de Notificação Individual do SINAN.

Os exemplos contemplam:
- Nomes com acentuação;
- Datas de nascimento;
- Datas de notificação;
- Informações de sexo;
- Identificação municipal;
- Informações de residência;
- Campos opcionais vazios.

Também foram previstos arquivos vazios e arquivos inválidos para verificar o tratamento de erros.

## 4. Resultados experimentais

Preencher esta seção após executar o protótipo.

| Critério | ExcelJS | SheetJS | dbffile |
|---|---|---|---|
| Leitura do formato | A verificar | A verificar | A verificar |
| Preservação de acentos | A verificar | A verificar | A verificar |
| Leitura de datas | A verificar | A verificar | A verificar |
| Campos vazios | A verificar | A verificar | A verificar |
| Arquivos inválidos | A verificar | A verificar | A verificar |

### Quantidade de registros

| Formato | Registros esperados |
|---|---:|
| XLSX | 4 |
| DBF | 4 |
| XLSX vazio | 0 |
| DBF vazio | 0 |

## 5. Recomendação técnica preliminar

Para o processamento dos arquivos XLSX, recomenda-se avaliar o ExcelJS como biblioteca principal, mantendo o SheetJS como alternativa de comparação.

Para os arquivos DBF, recomenda-se avaliar o dbffile.

A decisão definitiva deverá considerar os resultados efetivamente observados nos testes, especialmente a preservação de acentos, datas e compatibilidade com os arquivos utilizados pelo SINAN.

## 6. Conclusão

O protótipo estabelece uma base técnica para avaliar a leitura de arquivos XLSX e DBF no projeto Vigia Arboviroses.

A atividade contribui para a definição das tecnologias que poderão ser utilizadas na implementação do processo de upload e importação de dados na Sprint 7, atividade 7.2.2.

A integração definitiva deverá incluir validações de estrutura, consistência dos dados e tratamento de erros antes da persistência no banco de dados.
