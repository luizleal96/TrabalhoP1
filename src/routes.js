import express from 'express';
import { createVehicleController } from './controllers/controllerVeiculos.js';
import { createUserController } from './controllers/controllerUsuarios.js';
import { auth } from './middlewares/auth.js';

export function createRoutes(db) {
    const routes = express.Router();
    const controller = createVehicleController(db);
    const usuarioController = createUserController(db);

    routes.get('/', (req, res) => {
        res.json({
            nome: 'API REST de Gerenciamento de Veículos',
            endpoints: {
                listar: 'GET /veiculos',
                consultar: 'GET /veiculos/:id',
                cadastrar: 'POST /veiculos',
                atualizar: 'PUT /veiculos/:id',
                remover: 'DELETE /veiculos/:id',
                cadastrarUsuario: 'POST /usuarios',
                login: 'POST /login'
            }
        });
    });
    routes.post('/usuarios', usuarioController.createUser);
    routes.post('/login', usuarioController.authUser);
    routes.get('/veiculos', controller.listar);
    routes.get('/veiculos/:id', controller.consultar);
    routes.post('/veiculos', auth, controller.cadastrar);
    routes.put('/veiculos/:id', auth, controller.atualizar);
    routes.delete('/veiculos/:id', auth, controller.remover);

    return routes;
}
