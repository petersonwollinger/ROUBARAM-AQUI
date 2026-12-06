import 'dotenv/config';

const toBool = (v) => String(v).toLowerCase() === 'true';

export const config = {
  port: Number(process.env.PORT) || 3000,
  isProd: process.env.NODE_ENV === 'production',

  databaseUrl: process.env.DATABASE_URL,
  // Em bancos externos (ex.: Render fora da rede interna) use DATABASE_SSL=true
  databaseSsl: toBool(process.env.DATABASE_SSL),

  // Quantas denúncias de pessoas diferentes escondem um registro até a moderação
  reportHideThreshold: Number(process.env.REPORT_HIDE_THRESHOLD) || 3,

  // Token para as rotas de moderação (/api/admin). Vazio = rotas desativadas.
  adminToken: process.env.ADMIN_TOKEN || '',

  // Sal usado para gerar o hash anônimo de quem denuncia
  hashSalt: process.env.HASH_SALT || 'roubaro-aqui-dev-salt',
};

if (!config.databaseUrl) {
  console.error(
    '\n[config] DATABASE_URL não definida.\n' +
      '         Copie .env.example para .env e preencha a conexão com o Postgres.\n'
  );
}
