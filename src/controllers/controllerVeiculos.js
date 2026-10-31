const PROPULSOES = new Set(['combustao', 'hibrido', 'eletrico']);
const STATUS_PRODUCAO = new Set(['em_producao', 'descontinuado', 'fora_de_producao']);
const CAMPOS = new Set([
    'modelo',
    'tipo_propulsao',
    'ano_modelo',
    'autonomia_km',
    'capacidade_bateria_kwh',
    'preco_base',
    'status_producao'
]);
const CAMPOS_OBRIGATORIOS = ['modelo', 'tipo_propulsao', 'ano_modelo'];

function validarId(id) {
    const valor = Number(id);
    return Number.isSafeInteger(valor) && valor > 0 ? valor : null;
}

function validarVeiculo(dados, { parcial = false } = {}) {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        return 'O corpo da requisição deve ser um objeto JSON.';
    }

    const camposRecebidos = Object.keys(dados);
    const campoDesconhecido = camposRecebidos.find((campo) => !CAMPOS.has(campo));
    if (campoDesconhecido) {
        return `Campo não permitido: ${campoDesconhecido}.`;
    }

    if (camposRecebidos.length === 0) {
        return 'Informe ao menos um campo para o veículo.';
    }

    if (!parcial) {
        const campoAusente = CAMPOS_OBRIGATORIOS.find((campo) => !(campo in dados));
        if (campoAusente) {
            return `O campo ${campoAusente} é obrigatório.`;
        }
    }

    if ('modelo' in dados && (
        typeof dados.modelo !== 'string'
        || dados.modelo.trim().length === 0
        || dados.modelo.trim().length > 100
    )) {
        return 'modelo deve ser um texto com até 100 caracteres.';
    }

    if ('tipo_propulsao' in dados && !PROPULSOES.has(dados.tipo_propulsao)) {
        return 'tipo_propulsao deve ser combustao, hibrido ou eletrico.';
    }

    if ('ano_modelo' in dados && (
        !Number.isInteger(dados.ano_modelo)
        || dados.ano_modelo < 1
        || dados.ano_modelo > 32767
    )) {
        return 'ano_modelo deve ser um número inteiro positivo compatível com SMALLINT.';
    }

    for (const campo of ['autonomia_km', 'capacidade_bateria_kwh', 'preco_base']) {
        const valor = dados[campo];
        if (valor !== undefined && valor !== null && (
            typeof valor !== 'number'
            || !Number.isFinite(valor)
            || valor < 0
        )) {
            return `${campo} deve ser um número não negativo ou null.`;
        }
    }

    if ('autonomia_km' in dados && dados.autonomia_km !== null && !Number.isInteger(dados.autonomia_km)) {
        return 'autonomia_km deve ser um número inteiro.';
    }

    if ('capacidade_bateria_kwh' in dados && dados.capacidade_bateria_kwh !== null
        && (dados.capacidade_bateria_kwh > 9999.99
            || Number(dados.capacidade_bateria_kwh.toFixed(2)) !== dados.capacidade_bateria_kwh)) {
        return 'capacidade_bateria_kwh deve ter até quatro dígitos inteiros e duas casas decimais.';
    }

    if ('preco_base' in dados && dados.preco_base !== null
        && (dados.preco_base > 99999999.99
            || Number(dados.preco_base.toFixed(2)) !== dados.preco_base)) {
        return 'preco_base deve ter até oito dígitos inteiros e duas casas decimais.';
    }

    if ('status_producao' in dados && !STATUS_PRODUCAO.has(dados.status_producao)) {
        return 'status_producao deve ser em_producao, descontinuado ou fora_de_producao.';
    }

    return null;
}

export function createVehicleController(db) {
    return {
        async listar(req, res) {
            const veiculos = await db('veiculos').select('*');
            return res.status(200).json(veiculos);
        },

        async consultar(req, res) {
            const id = validarId(req.params.id);
            if (id === null) {
                return res.status(400).json({ erro: 'O id deve ser um inteiro positivo.' });
            }

            const veiculo = await db('veiculos').where({ id }).first();
            if (!veiculo) {
                return res.status(404).json({ erro: 'Veículo não encontrado.' });
            }

            return res.status(200).json(veiculo);
        },

        async cadastrar(req, res) {
            const erro = validarVeiculo(req.body);
            if (erro) {
                return res.status(400).json({ erro });
            }

            const dados = { ...req.body, modelo: req.body.modelo.trim() };
            const [veiculo] = await db('veiculos').insert(dados).returning('*');
            return res.status(201).json(veiculo);
        },

        async atualizar(req, res) {
            const id = validarId(req.params.id);
            if (id === null) {
                return res.status(400).json({ erro: 'O id deve ser um inteiro positivo.' });
            }

            const erro = validarVeiculo(req.body, { parcial: true });
            if (erro) {
                return res.status(400).json({ erro });
            }

            const dados = { ...req.body };
            if (typeof dados.modelo === 'string') {
                dados.modelo = dados.modelo.trim();
            }

            const [veiculo] = await db('veiculos')
                .where({ id })
                .update(dados)
                .returning('*');

            if (!veiculo) {
                return res.status(404).json({ erro: 'Veículo não encontrado.' });
            }

            return res.status(200).json(veiculo);
        },

        async remover(req, res) {
            const id = validarId(req.params.id);
            if (id === null) {
                return res.status(400).json({ erro: 'O id deve ser um inteiro positivo.' });
            }

            const removidos = await db('veiculos').where({ id }).del();
            if (removidos === 0) {
                return res.status(404).json({ erro: 'Veículo não encontrado.' });
            }

            return res.status(204).end();
        }
    };
}
