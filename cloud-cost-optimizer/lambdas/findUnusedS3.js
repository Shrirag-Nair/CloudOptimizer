import { S3Client, ListBucketsCommand, GetBucketLifecycleConfigurationCommand } from "@aws-sdk/client-s3";
import { STSClient, AssumeRoleCommand } from "@aws-sdk/client-sts";

// Change this to your preferred AWS region
const REGION = "ap-south-1"; 

const defaultS3Client = new S3Client({ region: REGION });
const stsClient = new STSClient({ region: REGION });

export const handler = async (event) => {
  try {
    console.log("Starting S3 Lifecycle analysis...");
    
    let targetRoleArn = null;
    if (event.body) {
      try {
        const body = JSON.parse(event.body);
        targetRoleArn = body.targetRoleArn;
      } catch (e) {
        console.log("No JSON body provided or parsing failed, using default credentials");
      }
    }

    let s3ClientToUse = defaultS3Client;

    if (targetRoleArn && targetRoleArn.trim() !== "") {
      console.log(`Assuming cross-account role: ${targetRoleArn}`);
      const assumeRoleCmd = new AssumeRoleCommand({
        RoleArn: targetRoleArn,
        RoleSessionName: "CloudOptimizerScanSession"
      });
      
      const assumedRoleData = await stsClient.send(assumeRoleCmd);
      const credentials = {
        accessKeyId: assumedRoleData.Credentials.AccessKeyId,
        secretAccessKey: assumedRoleData.Credentials.SecretAccessKey,
        sessionToken: assumedRoleData.Credentials.SessionToken,
      };

      s3ClientToUse = new S3Client({ region: REGION, credentials });
    }

    // 1. Get all S3 buckets
    const listBucketsCmd = new ListBucketsCommand({});
    const s3Data = await s3ClientToUse.send(listBucketsCmd);
    
    const unoptimizedBuckets = [];
    let totalSavings = 0;

    if (s3Data.Buckets) {
      for (const bucket of s3Data.Buckets) {
        const bucketName = bucket.Name;
        
        try {
            // Check if bucket has a lifecycle policy
            const lifecycleCmd = new GetBucketLifecycleConfigurationCommand({ Bucket: bucketName });
            await s3ClientToUse.send(lifecycleCmd);
            // If it succeeds, it has a policy. No action needed.
        } catch (error) {
            // If it throws an error (specifically NoSuchLifecycleConfiguration), it means there is no policy.
            if (error.name === 'NoSuchLifecycleConfiguration') {
                // Estimated cost savings are harder to calculate without knowing bucket size, 
                // but adding a lifecycle policy to move old data to IA/Glacier typically saves 40%.
                // We'll use a conservative estimated flat saving of $5/mo per unoptimized bucket for the demo.
                const estimatedCost = 5.00; 
                totalSavings += estimatedCost;

                unoptimizedBuckets.push({
                    bucketName: bucketName,
                    creationDate: bucket.CreationDate,
                    potentialMonthlySavings: estimatedCost.toFixed(2),
                    reason: "No Lifecycle Policy config detected."
                });
            } else {
                console.error(`Error checking lifecycle for bucket ${bucketName}:`, error);
            }
        }
      }
    }

    // 2. Return the result
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*", // Required for CORS
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        totalUnoptimized: unoptimizedBuckets.length,
        potentialTotalSavings: parseFloat(totalSavings.toFixed(2)),
        buckets: unoptimizedBuckets
      }),
    };

  } catch (error) {
    console.error("Error analyzing S3:", error);
    return {
      statusCode: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ error: "Failed to analyze S3 buckets", details: error.message })
    };
  }
};
