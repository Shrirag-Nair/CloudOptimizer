import React, { useState, useEffect } from 'react';
import { Server, Terminal, Play, Square, AlertCircle, ExternalLink } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

const EC2Resources = () => {
  const [loading, setLoading] = useState(true);
  const [instances, setInstances] = useState([]);
  const { user } = useAuth();
  const targetRoleArn = user?.attributes?.['custom:target_role_arn'] || "";

  // Fetch only EC2 details for this page
  useEffect(() => {
    const fetchEC2Data = async () => {
      try {
        setLoading(true);
        const scanBody = targetRoleArn ? { targetRoleArn } : {};
        const baseApiUrl = import.meta.env.VITE_API_URL;

        const response = await axios.post(`${baseApiUrl}/scan-ec2`, scanBody);

        setInstances(response.data.instances || []);
      } catch (error) {
        console.error("Failed to fetch EC2 specific data:", error);
      } finally {
        setLoading(false);
      }
    };

    if (targetRoleArn) {
      fetchEC2Data();
    } else {
      setLoading(false);
    }
  }, [targetRoleArn]);

  return (
    <div className="dashboard-layout animate-fade-in">
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="h1" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Server size={32} color="var(--primary)" />
          EC2 Resources & Remediation
        </h1>
        <p className="text-muted" style={{ fontSize: '1.1rem' }}>Detailed breakdown of your underutilized Elastic Compute Cloud instances.</p>
      </div>

      <div className="card" style={{ marginBottom: '2rem' }}>
        <h3 className="h3">Remediation Guide: How to Stop or Terminate Idle Instances</h3>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: '1.6' }}>
          When EC2 instances are idling (Avg CPU less than 2%), you are paying for compute capacity you are not using.
          If you intend to use the instance later, you should <strong>Stop</strong> it. If it is abandoned, you should <strong>Terminate</strong> it.
        </p>

        <div className="remediation-grid" style={{ gap: '1.5rem' }}>
          {/* AWS Console Instructions */}
          <div style={{ background: 'var(--surface-color-light)', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <h4 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ExternalLink size={18} color="var(--warning)" />
              Via AWS Management Console
            </h4>
            <ol style={{ paddingLeft: '1.5rem', lineHeight: '1.8', color: 'var(--text-main)' }}>
              <li>Open the <a href="https://console.aws.amazon.com/ec2/" target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>Amazon EC2 console</a>.</li>
              <li>In the navigation pane, choose <strong>Instances</strong>.</li>
              <li>Select the instance ID listed below.</li>
              <li>Choose <strong>Instance state</strong>, and then choose <strong>Stop instance</strong> or <strong>Terminate instance</strong>.</li>
              <li>Choose <strong>Stop/Terminate</strong> when prompted for confirmation.</li>
            </ol>
          </div>

          {/* AWS CLI Instructions */}
          <div style={{ background: 'var(--surface-color-light)', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <h4 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Terminal size={18} color="var(--success)" />
              Via AWS CLI
            </h4>
            <div style={{ background: '#111827', padding: '1rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.9rem', color: '#10B981', overflowX: 'auto', marginBottom: '1rem' }}>
              # To temporarily stop an instance<br />
              aws ec2 stop-instances --instance-ids &lt;i-1234567890abcdef0&gt;
            </div>
            <div style={{ background: '#111827', padding: '1rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.9rem', color: '#EF4444', overflowX: 'auto' }}>
              # To permanently delete an instance<br />
              aws ec2 terminate-instances --instance-ids &lt;i-1234567890abcdef0&gt;
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="h3" style={{ marginBottom: '1.5rem' }}>Actionable Instances ({instances.length})</h3>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Checking AWS EC2 metrics...</div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Instance ID</th>
                  <th>Type</th>
                  <th>Avg CPU (14d)</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                  <th style={{ textAlign: 'right' }}>Est. Waste</th>
                </tr>
              </thead>
              <tbody>
                {instances.map((instance, idx) => (
                  <tr key={idx}>
                    <td style={{ fontFamily: 'monospace', color: 'var(--primary)' }}>{instance.instanceId}</td>
                    <td><span className="badge badge-info">{instance.type}</span></td>
                    <td style={{ color: 'var(--warning)', fontWeight: 'bold' }}>{instance.avgCpu.toFixed(2)}%</td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--success)', backgroundColor: 'rgba(16, 185, 129, 0.1)', padding: '2px 8px', borderRadius: '12px', fontSize: '0.8rem' }}>
                        <Play size={12} fill="currentColor" /> Running
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 'bold', color: 'var(--danger)' }}>${instance.potentialMonthlySavings}/mo</td>
                  </tr>
                ))}
                {instances.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      <AlertCircle size={32} style={{ margin: '0 auto 1rem', opacity: 0.5 }} />
                      No idle EC2 instances detected. You are perfectly optimized!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default EC2Resources;
