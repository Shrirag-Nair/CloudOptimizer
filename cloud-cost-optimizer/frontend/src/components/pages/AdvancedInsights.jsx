import React, { useState, useEffect } from 'react';
import { Zap, Terminal, AlertCircle, ExternalLink, Globe, Database, Network, Share2, FileText, Activity } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

const useWindowWidth = () => {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const handler = () => setWidth(window.innerWidth);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return width;
};

const AdvancedInsights = () => {
  const [loading, setLoading] = useState(true);
  const [advancedData, setAdvancedData] = useState(null);
  const { user } = useAuth();
  const targetRoleArn = user?.attributes?.['custom:target_role_arn'] || "";
  const windowWidth = useWindowWidth();
  const isNarrow = windowWidth <= 900;

  useEffect(() => {
    const fetchAdvanced = async () => {
      try {
        setLoading(true);
        const scanBody = targetRoleArn ? { targetRoleArn } : {};
        const baseApiUrl = import.meta.env.VITE_API_URL;
        const response = await axios.post(`${baseApiUrl}/scan-advanced`, scanBody);
        setAdvancedData(response.data.advancedData || null);
      } catch (error) {
        console.error("Failed to fetch advanced data:", error);
      } finally {
        setLoading(false);
      }
    };

    if (targetRoleArn) {
      fetchAdvanced();
    } else {
      setLoading(false);
    }
  }, [targetRoleArn]);

  const remediationGuides = [
    {
      key: 'eip', title: 'Unattached Elastic IPs',
      icon: <Globe size={24} color="#6366F1" />,
      desc: "AWS charges $0.005/hr for Elastic IPs that aren't handling traffic.",
      cli: `aws ec2 release-address --public-ip <IP_ADDRESS>`
    },
    {
      key: 'rds', title: 'Idle RDS Databases',
      icon: <Database size={24} color="#10B981" />,
      desc: "RDS Instances running with 0 connections over 14 days.",
      cli: `aws rds stop-db-instance --db-instance-identifier <ID>\\naws rds delete-db-instance --db-instance-identifier <ID> --skip-final-snapshot`
    },
    {
      key: 'nat', title: 'Idle NAT Gateways',
      icon: <Network size={24} color="#F59E0B" />,
      desc: "NAT Gateways generate massive monthly baselines (~$32/mo) even with no traffic.",
      cli: `aws ec2 delete-nat-gateway --nat-gateway-id <ID>`
    },
    {
      key: 'logs', title: 'Infinite CloudWatch Logs',
      icon: <FileText size={24} color="#D946EF" />,
      desc: "Log Groups lacking TTL retention policies scale storage costs infinitely.",
      cli: `aws logs put-retention-policy --log-group-name <NAME> --retention-in-days 30`
    },
    {
      key: 'alb', title: 'Idle Load Balancers',
      icon: <Share2 size={24} color="#F43F5E" />,
      desc: "ELBs mapping 0 traffic still incur high hourly connection fees.",
      cli: `aws elbv2 delete-load-balancer --load-balancer-arn <ARN>`
    },
    {
      key: 'lambda', title: 'Idle Lambda Functions',
      icon: <Activity size={24} color="#06B6D4" />,
      desc: "Functions with 0 invocations wasting reserved concurrency limits.",
      cli: `aws lambda delete-function --function-name <NAME>`
    }
  ];

  return (
    <div className="dashboard-layout animate-fade-in">
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="h1" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Zap size={32} color="#06B6D4" />
          Advanced Resource Remediation
        </h1>
        <p className="text-muted" style={{ fontSize: '1.1rem' }}>Clear architectural bottlenecks and enterprise-scale waste across 6 managed services.</p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Aggregating 6-tier infrastructure scans...</div>
      ) : advancedData ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {remediationGuides.map((guide) => {
            const dataTier = advancedData[guide.key];
            if (!dataTier || dataTier.count === 0) return null;

            return (
              <div key={guide.key} className="card" style={{ borderLeft: '4px solid #06B6D4', overflow: 'visible' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                  <h3 className="h3" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {guide.icon}
                    {guide.title}
                  </h3>
                  <span className="badge badge-warning" style={{ fontSize: '1rem' }}>{dataTier.count} found</span>
                </div>

                <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: '1.6' }}>{guide.desc}</p>

                {/* Responsive two-column layout driven by JS */}
                <div style={{ display: 'flex', flexDirection: isNarrow ? 'column' : 'row', gap: '1.5rem', marginBottom: '1.5rem', width: '100%', overflow: 'hidden' }}>

                  {/* CLI Box */}
                  <div style={{ background: 'var(--surface-color-light)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', flexShrink: 0, width: isNarrow ? '100%' : '40%', boxSizing: 'border-box' }}>
                    <h4 style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)' }}>
                      <Terminal size={16} /> Remediation CLI
                    </h4>
                    <div style={{ background: '#111827', padding: '1rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.85rem', color: '#10B981', overflowX: 'auto', whiteSpace: 'pre', wordBreak: 'keep-all' }}>
                      {guide.cli}
                    </div>
                  </div>

                  {/* Table */}
                  <div style={{ flex: 1, overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', minWidth: 0 }}>
                    <table className="data-table" style={{ margin: 0, width: '100%', tableLayout: 'auto' }}>
                      <thead>
                        <tr>
                          <th style={{ whiteSpace: 'nowrap' }}>Resource Identifier</th>
                          <th style={{ whiteSpace: 'nowrap' }}>Violation Reason</th>
                          <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>Monthly Waste</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dataTier.items.map((item, idx) => (
                          <tr key={idx}>
                            <td style={{ fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{item.id.length > 50 ? item.id.substring(0, 47) + '...' : item.id}</td>
                            <td className="text-muted" style={{ whiteSpace: 'nowrap' }}>{item.reason}</td>
                            <td style={{ textAlign: 'right', fontWeight: 'bold', color: 'var(--danger)', whiteSpace: 'nowrap' }}>${item.savings}/mo</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })}

          {Object.values(advancedData).every(tier => tier.count === 0) && (
            <div className="card" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
              <Zap size={48} color="var(--success)" style={{ margin: '0 auto 1.5rem', opacity: 0.8 }} />
              <h2 className="h2" style={{ marginBottom: '1rem' }}>Enterprise Architecture Optimized!</h2>
              <p className="text-muted" style={{ fontSize: '1.1rem' }}>Your NATs, RDS DBs, Load Balancers, Logs, EIPs, and Lambdas are perfectly scaled with 0 active leaks.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--danger)' }}>
          Failed to load advanced data. Ensure your API is deployed.
        </div>
      )}
    </div>
  );
};

export default AdvancedInsights;
