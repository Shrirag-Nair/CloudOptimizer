import React, { useState, useEffect } from 'react';
import { Shield, Save, CheckCircle2, AlertCircle, User, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { updateUserAttribute } from 'aws-amplify/auth';

const Settings = () => {
  const { user, checkUser } = useAuth();
  
  const [arn, setArn] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showInstructions, setShowInstructions] = useState(false);

  // Load existing profile attributes on mount
  useEffect(() => {
    if (user?.attributes) {
      setArn(user.attributes['custom:target_role_arn'] || '');
      setEmail(user.attributes.email || '');
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!arn.startsWith('arn:aws:iam::')) {
      return setError('Invalid ARN format. It should start with arn:aws:iam::');
    }

    setLoading(true);
    try {
      await updateUserAttribute({
        userAttribute: {
          attributeKey: 'custom:target_role_arn',
          value: arn.trim()
        }
      });
      
      // Sync the new attribute with the React Context
      await checkUser();
      setSuccess('Target Role ARN successfully updated.');
      
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to update ARN. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container animate-fade-in" style={{ padding: '2rem' }}>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2.5rem' }}>
        <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(124, 58, 237, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <User size={24} color="#7C3AED" />
        </div>
        <div>
          <h1 className="h2" style={{ margin: 0 }}>Account Settings</h1>
          <p className="text-muted" style={{ margin: '0.25rem 0 0 0' }}>Manage your profile and target AWS environment.</p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: '600px', padding: '2rem' }}>
        
        <div style={{ paddingBottom: '1.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
          <h2 className="h4" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <User size={18} color="var(--primary)" />
            Profile Details
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
             <label style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Email Address (Read Only)</label>
             <input 
               type="text" 
               disabled
               value={email}
               style={{ width: '100%', padding: '0.75rem 1rem', backgroundColor: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-muted)', cursor: 'not-allowed' }}
             />
          </div>
        </div>

        <form onSubmit={handleSave}>
          <h2 className="h4" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Shield size={18} color="var(--primary)" />
            AWS Connection
          </h2>
          
          <div style={{ marginBottom: '1.5rem' }}>
            <div 
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', backgroundColor: 'var(--surface-color-light)', borderRadius: '8px', cursor: 'pointer', border: '1px solid var(--border-color)', marginBottom: '1.5rem' }}
              onClick={() => setShowInstructions(!showInstructions)}
            >
              <span style={{ fontWeight: '500', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Shield size={16} color="var(--primary)" />
                How to configure this IAM Role?
              </span>
              {showInstructions ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </div>

            {showInstructions && (
              <div className="animate-fade-in" style={{ padding: '1.5rem', backgroundColor: 'var(--bg-dark)', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '1.5rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                <p style={{ marginBottom: '1rem' }}><strong>Step 1:</strong> Go to the AWS IAM Console &gt; Roles &gt; Create Role &gt; "Custom Trust Policy".</p>
                <p style={{ marginBottom: '0.5rem' }}><strong>Step 2:</strong> Paste this Trust Policy to allow our backend to securely assume the role:</p>
                <pre style={{ backgroundColor: '#000', padding: '1rem', borderRadius: '4px', overflowX: 'auto', marginBottom: '1rem', color: '#A5B4FC' }}>
&#123;
  "Version": "2012-10-17",
  "Statement": [
    &#123;
      "Effect": "Allow",
      "Principal": &#123;
        "AWS": "arn:aws:iam::YOUR_ACCOUNT_ID:root"
      &#125;,
      "Action": "sts:AssumeRole"
    &#125;
  ]
&#125;
                </pre>
                <p style={{ marginBottom: '0.5rem' }}><strong>Step 3:</strong> Attach the AWS Managed Policy: <code>ReadOnlyAccess</code>.</p>
                <p><strong>Step 4:</strong> Save the role and paste its ARN below.</p>
              </div>
            )}

            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>Target IAM Role ARN</label>
            <input 
              type="text" 
              value={arn}
              onChange={(e) => setArn(e.target.value)}
              placeholder="arn:aws:iam::123456789012:role/CloudOptimizerRole"
              style={{ width: '100%', padding: '0.75rem 1rem', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-main)', outline: 'none', fontFamily: 'monospace' }}
            />
            <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              This role must have a Trust Policy allowing the Optimizer to scan your environment.
            </p>
          </div>

          {error && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '1rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '8px', color: 'var(--danger)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              {error}
            </div>
          )}

          {success && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '1rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '8px', color: 'var(--success)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              {success}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button 
              type="submit" 
              className="btn btn-primary" 
              disabled={loading || !arn.trim()}
              style={{ padding: '0.75rem 1.5rem' }}
            >
              <Save size={18} />
              {loading ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

export default Settings;
