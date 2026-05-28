const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3310),
    user: process.env.DB_USER || 'omnifin',
    password: process.env.DB_PASS || 'omnifin_pass',
    database: process.env.DB_NAME || 'omnifin',
    multipleStatements: true
  });
  
  try {
    console.log('Running schema migration...');
    const schemaSql = fs.readFileSync(path.join(__dirname, 'drizzle/0000_harsh_retro_girl.sql'), 'utf8');
    await connection.query(schemaSql);
    console.log('Schema migration completed.');

    console.log('Running mock data seed...');
    const seedSql = fs.readFileSync(path.join(__dirname, 'seeds/mock-data.sql'), 'utf8');
    await connection.query(seedSql);
    console.log('Mock data seeded successfully.');
  } catch (error) {
    console.error('Error during migration:', error);
  } finally {
    await connection.end();
  }
}

run();
