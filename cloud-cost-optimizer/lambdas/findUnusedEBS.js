import { EC2Client, DescribeVolumesCommand } from "@aws-sdk/client-ec2";
import { STSClient, AssumeRoleCommand } from "@aws-sdk/client-sts";

// Change this to your preferred AWS region
const REGION = "us-east-1"; 

const defaultEc2Client = new EC2Client({ region: REGION });
const stsClient = new STSClient({ region: REGION });

export const handler = async (event) => {
  try {
    console.log("Starting EBS unused volume analysis...");
    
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

    // 1. Get all EBS volumes with status "available" (which means unattached)
    const describeVolumesCmd = new DescribeVolumesCommand({
      Filters: [{ Name: "status", Values: ["available"] }],
    });
    
    const ebsData = await ec2ClientToUse.send(describeVolumesCmd);
    
    const unusedVolumes = [];
    let totalSavings = 0;

    if (ebsData.Volumes) {
      ebsData.Volumes.forEach(volume => {
        const volumeSizeGb = volume.Size;
        const volumeType = volume.VolumeType;
        
        // Estimated cost calculation (AWS gp3 volumes cost ~$0.08 per GB per month)
        // Adjust this if you use gp2 ($0.10) or io1/io2
        const estimatedCost = volumeSizeGb * 0.08;
        totalSavings += estimatedCost;

        unusedVolumes.push({
          volumeId: volume.VolumeId,
          sizeGb: volumeSizeGb,
          type: volumeType,
          createTime: volume.CreateTime,
          potentialMonthlySavings: estimatedCost.toFixed(2),
          reason: "Volume is available but not attached to any EC2 instance"
        });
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
        totalUnused: unusedVolumes.length,
        potentialTotalSavings: parseFloat(totalSavings.toFixed(2)),
        volumes: unusedVolumes
      }),
    };

  } catch (error) {
    console.error("Error analyzing EBS:", error);
    return {
      statusCode: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ error: "Failed to analyze EBS volumes", details: error.message })
    };
  }
};
