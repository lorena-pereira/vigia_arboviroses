document.addEventListener('DOMContentLoaded', () => {
    const endpoint = '/api/indicadores/serie-semanal';
    const referenciaSelect = document.getElementById('ano-referencia');
    const comparacaoSelect = document.getElementById('ano-comparacao');
    const atualizarButton = document.getElementById('atualizar-indicadores');
    const statusElement = document.getElementById('indicadores-status');
    const casosStatus = document.getElementById('casos-status');
    const incidenciaStatus = document.getElementById('incidencia-status');
    const variacaoStatus = document.getElementById('variacao-status');
    const casosCanvas = document.getElementById('casos-chart');
    const incidenciaCanvas = document.getElementById('incidencia-chart');

    if (
        !referenciaSelect ||
        !comparacaoSelect ||
        !atualizarButton ||
        !statusElement ||
        !casosCanvas ||
        !incidenciaCanvas
    ) {
        return;
    }

    let casosChart;
    let incidenciaChart;
    let carregando = false;
    let anosDisponiveis = [];

    const numeroOuNulo = (valor) => {
        if (valor === null || valor === undefined || valor === '') return null;
        const numero = Number(valor);
        return Number.isFinite(numero) ? numero : null;
    };

    const lerAno = (valor) => {
        const ano = Number(valor);
        return Number.isInteger(ano) && ano >= 1900 && ano <= 9999 ? ano : null;
    };

    const lerSerie = (serie) => {
        const ano = lerAno(serie?.ano);
        if (!ano || !Array.isArray(serie?.semanas)) return null;

        const semanas = new Map();
        serie.semanas.forEach((item) => {
            const semana = Number(item?.semana_epidemiologica);
            if (!Number.isInteger(semana) || semana < 1 || semana > 53) return;
            semanas.set(semana, {
                casos: numeroOuNulo(item?.casos),
                incidencia: numeroOuNulo(item?.incidencia_por_100_mil),
            });
        });

        return { ano, semanas };
    };

    const preencherAnos = (select, anos, selecionado) => {
        const anoAnterior = Number(select.value);
        select.replaceChildren();

        anos.forEach((ano) => {
            const option = document.createElement('option');
            option.value = String(ano);
            option.textContent = String(ano);
            select.appendChild(option);
        });

        const anoEscolhido = anos.includes(Number(selecionado))
            ? Number(selecionado)
            : anos.includes(anoAnterior)
              ? anoAnterior
              : anos[0];

        if (anoEscolhido !== undefined) select.value = String(anoEscolhido);
        select.disabled = anos.length === 0;
    };

    const obterDadosDoAno = (series, ano, chave) => {
        const serie = series.find((item) => item.ano === Number(ano));
        if (!serie) return [];
        return [...serie.semanas.entries()]
            .sort(([semanaA], [semanaB]) => semanaA - semanaB)
            .map(([semana, valores]) => ({ semana, valor: valores[chave] }));
    };

    const temValores = (dados) => dados.some((item) => item.valor !== null);

    const formatarValor = (valor, casasDecimais = 0) =>
        new Intl.NumberFormat('pt-BR', {
            maximumFractionDigits: casasDecimais,
            minimumFractionDigits: 0,
        }).format(valor);

    const formatarVariacao = (valor) => {
        const numero = numeroOuNulo(valor);
        if (numero === null) return 'sem base de comparação';
        const sinal = numero > 0 ? '+' : '';
        return `${sinal}${formatarValor(numero, 1)}%`;
    };

    const destruirGrafico = (grafico) => {
        if (grafico) grafico.destroy();
    };

    const montarGrafico = ({
        canvas,
        graficoAtual,
        series,
        anoReferencia,
        anoComparacao,
        chave,
        unidade,
        corReferencia,
        corComparacao,
    }) => {
        const dadosReferencia = obterDadosDoAno(series, anoReferencia, chave);
        const dadosComparacao = obterDadosDoAno(series, anoComparacao, chave);
        const semanas = [
            ...new Set([
                ...dadosReferencia.map((item) => item.semana),
                ...dadosComparacao.map((item) => item.semana),
            ]),
        ].sort((a, b) => a - b);

        if (!temValores(dadosReferencia) && !temValores(dadosComparacao)) {
            destruirGrafico(graficoAtual);
            return { grafico: null, semanasComDados: false };
        }

        const mapearSemana = (dados) =>
            new Map(dados.map((item) => [item.semana, item.valor]));
        const valoresReferencia = mapearSemana(dadosReferencia);
        const valoresComparacao = mapearSemana(dadosComparacao);

        destruirGrafico(graficoAtual);
        const grafico = new window.Chart(canvas, {
            type: 'line',
            data: {
                labels: semanas.map(
                    (semana) => `SE ${String(semana).padStart(2, '0')}`
                ),
                datasets: [
                    {
                        label: String(anoReferencia),
                        data: semanas.map(
                            (semana) => valoresReferencia.get(semana) ?? null
                        ),
                        borderColor: corReferencia,
                        backgroundColor: corReferencia,
                        pointRadius: 2,
                        pointHoverRadius: 5,
                        borderWidth: 2,
                        tension: 0.25,
                        spanGaps: false,
                    },
                    ...(anoComparacao
                        ? [
                              {
                                  label: String(anoComparacao),
                                  data: semanas.map(
                                      (semana) =>
                                          valoresComparacao.get(semana) ?? null
                                  ),
                                  borderColor: corComparacao,
                                  backgroundColor: corComparacao,
                                  pointRadius: 2,
                                  pointHoverRadius: 5,
                                  borderWidth: 2,
                                  borderDash: [6, 4],
                                  tension: 0.25,
                                  spanGaps: false,
                              },
                          ]
                        : []),
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'bottom' },
                    tooltip: {
                        callbacks: {
                            label(context) {
                                if (context.parsed.y === null) return null;
                                return `${context.dataset.label}: ${formatarValor(context.parsed.y, 2)} ${unidade}`;
                            },
                        },
                    },
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Semana epidemiológica',
                        },
                    },
                    y: {
                        beginAtZero: true,
                        title: { display: true, text: unidade },
                        ticks: {
                            callback(valor) {
                                return formatarValor(valor, 2);
                            },
                        },
                    },
                },
            },
        });

        return { grafico, semanasComDados: true };
    };

    const atualizarGraficos = (payload, series) => {
        const anoReferencia = Number(payload.ano_referencia);
        const anoComparacao = lerAno(payload.ano_comparacao);
        const anoTemDados = (ano) => series.some((item) => item.ano === ano);
        const referencia = anoTemDados(anoReferencia)
            ? anoReferencia
            : series[0]?.ano;
        const comparacao =
            anoComparacao &&
            anoComparacao !== referencia &&
            anoTemDados(anoComparacao)
                ? anoComparacao
                : null;

        casosChart = montarGrafico({
            canvas: casosCanvas,
            graficoAtual: casosChart,
            series,
            anoReferencia: referencia,
            anoComparacao: comparacao,
            chave: 'casos',
            unidade: 'casos',
            corReferencia: '#2563eb',
            corComparacao: '#7c3aed',
        }).grafico;
        incidenciaChart = montarGrafico({
            canvas: incidenciaCanvas,
            graficoAtual: incidenciaChart,
            series,
            anoReferencia: referencia,
            anoComparacao: comparacao,
            chave: 'incidencia',
            unidade: 'por 100 mil habitantes',
            corReferencia: '#0f766e',
            corComparacao: '#f97316',
        }).grafico;

        const semCasos = !casosChart;
        const semIncidencia = !incidenciaChart;
        if (casosStatus) {
            casosStatus.textContent = semCasos
                ? 'Não há dados de casos para os anos selecionados.'
                : '';
        }
        if (incidenciaStatus) {
            incidenciaStatus.textContent = semIncidencia
                ? 'Não há dados de incidência para os anos selecionados.'
                : '';
        }

        const variacao = payload.variacao_percentual || {};
        if (variacaoStatus) {
            variacaoStatus.textContent = comparacao
                ? `Variação de casos: ${formatarVariacao(variacao.casos)}. Variação da incidência: ${formatarVariacao(variacao.incidencia)}. Comparação: ${referencia} em relação a ${comparacao}.`
                : 'Não há outro ano com dados para comparação.';
        }

        const avisos = Array.isArray(payload.avisos)
            ? payload.avisos.filter((aviso) => typeof aviso === 'string')
            : [];
        statusElement.textContent = avisos.length
            ? avisos.join(' ')
            : semCasos && semIncidencia
              ? 'Não há dados para exibir nos anos selecionados.'
              : 'Indicadores atualizados.';
    };

    const carregarIndicadores = async ({ preservarSelecao = true } = {}) => {
        if (carregando || !window.apiFetch) return;
        carregando = true;
        atualizarButton.disabled = true;
        referenciaSelect.disabled = true;
        comparacaoSelect.disabled = true;
        atualizarButton.setAttribute('aria-busy', 'true');
        statusElement.textContent = 'Carregando indicadores...';

        const anoReferenciaAtual = preservarSelecao
            ? lerAno(referenciaSelect.value)
            : null;
        const anoComparacaoAtual = preservarSelecao
            ? lerAno(comparacaoSelect.value)
            : null;
        const query = new URLSearchParams();
        if (anoReferenciaAtual) {
            query.set('ano_referencia', String(anoReferenciaAtual));
        }
        if (anoComparacaoAtual && anoComparacaoAtual !== anoReferenciaAtual) {
            query.set('ano_comparacao', String(anoComparacaoAtual));
        }

        try {
            const url = query.size ? `${endpoint}?${query}` : endpoint;
            const { response, data } = await window.apiFetch(url);
            if (!response.ok || !data?.success || !Array.isArray(data.series)) {
                throw new Error(
                    data?.message || 'Não foi possível carregar os indicadores.'
                );
            }

            const series = data.series.map(lerSerie).filter(Boolean);
            anosDisponiveis = [
                ...new Set([
                    ...(Array.isArray(data.anos_disponiveis)
                        ? data.anos_disponiveis.map(lerAno).filter(Boolean)
                        : []),
                    ...series.map((item) => item.ano),
                ]),
            ].sort((a, b) => b - a);

            preencherAnos(
                referenciaSelect,
                anosDisponiveis,
                data.ano_referencia ?? anoReferenciaAtual
            );
            preencherAnos(
                comparacaoSelect,
                anosDisponiveis,
                data.ano_comparacao ?? anoComparacaoAtual ?? anosDisponiveis[1]
            );
            comparacaoSelect.disabled = anosDisponiveis.length < 2;

            if (!window.Chart) {
                throw new Error('Não foi possível exibir os gráficos.');
            }

            atualizarGraficos(data, series);
        } catch (error) {
            destruirGrafico(casosChart);
            destruirGrafico(incidenciaChart);
            casosChart = null;
            incidenciaChart = null;
            if (casosStatus) casosStatus.textContent = '';
            if (incidenciaStatus) incidenciaStatus.textContent = '';
            if (variacaoStatus) variacaoStatus.textContent = '';
            statusElement.textContent =
                'Não foi possível carregar os indicadores. Tente atualizar em instantes.';
            console.error(
                'Erro ao carregar indicadores epidemiológicos:',
                error
            );
        } finally {
            carregando = false;
            atualizarButton.disabled = false;
            referenciaSelect.disabled = anosDisponiveis.length === 0;
            comparacaoSelect.disabled = anosDisponiveis.length < 2;
            atualizarButton.removeAttribute('aria-busy');
        }
    };

    const atualizarSelecao = (selectAlterado) => {
        if (
            referenciaSelect.value &&
            referenciaSelect.value === comparacaoSelect.value &&
            selectAlterado === referenciaSelect
        ) {
            const outroAno = [...comparacaoSelect.options].find(
                (option) => option.value !== referenciaSelect.value
            );
            if (outroAno) comparacaoSelect.value = outroAno.value;
        }

        if (
            referenciaSelect.value &&
            referenciaSelect.value === comparacaoSelect.value &&
            selectAlterado === comparacaoSelect
        ) {
            const outroAno = [...referenciaSelect.options].find(
                (option) => option.value !== comparacaoSelect.value
            );
            if (outroAno) referenciaSelect.value = outroAno.value;
        }

        void carregarIndicadores();
    };

    atualizarButton.addEventListener('click', () => void carregarIndicadores());
    referenciaSelect.addEventListener('change', () =>
        atualizarSelecao(referenciaSelect)
    );
    comparacaoSelect.addEventListener('change', () =>
        atualizarSelecao(comparacaoSelect)
    );

    void carregarIndicadores({ preservarSelecao: false });
});
