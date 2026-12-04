export async function up(knex) {
    await knex.schema.createTable('veiculos', (table) => {
        table.increments('id').primary();
        table.string('modelo', 100).notNullable();
        table.enu('tipo_propulsao', ['combustao', 'hibrido', 'eletrico'], {
            useNative: true,
            enumName: 'tipo_propulsao_enum'
        }).notNullable();
        table.specificType('ano_modelo', 'SMALLINT').notNullable();
        table.integer('autonomia_km').nullable();
        table.decimal('capacidade_bateria_kwh', 6, 2).nullable();
        table.decimal('preco_base', 10, 2).nullable();
        table.enu('status_producao', ['em_producao', 'descontinuado', 'fora_de_producao'], {
            useNative: true,
            enumName: 'status_producao_enum'
        }).notNullable().defaultTo('em_producao');
    });
}

export async function down(knex) {
    await knex.schema.dropTableIfExists('veiculos');
    await knex.raw('DROP TYPE IF EXISTS status_producao_enum');
    await knex.raw('DROP TYPE IF EXISTS tipo_propulsao_enum');
}
