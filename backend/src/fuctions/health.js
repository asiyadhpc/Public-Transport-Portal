const { app } = require("@azure/functions");

app.http("health", {
    methods: ["GET"],
    authLevel: "anonymous",

    handler: async (request, context) => {
        return {
            status: 200,
            jsonBody: {
                message: "Public Transport Backend is running!",
                status: "Success"
            }
        };
    }
});