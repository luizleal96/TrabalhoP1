import express from 'express';
import { createRoutes } from './routes.js';

export function createApp(db) {
    const app = express();

    app.use(express.json({ limit: '16kb' }));
    app.use(createRoutes(db));
    app.use((req, res) => {
        res.status(404).json({ erro: 'Rota não encontrada.' });
    });
    app.use((error, req, res, next) => {
        if (res.headersSent) {
            return next(error);
        }

        if (error.type === 'entity.parse.failed') {
            return res.status(400).json({ erro: 'O corpo da requisição não contém JSON válido.' });
        }

        if (error.type === 'entity.too.large') {
            return res.status(413).json({ erro: 'O corpo da requisição excede o limite permitido.' });
        }

        console.error('Falha interna ao processar uma requisição da API.');
        return res.status(500).json({ erro: 'Erro interno do servidor.' });
    });

    return app;
}
