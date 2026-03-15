import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { updateUserAttribute } from 'aws-amplify/auth';
import { Shield, ArrowRight, Zap, CheckCircle2, Lock, ChevronDown, ChevronUp, Copy } from 'lucide-react';

const WelcomeSetup = () => {
  const navigate = useNavigate();
  const { user, checkUser } = useAuth();
  
  const [arn, setArn] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showInstructions, setShowInstructions] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!arn.startsWith('arn:aws:iam::')) {
      setError('Invalid ARN format. It should start with arn:aws:iam::');
      return;
    }

    setLoading(true);
    try {
      // Save the target Role ARN directly into the Cognito user's extended profile attributes
      await updateUserAttribute({
        userAttribute: {
          attributeKey: 'custom:target_role_arn',
          value: arn.trim()
        }
      });
      
      // Force sync context so App.js unblocks the routes
      await checkUser();
      navigate('/');
      
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to securely store your target Role ARN. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-dark)' }}>
      
      {/* Top Nav */}
      <div style={{ padding: '1.5rem 3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Zap size={24} color="var(--primary)" />
          <span style={{ fontWeight: 'bold', fontSize: '1.2rem', color: 'var(--text-main)' }}>CloudOptimizer</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
           <Lock size={16} /> Secure AWS Onboarding
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
        <div style={{ width: '100%', maxWidth: '1000px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4rem', alignItems: 'center' }}>
          
          {/* Left Side text */}
          <div className="animate-fade-in">
            <h1 className="h1" style={{ fontSize: '3rem', marginBottom: '1.5rem', lineHeight: '1.2' }}>
              Stop guessing. <br/>
              <span style={{ color: 'var(--primary)' }}>Start saving.</span>
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '1.2rem', marginBottom: '2rem', lineHeight: '1.6' }}>
              To securely scan your infrastructure for cost leaks, we need Read-Only access to your AWS environment. 
              We never ask for root keys, and we never manipulate your live architecture.
            </p>

            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '3rem' }}>
               <li style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-main)', fontSize: '1.05rem' }}>
                 <CheckCircle2 color="var(--success)" size={20} /> 10-Way Deep Component Scanning
               </li>
               <li style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-main)', fontSize: '1.05rem' }}>
                 <CheckCircle2 color="var(--success)" size={20} /> Zero Write-Permissions Required
               </li>
               <li style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-main)', fontSize: '1.05rem' }}>
                 <CheckCircle2 color="var(--success)" size={20} /> Instant Cross-Account AssumeRole access
               </li>
            </ul>
          </div>

          {/* Right Side Card */}
          <div className="card animate-fade-in" style={{ padding: '3rem 2.5rem', animationDelay: '0.2s', borderTop: '4px solid var(--primary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Shield size={24} color="var(--primary)" />
              </div>
              <div>
                <h2 className="h3" style={{ margin: 0 }}>Connect AWS Account</h2>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Provide an IAM Role ARN to begin</span>
              </div>
            </div>

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '2rem' }}>
                <div 
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', backgroundColor: 'var(--surface-color-light)', borderRadius: '8px', cursor: 'pointer', border: '1px solid var(--border-color)', marginBottom: '1.5rem' }}
                  onClick={() => setShowInstructions(!showInstructions)}
                >
                  <span style={{ fontWeight: '500', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Shield size={16} color="var(--primary)" />
                    How to create this IAM Role?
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
        /* Replace with the AWS Account ID hosting this Dashboard */
      &#125;,
      "Action": "sts:AssumeRole"
    &#125;
  ]
&#125;
                    </pre>
                    <p style={{ marginBottom: '0.5rem' }}><strong>Step 3:</strong> Click Next, and attach the AWS Managed Policy: <code>ReadOnlyAccess</code>. (We only read metadata; we do not modify resources).</p>
                    <p><strong>Step 4:</strong> Name the role (e.g., <code>CloudOptimizerRole</code>), create it, and paste its ARN below!</p>
                  </div>
                )}

                <label style={{ display: 'block', marginBottom: '0.75rem', color: 'var(--text-main)', fontWeight: '500' }}>
                  Target IAM Role ARN
                </label>
                <input 
                  type="text" 
                  required
                  value={arn}
                  onChange={(e) => setArn(e.target.value)}
                  placeholder="arn:aws:iam::123456789012:role/CloudOptimizerRole"
                  style={{ 
                    width: '100%', 
                    padding: '1rem', 
                    backgroundColor: 'var(--bg-dark)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: '8px', 
                    color: 'var(--text-main)', 
                    fontFamily: 'monospace',
                    fontSize: '1rem',
                    outline: 'none',
                    boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)'
                  }}
                />
                <p style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  This role must have a Trust Policy allowing the CloudOptimizer STS service to assume it.
                </p>
              </div>

              {error && (
                <div style={{ padding: '0.75rem', backgroundColor: 'rgba(239,68,68,0.1)', color: 'var(--danger)', borderRadius: '6px', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                  {error}
                </div>
              )}

              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ width: '100%', padding: '1rem', justifyContent: 'center', fontSize: '1.1rem' }}
                disabled={loading || !arn.trim()}
              >
                {loading ? 'Securing Connection...' : 'Start Optimizer Engine'}
                <ArrowRight size={20} />
              </button>
            </form>
          </div>

        </div>
      </div>

    </div>
  );
};

export default WelcomeSetup;
