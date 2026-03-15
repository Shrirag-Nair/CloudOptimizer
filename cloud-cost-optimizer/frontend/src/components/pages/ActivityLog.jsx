import React, { useState, useEffect } from 'react';
import { Activity, Clock, Server, FileBox, Database, TrendingDown } from 'lucide-react';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const ActivityLog = () => {
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        setLoading(true);
        // We will hit our new GET /get-reports route
        const baseApiUrl = import.meta.env.VITE_API_URL;
        const response = await axios.get(`${baseApiUrl}/get-reports`);
        setReports(response.data || []);
      } catch (error) {
        console.error("Failed to fetch historical reports:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, []);

  // Format data for timeline graph
  const chartData = [...reports].reverse().map(req => ({
    time: new Date(req.timestamp).toLocaleDateString() + ' ' + new Date(req.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    savings: req.totalSavings
  }));

  return (
    <div className="dashboard-layout animate-fade-in">
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="h1" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Activity size={32} color="#8B5CF6" />
          Optimization History
        </h1>
        <p className="text-muted" style={{ fontSize: '1.1rem' }}>Track your scan logs over time and visualize your infrastructure health improvements.</p>
      </div>

      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3 className="h3">Total Savings Trend</h3>
          <span className="badge badge-success">Live DynamoDB Sync</span>
        </div>
        <div style={{ height: '300px', width: '100%' }}>
          {chartData.length > 0 ? (
            <ResponsiveContainer>
              <LineChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={12} tickMargin={10} minTickGap={30} />
                <YAxis stroke="var(--text-muted)" fontSize={12} tickFormatter={(val) => '$' + val} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--surface-color)', border: '1px solid var(--border-color)', borderRadius: '8px' }}
                  itemStyle={{ color: 'var(--success)' }}
                />
                <Line type="monotone" dataKey="savings" name="Potential Savings ($)" stroke="var(--success)" strokeWidth={3} dot={{ r: 4, fill: 'var(--success)' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              No historical data available. Run your first scan from the Dashboard!
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="h3" style={{ marginBottom: '1.5rem' }}>Scan Audit Trail</h3>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Pulling reporting logs from DynamoDB...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Report ID</th>
                  <th>Resources Scanned</th>
                  <th style={{ textAlign: 'right' }}>Total Waste Found</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report, idx) => {

                  // Calculate resource summary string gracefully covering missing fields 
                  const ec2s = report.ec2Details ? report.ec2Details.length : 0;
                  const ebs = report.ebsDetails ? report.ebsDetails.length : 0;
                  const s3s = report.s3Details ? report.s3Details.length : 0;
                  const advanced = report.advancedDetails ? 1 : 0;

                  return (
                    <tr key={idx}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-main)' }}>
                          <Clock size={16} color="var(--primary)" />
                          {new Date(report.timestamp).toLocaleString()}
                        </div>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{report.reportId}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <span className="badge badge-info">{ec2s} EC2</span>
                          <span className="badge badge-info">{ebs} EBS</span>
                          <span className="badge badge-info">{s3s} S3</span>
                          {advanced > 0 && <span className="badge badge-info">Adv Scored</span>}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold', color: 'var(--danger)', fontSize: '1.1rem' }}>
                        ${report.totalSavings}/mo
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityLog;
