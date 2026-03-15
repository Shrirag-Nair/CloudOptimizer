import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand } from "@aws-sdk/lib-dynamodb";

const REGION = "ap-south-1"; 

const ddbClient = new DynamoDBClient({ region: REGION });
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);

export const handler = async (event) => {
  try {
    console.log("Fetching historical reports...");

    // Using Scan for simplicity to get all reports, then sort in code by timestamp
    // In a prod env with millions of rows, you would use a Query with a Global Secondary Index
    const command = new ScanCommand({
      TableName: "CostOptimizationReports",
    });

    const data = await ddbDocClient.send(command);
    
    // Sort descending by timestamp
    const sortedReports = (data.Items || []).sort((a, b) => {
      return new Date(b.timestamp) - new Date(a.timestamp);
    });

    // Return the latest 20 reports
    const recentReports = sortedReports.slice(0, 20);

    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(recentReports),
    };

  } catch (error) {
    console.error("Error fetching reports:", error);
    return {
      statusCode: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ error: "Failed to fetch reports", details: error.message }),
    };
  }
};
