import { EC2Client, DescribeSnapshotsCommand } from "@aws-sdk/client-ec2";
import { STSClient, AssumeRoleCommand } from "@aws-sdk/client-sts";

// Change this to your preferred AWS region
const REGION = "ap-south-1"; 

const defaultEc2Client = new EC2Client({ region: REGION });
const stsClient = new STSClient({ region: REGION });

export const handler = async (event) => {
  try {
    console.log("Starting EBS Snapshot analysis...");
    
    let targetRoleArn = null;
    if (event.body) {
      try {
        const body = JSON.parse(event.body);
        targetRoleArn = body.targetRoleArn;
      } catch (e) {
        console.log("No JSON body provided or parsing failed, using default credentials");
      }
    }

    let ec2ClientToUse = defaultEc2Client;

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

      ec2ClientToUse = new EC2Client({ region: REGION, credentials });
    }

    // 1. Get all Snapshots owned by the user (not Amazon public ones)
    const describeSnapshotsCmd = new DescribeSnapshotsCommand({
      OwnerIds: ["self"],
    });
    
    const snapshotData = await ec2ClientToUse.send(describeSnapshotsCmd);
    
    const oldSnapshots = [];
    let totalSavings = 0;

    // Calculate the date 90 days ago
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    if (snapshotData.Snapshots) {
      snapshotData.Snapshots.forEach(snapshot => {
        const snapshotDate = new Date(snapshot.StartTime);
        
        // Check if snapshot is older than 90 days
        if (snapshotDate < ninetyDaysAgo) {
            const sizeGb = snapshot.VolumeSize;
            
            // Standard snapshot pricing is roughly $0.05 per GB per month
            const estimatedCost = sizeGb * 0.05;
            totalSavings += estimatedCost;

            oldSnapshots.push({
                snapshotId: snapshot.SnapshotId,
                volumeId: snapshot.VolumeId,
                sizeGb: sizeGb,
                creationDate: snapshot.StartTime.toISOString().split('T')[0],
                potentialMonthlySavings: estimatedCost.toFixed(2),
                reason: `Snapshot is older than 90 days (${Math.floor((new Date() - snapshotDate) / (1000 * 60 * 60 * 24))} days old)`
            });
        }
      });
    }

    // 2. Return the result
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*", // Required for CORS
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        totalOld: oldSnapshots.length,
        potentialTotalSavings: parseFloat(totalSavings.toFixed(2)),
        snapshots: oldSnapshots
      }),
    };

  } catch (error) {
    console.error("Error analyzing Snapshots:", error);
    return {
      statusCode: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ error: "Failed to analyze EBS Snapshots", details: error.message })
    };
  }
};
