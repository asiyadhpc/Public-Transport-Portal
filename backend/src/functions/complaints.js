
const { app } = require("@azure/functions");
const { getPool, sql } = require("../services/database");

// ==========================================
// 1. GET - Retrieve all complaints (Admin)
// ==========================================

app.http("getComplaints", {
    route: "complaints",
    methods: ["GET"],
    authLevel: "anonymous",

    handler: async () => {
        try {
            const pool = await getPool();

            const result = await pool.request().query(`
                SELECT
                    Id AS id,
                    PassengerName AS passengerName,
                    Email AS email,
                    Category AS category,
                    Description AS description,
                    Status AS status,
                    [Date] AS date
                FROM dbo.Complaints
                ORDER BY [Date] DESC
            `);

            return {
                status: 200,
                jsonBody: result.recordset
            };
        } catch (error) {
            console.error("Get complaints error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to retrieve complaints."
                }
            };
        }
    }
});

// ==========================================
// 2. POST - Submit a complaint (Passenger)
// ==========================================

app.http("addComplaint", {
    route: "complaints",
    methods: ["POST"],
    authLevel: "anonymous",

    handler: async (request) => {
        let complaint;

        try {
            complaint = await request.json();
        } catch {
            return {
                status: 400,
                jsonBody: {
                    message: "Invalid JSON body."
                }
            };
        }

        if (
            !complaint.passengerName ||
            !complaint.email ||
            !complaint.category ||
            !complaint.description
        ) {
            return {
                status: 400,
                jsonBody: {
                    message: "Please provide passenger name, email, category and description."
                }
            };
        }

        const newComplaint = {
            id: Date.now().toString(),
            passengerName: String(complaint.passengerName).trim(),
            email: String(complaint.email).trim(),
            category: String(complaint.category).trim(),
            description: String(complaint.description).trim(),
            status: "Pending",
            date: new Date().toISOString()
        };

        try {
            const pool = await getPool();

            await pool.request()
                .input("id", sql.NVarChar(50), newComplaint.id)
                .input("passengerName", sql.NVarChar(150), newComplaint.passengerName)
                .input("email", sql.NVarChar(255), newComplaint.email)
                .input("category", sql.NVarChar(100), newComplaint.category)
                .input("description", sql.NVarChar(sql.MAX), newComplaint.description)
                .input("status", sql.NVarChar(30), newComplaint.status)
                .input("date", sql.NVarChar(50), newComplaint.date)
                .query(`
                    INSERT INTO dbo.Complaints
                    (
                        Id,
                        PassengerName,
                        Email,
                        Category,
                        Description,
                        Status,
                        [Date]
                    )
                    VALUES
                    (
                        @id,
                        @passengerName,
                        @email,
                        @category,
                        @description,
                        @status,
                        @date
                    )
                `);

            return {
                status: 201,
                jsonBody: {
                    message: "Complaint submitted successfully!",
                    complaint: newComplaint
                }
            };
        } catch (error) {
            console.error("Add complaint error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to submit complaint."
                }
            };
        }
    }
});

// ==========================================
// 3. GET - Track complaint by ID (Passenger)
// ==========================================

app.http("getComplaintById", {
    route: "complaints/{id}",
    methods: ["GET"],
    authLevel: "anonymous",

    handler: async (request) => {
        const id = request.params.id;

        try {
            const pool = await getPool();

            const result = await pool.request()
                .input("id", sql.NVarChar(50), id)
                .query(`
                    SELECT
                        Id AS id,
                        PassengerName AS passengerName,
                        Email AS email,
                        Category AS category,
                        Description AS description,
                        Status AS status,
                        [Date] AS date
                    FROM dbo.Complaints
                    WHERE Id = @id
                `);

            if (result.recordset.length === 0) {
                return {
                    status: 404,
                    jsonBody: {
                        message: "Complaint not found."
                    }
                };
            }

            return {
                status: 200,
                jsonBody: result.recordset[0]
            };
        } catch (error) {
            console.error("Track complaint error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to track complaint."
                }
            };
        }
    }
});

// ==========================================
// 4. PATCH - Update complaint status (Admin)
// ==========================================

app.http("updateComplaintStatus", {
    route: "complaints/{id}",
    methods: ["PATCH"],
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

        const allowedStatuses = [
            "Pending",
            "In Progress",
            "Resolved",
            "Rejected"
        ];

        if (!allowedStatuses.includes(updates.status)) {
            return {
                status: 400,
                jsonBody: {
                    message: "Invalid status. Use Pending, In Progress, Resolved or Rejected."
                }
            };
        }

        try {
            const pool = await getPool();

            const result = await pool.request()
                .input("id", sql.NVarChar(50), id)
                .input("status", sql.NVarChar(30), updates.status)
                .query(`
                    UPDATE dbo.Complaints
                    SET Status = @status
                    WHERE Id = @id;

                    SELECT
                        Id AS id,
                        PassengerName AS passengerName,
                        Email AS email,
                        Category AS category,
                        Description AS description,
                        Status AS status,
                        [Date] AS date
                    FROM dbo.Complaints
                    WHERE Id = @id;
                `);

            if (result.recordset.length === 0) {
                return {
                    status: 404,
                    jsonBody: {
                        message: "Complaint not found."
                    }
                };
            }

            return {
                status: 200,
                jsonBody: {
                    message: "Complaint status updated successfully!",
                    complaint: result.recordset[0]
                }
            };
        } catch (error) {
            console.error("Update complaint error:", error);

            return {
                status: 500,
                jsonBody: {
                    message: "Unable to update complaint status."
                }
            };
        }
    }
});
