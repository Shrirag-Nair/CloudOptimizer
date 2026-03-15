import { STSClient, AssumeRoleCommand } from "@aws-sdk/client-sts";
import { EC2Client, DescribeAddressesCommand, DescribeNatGatewaysCommand } from "@aws-sdk/client-ec2";
import { RDSClient, DescribeDBInstancesCommand } from "@aws-sdk/client-rds";
import { CloudWatchLogsClient, DescribeLogGroupsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { ElasticLoadBalancingV2Client, DescribeLoadBalancersCommand } from "@aws-sdk/client-elastic-load-balancing-v2";
import { LambdaClient, ListFunctionsCommand } from "@aws-sdk/client-lambda";
import { CloudWatchClient, GetMetricStatisticsCommand } from "@aws-sdk/client-cloudwatch";

const REGION = "ap-south-1";

export const handler = async (event) => {
  try {
    console.log("Starting Advanced Resource Scan...");
    
    let targetRoleArn = null;
    if (event.body) {
      try {
        const body = JSON.parse(event.body);
        targetRoleArn = body.targetRoleArn;
      } catch (e) {
        console.log("Using default credentials");
      }
    }

    // Default Clients
    let credentials = undefined;

    if (targetRoleArn && targetRoleArn.trim() !== "") {
      const stsClient = new STSClient({ region: REGION });
      const assumeRoleCmd = new AssumeRoleCommand({
        RoleArn: targetRoleArn,
        RoleSessionName: "CloudOptimizerAdvancedScan"
      });
      const assumedRoleData = await stsClient.send(assumeRoleCmd);
      credentials = {
        accessKeyId: assumedRoleData.Credentials.AccessKeyId,
        secretAccessKey: assumedRoleData.Credentials.SecretAccessKey,
        sessionToken: assumedRoleData.Credentials.SessionToken,
      };
    }

    const clientConfig = { region: REGION, ...(credentials && { credentials }) };
    
    const ec2Client = new EC2Client(clientConfig);
    const rdsClient = new RDSClient(clientConfig);
    const logsClient = new CloudWatchLogsClient(clientConfig);
    const elbv2Client = new ElasticLoadBalancingV2Client(clientConfig);
    const lambdaClient = new LambdaClient(clientConfig);
    const cwClient = new CloudWatchClient(clientConfig);

    // Date range for metrics (Last 14 days)
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 14 * 24 * 60 * 60 * 1000);

    // Helpers
    const results = {
      eip: { count: 0, savings: 0, items: [] },
      rds: { count: 0, savings: 0, items: [] },
      nat: { count: 0, savings: 0, items: [] },
      logs: { count: 0, savings: 0, items: [] },
      alb: { count: 0, savings: 0, items: [] },
      lambda: { count: 0, savings: 0, items: [] },
    };

    // We use Promise.allSettled so if one permission fails, the rest still complete.
    await Promise.allSettled([
      // 1. Unattached Elastic IPs
      (async () => {
        const data = await ec2Client.send(new DescribeAddressesCommand({}));
        data.Addresses?.forEach(addr => {
          if (!addr.InstanceId) {
            results.eip.count++;
            results.eip.savings += 3.60;
            results.eip.items.push({
              id: addr.PublicIp,
              reason: "EIP is allocated but unattached",
              savings: "3.60"
            });
          }
        });
      })(),

      // 2. Idle RDS DBs
      (async () => {
        const data = await rdsClient.send(new DescribeDBInstancesCommand({}));
        for (const db of data.DBInstances || []) {
          if (db.DBInstanceStatus !== "available") continue;
          
          const metrics = await cwClient.send(new GetMetricStatisticsCommand({
            Namespace: "AWS/RDS",
            MetricName: "DatabaseConnections",
            Dimensions: [{ Name: "DBInstanceIdentifier", Value: db.DBInstanceIdentifier }],
            StartTime: startTime,
            EndTime: endTime,
            Period: 86400,
            Statistics: ["Maximum"]
          }));

          const maxConnections = metrics.Datapoints?.length > 0 
            ? Math.max(...metrics.Datapoints.map(dp => dp.Maximum)) 
            : 0;

          if (maxConnections === 0) {
            results.rds.count++;
            results.rds.savings += 30.00; // Est baseline
            results.rds.items.push({
              id: db.DBInstanceIdentifier,
              reason: "Zero maximum connections over 14 days",
              savings: "30.00"
            });
          }
        }
      })(),

      // 3. Idle NAT Gateways
      (async () => {
        const data = await ec2Client.send(new DescribeNatGatewaysCommand({
            Filter: [{ Name: "state", Values: ["available"] }]
        }));
        for (const nat of data.NatGateways || []) {
          const metrics = await cwClient.send(new GetMetricStatisticsCommand({
            Namespace: "AWS/NATGateway",
            MetricName: "ActiveConnectionCount",
            Dimensions: [{ Name: "NatGatewayId", Value: nat.NatGatewayId }],
            StartTime: startTime,
            EndTime: endTime,
            Period: 86400,
            Statistics: ["Maximum"]
          }));

          const maxConnections = metrics.Datapoints?.length > 0 
            ? Math.max(...metrics.Datapoints.map(dp => dp.Maximum)) 
            : 0;

          if (maxConnections === 0) {
            results.nat.count++;
            results.nat.savings += 32.00;
            results.nat.items.push({
              id: nat.NatGatewayId,
              reason: "Zero active connections over 14 days",
              savings: "32.00"
            });
          }
        }
      })(),

      // 4. Infinite CloudWatch Logs
      (async () => {
        const data = await logsClient.send(new DescribeLogGroupsCommand({}));
        data.logGroups?.forEach(group => {
          if (!group.retentionInDays) {
            results.logs.count++;
            results.logs.savings += 2.00;
            results.logs.items.push({
              id: group.logGroupName,
              reason: "No retention policy set (Logs kept forever)",
              savings: "2.00"
            });
          }
        });
      })(),

      // 5. Idle ALBs/NLBs
      (async () => {
        const data = await elbv2Client.send(new DescribeLoadBalancersCommand({}));
        for (const lb of data.LoadBalancers || []) {
          const metrics = await cwClient.send(new GetMetricStatisticsCommand({
            Namespace: lb.Type === "application" ? "AWS/ApplicationELB" : "AWS/NetworkELB",
            MetricName: "RequestCount", // ActiveFlowCount for NLB, RequestCount for ALB
            Dimensions: [{ Name: "LoadBalancer", Value: lb.LoadBalancerArn.split('/').slice(1).join('/')}],
            StartTime: startTime,
            EndTime: endTime,
            Period: 86400,
            Statistics: ["Sum"]
          })).catch(() => ({ Datapoints: [] })); // Catch in case metric fails for NLBs gracefully

          const totalRequests = metrics.Datapoints?.reduce((acc, dp) => acc + dp.Sum, 0) || 0;

          if (totalRequests === 0) {
            results.alb.count++;
            results.alb.savings += 16.00; // Est base ALB hourly charge
            results.alb.items.push({
              id: lb.LoadBalancerName,
              reason: "Zero requests handled over 14 days",
              savings: "16.00"
            });
          }
        }
      })(),

      // 6. Idle Lambda Functions
      (async () => {
        const data = await lambdaClient.send(new ListFunctionsCommand({}));
        for (const func of data.Functions || []) {
          const metrics = await cwClient.send(new GetMetricStatisticsCommand({
            Namespace: "AWS/Lambda",
            MetricName: "Invocations",
            Dimensions: [{ Name: "FunctionName", Value: func.FunctionName }],
            StartTime: startTime,
            EndTime: endTime,
            Period: 86400,
            Statistics: ["Sum"]
          }));

          const totalInvocations = metrics.Datapoints?.reduce((acc, dp) => acc + dp.Sum, 0) || 0;

          if (totalInvocations === 0) {
            results.lambda.count++;
            results.lambda.savings += 0.50; // Minimal saving, memory alloc impact
            results.lambda.items.push({
              id: func.FunctionName,
              reason: "Zero invocations over 14 days",
              savings: "0.50"
            });
          }
        }
      })()
    ]);

    const totalAdvancedSavings = 
      results.eip.savings + results.rds.savings + 
      results.nat.savings + results.logs.savings + 
      results.alb.savings + results.lambda.savings;

    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        totalAdvancedSavings: parseFloat(totalAdvancedSavings.toFixed(2)),
        advancedData: results
      }),
    };

  } catch (error) {
    console.error("Critical Error in Advanced Scans:", error);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "Failed to run advanced scans", details: error.message })
    };
  }
};
