import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';

function createInMemoryDatabase() {
    const veiculos = new Map();
    let nextId = 1;

    return (tabela) => {
        assert.equal(tabela, 'veiculos');
        let filtro;

        return {
            select: async () => [...veiculos.values()],
            where(condicao) {
                filtro = condicao;
                return this;
            },
            first: async () => veiculos.get(filtro.id),
            insert(dados) {
                return {
                    returning: async () => {
                        const veiculo = {
                            id: nextId++,
                            autonomia_km: null,
                            capacidade_bateria_kwh: null,
                            preco_base: null,
                            status_producao: 'em_producao',
                            ...dados
                        };
                        veiculos.set(veiculo.id, veiculo);
                        return [veiculo];
                    }
                };
            },
            update(dados) {
                return {
                    returning: async () => {
                        const veiculo = veiculos.get(filtro.id);
                        if (!veiculo) {
                            return [];
                        }

                        const atualizado = { ...veiculo, ...dados };
                        veiculos.set(atualizado.id, atualizado);
                        return [atualizado];
                    }
                };
            },
            del: async () => Number(veiculos.delete(filtro.id))
        };
    };
}

let baseUrl;
let servidor;

before(async () => {
    servidor = createApp(createInMemoryDatabase()).listen(0);
    await new Promise((resolve) => servidor.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
    await new Promise((resolve, reject) => {
        servidor.close((erro) => erro ? reject(erro) : resolve());
    });
});

test('realiza o ciclo CRUD e retorna os status HTTP especificados', async () => {
    const listaInicial = await fetch(`${baseUrl}/veiculos`);
    assert.equal(listaInicial.status, 200);
    assert.deepEqual(await listaInicial.json(), []);

    const cadastro = await fetch(`${baseUrl}/veiculos`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            modelo: 'Exemplo',
            tipo_propulsao: 'eletrico',
            ano_modelo: 2025
        })
    });
    assert.equal(cadastro.status, 201);
    const criado = await cadastro.json();
    assert.equal(criado.id, 1);
    assert.equal(criado.status_producao, 'em_producao');

    const consulta = await fetch(`${baseUrl}/veiculos/${criado.id}`);
    assert.equal(consulta.status, 200);
    assert.equal((await consulta.json()).modelo, 'Exemplo');

    const atualizacao = await fetch(`${baseUrl}/veiculos/${criado.id}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ modelo: 'Exemplo atualizado' })
    });
    assert.equal(atualizacao.status, 200);
    assert.equal((await atualizacao.json()).modelo, 'Exemplo atualizado');

    const remocao = await fetch(`${baseUrl}/veiculos/${criado.id}`, { method: 'DELETE' });
    assert.equal(remocao.status, 204);
    assert.equal(await remocao.text(), '');
});

test('valida o cadastro e responde 404 para IDs inexistentes', async () => {
    const cadastroInvalido = await fetch(`${baseUrl}/veiculos`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ modelo: 'Incompleto' })
    });
    assert.equal(cadastroInvalido.status, 400);

    const consulta = await fetch(`${baseUrl}/veiculos/999`);
    assert.equal(consulta.status, 404);

    const atualizacao = await fetch(`${baseUrl}/veiculos/999`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ modelo: 'Inexistente' })
    });
    assert.equal(atualizacao.status, 404);

    const remocao = await fetch(`${baseUrl}/veiculos/999`, { method: 'DELETE' });
    assert.equal(remocao.status, 404);
});

test('rejeita campos desconhecidos e JSON malformado', async () => {
    const campoDesconhecido = await fetch(`${baseUrl}/veiculos`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            modelo: 'Exemplo',
            tipo_propulsao: 'eletrico',
            ano_modelo: 2025,
            campo_extra: 'não permitido'
        })
    });
    assert.equal(campoDesconhecido.status, 400);

    const jsonMalformado = await fetch(`${baseUrl}/veiculos`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{'
    });
    assert.equal(jsonMalformado.status, 400);
});

test('não devolve detalhes internos do banco de dados nas respostas de erro', async () => {
    const app = createApp(() => {
        throw new Error('detalhe interno que não deve ser exposto');
    });
    const servidorComErro = app.listen(0);
    await new Promise((resolve) => servidorComErro.once('listening', resolve));

    try {
        const url = `http://127.0.0.1:${servidorComErro.address().port}/veiculos`;
        const resposta = await fetch(url);
        const corpo = await resposta.text();
        assert.equal(resposta.status, 500);
        assert.equal(corpo.includes('detalhe interno'), false);
        assert.deepEqual(JSON.parse(corpo), { erro: 'Erro interno do servidor.' });
    } finally {
        await new Promise((resolve, reject) => {
            servidorComErro.close((erro) => erro ? reject(erro) : resolve());
        });
    }
});
