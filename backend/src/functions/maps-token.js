
const { app } = require("@azure/functions");
const { DefaultAzureCredential } = require("@azure/identity");

const credential = new DefaultAzureCredential();

app.http("mapsToken", {
    methods: ["GET"],
    authLevel: "anonymous",
    route: "maps/token",
    handler: async (request, context) => {
        try {
            const token = await credential.getToken(
                "https://atlas.microsoft.com/.default"
            );

            if (!token) {
                throw new Error("Unable to obtain Azure Maps token");
            }

            return {
                status: 200,
                jsonBody: {
                    token: token.token,
                    expiresOnTimestamp: token.expiresOnTimestamp
                }
            };
        } catch (error) {
            context.error("Azure Maps token error:", error);

            return {
                status: 500,
                jsonBody: {
                    error: "Unable to authenticate with Azure Maps"
                }
            };
        }
    }
});
