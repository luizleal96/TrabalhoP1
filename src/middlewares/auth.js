import jwt from 'jsonwebtoken';

export function auth(req, res, next) {
    const authorization = req.headers.authorization;

    if (typeof authorization !== 'string') {
        return res.status(401).json({ erro: 'Token não informado' });
    }

    const partes = authorization.split(' ');
    if (partes.length !== 2 || partes[0] !== 'Bearer' || !partes[1]) {
        return res.status(401).json({ erro: 'Token não informado' });
    }

    try {
        req.usuario = jwt.verify(partes[1], process.env.JWT_SECRET);
        return next();
    } catch {
        return res.status(401).json({ erro: 'Token inválido ou expirado' });
    }
}

export default auth;
