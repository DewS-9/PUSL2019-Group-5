require("dotenv").config({ override: true });

const sql = require("mssql");

async function testConnection() {

    try {

        const pool = await sql.connect({

            server: process.env.DB_SERVER,
            port: Number(process.env.DB_PORT || 1433),
            database: process.env.DB_NAME,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,

            options: {
                encrypt: true,
                trustServerCertificate: true
            }

        });

        console.log("DATABASE CONNECTION SUCCESSFUL!");

        await pool.close();

    } catch (error) {

        console.log("ERROR CODE:", error.code);
        console.log("ERROR MESSAGE:", error.message);

        process.exitCode = 1;

    }

}

testConnection();