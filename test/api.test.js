import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';

function createInMemoryDatabase() {
    const veiculos = new Map();
    const usuarios = new Map();
    let nextVeiculoId = 1;
    let nextUsuarioId = 1;

    return (tabela) => {
        let filtro;

        if (tabela === 'usuarios') {
            return {
                where(condicao) {
                    filtro = condicao;
                    return this;
                },
                first: async () => [...usuarios.values()].find((usuario) => usuario.email === filtro.email),
                insert(dados) {
                    return {
                        returning: async () => {
                            const usuario = { id: nextUsuarioId++, ...dados };
                            usuarios.set(usuario.id, usuario);
                            return [{ id: usuario.id, nome: usuario.nome, email: usuario.email, level: usuario.level }];
                        }
                    };
                }
            };
        }

        assert.equal(tabela, 'veiculos');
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
                            id: nextVeiculoId++,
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
let token;

before(async () => {
    process.env.JWT_SECRET = 'teste-secreto-jwt';
    process.env.JWT_EXPIRES_IN = '1h';
    servidor = createApp(createInMemoryDatabase()).listen(0);
    await new Promise((resolve) => servidor.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${servidor.address().port}`;

    await fetch(`${baseUrl}/usuarios`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ nome: 'Teste', email: 'teste@email.com', senha: '123456' })
    });
    const login = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'teste@email.com', senha: '123456' })
    });
    token = (await login.json()).token;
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
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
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
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ modelo: 'Exemplo atualizado' })
    });
    assert.equal(atualizacao.status, 200);
    assert.equal((await atualizacao.json()).modelo, 'Exemplo atualizado');

    const remocao = await fetch(`${baseUrl}/veiculos/${criado.id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` }
    });
    assert.equal(remocao.status, 204);
    assert.equal(await remocao.text(), '');
});

test('valida o cadastro e responde 404 para IDs inexistentes', async () => {
    const cadastroInvalido = await fetch(`${baseUrl}/veiculos`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ modelo: 'Incompleto' })
    });
    assert.equal(cadastroInvalido.status, 400);

    const consulta = await fetch(`${baseUrl}/veiculos/999`);
    assert.equal(consulta.status, 404);

    const atualizacao = await fetch(`${baseUrl}/veiculos/999`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ modelo: 'Inexistente' })
    });
    assert.equal(atualizacao.status, 404);

    const remocao = await fetch(`${baseUrl}/veiculos/999`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` }
    });
    assert.equal(remocao.status, 404);
});

test('rejeita campos desconhecidos e JSON malformado', async () => {
    const campoDesconhecido = await fetch(`${baseUrl}/veiculos`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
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
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: '{'
    });
    assert.equal(jsonMalformado.status, 400);
});

test('valida cadastro de usuário, criptografa senha e rejeita duplicidade', async () => {
    const cadastroInvalido = await fetch(`${baseUrl}/usuarios`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ nome: 'Maria', email: 'maria@email.com' })
    });
    assert.equal(cadastroInvalido.status, 400);

    const senhaCurta = await fetch(`${baseUrl}/usuarios`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ nome: 'Maria', email: 'maria@email.com', senha: '123' })
    });
    assert.equal(senhaCurta.status, 400);

    const cadastro = await fetch(`${baseUrl}/usuarios`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            nome: 'Maria Silva',
            email: 'maria@email.com',
            senha: '123456',
            level: 2
        })
    });
    assert.equal(cadastro.status, 201);
    const usuario = await cadastro.json();
    assert.equal(usuario.nome, 'Maria Silva');
    assert.equal(usuario.email, 'maria@email.com');
    assert.equal(usuario.level, 2);
    assert.equal('senha' in usuario, false);

    const duplicado = await fetch(`${baseUrl}/usuarios`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            nome: 'Maria Silva',
            email: 'maria@email.com',
            senha: '123456'
        })
    });
    assert.equal(duplicado.status, 409);
});

test('valida login e protege operações de alteração', async () => {
    const semCredenciais = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'maria@email.com' })
    });
    assert.equal(semCredenciais.status, 400);

    const senhaIncorreta = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'maria@email.com', senha: 'invalida' })
    });
    assert.equal(senhaIncorreta.status, 401);
    assert.deepEqual(await senhaIncorreta.json(), { erro: 'Credenciais inválidas' });

    const usuarioInexistente = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'inexistente@email.com', senha: '123456' })
    });
    assert.equal(usuarioInexistente.status, 401);
    assert.deepEqual(await usuarioInexistente.json(), { erro: 'Credenciais inválidas' });

    const login = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'maria@email.com', senha: '123456' })
    });
    assert.equal(login.status, 200);
    const autenticacao = await login.json();
    assert.equal(typeof autenticacao.token, 'string');
    assert.equal(autenticacao.mensagem, 'Autenticação realizada com sucesso');

    const semToken = await fetch(`${baseUrl}/veiculos`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            modelo: 'Protegido',
            tipo_propulsao: 'eletrico',
            ano_modelo: 2025
        })
    });
    assert.equal(semToken.status, 401);
    assert.deepEqual(await semToken.json(), { erro: 'Token não informado' });

    const formatoInvalido = await fetch(`${baseUrl}/veiculos/1`, {
        method: 'PUT',
        headers: {
            'content-type': 'application/json',
            authorization: 'token-sem-bearer'
        },
        body: JSON.stringify({ modelo: 'Invalido' })
    });
    assert.equal(formatoInvalido.status, 401);

    const tokenInvalido = await fetch(`${baseUrl}/veiculos/1`, {
        method: 'DELETE',
        headers: { authorization: 'Bearer token.adulterado' }
    });
    assert.equal(tokenInvalido.status, 401);
    assert.deepEqual(await tokenInvalido.json(), { erro: 'Token inválido ou expirado' });

    const autorizado = await fetch(`${baseUrl}/veiculos`, {
        method: 'POST',
        headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${autenticacao.token}`
        },
        body: JSON.stringify({
            modelo: 'Protegido',
            tipo_propulsao: 'eletrico',
            ano_modelo: 2025
        })
    });
    assert.equal(autorizado.status, 201);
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
