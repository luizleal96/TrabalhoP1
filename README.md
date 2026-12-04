# API REST de Gerenciamento de Veiculos

API em Node.js, Express, Knex e PostgreSQL para gerenciar veiculos e usuarios.

## Configuracao

1. Instale as dependencias:

   ```bash
   npm install
   ```

2. Copie `.env.example` para `.env` e preencha `DATABASE_URL`, `JWT_SECRET` e `JWT_EXPIRES_IN`.
3. Execute as migrations:

   ```bash
   npm run migrate
   ```

4. Inicie a API:

   ```bash
   npm start
   ```

## Rotas

| Metodo | Rota | Acesso | Descricao |
|---|---|---|---|
| POST | `/usuarios` | Publico | Cadastra um usuario com senha criptografada |
| POST | `/login` | Publico | Valida as credenciais e devolve um token JWT |
| GET | `/veiculos` | Publico | Lista os veiculos |
| GET | `/veiculos/:id` | Publico | Consulta um veiculo |
| POST | `/veiculos` | Protegido | Cadastra um veiculo |
| PUT | `/veiculos/:id` | Protegido | Atualiza um veiculo |
| DELETE | `/veiculos/:id` | Protegido | Remove um veiculo |

Nas rotas protegidas, envie o token no formato:

```http
Authorization: Bearer <token>
```

## Exemplos

Cadastro:

```bash
curl -X POST http://localhost:3000/usuarios \
  -H "Content-Type: application/json" \
  -d '{"nome":"Maria Silva","email":"maria@email.com","senha":"123456"}'
```

Login:

```bash
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"email":"maria@email.com","senha":"123456"}'
```

Operacao protegida:

```bash
curl -X POST http://localhost:3000/veiculos \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"modelo":"Exemplo","tipo_propulsao":"eletrico","ano_modelo":2025}'
```

## Testes

Execute os testes automatizados com:

```bash
npm test
```
