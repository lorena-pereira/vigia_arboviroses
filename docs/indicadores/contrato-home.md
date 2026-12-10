# Contrato esperado para os gráficos da home

Os gráficos da home consomem uma série agregada, sem dados identificáveis, pela rota:

```http
GET /api/indicadores/serie-semanal
```

Os filtros opcionais `ano_referencia` e `ano_comparacao` permitem selecionar os dois anos exibidos. Sem filtros, a rota deve escolher os anos mais recentes com dados. A resposta precisa incluir:

```json
{
  "success": true,
  "anos_disponiveis": [2026, 2025],
  "ano_referencia": 2026,
  "ano_comparacao": 2025,
  "series": [
    {
      "ano": 2026,
      "semanas": [
        {
          "semana_epidemiologica": 1,
          "casos": 12,
          "incidencia_por_100_mil": 5.2
        }
      ]
    }
  ],
  "variacao_percentual": {
    "casos": 15.3,
    "incidencia": 9.8
  },
  "avisos": []
}
```

`series` deve conter uma entrada por ano solicitado. A série de semanas pode ser vazia quando não houver dados; a rota deve responder com sucesso para que a home exiba a mensagem de ausência de dados. `variacao_percentual` aceita `null` quando não houver base válida. `avisos` pode informar, por exemplo, que existem bairros sem população cadastrada e que a incidência deles não foi calculada.

O endpoint e as regras de elegibilidade pertencem à subtask 5.2. Este documento registra o formato esperado pela interface da subtask 5.4 para permitir a integração entre as duas entregas.
