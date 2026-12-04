import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDirectory = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(projectDirectory, '.env') });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error('DATABASE_URL não foi definida. Configure-a no arquivo .env.');
}

let databaseUrl;
try {
    databaseUrl = new URL(connectionString);
} catch {
    throw new Error('DATABASE_URL não contém uma URL válida.');
}

const databaseHost = databaseUrl.hostname.replace(/^\[|\]$/g, '');
const isLocalDatabase = ['localhost', '127.0.0.1', '::1'].includes(databaseHost);

if (!isLocalDatabase) {
    for (const parameter of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
        databaseUrl.searchParams.delete(parameter);
    }
}

export default {
    client: 'postgresql',
    connection: {
        connectionString: databaseUrl.toString(),
        ...(isLocalDatabase ? {} : { ssl: { rejectUnauthorized: true } })
    },
    migrations: {
        directory: resolve(projectDirectory, 'migrations')
    }
};
