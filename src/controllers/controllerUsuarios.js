import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

function validarCadastro(dados) {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        return 'O corpo da requisição deve ser um objeto JSON.';
    }

    if (!dados.nome || !dados.email || !dados.senha) {
        return 'Os campos nome, email e senha são obrigatórios.';
    }

    if (typeof dados.nome !== 'string' || dados.nome.trim().length === 0
        || dados.nome.trim().length > 100) {
        return 'nome deve ser um texto com até 100 caracteres.';
    }

    if (typeof dados.email !== 'string' || dados.email.trim().length === 0
        || dados.email.trim().length > 150) {
        return 'email deve ser um texto válido com até 150 caracteres.';
    }

    if (typeof dados.senha !== 'string' || dados.senha.length < 6) {
        return 'senha deve ter pelo menos 6 caracteres.';
    }

    if (dados.level !== undefined && ![1, 2].includes(dados.level)) {
        return 'level deve ser 1 ou 2.';
    }

    return null;
}

export function createUserController(db) {
    async function createUser(req, res) {
        const erro = validarCadastro(req.body);
        if (erro) {
            return res.status(400).json({ erro });
        }

        const nome = req.body.nome.trim();
        const email = req.body.email.trim().toLowerCase();
        const level = req.body.level ?? 1;

        try {
            const existente = await db('usuarios').where({ email }).first();
            if (existente) {
                return res.status(409).json({ erro: 'E-mail já cadastrado.' });
            }

            const senha = await bcrypt.hash(req.body.senha, 10);
            const [usuario] = await db('usuarios')
                .insert({ nome, email, senha, level })
                .returning(['id', 'nome', 'email', 'level']);

            return res.status(201).json(usuario);
        } catch (error) {
            if (error?.code === '23505') {
                return res.status(409).json({ erro: 'E-mail já cadastrado.' });
            }
            throw error;
        }
    }

    async function authUser(req, res) {
        if (!req.body || typeof req.body !== 'object'
            || !req.body.email || !req.body.senha) {
            return res.status(400).json({ erro: 'Os campos email e senha são obrigatórios.' });
        }

        const email = req.body.email.trim().toLowerCase();
        const usuario = await db('usuarios').where({ email }).first();

        if (!usuario || typeof req.body.senha !== 'string'
            || !(await bcrypt.compare(req.body.senha, usuario.senha))) {
            return res.status(401).json({ erro: 'Credenciais inválidas' });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET não foi definida.');
        }

        const token = jwt.sign(
            { id: usuario.id, nome: usuario.nome, level: usuario.level },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
        );

        return res.status(200).json({
            token,
            mensagem: 'Autenticação realizada com sucesso'
        });
    }

    return {
        createUser,
        cadastro: createUser,
        authUser,
        login: authUser
    };
}

export const createUsuarioController = createUserController;
