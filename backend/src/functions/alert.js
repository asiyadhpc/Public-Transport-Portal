
const { app } = require("@azure/functions");
const { getPool, sql } = require("../services/database");

// ==========================================
// 1. GET - Retrieve all alerts
// ==========================================

app.http("getAlerts", {
    route: "alerts",
    methods: ["GET"],
    authLevel: "anonymous",

    handler: async () => {
        try {
            const pool = await getPool();

            const result = await pool.request().query(`
                SELECT
                    Id AS id,
                    Title AS title,
                    Message AS message,
                    [Date] AS date,
                    [Type] AS type
                FROM dbo.Alerts
                ORDER BY [Date] DESC
            `);

            return {
                status: 200,
                jsonBody: result.recordset
            };
        } catch (error) {
            console.error("Get alerts error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to retrieve alerts."
                }
            };
        }
    }
});

// ==========================================
// 2. POST - Add a new alert
// ==========================================

app.http("addAlert", {
    route: "alerts",
    methods: ["POST"],
    authLevel: "anonymous",

    handler: async (request) => {
        let alert;

        try {
            alert = await request.json();
        } catch {
            return {
                status: 400,
                jsonBody: { message: "Invalid JSON body." }
            };
        }

        if (
            !alert.title ||
            !alert.message ||
            !String(alert.title).trim() ||
            !String(alert.message).trim()
        ) {
            return {
                status: 400,
                jsonBody: {
                    message: "Title and message are required."
                }
            };
        }

        const newAlert = {
            id: Date.now().toString(),
            title: String(alert.title).trim(),
            message: String(alert.message).trim(),
            date: new Date().toISOString(),
            type: alert.type || "General"
        };

        try {
            const pool = await getPool();

            await pool.request()
                .input("id", sql.NVarChar(50), newAlert.id)
                .input("title", sql.NVarChar(200), newAlert.title)
                .input("message", sql.NVarChar(sql.MAX), newAlert.message)
                .input("date", sql.NVarChar(50), newAlert.date)
                .input("type", sql.NVarChar(50), newAlert.type)
                .query(`
                    INSERT INTO dbo.Alerts
                    (Id, Title, Message, [Date], [Type])
                    VALUES
                    (@id, @title, @message, @date, @type)
                `);

            return {
                status: 201,
                jsonBody: {
                    message: "Alert added successfully!",
                    alert: newAlert
                }
            };
        } catch (error) {
            console.error("Add alert error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to add alert."
                }
            };
        }
    }
});

// ==========================================
// 3. PUT - Update an existing alert
// ==========================================

app.http("updateAlert", {
    route: "alerts/{id}",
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
                jsonBody: { message: "Invalid JSON body." }
            };
        }

        const allowedFields = ["title", "message", "type"];

        try {
            const pool = await getPool();

            const existing = await pool.request()
                .input("id", sql.NVarChar(50), id)
                .query(`
                    SELECT
                        Id AS id,
                        Title AS title,
                        Message AS message,
                        [Date] AS date,
                        [Type] AS type
                    FROM dbo.Alerts
                    WHERE Id = @id
                `);

            if (existing.recordset.length === 0) {
                return {
                    status: 404,
                    jsonBody: { message: "Alert not found." }
                };
            }

            const alert = existing.recordset[0];

            for (const field of allowedFields) {
                if (updates[field] !== undefined) {
                    alert[field] = updates[field];
                }
            }

            if (
                !alert.title ||
                !alert.message ||
                !String(alert.title).trim() ||
                !String(alert.message).trim()
            ) {
                return {
                    status: 400,
                    jsonBody: {
                        message: "Title and message cannot be empty."
                    }
                };
            }

            await pool.request()
                .input("id", sql.NVarChar(50), id)
                .input("title", sql.NVarChar(200), alert.title)
                .input("message", sql.NVarChar(sql.MAX), alert.message)
                .input("type", sql.NVarChar(50), alert.type || "General")
                .query(`
                    UPDATE dbo.Alerts
                    SET
                        Title = @title,
                        Message = @message,
                        [Type] = @type
                    WHERE Id = @id
                `);

            return {
                status: 200,
                jsonBody: {
                    message: "Alert updated successfully!",
                    alert
                }
            };
        } catch (error) {
            console.error("Update alert error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to update alert."
                }
            };
        }
    }
});

// ==========================================
// 4. DELETE - Delete an alert
// ==========================================

app.http("deleteAlert", {
    route: "alerts/{id}",
    methods: ["DELETE"],
    authLevel: "anonymous",

    handler: async (request) => {
        const id = request.params.id;

        try {
            const pool = await getPool();

            const result = await pool.request()
                .input("id", sql.NVarChar(50), id)
                .query(`
                    DELETE FROM dbo.Alerts
                    WHERE Id = @id
                `);

            if (result.rowsAffected[0] === 0) {
                return {
                    status: 404,
                    jsonBody: { message: "Alert not found." }
                };
            }

            return {
                status: 200,
                jsonBody: {
                    message: "Alert deleted successfully!"
                }
            };
        } catch (error) {
            console.error("Delete alert error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to delete alert."
                }
            };
        }
    }
});
