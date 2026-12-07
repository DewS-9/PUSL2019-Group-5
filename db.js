
require("dotenv").config({ override: true });

const sql = require("mssql");

const config = {
    server: process.env.DB_SERVER,
    port: Number(process.env.DB_PORT || 1433),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    options: {
        encrypt: true,
        trustServerCertificate: true
    }
};

let poolPromise;

async function connectDB() {

    if (!poolPromise) {

        poolPromise = new sql.ConnectionPool(config)
            .connect()
            .then(pool => {
                console.log("SQL Server connected successfully!");
                return pool;
            })
            .catch(error => {
                poolPromise = null;
                throw error;
            });

    }

    return poolPromise;
}

module.exports = { sql, connectDB };
