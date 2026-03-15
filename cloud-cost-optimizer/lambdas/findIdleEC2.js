import { EC2Client, DescribeInstancesCommand } from "@aws-sdk/client-ec2";
import { CloudWatchClient, GetMetricStatisticsCommand } from "@aws-sdk/client-cloudwatch";
import { STSClient, AssumeRoleCommand } from "@aws-sdk/client-sts";

// Change this to your preferred AWS region
const REGION = "ap-south-1"; 

const defaultEc2Client = new EC2Client({ region: REGION });
const defaultCloudWatchClient = new CloudWatchClient({ region: REGION });
const stsClient = new STSClient({ region: REGION });

export const handler = async (event) => {
  try {
    console.log("Starting EC2 idle analysis...");
    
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
    let cloudWatchClientToUse = defaultCloudWatchClient;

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
      cloudWatchClientToUse = new CloudWatchClient({ region: REGION, credentials });
    }

    // 1. Get all running EC2 instances
    const describeInstancesCmd = new DescribeInstancesCommand({
      Filters: [{ Name: "instance-state-name", Values: ["running"] }],
    });
    
    const ec2Data = await ec2ClientToUse.send(describeInstancesCmd);
    
    let runningInstances = [];
    if (ec2Data.Reservations) {
      ec2Data.Reservations.forEach(reservation => {
        reservation.Instances.forEach(instance => {
          runningInstances.push({
            instanceId: instance.InstanceId,
            instanceType: instance.InstanceType,
            launchTime: instance.LaunchTime,
          });
        });
      });
    }

    // 2. Check CloudWatch for CPU Utilization over the last 14 days
    const endTime = new Date();
    const startTime = new Date();
    startTime.setDate(startTime.getDate() - 14); // 14 days ago

    const idleInstances = [];

    for (const instance of runningInstances) {
      const metricCmd = new GetMetricStatisticsCommand({
        Namespace: "AWS/EC2",
        MetricName: "CPUUtilization",
        Dimensions: [{ Name: "InstanceId", Value: instance.instanceId }],
        StartTime: startTime,
        EndTime: endTime,
        Period: 86400, // 1 day in seconds
        Statistics: ["Average"],
      });

      const metrics = await cloudWatchClientToUse.send(metricCmd);
      
      // Calculate average CPU over the period
      let totalCpu = 0;
      let datapointsCount = metrics.Datapoints ? metrics.Datapoints.length : 0;
      
      if (datapointsCount > 0) {
        metrics.Datapoints.forEach(dp => {
          totalCpu += dp.Average;
        });
        const averageCpu = totalCpu / datapointsCount;
        
        // If average CPU is less than 5%, consider it idle
        if (averageCpu < 5) {
          // Hardcoded estimated average cost savings ($30/mo is average for typical t2/t3.medium)
          // To keep it 100% free, we are estimating instead of calling the Paid Pricing API
          idleInstances.push({
            ...instance,
            averageCpu: averageCpu.toFixed(2) + '%',
            potentialMonthlySavings: 30, 
            reason: "CPU utilization < 5% over 14 days"
          });
        }
      }
    }

    // 3. Return the result
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*", // Required for CORS
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        totalIdle: idleInstances.length,
        potentialTotalSavings: idleInstances.length * 30, // $30 estimated per instance per month
        instances: idleInstances
      }),
    };

  } catch (error) {
    console.error("Error analyzing EC2:", error);
    return {
      statusCode: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ error: "Failed to analyze EC2 instances", details: error.message })
    };
  }
};
