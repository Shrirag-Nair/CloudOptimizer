import React, { useState, useEffect } from 'react';
import { FileBox, Terminal, Save, Trash2, AlertCircle, ExternalLink } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

const EBSVolumes = () => {
  const [loading, setLoading] = useState(true);
  const [volumes, setVolumes] = useState([]);
  const { user } = useAuth();
  const targetRoleArn = user?.attributes?.['custom:target_role_arn'] || "";

  useEffect(() => {
    const fetchEBS = async () => {
      try {
        setLoading(true);
        const scanBody = targetRoleArn ? { targetRoleArn } : {};
        const baseApiUrl = import.meta.env.VITE_API_URL;
        const response = await axios.post(`${baseApiUrl}/scan-ebs`, scanBody);
        setVolumes(response.data.volumes || []);
      } catch (error) {
        console.error("Failed to fetch EBS specific data:", error);
      } finally {
        setLoading(false);
      }
    };

    if (targetRoleArn) {
      fetchEBS();
    } else {
      setLoading(false);
    }
  }, [targetRoleArn]);

  return (
    <div className="dashboard-layout animate-fade-in">
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="h1" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <FileBox size={32} color="var(--warning)" />
          Unattached EBS Volumes
        </h1>
        <p className="text-muted" style={{ fontSize: '1.1rem' }}>Manage your dormant Elastic Block Store drives that are racking up monthly storage fees.</p>
      </div>

      <div className="card" style={{ marginBottom: '2rem' }}>
        <h3 className="h3">Remediation Guide: Deleting Orphaned Volumes</h3>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: '1.6' }}>
          When an EC2 instance is terminated, its attached EBS volumes are sometimes left behind in the "Available" state.
          You continue to pay standard storage rates for these drives. <strong>Best Practice:</strong> Create a final snapshot backup, then delete the volume.
        </p>

        <div className="remediation-grid" style={{ gap: '1.5rem' }}>
          {/* AWS Console Instructions */}
          <div style={{ background: 'var(--surface-color-light)', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <h4 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ExternalLink size={18} color="var(--warning)" />
              Via AWS Management Console
            </h4>
            <ol style={{ paddingLeft: '1.5rem', lineHeight: '1.8', color: 'var(--text-main)' }}>
              <li>Open the <a href="https://console.aws.amazon.com/ec2/" target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>EC2 console</a>.</li>
              <li>Under Elastic Block Store, click <strong>Volumes</strong>.</li>
              <li>Search for the Volume ID listed below.</li>
              <li>(Optional) Actions ▸ <strong>Create Snapshot</strong>.</li>
              <li>Select Actions ▸ <strong>Delete Volume</strong>.</li>
            </ol>
          </div>

          {/* AWS CLI Instructions */}
          <div style={{ background: 'var(--surface-color-light)', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <h4 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Terminal size={18} color="var(--success)" />
              Via AWS CLI
            </h4>
            <div style={{ background: '#111827', padding: '1rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.9rem', color: '#3B82F6', overflowX: 'auto', marginBottom: '1rem' }}>
              <span style={{ color: '#6B7280' }}># 1. Take a final backup</span><br />
              aws ec2 create-snapshot --volume-id &lt;vol-ID&gt; --description "Final backup"
            </div>
            <div style={{ background: '#111827', padding: '1rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.9rem', color: '#EF4444', overflowX: 'auto' }}>
              <span style={{ color: '#6B7280' }}># 2. Delete the volume forever</span><br />
              aws ec2 delete-volume --volume-id &lt;vol-ID&gt;
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="h3" style={{ marginBottom: '1.5rem' }}>Dormant Volumes ({volumes.length})</h3>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Checking AWS EBS volumes...</div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Volume ID</th>
                  <th>Type</th>
                  <th>Size (GB)</th>
                  <th style={{ textAlign: 'center' }}>State</th>
                  <th style={{ textAlign: 'right' }}>Monthly Cost</th>
                </tr>
              </thead>
              <tbody>
                {volumes.map((vol, idx) => (
                  <tr key={idx}>
                    <td style={{ fontFamily: 'monospace', color: 'var(--warning)' }}>{vol.volumeId}</td>
                    <td><span className="badge badge-info">{vol.type}</span></td>
                    <td style={{ fontWeight: 'bold' }}>{vol.sizeGb} GB</td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--danger)', backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: '2px 8px', borderRadius: '12px', fontSize: '0.8rem' }}>
                        <Save size={12} fill="currentColor" /> {vol.state}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 'bold', color: 'var(--danger)' }}>${vol.potentialMonthlySavings}/mo</td>
                  </tr>
                ))}
                {volumes.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      <AlertCircle size={32} style={{ margin: '0 auto 1rem', opacity: 0.5 }} />
                      No stranded EBS volumes found. Clean disk hygiene!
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

export default EBSVolumes;
