import { createHash } from 'node:crypto';
import { consultarComCache } from '../repositories/cacheGeocodificacao.js';

const identificacao =
    'VigiaArboviroses/1.0 (+https://github.com/lorena-pereira/vigia_arboviroses)';

function normalizar(valor) {
    return String(valor ?? '')
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
}

function lerPonto(item) {
    const coordenadas = [item.lat, item.lon];
    if (
        coordenadas.some(
            (v) =>
                (typeof v !== 'string' && typeof v !== 'number') ||
                String(v).trim() === ''
        )
    ) {
        throw new Error('Coordenadas ausentes na resposta do Nominatim.');
    }
    const [latitude, longitude] = coordenadas.map(Number);
    if (
        !Number.isFinite(latitude) ||
        Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) ||
        Math.abs(longitude) > 180
    ) {
        throw new Error('Coordenadas inválidas na resposta do Nominatim.');
    }
    return {
        latitude: Number(latitude.toFixed(7)),
        longitude: Number(longitude.toFixed(7)),
    };
}

async function pesquisar(tipo, termos, corresponde) {
    if (!process.env.NOMINATIM_URL)
        throw new Error('Configure NOMINATIM_URL para geocodificar endereços.');
    const url = new URL(process.env.NOMINATIM_URL);
    url.search = new URLSearchParams({
        q: termos.filter(Boolean).join(', '),
        format: 'jsonv2',
        addressdetails: '1',
        countrycodes: 'br',
        limit: '5',
    }).toString();
    const chave = createHash('sha256')
        .update(JSON.stringify([tipo, url.href, termos]))
        .digest('hex');
    return consultarComCache(chave, async () => {
        const resposta = await fetch(url, {
            headers: {
                'User-Agent': identificacao,
                'Accept-Language': 'pt-BR',
            },
            signal: AbortSignal.timeout(10000),
            redirect: 'error',
        });
        if (!resposta.ok)
            throw new Error(
                `Nominatim indisponível (HTTP ${resposta.status}).`
            );
        const itens = await resposta.json();
        if (!Array.isArray(itens))
            throw new Error('Resposta inesperada do Nominatim.');
        for (const item of itens) {
            if (!item?.address || !item.addresstype)
                throw new Error('Resposta incompleta do Nominatim.');
            if (corresponde(item)) return lerPonto(item);
        }
        return null;
    });
}

export async function geocodificarEndereco(endereco) {
    const municipio = normalizar(endereco.municipio);
    const uf = normalizar(endereco.uf);
    const bairro = normalizar(endereco.bairro_nome);
    const rua = normalizar(endereco.logradouro);
    const numero = normalizar(endereco.numero);
    const semPonto = {
        situacao: 'NAO_LOCALIZADO',
        latitude: null,
        longitude: null,
    };
    if (!municipio) return semPonto;

    function naLocalidade(dados) {
        const cidade =
            dados.city || dados.town || dados.village || dados.municipality;
        return (
            normalizar(cidade) === municipio &&
            (!uf || normalizar(dados['ISO3166-2-lvl4']) === 'br-' + uf)
        );
    }

    if (rua) {
        const ponto = await pesquisar(
            'endereco',
            [numero, rua, bairro, municipio, uf, 'brasil'],
            (item) => {
                const dados = item.address;
                if (!naLocalidade(dados) || normalizar(dados.road) !== rua)
                    return false;
                const bairros = [
                    dados.suburb,
                    dados.neighbourhood,
                    dados.quarter,
                    dados.city_district,
                ]
                    .filter(Boolean)
                    .map(normalizar);
                if (bairro && bairros.length && !bairros.includes(bairro))
                    return false;
                if (numero) return normalizar(dados.house_number) === numero;
                return ['road', 'street', 'pedestrian'].includes(
                    item.addresstype
                );
            }
        );
        if (ponto) return { situacao: 'LOCALIZADO', ...ponto };
    }
    if (bairro) {
        const ponto = await pesquisar(
            'bairro',
            [bairro, municipio, uf, 'brasil'],
            (item) =>
                naLocalidade(item.address) &&
                normalizar(item.name) === bairro &&
                [
                    'suburb',
                    'neighbourhood',
                    'quarter',
                    'city_district',
                    'borough',
                ].includes(item.addresstype)
        );
        if (ponto) return { situacao: 'APROXIMADO', ...ponto };
    }
    return semPonto;
}
