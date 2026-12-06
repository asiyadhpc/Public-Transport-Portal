
const sql = require("mssql");

let poolPromise;

async function getPool() {
    const connectionString = process.env.SQL_CONNECTION_STRING;

    if (!connectionString) {
        throw new Error("SQL_CONNECTION_STRING is not configured.");
    }

    if (!poolPromise) {
        const pool = new sql.ConnectionPool(connectionString);

        poolPromise = pool.connect().catch((error) => {
            poolPromise = null;
            console.error("Azure SQL connection failed:", error.message);
            throw error;
        });
    }

    return poolPromise;
}

module.exports = {
    getPool,
    sql
};
