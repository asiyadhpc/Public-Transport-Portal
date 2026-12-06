
const { app } = require("@azure/functions");
const { getPool, sql } = require("../services/database");

// ==========================================
// 1. GET - Retrieve all buses
// ==========================================

app.http("getBuses", {
    route: "buses",
    methods: ["GET"],
    authLevel: "anonymous",

    handler: async () => {
        try {
            const pool = await getPool();

            const result = await pool.request().query(`
                SELECT
                    Id AS id,
                    Route AS route,
                    [From] AS [from],
                    [To] AS [to],
                    [Time] AS [time],
                    Status AS status
                FROM dbo.Buses
                ORDER BY Id DESC
            `);

            return {
                status: 200,
                jsonBody: result.recordset
            };
        } catch (error) {
            console.error("Get buses error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to retrieve buses."
                }
            };
        }
    }
});

// ==========================================
// 2. POST - Add a new bus
// ==========================================

app.http("addBus", {
    route: "buses",
    methods: ["POST"],
    authLevel: "anonymous",

    handler: async (request) => {
        let bus;

        try {
            bus = await request.json();
        } catch {
            return {
                status: 400,
                jsonBody: {
                    message: "Invalid JSON body."
                }
            };
        }

        if (
            !bus.route ||
            !bus.from ||
            !bus.to ||
            !bus.time
        ) {
            return {
                status: 400,
                jsonBody: {
                    message: "Please provide all bus details."
                }
            };
        }

        const newBus = {
            id: Date.now().toString(),
            route: String(bus.route).trim(),
            from: String(bus.from).trim(),
            to: String(bus.to).trim(),
            time: String(bus.time).trim(),
            status: bus.status || "On Time"
        };

        try {
            const pool = await getPool();

            await pool.request()
                .input("id", sql.NVarChar(50), newBus.id)
                .input("route", sql.NVarChar(50), newBus.route)
                .input("from", sql.NVarChar(100), newBus.from)
                .input("to", sql.NVarChar(100), newBus.to)
                .input("time", sql.NVarChar(20), newBus.time)
                .input("status", sql.NVarChar(30), newBus.status)
                .query(`
                    INSERT INTO dbo.Buses
                    (Id, Route, [From], [To], [Time], Status)
                    VALUES
                    (@id, @route, @from, @to, @time, @status)
                `);

            return {
                status: 201,
                jsonBody: {
                    message: "Bus added successfully!",
                    bus: newBus
                }
            };
        } catch (error) {
            console.error("Add bus error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to add bus."
                }
            };
        }
    }
});

// ==========================================
// 3. DELETE - Delete a bus
// ==========================================

app.http("deleteBus", {
    route: "buses/{id}",
    methods: ["DELETE"],
    authLevel: "anonymous",

    handler: async (request) => {
        const id = request.params.id;

        try {
            const pool = await getPool();

            const result = await pool.request()
                .input("id", sql.NVarChar(50), id)
                .query(`
                    DELETE FROM dbo.Buses
                    WHERE Id = @id
                `);

            if (result.rowsAffected[0] === 0) {
                return {
                    status: 404,
                    jsonBody: {
                        message: "Bus not found."
                    }
                };
            }

            return {
                status: 200,
                jsonBody: {
                    message: "Bus deleted successfully!"
                }
            };
        } catch (error) {
            console.error("Delete bus error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to delete bus."
                }
            };
        }
    }
});

// ==========================================
// 4. PUT - Update an existing bus
// ==========================================

app.http("updateBus", {
    route: "buses/{id}",
    methods: ["PUT"],
    authLevel: "anonymous",

    handler: async (request) => {
        const id = request.params.id;
        let updates;

        try {
            updates = await request.json();
        } catch {
            return {
                status: 400,
                jsonBody: {
                    message: "Invalid JSON body."
                }
            };
        }

        const allowedFields = [
            "route",
            "from",
            "to",
            "time",
            "status"
        ];

        try {
            const pool = await getPool();

            const existing = await pool.request()
                .input("id", sql.NVarChar(50), id)
                .query(`
                    SELECT
                        Id AS id,
                        Route AS route,
                        [From] AS [from],
                        [To] AS [to],
                        [Time] AS [time],
                        Status AS status
                    FROM dbo.Buses
                    WHERE Id = @id
                `);

            if (existing.recordset.length === 0) {
                return {
                    status: 404,
                    jsonBody: {
                        message: "Bus not found."
                    }
                };
            }

            const bus = existing.recordset[0];

            for (const field of allowedFields) {
                if (updates[field] !== undefined) {
                    bus[field] = updates[field];
                }
            }

            if (
                !bus.route ||
                !bus.from ||
                !bus.to ||
                !bus.time
            ) {
                return {
                    status: 400,
                    jsonBody: {
                        message: "Bus details cannot be empty."
                    }
                };
            }

            await pool.request()
                .input("id", sql.NVarChar(50), id)
                .input("route", sql.NVarChar(50), bus.route)
                .input("from", sql.NVarChar(100), bus.from)
                .input("to", sql.NVarChar(100), bus.to)
                .input("time", sql.NVarChar(20), bus.time)
                .input("status", sql.NVarChar(30), bus.status)
                .query(`
                    UPDATE dbo.Buses
                    SET
                        Route = @route,
                        [From] = @from,
                        [To] = @to,
                        [Time] = @time,
                        Status = @status
                    WHERE Id = @id
                `);

            return {
                status: 200,
                jsonBody: {
                    message: "Bus updated successfully!",
                    bus
                }
            };
        } catch (error) {
            console.error("Update bus error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to update bus."
                }
            };
        }
    }
});
