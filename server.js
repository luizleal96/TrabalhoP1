import { createApp } from './src/app.js';
import db from './src/database/db.js';

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT deve ser um número entre 1 e 65535.');
}

const server = createApp(db).listen(port, () => {
    console.log(`API de veículos disponível na porta ${port}.`);
});

function shutdown() {
    server.close(async (error) => {
        try {
            await db.destroy();
        } catch {
            console.error('Não foi possível encerrar a conexão com o banco de dados.');
            process.exitCode = 1;
        }

        if (error) {
            console.error('Não foi possível encerrar o servidor HTTP.');
            process.exitCode = 1;
        }
    });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
