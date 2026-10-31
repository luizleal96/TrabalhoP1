import express from 'express';
import { createVehicleController } from './controllers/controllerVeiculos.js';

export function createRoutes(db) {
    const routes = express.Router();
    const controller = createVehicleController(db);

    routes.get('/', (req, res) => {
        res.json({
            nome: 'API REST de Gerenciamento de Veículos',
            endpoints: {
                listar: 'GET /veiculos',
                consultar: 'GET /veiculos/:id',
                cadastrar: 'POST /veiculos',
                atualizar: 'PUT /veiculos/:id',
                remover: 'DELETE /veiculos/:id'
            }
        });
    });
    routes.get('/veiculos', controller.listar);
    routes.get('/veiculos/:id', controller.consultar);
    routes.post('/veiculos', controller.cadastrar);
    routes.put('/veiculos/:id', controller.atualizar);
    routes.delete('/veiculos/:id', controller.remover);

    return routes;
}
