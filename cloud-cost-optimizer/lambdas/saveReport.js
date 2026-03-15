import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import crypto from "crypto";

// Change this to your preferred AWS region
const REGION = "ap-south-1";

const ddbClient = new DynamoDBClient({ region: REGION });
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);

export const handler = async (event) => {
  try {
    console.log("Saving report to DynamoDB...");

    // 1. Parse the incoming data from the frontend
    // When your React app makes a POST request, the data is in event.body
    if (!event.body) {
      throw new Error("No body found in request");
    }

    const requestBody = JSON.parse(event.body);
    const { totalSavings, ec2Data, ebsData, s3Data, snapshotData, advancedDetails } = requestBody;

    // 2. Generate a unique ID and timestamp for the report
    const reportId = crypto.randomUUID();
    const timestamp = new Date().toISOString();

    // 3. Prepare the item to save in DynamoDB
    const putCommand = new PutCommand({
      TableName: "CostOptimizationReports",
      Item: {
        reportId: reportId,
        timestamp: timestamp,
        totalSavings: totalSavings || 0,
        ec2Details: ec2Data || null,
        ebsDetails: ebsData || null,
        s3Details: s3Data || null,
        snapshotDetails: snapshotData || null,
        advancedDetails: advancedDetails || null
      }
    });

    // 4. Save to DynamoDB
    await ddbDocClient.send(putCommand);

    // 5. Return success
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*", // Required for CORS
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: "Report saved successfully!",
        reportId: reportId
      }),
    };

  } catch (error) {
    console.error("Error saving report:", error);
    return {
      statusCode: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ error: "Failed to save report to DynamoDB", details: error.message })
    };
  }
};
